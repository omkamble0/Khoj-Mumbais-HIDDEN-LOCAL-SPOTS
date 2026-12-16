#!/usr/bin/env python3
"""
KHOJ MUMBAI: Place-to-Link Match Verification Engine
=====================================================
Verifies that every place in data/places/<category>/*.json:
  1. Has a unique, valid gmaps_place_id and OPERATIONAL status.
  2. Actually matches the Google Maps listing its link opens
     (meaningful non-stopword name token overlap or >= 0.65 similarity).
  3. Has coordinates within 100m of Google's exact location.
  4. Has google_maps_url == source_url == Google's official googleMapsUri (cid=).

Usage:
  python scripts/verify_place_link_integrity.py            # Audit using Google cache
  python scripts/verify_place_link_integrity.py --fix      # Sync URIs & remove true mismatches
  python scripts/verify_place_link_integrity.py --live     # Re-verify uncached/stale via Place Details API
"""

import argparse
import json
import math
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from difflib import SequenceMatcher

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACES_DIR = os.path.join(BASE_DIR, 'data', 'places')
ENV_FILE = os.path.join(BASE_DIR, '.env.local')
GMAPS_CACHE_FILE = os.path.join(BASE_DIR, 'data', 'google_maps_cache.json')
NEARBY_CACHE_FILE = os.path.join(BASE_DIR, 'data', 'google_nearby_cache.json')

STOPWORDS = {
    'the', 'and', 'for', 'with', 'bar', 'restaurant', 'cafe', 'café', 'coffee',
    'bakery', 'garden', 'park', 'hotel', 'mumbai', 'bandra', 'colaba', 'dadar',
    'andheri', 'powai', 'thane', 'vashi', 'khar', 'juhu', 'worli', 'malad',
    'chembur', 'borivali', 'fort', 'house', 'club', 'lounge', 'pub', 'kitchen',
    'store', 'shop', 'center', 'centre', 'road', 'lane', 'india', 'nook',
    'dive', 'haven', 'resto', 'beer', 'hall', 'room', 'permit', 'coastal',
    'suburban', 'heritage', '1920s', '1930s', '1940s', '1950s', '1960s',
    'vintage', 'art', 'gallery', 'book', 'books', 'library', 'point', 'forts',
    'hill', 'hills', 'lake', 'beach', 'walk', 'trail', 'mall', 'plaza',
    'west', 'east', 'north', 'south', 'new', 'old', 'shri', 'shree',
}

# Verified landmark/rebrand aliases where Google's official listing name differs
VERIFIED_ALIASES = {
    ('The Bayview Nautical Lounge at Marine Plaza', 'The Bay View'),
    ('Colaba Causeway Arcades', 'Colaba Market'),
    ('Null Bazaar Copper Utensil Galli', 'Tamba Kata Market'),
    ('Viviana Mall', 'Lake Shore Mall - Thane'),
    ('Cavel Heritage Hamlet', 'Church of Our Lady of Health'),
    ('Bandra Fort', 'Lands End Garden'),
}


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
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def sig_tokens(text):
    return {w for w in re.findall(r'[a-z0-9]{2,}', (text or '').lower()) if w not in STOPWORDS}


def is_name_match(place_name, google_name):
    if (place_name, google_name) in VERIFIED_ALIASES:
        return True
    s1, s2 = sig_tokens(place_name), sig_tokens(google_name)
    ratio = SequenceMatcher(None, (place_name or '').lower(), (google_name or '').lower()).ratio()
    if ratio >= 0.65:
        return True
    if s1 and s2 and len(s1 & s2) >= 1:
        return True
    if not s1 or not s2:
        return ratio >= 0.45
    return False


def load_google_index():
    by_gid = {}
    if os.path.exists(GMAPS_CACHE_FILE):
        with open(GMAPS_CACHE_FILE, 'r', encoding='utf-8') as f:
            for v in json.load(f).values():
                if isinstance(v, dict) and v.get('id'):
                    by_gid[v['id']] = v
    if os.path.exists(NEARBY_CACHE_FILE):
        with open(NEARBY_CACHE_FILE, 'r', encoding='utf-8') as f:
            for lst in json.load(f).values():
                if isinstance(lst, list):
                    for v in lst:
                        if isinstance(v, dict) and v.get('id'):
                            by_gid[v['id']] = v
    return by_gid


