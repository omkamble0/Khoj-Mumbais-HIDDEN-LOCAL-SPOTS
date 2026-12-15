#!/usr/bin/env python3
"""
KHOJ MUMBAI: OpenStreetMap Overpass Vibe-Filtered Ingestion (2,000+ Target)
===========================================================================
Fetches real, verified named POIs across Mumbai Metropolitan Region (MMR)
from OpenStreetMap Overpass API in focused category batches, deduplicates
against existing curated spots, filters out generic fast-food chains & noise,
and writes clean modular files to data/places/<category>/<slug>.json.
"""

import json
import math
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACES_DIR = os.path.join(BASE_DIR, 'data', 'places')
OSM_CACHE_FILE = os.path.join(BASE_DIR, 'data', 'osm_cache.json')

# Bounding box covering Greater Mumbai, Navi Mumbai, Thane, Vasai-Virar, Kalyan, Panvel, Alibaug
BBOX = '18.60,72.75,19.48,73.22'

OVERPASS_ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://lz4.overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
]

EXCLUDED_NAME_KEYWORDS = [
    'mcdonald', 'burger king', 'kfc', 'subway', 'domino', 'pizza hut',
    'tibbs', 'jumbo king', 'jumboking', 'taco bell', 'hospital', 'clinic',
    'medical', 'pharmacy', 'atm', 'bank', 'petrol', 'fuel', 'parking',
    'toilet', 'wc', 'police', 'school', 'college', 'coaching', 'tuition',
    'xerox', 'salon', 'spa', 'gym', 'dentist', 'diagnostic', 'pathology',
    'mobile store', 'electronics', 'hardware', 'chemist', 'optician',
]

CATEGORY_PHOTOS = {
    'cafes': 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1000&auto=format&fit=crop&q=80',
    'bars': 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=1000&auto=format&fit=crop&q=80',
    'gardens': 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=1000&auto=format&fit=crop&q=80',
    'nature_trails': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1000&auto=format&fit=crop&q=80',
    'waterfront': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1000&auto=format&fit=crop&q=80',
    'viewpoints': 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1000&auto=format&fit=crop&q=80',
    'forts': 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=1000&auto=format&fit=crop&q=80',
    'heritage': 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?w=1000&auto=format&fit=crop&q=80',
    'culture': 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=1000&auto=format&fit=crop&q=80',
    'books': 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=1000&auto=format&fit=crop&q=80',
    'bazaars': 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1000&auto=format&fit=crop&q=80',
    'spiritual': 'https://images.unsplash.com/photo-1548013146-72479768bada?w=1000&auto=format&fit=crop&q=80',
}

QUERY_GROUPS = [
    ('cafes', f'[out:json][timeout:45];(nwr["amenity"="cafe"]["name"]({BBOX});nwr["shop"~"coffee|tea"]["name"]({BBOX}););out center tags;'),
    ('bars', f'[out:json][timeout:45];(nwr["amenity"~"bar|pub"]["name"]({BBOX});nwr["craft"="brewery"]["name"]({BBOX}););out center tags;'),
    ('gardens', f'[out:json][timeout:45];(nwr["leisure"~"park|garden"]["name"]({BBOX}););out center tags;'),
    ('nature_trails', f'[out:json][timeout:45];(nwr["leisure"="nature_reserve"]["name"]({BBOX});nwr["boundary"="national_park"]["name"]({BBOX});nwr["natural"="wood"]["name"]({BBOX}););out center tags;'),
    ('waterfront', f'[out:json][timeout:45];(nwr["natural"="beach"]["name"]({BBOX});nwr["waterway"="waterfall"]["name"]({BBOX});nwr["leisure"="marina"]["name"]({BBOX});nwr["man_made"="pier"]["name"]({BBOX}););out center tags;'),
    ('viewpoints', f'[out:json][timeout:45];(nwr["tourism"="viewpoint"]["name"]({BBOX});nwr["natural"="peak"]["name"]({BBOX}););out center tags;'),
    ('forts', f'[out:json][timeout:45];(nwr["historic"="fort"]["name"]({BBOX}););out center tags;'),
    ('heritage', f'[out:json][timeout:45];(nwr["historic"~"monument|memorial|heritage|ruins"]["name"]({BBOX}););out center tags;'),
    ('culture', f'[out:json][timeout:45];(nwr["tourism"~"museum|gallery"]["name"]({BBOX});nwr["amenity"="arts_centre"]["name"]({BBOX}););out center tags;'),
    ('books', f'[out:json][timeout:45];(nwr["shop"="books"]["name"]({BBOX});nwr["amenity"="library"]["name"]({BBOX}););out center tags;'),
    ('bazaars', f'[out:json][timeout:45];(nwr["amenity"="marketplace"]["name"]({BBOX}););out center tags;'),
]


