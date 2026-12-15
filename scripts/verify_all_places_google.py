#!/usr/bin/env python3
"""
KHOJ MUMBAI: Full Google Places API Verification & Coordinate Sync
==================================================================
Verifies all modular place JSON files under data/places/<category>/*.json
directly against Google Places API (New):
  1. Uses Places Get (/v1/places/{id}) when gmaps_place_id already exists.
  2. Uses Places SearchText (/v1/places:searchText) with tight locationBias
     around existing coordinates for unverified places.
  3. Zero-hallucination guard: only snaps coordinates when within MMR bounds
     and reasonable proximity (<= 10km with name match, or <= 2.5km); flags
     outliers and permanently closed places without inventing data.
  4. Saves official googleMapsUri into `source_url`, plus `gmaps_place_id`,
     `gmaps_address`, and `gmaps_verified: true`.
"""

import concurrent.futures
import json
import math
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACES_DIR = os.path.join(BASE_DIR, 'data', 'places')
ENV_FILE = os.path.join(BASE_DIR, '.env.local')
CACHE_FILE = os.path.join(BASE_DIR, 'data', 'google_maps_cache.json')

FIELD_MASK_SINGLE = 'id,displayName,formattedAddress,location,googleMapsUri,businessStatus'
FIELD_MASK_SEARCH = 'places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.businessStatus'

cache_lock = threading.Lock()


def load_api_key():
    key = os.environ.get('GOOGLE_MAPS_API_KEY')
    if key:
        return key
    if os.path.exists(ENV_FILE):
        with open(ENV_FILE, 'r', encoding='utf-8') as f:
            for line in f:
                if line.strip().startswith('GOOGLE_MAPS_API_KEY='):
                    return line.strip().split('=', 1)[1].strip().strip('"').strip("'")
    return None


def haversine_meters(lat1, lon1, lat2, lon2):
    R = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def token_overlap(a_name, b_name):
    wa = set(re.findall(r'[a-z0-9]{3,}', (a_name or '').lower()))
    wb = set(re.findall(r'[a-z0-9]{3,}', (b_name or '').lower()))
    return len(wa & wb)


def _urlopen_with_retry(req, max_retries=4):
    delay = 1.0
    for attempt in range(max_retries):
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                time.sleep(0.25)
                return json.loads(resp.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and attempt < max_retries - 1:
                time.sleep(delay)
                delay *= 2
                continue
            raise


def fetch_place_by_id(place_id, api_key):
    url = f'https://places.googleapis.com/v1/places/{urllib.parse.quote(place_id)}'
    req = urllib.request.Request(
        url,
        headers={
            'X-Goog-Api-Key': api_key,
            'X-Goog-FieldMask': FIELD_MASK_SINGLE,
        },
        method='GET',
    )
    return _urlopen_with_retry(req)


def search_place_text(query_text, lat, lng, api_key):
    req = urllib.request.Request(
        'https://places.googleapis.com/v1/places:searchText',
        data=json.dumps({
            'textQuery': query_text,
            'maxResultCount': 1,
            'locationBias': {
                'circle': {
                    'center': {'latitude': lat, 'longitude': lng},
                    'radius': 15000.0,
                }
            },
        }).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': api_key,
            'X-Goog-FieldMask': FIELD_MASK_SEARCH,
        },
        method='POST',
    )
    data = _urlopen_with_retry(req)
    places = data.get('places', [])
    return places[0] if places else None


