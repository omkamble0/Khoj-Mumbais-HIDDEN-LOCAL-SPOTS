#!/usr/bin/env python3
"""
KHOJ MUMBAI: Google Places API-First Scalable Ingestion Engine
==============================================================
Discovers and ingests 100% real, OPERATIONAL places in batches of 20 per API call
using Google Places API (New) `places:searchNearby`.

Every ingested place comes directly from Google Maps with:
  - Verified `gmaps_place_id`
  - Exact Google `latitude` / `longitude`
  - Official working `googleMapsUri` (`source_url` + `google_maps_url`)
  - Real `rating`, `userRatingCount`, and `formattedAddress`
  - Automatic vibe/hiddenness/budget scoring and strict anti-junk filtering
"""

import argparse
import json
import math
import os
import re
import time
import urllib.error
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACES_DIR = os.path.join(BASE_DIR, 'data', 'places')
ENV_FILE = os.path.join(BASE_DIR, '.env.local')
CACHE_FILE = os.path.join(BASE_DIR, 'data', 'google_nearby_cache.json')

FIELD_MASK = (
    'places.id,places.displayName,places.formattedAddress,places.location,'
    'places.googleMapsUri,places.businessStatus,places.rating,places.userRatingCount,'
    'places.priceLevel,places.types,places.primaryType,places.editorialSummary'
)

HUBS = [
    {'name': 'Colaba & Fort', 'city': 'Mumbai', 'lat': 18.9255, 'lng': 72.8315, 'radius': 2200.0},
    {'name': 'Marine Lines & Girgaon', 'city': 'Mumbai', 'lat': 18.9480, 'lng': 72.8255, 'radius': 2000.0},
    {'name': 'Lower Parel & Worli', 'city': 'Mumbai', 'lat': 18.9990, 'lng': 72.8260, 'radius': 2500.0},
    {'name': 'Dadar & Matunga', 'city': 'Mumbai', 'lat': 19.0265, 'lng': 72.8495, 'radius': 2500.0},
    {'name': 'Bandra West & Pali Hill', 'city': 'Mumbai', 'lat': 19.0607, 'lng': 72.8325, 'radius': 2200.0},
    {'name': 'Khar & Santacruz West', 'city': 'Mumbai', 'lat': 19.0760, 'lng': 72.8350, 'radius': 2200.0},
    {'name': 'Bandra Kurla Complex', 'city': 'Mumbai', 'lat': 19.0660, 'lng': 72.8645, 'radius': 2200.0},
    {'name': 'Juhu & Versova', 'city': 'Mumbai', 'lat': 19.1150, 'lng': 72.8215, 'radius': 2800.0},
    {'name': 'Andheri West & Lokhandwala', 'city': 'Mumbai', 'lat': 19.1365, 'lng': 72.8290, 'radius': 2800.0},
    {'name': 'Powai & Chandivali', 'city': 'Mumbai', 'lat': 19.1190, 'lng': 72.9055, 'radius': 2800.0},
    {'name': 'Chembur', 'city': 'Mumbai', 'lat': 19.0522, 'lng': 72.8995, 'radius': 2500.0},
    {'name': 'Mulund & Ghatkopar', 'city': 'Mumbai', 'lat': 19.1350, 'lng': 72.9280, 'radius': 3500.0},
    {'name': 'Borivali & Kandivali', 'city': 'Mumbai', 'lat': 19.2288, 'lng': 72.8540, 'radius': 3500.0},
    {'name': 'Thane West', 'city': 'Thane', 'lat': 19.2183, 'lng': 72.9781, 'radius': 3500.0},
    {'name': 'Vashi & Palm Beach', 'city': 'Navi Mumbai', 'lat': 19.0760, 'lng': 72.9985, 'radius': 3200.0},
    {'name': 'Kharghar & Belapur', 'city': 'Navi Mumbai', 'lat': 19.0350, 'lng': 73.0580, 'radius': 3500.0},
]