def haversine_meters(lat1, lon1, lat2, lon2):
    R = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def slugify(text):
    s = re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')
    return s[:65] or 'spot'


def query_overpass(query_str):
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            req = urllib.request.Request(
                endpoint,
                data=urllib.parse.urlencode({'data': query_str}).encode('utf-8'),
                headers={'User-Agent': 'KhojMumbaiDiscovery/1.0 (local-research)'},
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=55) as resp:
                return json.loads(resp.read().decode('utf-8'))
        except Exception as e:
            print(f'  Mirror {endpoint} failed: {e}')
            time.sleep(1.5)
    return None


def infer_city(tags, lat, lng):
    city = tags.get('addr:city') or tags.get('addr:district') or ''
    if city:
        return city
    if lng > 72.97 and lat < 19.16:
        return 'Navi Mumbai'
    if lat > 19.17 and lng > 72.93:
        return 'Thane'
    if lat > 19.28 and lng < 72.90:
        return 'Vasai-Virar'
    if lat < 18.82:
        return 'Alibaug / MMR'
    return 'Mumbai'


def infer_metadata(category, tags):
    vibe_tags = []
    budget_tier = 'pocket_friendly'
    approx_cost = '₹200–500'
    price_level = 1
    crowd_level = 2
    hiddenness = 0.72
    best_time = 'Morning or late afternoon for a relaxed visit'

    outdoor = tags.get('outdoor_seating') == 'yes'
    wifi = tags.get('internet_access') in ('wlan', 'yes', 'free')
    ac = tags.get('air_conditioning') == 'yes'
    fee_no = tags.get('fee') == 'no'

    if category == 'cafes':
        vibe_tags = ['solo-friendly', 'coffee', 'chilling', 'date-spot']
        if wifi:
            vibe_tags.append('wifi')
        if outdoor:
            vibe_tags.append('outdoor-seating')
        best_time = 'Morning coffee or quiet afternoon hangouts'
        approx_cost = '₹300–700 for two'
    elif category == 'bars':
        vibe_tags = ['friends-hangout', 'evening-drinks', 'chilling']
        budget_tier = 'moderate'
        approx_cost = '₹900–1,600 for two'
        price_level = 2
        crowd_level = 3
        best_time = 'Evenings post 7:00 PM with friends'
    elif category in ('gardens', 'nature_trails'):
        vibe_tags = ['peaceful', 'solo-friendly', 'greenery', 'free', 'morning-walk']
        budget_tier = 'free'
        approx_cost = '₹0 Free Public Access'
        price_level = 0
        crowd_level = 2
        hiddenness = 0.76
        best_time = 'Early morning (6:30 AM – 9:00 AM) or sunset breeze'
    elif category == 'waterfront':
        vibe_tags = ['sunset', 'sea-breeze', 'date-spot', 'friends-hangout', 'free']
        budget_tier = 'free'
        approx_cost = '₹0 Free Public Waterfront'
        price_level = 0
        crowd_level = 3
        best_time = 'Golden hour sunset (5:30 PM – 7:00 PM)'
    elif category == 'viewpoints':
        vibe_tags = ['sunset', 'viewpoint', 'peaceful', 'solo-friendly', 'free']
        budget_tier = 'free'
        approx_cost = '₹0 Free Viewpoint'
        price_level = 0
        hiddenness = 0.80
        best_time = 'Sunrise or golden hour sunset'
    elif category in ('forts', 'heritage'):
        vibe_tags = ['heritage', 'history', 'solo-friendly', 'quiet-walk', 'free']
        budget_tier = 'free' if fee_no or category == 'heritage' else 'pocket_friendly'
        approx_cost = '₹0 Free / Nominal entry'
        price_level = 0
        hiddenness = 0.78
        best_time = 'Daylight mornings or golden hour'
    elif category == 'culture':
        vibe_tags = ['art-culture', 'solo-friendly', 'date-spot', 'peaceful']
        if ac:
            vibe_tags.append('ac-sanctuary')
        budget_tier = 'free' if fee_no else 'pocket_friendly'
        approx_cost = 'Free / ₹50–200 entry'
        price_level = 1
        crowd_level = 1
        best_time = 'Quiet weekday afternoons'
    elif category == 'books':
        vibe_tags = ['solo-friendly', 'peaceful', 'reading', 'quiet-corner']
        budget_tier = 'free'
        approx_cost = 'Free browsing / reading'
        price_level = 0
        crowd_level = 1
        hiddenness = 0.79
        best_time = 'Afternoon reading & browsing hours'
    elif category == 'bazaars':
        vibe_tags = ['friends-hangout', 'street-culture', 'bustling']
        budget_tier = 'pocket_friendly'
        approx_cost = '₹100–400'
        crowd_level = 4
        hiddenness = 0.55

    amenities = {}
    if ac:
        amenities['heavy_ac'] = True
    if wifi:
        amenities['free_wifi'] = True

    return vibe_tags, budget_tier, approx_cost, price_level, crowd_level, hiddenness, best_time, amenities