def fetch_place_details(gid, api_key):
    url = f'https://places.googleapis.com/v1/places/{urllib.parse.quote(gid)}'
    req = urllib.request.Request(
        url,
        headers={
            'X-Goog-Api-Key': api_key,
            'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,googleMapsUri,businessStatus',
        },
        method='GET',
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        time.sleep(0.15)
        return json.loads(resp.read().decode('utf-8'))


def main():
    parser = argparse.ArgumentParser(description='Verify every place matches its Google Maps link')
    parser.add_argument('--fix', action='store_true', help='Sync URIs/coords and remove true link mismatches')
    parser.add_argument('--live', action='store_true', help='Fetch Place Details from API when missing from cache')
    args = parser.parse_args()

    by_gid = load_google_index()
    api_key = load_api_key() if args.live else None

    files = []
    for cat in sorted(os.listdir(PLACES_DIR)):
        cat_dir = os.path.join(PLACES_DIR, cat)
        if os.path.isdir(cat_dir):
            for fname in sorted(os.listdir(cat_dir)):
                if fname.endswith('.json'):
                    files.append(os.path.join(cat_dir, fname))

    gid_seen = defaultdict(list)
    issues = {'missing_gid': [], 'missing_cache': [], 'closed': [], 'name_mismatch': [], 'coord_drift': [], 'uri_mismatch': [], 'dup_gid': []}
    fixed_uri = 0
    removed_mismatch = 0

    for fpath in files:
        with open(fpath, 'r', encoding='utf-8') as f:
            p = json.load(f)

        gid = p.get('gmaps_place_id')
        name = p.get('name', '')
        if not gid:
            issues['missing_gid'].append((fpath, name))
            continue

        gid_seen[gid].append((fpath, name))
        gp = by_gid.get(gid)
        if not gp and args.live and api_key:
            try:
                gp = fetch_place_details(gid, api_key)
                by_gid[gid] = gp
            except urllib.error.HTTPError as e:
                print(f'HTTP {e.code} fetching {gid} ({name})')
                if e.code == 429:
                    break
        if not gp:
            issues['missing_cache'].append((fpath, name, gid))
            continue

        if gp.get('businessStatus', 'OPERATIONAL') != 'OPERATIONAL':
            issues['closed'].append((fpath, name, gp.get('businessStatus')))
            if args.fix:
                os.remove(fpath)
                removed_mismatch += 1
            continue

        gname = (gp.get('displayName') or {}).get('text', '')
        if not is_name_match(name, gname):
            issues['name_mismatch'].append((fpath, p.get('category'), name, gname, p.get('google_maps_url')))
            if args.fix:
                os.remove(fpath)
                removed_mismatch += 1
            continue

        gloc = gp.get('location') or {}
        changed = False
        if gloc.get('latitude') is not None:
            dist = haversine_meters(p['latitude'], p['longitude'], gloc['latitude'], gloc['longitude'])
            if dist > 100:
                issues['coord_drift'].append((fpath, name, int(dist)))
                if args.fix:
                    p['latitude'] = round(float(gloc['latitude']), 6)
                    p['longitude'] = round(float(gloc['longitude']), 6)
                    changed = True

        guri = gp.get('googleMapsUri', '')
        if guri and (p.get('google_maps_url') != guri or p.get('source_url') != guri):
            issues['uri_mismatch'].append((fpath, name))
            if args.fix:
                p['google_maps_url'] = guri
                p['source_url'] = guri
                changed = True
                fixed_uri += 1

        if changed and args.fix:
            with open(fpath, 'w', encoding='utf-8') as wf:
                json.dump(p, wf, indent=2, ensure_ascii=False)

    for gid, lst in gid_seen.items():
        if len(lst) > 1:
            issues['dup_gid'].append((gid, [x[1] for x in lst]))

    print('=== PLACE-TO-LINK INTEGRITY REPORT ===')
    print(f'  Total files checked: {len(files)}')
    for k, v in issues.items():
        print(f'  {k}: {len(v)}')
    if issues['name_mismatch']:
        print('\nName-to-Link Mismatches:')
        for _, cat, pn, gn, url in issues['name_mismatch']:
            print(f'  [{cat}] {pn}  ===>  {gn}')
    if args.fix:
        print(f'\nApplied fixes: synced {fixed_uri} URIs, removed {removed_mismatch} mismatched/closed files.')


if __name__ == '__main__':
    main()