BATCH_SPECS = {
    'cafes_desserts': [
        {'category': 'cafes', 'includedTypes': ['cafe', 'coffee_shop'], 'min_rating': 4.1, 'min_reviews': 30},
        {'category': 'desserts', 'includedTypes': ['bakery', 'ice_cream_shop', 'dessert_shop'], 'min_rating': 4.1, 'min_reviews': 30},
    ],
    'food_bars': [
        {'category': 'bars', 'includedTypes': ['bar', 'pub'], 'min_rating': 4.0, 'min_reviews': 35},
        {'category': 'local_fast_food', 'includedTypes': ['fast_food_restaurant', 'sandwich_shop'], 'min_rating': 4.0, 'min_reviews': 35},
    ],
    'explore_culture': [
        {'category': 'books', 'includedTypes': ['book_store'], 'min_rating': 4.0, 'min_reviews': 15},
        {'category': 'gardens', 'includedTypes': ['park', 'botanical_garden'], 'min_rating': 4.0, 'min_reviews': 25},
        {'category': 'culture', 'includedTypes': ['art_gallery', 'museum'], 'min_rating': 4.0, 'min_reviews': 15},
    ],
}

JUNK_NAME_RE = re.compile(
    r'\b(co-?op|housing|society|apartment|residency|chambers|clinic|hospital|dental|pharma|'
    r'medical|diagnostics|pathology|atm|bank|school|college|academy|classes|tuition|coaching|'
    r'salon|spa|gym|fitness|motors|garage|petrol|pump|supermarket|kirana|general store|'
    r'hardware|jewellers|opticians|tailor|laundry|xerox|courier|real estate|developers|'
    r'private limited|pvt ltd|enterprises|traders|office|pg|hostel|stationery|stationary|'
    r'book depot|wedding card|printing|art & craft|craft centre|mall|plaza)\b',
    re.IGNORECASE,
)

EXCLUDED_PRIMARY_TYPES = {
    'store', 'toy_store', 'manufacturer', 'hindu_temple', 'church', 'mosque',
    'association_or_organization', 'pet_care', 'athletic_field', 'grocery_store',
    'service', 'educational_institution', 'school', 'university', 'hospital',
    'shopping_mall', 'convenience_store', 'department_store', 'supermarket',
}

FAST_FOOD_CHAINS_RE = re.compile(
    r'\b(mcdonald|kfc|burger king|domino|pizza hut|subway|taco bell|wendy|popeyes|'
    r'wow!?\s*momo|starbucks|costa coffee|tim hortons|barista|cafe coffee day|ccd|'
    r'baskin robbins|dunkin|krispy kreme|haldiram|bikanervala)\b',
    re.IGNORECASE,
)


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


def slugify(text):
    s = re.sub(r'[^a-z0-9]+', '-', (text or '').lower()).strip('-')
    return s[:72] or 'place'


def name_tokens(name):
    return set(re.findall(r'[a-z0-9]{3,}', (name or '').lower()))


def load_existing_index():
    gids = set()
    ids = set()
    slugs = set()
    coords = []
    for cat in os.listdir(PLACES_DIR):
        cat_dir = os.path.join(PLACES_DIR, cat)
        if not os.path.isdir(cat_dir):
            continue
        for fname in os.listdir(cat_dir):
            if not fname.endswith('.json'):
                continue
            fpath = os.path.join(cat_dir, fname)
            with open(fpath, 'r', encoding='utf-8') as f:
                p = json.load(f)
            if p.get('gmaps_place_id'):
                gids.add(p['gmaps_place_id'])
            if p.get('id'):
                ids.add(p['id'])
            if p.get('slug'):
                slugs.add(p['slug'])
            if p.get('latitude') is not None and p.get('longitude') is not None:
                coords.append((p['latitude'], p['longitude'], name_tokens(p.get('name', ''))))
    return gids, ids, slugs, coords


def search_nearby(lat, lng, radius, included_types, api_key):
    payload = {
        'includedTypes': included_types,
        'maxResultCount': 20,
        'rankPreference': 'POPULARITY',
        'locationRestriction': {
            'circle': {
                'center': {'latitude': lat, 'longitude': lng},
                'radius': radius,
            }
        },
    }
    req = urllib.request.Request(
        'https://places.googleapis.com/v1/places:searchNearby',
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': api_key,
            'X-Goog-FieldMask': FIELD_MASK,
        },
        method='POST',
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        time.sleep(0.2)
        return json.loads(resp.read().decode('utf-8')).get('places', [])