def load_existing():
    places = []
    for cat in os.listdir(PLACES_DIR):
        cdir = os.path.join(PLACES_DIR, cat)
        if not os.path.isdir(cdir):
            continue
        for fn in os.listdir(cdir):
            if fn.endswith('.json'):
                try:
                    places.append(json.load(open(os.path.join(cdir, fn), encoding='utf-8')))
                except Exception:
                    pass
    return places


def main():
    existing = load_existing()
    seen_ids = {p.get('id') for p in existing}
    seen_osm = {(p.get('osm_type'), str(p.get('osm_id'))) for p in existing if p.get('osm_id')}

    # Spatial index bucketed by ~0.01 deg (~1.1 km) for fast duplicate lookup
    spatial_buckets = {}
    for p in existing:
        lat, lng = p.get('latitude'), p.get('longitude')
        if lat is None or lng is None:
            continue
        key = (round(lat, 2), round(lng, 2))
        spatial_buckets.setdefault(key, []).append(p)

    print(f'Starting with {len(existing)} existing places. Target: 2,000+ total.')
    total_added = 0

    for category, query_str in QUERY_GROUPS:
        print(f'\nFetching OSM category: {category}...')
        data = query_overpass(query_str)
        if not data:
            print(f'  Skipped {category} (Overpass mirrors unavailable)')
            continue

        elems = data.get('elements', [])
        print(f'  Received {len(elems)} raw elements for {category}')
        cat_added = 0

        cat_dir = os.path.join(PLACES_DIR, category)
        os.makedirs(cat_dir, exist_ok=True)

        for el in elems:
            tags = el.get('tags') or {}
            name = (tags.get('name') or '').strip()
            if not name or len(name) < 3 or len(name) > 90:
                continue

            name_lower = name.lower()
            if any(bad in name_lower for bad in EXCLUDED_NAME_KEYWORDS):
                continue

            # Must have at least 2 ASCII letters so gibberish/punctuation-only nodes are skipped
            if len(re.findall(r'[a-zA-Z]', name)) < 3:
                continue

            lat = el.get('lat') or (el.get('center') or {}).get('lat')
            lng = el.get('lon') or (el.get('center') or {}).get('lon')
            if lat is None or lng is None:
                continue
            lat = round(float(lat), 6)
            lng = round(float(lng), 6)

            if not (18.20 <= lat <= 20.10 and 72.60 <= lng <= 73.40):
                continue

            osm_type = el.get('type', 'node')
            osm_id = el.get('id')
            if (osm_type, str(osm_id)) in seen_osm:
                continue

            # Proximity dedup against nearby bucket + neighbors
            is_dup = False
            b_lat, b_lng = round(lat, 2), round(lng, 2)
            name_words = set(re.findall(r'[a-z0-9]{3,}', name_lower))
            for dlat in (-0.01, 0, 0.01):
                for dlng in (-0.01, 0, 0.01):
                    for ex in spatial_buckets.get((round(b_lat + dlat, 2), round(b_lng + dlng, 2)), []):
                        dist = haversine_meters(lat, lng, ex['latitude'], ex['longitude'])
                        if dist < 90:
                            ex_words = set(re.findall(r'[a-z0-9]{3,}', (ex.get('name') or '').lower()))
                            if len(name_words & ex_words) >= 1 or dist < 35:
                                is_dup = True
                                break
                    if is_dup:
                        break
                if is_dup:
                    break
            if is_dup:
                continue

            neighborhood = (
                tags.get('addr:suburb')
                or tags.get('addr:neighbourhood')
                or tags.get('addr:locality')
                or ''
            )
            city = infer_city(tags, lat, lng)
            slug_base = slugify(f'{name}-{neighborhood or city}')
            place_id = f'osm-{osm_type}-{osm_id}'
            slug = f'{slug_base}-{osm_id}'
            if place_id in seen_ids:
                continue

            vibe_tags, budget_tier, approx_cost, price_level, crowd_level, hiddenness, best_time, amenities = infer_metadata(category, tags)

            if tags.get('opening_hours'):
                best_time = f"{best_time} (Hours: {tags['opening_hours'][:50]})"

            desc_parts = [f'{name} in {neighborhood or city}.']
            if tags.get('cuisine'):
                desc_parts.append(f"Known for {tags['cuisine'].replace(';', ', ')}.")
            if tags.get('description'):
                desc_parts.append(tags['description'][:160])
            else:
                desc_parts.append('Community-mapped Mumbai/MMR spot via OpenStreetMap.')

            record = {
                'id': place_id,
                'slug': slug,
                'name': name,
                'short_name': name[:28],
                'category': category,
                'subcategory': tags.get('amenity') or tags.get('leisure') or tags.get('tourism') or tags.get('historic') or category.replace('_', ' ').title(),
                'spot_tier': 'hidden_gem' if hiddenness >= 0.78 else 'underrated',
                'city': city,
                'neighborhood': neighborhood or city,
                'latitude': lat,
                'longitude': lng,
                'access_type': 'public' if budget_tier == 'free' else 'commercial',
                'safety_level': 'high',
                'safety_notes': 'OpenStreetMap community POI. Verify local timings and surroundings before late-night visits.',
                'hiddenness_score': hiddenness,
                'vibe_score': 0.82,
                'safety_score': 0.88,
                'accessibility_score': 0.85,
                'crowd_level': crowd_level,
                'best_time_to_visit': best_time,
                'description': ' '.join(desc_parts),
                'vibe_tags': vibe_tags,
                'photo_url': CATEGORY_PHOTOS.get(category, CATEGORY_PHOTOS['cafes']),
                'source': 'openstreetmap',
                'budget_tier': budget_tier,
                'approx_cost': approx_cost,
                'price_level': price_level,
                'osm_id': osm_id,
                'osm_type': osm_type,
                'source_url': f'https://www.openstreetmap.org/{osm_type}/{osm_id}',
                'verification_status': 'candidate_unverified',
            }
            if amenities:
                record['amenities'] = amenities

            out_path = os.path.join(cat_dir, f'{slug}.json')
            with open(out_path, 'w', encoding='utf-8') as f:
                json.dump(record, f, indent=2, ensure_ascii=False)

            seen_ids.add(place_id)
            seen_osm.add((osm_type, str(osm_id)))
            spatial_buckets.setdefault((b_lat, b_lng), []).append(record)
            cat_added += 1
            total_added += 1

        print(f'  Added {cat_added} unique spots in {category} (running total added: {total_added})')
        time.sleep(1.0)

    print(f'\nDONE! Added {total_added} new OpenStreetMap places. Total dataset size ~ {len(existing) + total_added}')


if __name__ == '__main__':
    main()