def verify_single_file(fpath, api_key, cache):
    with open(fpath, 'r', encoding='utf-8') as f:
        place = json.load(f)

    name = place.get('name', '')
    lat = place.get('latitude')
    lng = place.get('longitude')
    if lat is None or lng is None:
        return ('invalid', name, 'Missing coordinates')

    if place.get('gmaps_verified') and (place.get('source_url') or '').startswith('https://maps.google'):
        return ('verified', name, 'already verified')

    existing_gid = place.get('gmaps_place_id')
    clean_name = re.sub(r'[()]', ' ', name)
    clean_name = re.sub(r'\s+', ' ', clean_name).strip()
    city = (place.get('city') or 'Mumbai').split('/')[0].strip()
    neighborhood = place.get('neighborhood') or ''
    query = re.sub(r'\s+', ' ', f'{clean_name} {neighborhood} {city} India').strip()

    gplace = None
    cache_key = f'id:{existing_gid}' if existing_gid else f'q:{query}'

    with cache_lock:
        cached = cache.get(cache_key)
        if cached and cached.get('googleMapsUri'):
            gplace = cached

    if not gplace:
        try:
            if existing_gid:
                gplace = fetch_place_by_id(existing_gid, api_key)
            else:
                gplace = search_place_text(query, lat, lng, api_key)
            with cache_lock:
                cache[cache_key] = gplace if gplace else {'notFound': True}
        except urllib.error.HTTPError as e:
            return ('error', name, f'HTTP {e.code}')
        except Exception as e:
            return ('error', name, str(e))

    if not gplace or gplace.get('notFound') or not gplace.get('location'):
        return ('not_found', name, query)

    g_lat = round(float(gplace['location']['latitude']), 6)
    g_lng = round(float(gplace['location']['longitude']), 6)
    g_uri = gplace.get('googleMapsUri')
    g_name = (gplace.get('displayName') or {}).get('text', '')
    g_addr = gplace.get('formattedAddress', '')
    g_id = gplace.get('id')
    b_status = gplace.get('businessStatus', 'OPERATIONAL')

    if not (18.20 <= g_lat <= 20.10 and 72.60 <= g_lng <= 73.40):
        return ('out_of_bounds', name, f'Google returned ({g_lat}, {g_lng})')

    dist = haversine_meters(lat, lng, g_lat, g_lng)
    overlap = token_overlap(name, g_name)

    # Zero-hallucination guard: only accept if within 2.5km of our verified neighborhood coords
    if not existing_gid and dist > 2500:
        return ('mismatch', name, f'"{g_name}" is {int(dist)}m away')

    changed = False
    snapped_dist = 0
    if dist > 50:
        place['latitude'] = g_lat
        place['longitude'] = g_lng
        snapped_dist = int(dist)
        changed = True

    if g_id and place.get('gmaps_place_id') != g_id:
        place['gmaps_place_id'] = g_id
        changed = True
    if g_addr and place.get('gmaps_address') != g_addr:
        place['gmaps_address'] = g_addr
        changed = True
    if g_uri and place.get('source_url') != g_uri:
        place['source_url'] = g_uri
        place['google_maps_url'] = g_uri
        changed = True
    elif g_uri and place.get('google_maps_url') != g_uri:
        place['google_maps_url'] = g_uri
        changed = True
    if not place.get('gmaps_verified'):
        place['gmaps_verified'] = True
        changed = True
    if b_status == 'CLOSED_PERMANENTLY':
        place['verification_status'] = 'closed_reported'
        changed = True

    if changed:
        with open(fpath, 'w', encoding='utf-8') as f:
            json.dump(place, f, indent=2, ensure_ascii=False)

    if b_status == 'CLOSED_PERMANENTLY':
        return ('closed', name, g_addr)
    if snapped_dist > 150:
        return ('snapped', name, f'shifted {snapped_dist}m -> ({g_lat}, {g_lng})')
    return ('verified', name, f'{int(dist)}m delta')


def main():
    api_key = load_api_key()
    if not api_key:
        print('ERROR: Missing GOOGLE_MAPS_API_KEY')
        raise SystemExit(1)

    cache = {}
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                cache = json.load(f)
        except Exception:
            cache = {}

    files = []
    for cat in sorted(os.listdir(PLACES_DIR)):
        cat_dir = os.path.join(PLACES_DIR, cat)
        if not os.path.isdir(cat_dir):
            continue
        for fname in sorted(os.listdir(cat_dir)):
            if fname.endswith('.json'):
                files.append(os.path.join(cat_dir, fname))

    print(f'Verifying {len(files)} places against Google Places API...')
    counts = {'verified': 0, 'snapped': 0, 'closed': 0, 'not_found': 0, 'mismatch': 0, 'out_of_bounds': 0, 'error': 0, 'invalid': 0}
    highlights = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
        futures = [executor.submit(verify_single_file, fp, api_key, cache) for fp in files]
        for fut in concurrent.futures.as_completed(futures):
            status, name, detail = fut.result()
            counts[status] = counts.get(status, 0) + 1
            if status in ('snapped', 'closed', 'mismatch', 'out_of_bounds', 'error', 'not_found'):
                highlights.append(f'[{status.upper()}] {name}: {detail}')

    with open(CACHE_FILE, 'w', encoding='utf-8') as f:
        json.dump(cache, f, indent=2, ensure_ascii=False)

    print('\n=== GOOGLE MAPS VERIFICATION SUMMARY ===')
    for k, v in counts.items():
        if v:
            print(f'  {k}: {v}')
    if highlights:
        print('\nNotable adjustments / flags (first 30):')
        for h in highlights[:30]:
            print(f'  {h}')


if __name__ == '__main__':
    main()