def map_budget(price_level, category):
    mapping = {
        'PRICE_LEVEL_FREE': ('free', 'Free entry', 0),
        'PRICE_LEVEL_INEXPENSIVE': ('budget', '₹200–500 for two', 1),
        'PRICE_LEVEL_MODERATE': ('moderate', '₹500–1,000 for two', 2),
        'PRICE_LEVEL_EXPENSIVE': ('splurge', '₹1,000–2,000 for two', 3),
        'PRICE_LEVEL_VERY_EXPENSIVE': ('splurge', '₹2,000+ for two', 4),
    }
    if price_level in mapping:
        return mapping[price_level]
    if category in ('gardens', 'books'):
        return ('free', 'Free / Low spend', 0)
    return ('moderate', '₹400–900 for two', 2)


def compute_scores(rating, reviews):
    # Sweet spot for hidden gems: high rating with moderate review count
    if reviews < 150:
        hidden = 0.88
        tier = 'hidden_gem'
        crowd = 1
    elif reviews < 800:
        hidden = 0.78
        tier = 'local_favorite'
        crowd = 2
    else:
        hidden = 0.62
        tier = 'iconic'
        crowd = 3
    vibe = round(min(0.97, max(0.75, (rating - 3.5) * 0.25 + 0.72)), 2)
    return hidden, vibe, tier, crowd


def build_place_record(gp, category, hub):
    name = (gp.get('displayName') or {}).get('text', '').strip()
    lat = round(float(gp['location']['latitude']), 6)
    lng = round(float(gp['location']['longitude']), 6)
    gid = gp['id']
    g_uri = gp.get('googleMapsUri', '')
    addr = gp.get('formattedAddress', '')
    rating = float(gp.get('rating') or 4.2)
    reviews = int(gp.get('userRatingCount') or 0)
    summary = ((gp.get('editorialSummary') or {}).get('text') or '').strip()

    budget_tier, approx_cost, price_level = map_budget(gp.get('priceLevel'), category)
    hidden, vibe, tier, crowd = compute_scores(rating, reviews)

    city_slug = slugify(hub['city'])
    base_slug = slugify(f'{name}-{hub["name"].split("&")[0].strip()}')
    place_id = f'{city_slug}-{slugify(name)}-{gid[-6:].lower()}'

    desc = summary or f'Verified {category.replace("_", " ")} spot in {hub["name"]}, rated {rating:.1f}★ across {reviews:,} Google Maps reviews.'
    best_time = (
        'Morning to early evening (8:00 AM - 7:00 PM)'
        if category in ('cafes', 'books', 'gardens', 'culture')
        else 'Evening & late-night hangout (6:00 PM - 11:30 PM)'
    )

    return {
        'id': place_id,
        'slug': base_slug,
        'name': name,
        'short_name': name,
        'category': category,
        'subcategory': (gp.get('primaryType') or category).replace('_', ' ').title(),
        'spot_tier': tier,
        'city': hub['city'],
        'neighborhood': hub['name'],
        'latitude': lat,
        'longitude': lng,
        'access_type': 'public' if category in ('gardens', 'culture') else 'commercial',
        'safety_level': 'high',
        'safety_notes': f'Verified operational on Google Maps ({rating:.1f}★, {reviews:,} reviews).',
        'hiddenness_score': hidden,
        'vibe_score': vibe,
        'safety_score': 0.92,
        'accessibility_score': 0.88,
        'crowd_level': crowd,
        'best_time_to_visit': best_time,
        'description': desc,
        'vibe_tags': [category, slugify(hub['name'].split('&')[0]), 'google-verified'],
        'photo_url': '',
        'source': 'google_places_nearby',
        'budget_tier': budget_tier,
        'approx_cost': approx_cost,
        'price_level': price_level,
        'gmaps_verified': True,
        'gmaps_place_id': gid,
        'gmaps_address': addr,
        'gmaps_rating': rating,
        'gmaps_reviews': reviews,
        'source_url': g_uri,
        'google_maps_url': g_uri,
    }


def main():
    parser = argparse.ArgumentParser(description='Google Places API-first batch ingestion')
    parser.add_argument('--batch', default='cafes_desserts', choices=list(BATCH_SPECS.keys()) + ['all'])
    parser.add_argument('--max-calls', type=int, default=32, help='Max uncached API calls per run')
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()

    api_key = load_api_key()
    if not api_key:
        print('ERROR: Missing GOOGLE_MAPS_API_KEY in .env.local')
        raise SystemExit(1)

    cache = {}
    if os.path.exists(CACHE_FILE):
        with open(CACHE_FILE, 'r', encoding='utf-8') as f:
            cache = json.load(f)

    gids, ids, slugs, coords = load_existing_index()
    batches = list(BATCH_SPECS.keys()) if args.batch == 'all' else [args.batch]

    api_calls = 0
    added = 0
    skipped = {'dup_gid': 0, 'dup_prox': 0, 'junk': 0, 'low_quality': 0, 'closed': 0, 'chain': 0, 'bounds': 0}

    for batch_name in batches:
        for spec in BATCH_SPECS[batch_name]:
            category = spec['category']
            os.makedirs(os.path.join(PLACES_DIR, category), exist_ok=True)
            for hub in HUBS:
                cache_key = f'{hub["name"]}|{",".join(spec["includedTypes"])}|{int(hub["radius"])}'
                if cache_key in cache:
                    places = cache[cache_key]
                else:
                    if api_calls >= args.max_calls:
                        print(f'Reached --max-calls={args.max_calls}; stopping cleanly.')
                        break
                    try:
                        places = search_nearby(hub['lat'], hub['lng'], hub['radius'], spec['includedTypes'], api_key)
                        cache[cache_key] = places
                        api_calls += 1
                    except urllib.error.HTTPError as e:
                        body = e.read().decode('utf-8', errors='ignore')
                        print(f'HTTP {e.code} on {hub["name"]} ({category}): {body[:200]}')
                        if e.code == 429:
                            print('Quota/rate limit reached; saving cache and stopping cleanly.')
                            with open(CACHE_FILE, 'w', encoding='utf-8') as cf:
                                json.dump(cache, cf, indent=2, ensure_ascii=False)
                            raise SystemExit(0)
                        continue

                for gp in places:
                    gid = gp.get('id')
                    if not gid or gid in gids:
                        skipped['dup_gid'] += 1
                        continue
                    if gp.get('businessStatus', 'OPERATIONAL') != 'OPERATIONAL':
                        skipped['closed'] += 1
                        continue
                    loc = gp.get('location') or {}
                    lat, lng = loc.get('latitude'), loc.get('longitude')
                    if lat is None or lng is None or not (18.20 <= lat <= 20.10 and 72.60 <= lng <= 73.40):
                        skipped['bounds'] += 1
                        continue
                    name = (gp.get('displayName') or {}).get('text', '').strip()
                    if not name or not gp.get('googleMapsUri'):
                        continue
                    if (gp.get('primaryType') or '').lower() in EXCLUDED_PRIMARY_TYPES:
                        skipped['junk'] += 1
                        continue
                    if JUNK_NAME_RE.search(name):
                        skipped['junk'] += 1
                        continue
                    if category in ('cafes', 'local_fast_food', 'desserts') and FAST_FOOD_CHAINS_RE.search(name):
                        skipped['chain'] += 1
                        continue
                    rating = float(gp.get('rating') or 0)
                    reviews = int(gp.get('userRatingCount') or 0)
                    if rating < spec['min_rating'] or reviews < spec['min_reviews']:
                        skipped['low_quality'] += 1
                        continue

                    toks = name_tokens(name)
                    if any(haversine_meters(lat, lng, elat, elng) < 120 and len(toks & etoks) >= 1 for elat, elng, etoks in coords):
                        skipped['dup_prox'] += 1
                        continue

                    record = build_place_record(gp, category, hub)
                    while record['slug'] in slugs:
                        record['slug'] = f'{record["slug"]}-{gid[-4:].lower()}'
                    while record['id'] in ids:
                        record['id'] = f'{record["id"]}-g'

                    if not args.dry_run:
                        out_path = os.path.join(PLACES_DIR, category, f'{record["slug"]}.json')
                        with open(out_path, 'w', encoding='utf-8') as out_f:
                            json.dump(record, out_f, indent=2, ensure_ascii=False)

                    gids.add(gid)
                    ids.add(record['id'])
                    slugs.add(record['slug'])
                    coords.append((lat, lng, toks))
                    added += 1

    with open(CACHE_FILE, 'w', encoding='utf-8') as cf:
        json.dump(cache, cf, indent=2, ensure_ascii=False)

    print(f'=== GOOGLE PLACES INGESTION SUMMARY (batch={args.batch}, dry_run={args.dry_run}) ===')
    print(f'  API calls used: {api_calls}')
    print(f'  New verified places added: {added}')
    print(f'  Skipped: {skipped}')


if __name__ == '__main__':
    main()
