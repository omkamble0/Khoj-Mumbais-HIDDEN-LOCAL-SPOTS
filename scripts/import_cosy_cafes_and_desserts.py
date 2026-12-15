#!/usr/bin/env python3
"""
KHOJ MUMBAI: Curated Cosy Cafes + Bakeries & Desserts Importer
==============================================================
Fetches verified coordinates, Place IDs, addresses, and official googleMapsUri
links from Google Places API (New) for cosy reading/date cafes and iconic
Mumbai bakeries, gelato shops, and dessert parlours.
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
ENV_FILE = os.path.join(BASE_DIR, '.env.local')

CAFE_PHOTO = 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1000&auto=format&fit=crop&q=80'
DESSERT_PHOTO = 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=1000&auto=format&fit=crop&q=80'

SPOTS = [
    # --- DESSERTS & BAKERIES ---
    {
        'query': 'Le15 Patisserie Colaba Mumbai',
        'id': 'mumbai-le15-patisserie-colaba',
        'slug': 'le15-patisserie-colaba',
        'name': 'Le15 Patisserie & Cafe',
        'short_name': 'Le15 Colaba',
        'category': 'desserts',
        'subcategory': 'French Macaron & Hot Chocolate Parlour',
        'spot_tier': 'iconic',
        'neighborhood': 'Colaba',
        'best_time': 'Afternoon macaron & Belgian hot chocolate date (3:30 PM – 7:00 PM)',
        'desc': 'Pastel French patisserie tucked in Colaba famous for Belgian dark chocolate macarons, choux pastries, and warm cosy corners.',
        'tags': ['date-spot', 'solo-friendly', 'patisserie', 'colaba', 'desserts', 'cosy'],
        'budget': 'moderate',
        'cost': '₹500–900 for two',
    },
    {
        'query': 'Theobroma Colaba Causeway Mumbai',
        'id': 'mumbai-theobroma-colaba-causeway',
        'slug': 'theobroma-colaba-causeway',
        'name': 'Theobroma (Colaba OG Flagship)',
        'short_name': 'Theobroma Colaba',
        'category': 'desserts',
        'subcategory': '2004 Original Overload Brownie & Bakery',
        'spot_tier': 'iconic',
        'neighborhood': 'Colaba Causeway',
        'best_time': 'Morning croissants or late-night brownie cravings',
        'desc': 'The original 2004 Colaba patisserie that sparked Mumbai’s brownie obsession—still cosy for quick sweet stops and warm tea.',
        'tags': ['friends-hangout', 'solo-friendly', 'brownies', 'colaba', 'bakery'],
        'budget': 'pocket_friendly',
        'cost': '₹300–600 for two',
    },
    {
        'query': 'Yazdani Bakery Fort Mumbai',
        'id': 'mumbai-yazdani-bakery-fort',
        'slug': 'yazdani-bakery-fort',
        'name': 'Yazdani Restaurant & Bakery',
        'short_name': 'Yazdani Bakery',
        'category': 'desserts',
        'subcategory': '1953 Wood-Fired Irani Bakery & Brun Maska',
        'spot_tier': 'iconic',
        'neighborhood': 'Fort',
        'best_time': 'Early morning (7:30 AM – 10:30 AM) for hot oven-fresh brun maska & apple pie',
        'desc': 'Hidden down a quiet Fort alley since 1953 with wood-fired ovens, vintage family portraits, and soul-warming ginger biscuits & bun maska.',
        'tags': ['solo-friendly', 'heritage-bakery', 'fort', 'peaceful', 'chai'],
        'budget': 'pocket_friendly',
        'cost': '₹100–250 for two',
    },
    {
        'query': 'Kyani & Co Marine Lines Mumbai',
        'id': 'mumbai-kyani-and-co-marine-lines',
        'slug': 'kyani-and-co-marine-lines',
        'name': 'Kyani & Co.',
        'short_name': 'Kyani & Co.',
        'category': 'desserts',
        'subcategory': '1904 Century-Old Irani Bakery & Mawa Cake',
        'spot_tier': 'iconic',
        'neighborhood': 'Dhobi Talao, Marine Lines',
        'best_time': 'Morning mawa cake or 4:30 PM Irani chai before Marine Drive sunset',
        'desc': 'Operating since 1904 with glass-topped wooden tables and high ceilings, Kyani is legendary for mawa cake, wine biscuits, and timeless Bombay charm.',
        'tags': ['solo-friendly', 'friends-hangout', '1904-heritage', 'marine-lines', 'bakery'],
        'budget': 'pocket_friendly',
        'cost': '₹150–300 for two',
    },
    {
        'query': 'Parsi Dairy Farm Princess Street Marine Lines Mumbai',
        'id': 'mumbai-parsi-dairy-farm-marine-lines',
        'slug': 'parsi-dairy-farm-marine-lines',
        'name': 'Parsi Dairy Farm',
        'short_name': 'Parsi Dairy Farm',
        'category': 'desserts',
        'subcategory': '1916 Heritage Malai Kulfi, Sutarfeni & Lassi',
        'spot_tier': 'iconic',
        'neighborhood': 'Princess Street, Marine Lines',
        'best_time': 'Afternoon cooling malai kulfi or evening sweet stop',
        'desc': 'A century-old 1916 Mumbai institution beloved for creamy malai kulfi, kesar lassi, and classic Parsi dairy mithai.',
        'tags': ['friends-hangout', 'solo-friendly', 'kulfi', '1916-heritage', 'marine-lines'],
        'budget': 'pocket_friendly',
        'cost': '₹150–350 for two',
    },
    {
        'query': 'Taj Ice Cream Bhendi Bazaar Mumbai',
        'id': 'mumbai-taj-ice-cream-bhendi-bazaar',
        'slug': 'taj-ice-cream-bhendi-bazaar',
        'name': 'Taj Ice Cream (1887 Sancha)',
        'short_name': 'Taj Ice Cream',
        'category': 'desserts',
        'subcategory': '1887 Hand-Churned Wooden-Barrel Sancha Ice Cream',
        'spot_tier': 'hidden_gem',
        'neighborhood': 'Bhendi Bazaar',
        'best_time': 'Late evening dessert run (8:30 PM – 12:00 AM)',
        'desc': 'Hand-churned since 1887 in wooden ice-and-salt barrels—sitaphal, mango, and chickoo scoops with pure old-Bombay soul.',
        'tags': ['friends-hangout', 'hidden-gem', 'late-night', 'ice-cream', '1887-heritage'],
        'budget': 'pocket_friendly',
        'cost': '₹150–300 for two',
    },
    {
        'query': 'Bono Boutique Ice Cream Bandra West Mumbai',
        'id': 'mumbai-bono-boutique-ice-cream-bandra',
        'slug': 'bono-boutique-ice-cream-bandra',
        'name': 'Bono Boutique Ice Cream',
        'short_name': 'Bono Ice Cream',
        'category': 'desserts',
        'subcategory': 'Small-Batch Artisanal Gelato & Sorbet Bar',
        'spot_tier': 'underrated',
        'neighborhood': 'Pali Hill / Bandra West',
        'best_time': 'Late evening dessert strolls (8:00 PM – 11:30 PM)',
        'desc': 'Cult Bandra ice cream parlour famous for sea-salt caramel, blueberry cheesecake, and bold artisanal flavours.',
        'tags': ['date-spot', 'late-night', 'ice-cream', 'bandra', 'cosy'],
        'budget': 'moderate',
        'cost': '₹400–700 for two',
    },
    {
        'query': 'La Folie Du Chocolat Kala Ghoda Fort Mumbai',
        'id': 'mumbai-la-folie-kala-ghoda',
        'slug': 'la-folie-chocolate-kala-ghoda',
        'name': 'La Folie Real Craft Chocolate',
        'short_name': 'La Folie',
        'category': 'desserts',
        'subcategory': 'Bean-to-Bar Chocolate & Patisserie Tasting Room',
        'spot_tier': 'underrated',
        'neighborhood': 'Kala Ghoda, Fort',
        'best_time': 'Quiet afternoon hot chocolate & single-origin dessert tasting',
        'desc': 'Intimate European-style chocolate salon crafting small-batch single-origin bars, entremets, and rich hot chocolate.',
        'tags': ['date-spot', 'solo-friendly', 'chocolate', 'kala-ghoda', 'cosy', 'ac-sanctuary'],
        'budget': 'moderate',
        'cost': '₹600–1,100 for two',
    },
    {
        'query': 'Mag St. Bread Co. Colaba Mumbai',
        'id': 'mumbai-mag-st-bread-colaba',
        'slug': 'mag-st-bread-co-colaba',
        'name': 'Mag St. Bread Co. (Colaba)',
        'short_name': 'Mag St. Colaba',
        'category': 'desserts',
        'subcategory': 'Artisanal Sourdough, Cruffins & Babka Bakery',
        'spot_tier': 'underrated',
        'neighborhood': 'Colaba',
        'best_time': 'Morning coffee & warm cinnamon babka (8:30 AM – 11:30 AM)',
        'desc': 'Warm neighbourhood craft bakery known across Mumbai for flaky laminated cruffins, sourdough loaves, and chocolate babka.',
        'tags': ['date-spot', 'solo-friendly', 'bakery', 'colaba', 'cosy'],
        'budget': 'moderate',
        'cost': '₹500–900 for two',
    },
    {
        'query': 'Bombay Sweet Shop Byculla Mumbai',
        'id': 'mumbai-bombay-sweet-shop-byculla',
        'slug': 'bombay-sweet-shop-byculla',
        'name': 'Bombay Sweet Shop',
        'short_name': 'Bombay Sweet Shop',
        'category': 'desserts',
        'subcategory': 'Retro-Modern Indian Mithai & Dessert Factory',
        'spot_tier': 'underrated',
        'neighborhood': 'Byculla East',
        'best_time': 'Afternoon mithai tasting & cold coffee inside the heritage mill compound',
        'desc': 'Playful heritage-mill sweet shop reinventing Indian mithai with dark-chocolate barfi, filter-coffee fudge, and chai-time treats.',
        'tags': ['friends-hangout', 'date-spot', 'mithai', 'byculla', 'desserts'],
        'budget': 'moderate',
        'cost': '₹400–800 for two',
    },
    {
        'query': 'Gaylord Bake Shop Churchgate Mumbai',
        'id': 'mumbai-gaylord-bake-shop-churchgate',
        'slug': 'gaylord-bake-shop-churchgate',
        'name': 'Gaylord Bake Shop',
        'short_name': 'Gaylord Bakery',
        'category': 'desserts',
        'subcategory': '1956 Colonial-Era Cream Rolls, Pastries & Breads',
        'spot_tier': 'iconic',
        'neighborhood': 'Churchgate',
        'best_time': 'Evening tea-time stop right outside Churchgate station',
        'desc': 'Beloved since 1956 for crisp cream rolls, lemon tarts, and old-school South Bombay bakery warmth.',
        'tags': ['solo-friendly', 'friends-hangout', 'churchgate', '1956-heritage', 'bakery'],
        'budget': 'pocket_friendly',
        'cost': '₹200–450 for two',
    },
    {
        'query': 'Poetry by Love & Cheesecake Bandra West Mumbai',
        'id': 'mumbai-poetry-love-cheesecake-bandra',
        'slug': 'poetry-by-love-and-cheesecake-bandra',
        'name': 'Poetry by Love & Cheesecake',
        'short_name': 'Poetry Bandra',
        'category': 'desserts',
        'subcategory': 'Cosy White-Wood Cheesecake & Dessert Lounge',
        'spot_tier': 'underrated',
        'neighborhood': 'Pali Hill, Bandra West',
        'best_time': 'Late evening cheesecake & coffee date (8:00 PM – 11:30 PM)',
        'desc': 'Bright, storybook-cosy Bandra dessert cafe famous for burnt Basque cheesecake, red velvet slices, and quiet corner tables.',
        'tags': ['date-spot', 'cosy', 'cheesecake', 'bandra', 'late-night', 'ac-sanctuary'],
        'budget': 'moderate',
        'cost': '₹700–1,200 for two',
    },
    {
        'query': 'American Express Bakery Byculla Mumbai',
        'id': 'mumbai-american-express-bakery-byculla',
        'slug': 'american-express-bakery-byculla',
        'name': 'American Express Bakery',
        'short_name': 'American Express Bakery',
        'category': 'desserts',
        'subcategory': '1908 Historic Bakery, Plum Cake & Puffs',
        'spot_tier': 'hidden_gem',
        'neighborhood': 'Byculla',
        'best_time': 'Morning fresh bread & walnut brownies',
        'desc': 'Running since 1908, this unassuming Byculla gem bakes classic Goan-Bombay plum cakes, puffs, and crusty loaves.',
        'tags': ['solo-friendly', '1908-heritage', 'byculla', 'bakery', 'hidden-gem'],
        'budget': 'pocket_friendly',
        'cost': '₹150–350 for two',
    },

    # --- COSY CAFES (Reading, Solo Peace, Intimate Dates) ---
    {
        'query': 'The Nutcracker Kala Ghoda Fort Mumbai',
        'id': 'mumbai-the-nutcracker-kala-ghoda',
        'slug': 'the-nutcracker-kala-ghoda',
        'name': 'The Nutcracker (Kala Ghoda)',
        'short_name': 'The Nutcracker',
        'category': 'cafes',
        'subcategory': 'Cosy Sunlit Lane Breakfast & Coffee Corner',
        'spot_tier': 'iconic',
        'neighborhood': 'Kala Ghoda, Fort',
        'best_time': 'Quiet weekday breakfast or rainy-afternoon coffee & pancakes',
        'desc': 'Intimate, warm-lit corner cafe in Kala Ghoda with wooden tables, comfort pancakes, and peaceful solo-friendly mornings.',
        'tags': ['date-spot', 'solo-friendly', 'cosy', 'kala-ghoda', 'coffee', 'ac-sanctuary'],
        'budget': 'moderate',
        'cost': '₹800–1,300 for two',
    },
    {
        'query': 'Mockingbird Cafe Bar Churchgate Mumbai',
        'id': 'mumbai-mockingbird-cafe-bar-churchgate',
        'slug': 'mockingbird-cafe-bar-churchgate',
        'name': 'Mockingbird Cafe Bar',
        'short_name': 'Mockingbird Cafe',
        'category': 'cafes',
        'subcategory': 'Book-Lined Literary Cafe & Quiet Reading Corner',
        'spot_tier': 'underrated',
        'neighborhood': 'Churchgate',
        'best_time': 'Afternoon reading & coffee away from Churchgate station rush',
        'desc': 'Floor-to-ceiling bookshelves, warm lamp lighting, and literary menu classics create a cosy reading-room hideout near Marine Drive.',
        'tags': ['solo-friendly', 'date-spot', 'cosy', 'books', 'churchgate', 'ac-sanctuary'],
        'budget': 'moderate',
        'cost': '₹900–1,500 for two',
    },
    {
        'query': 'Bombay Coffee House Bandra West Mumbai',
        'id': 'mumbai-bombay-coffee-house-bandra',
        'slug': 'bombay-coffee-house-bandra-west',
        'name': 'Bombay Coffee House',
        'short_name': 'Bombay Coffee House',
        'category': 'cafes',
        'subcategory': 'Vintage European-Style Corner Coffee House',
        'spot_tier': 'underrated',
        'neighborhood': 'Pali Hill / Waterfield Rd, Bandra West',
        'best_time': 'Morning pour-over or relaxed evening coffee date',
        'desc': 'Checkered tiles, exposed brick, and sunlit windows give this Bandra coffee house a timeless, cosy European cafe feel.',
        'tags': ['date-spot', 'solo-friendly', 'cosy', 'bandra', 'coffee', 'wifi'],
        'budget': 'moderate',
        'cost': '₹700–1,100 for two',
    },
    {
        'query': 'Suzette Creperie and Cafe Bandra West Mumbai',
        'id': 'mumbai-suzette-creperie-bandra',
        'slug': 'suzette-creperie-bandra-west',
        'name': 'Suzette Creperie & Cafe',
        'short_name': 'Suzette Bandra',
        'category': 'cafes',
        'subcategory': 'Intimate French Creperie & Organic Coffee Nook',
        'spot_tier': 'iconic',
        'neighborhood': 'Pali Naka, Bandra West',
        'best_time': 'Late afternoon Nutella crepes & espresso in the cozy lane',
        'desc': 'Quaint French-run Bandra corner serving authentic buckwheat galettes, organic coffee, and warm intimate seating.',
        'tags': ['date-spot', 'cosy', 'french-cafe', 'bandra', 'solo-friendly'],
        'budget': 'moderate',
        'cost': '₹900–1,400 for two',
    },
    {
        'query': 'Araku Coffee Colaba Mumbai',
        'id': 'mumbai-araku-coffee-colaba',
        'slug': 'araku-coffee-colaba',
        'name': 'Araku Coffee (Colaba)',
        'short_name': 'Araku Coffee',
        'category': 'cafes',
        'subcategory': 'Serene Architectural Specialty Coffee Sanctuary',
        'spot_tier': 'underrated',
        'neighborhood': 'Colaba',
        'best_time': 'Quiet morning or mid-afternoon single-origin pour-over',
        'desc': 'Warm teakwood, sculpted lighting, and zero-rush ambience make Araku one of South Mumbai’s calmest, cosiest specialty coffee spaces.',
        'tags': ['solo-friendly', 'date-spot', 'cosy', 'peaceful', 'colaba', 'ac-sanctuary'],
        'budget': 'moderate',
        'cost': '₹700–1,200 for two',
    },
    {
        'query': 'Koinonia Coffee Roasters Bandra West Mumbai',
        'id': 'mumbai-koinonia-coffee-bandra',
        'slug': 'koinonia-coffee-roasters-bandra',
        'name': 'Koinonia Coffee Roasters',
        'short_name': 'Koinonia Roasters',
        'category': 'cafes',
        'subcategory': 'Tucked-Away Courtyard Specialty Roastery',
        'spot_tier': 'hidden_gem',
        'neighborhood': 'Chuim Village, Khar / Bandra',
        'best_time': 'Morning cold brew & quiet laptop/book time',
        'desc': 'Tucked inside peaceful Chuim Village lanes, Koinonia offers warm wooden benches, craft roasts, and genuine neighbourhood calm.',
        'tags': ['solo-friendly', 'peaceful', 'cosy', 'hidden-gem', 'bandra', 'wifi'],
        'budget': 'pocket_friendly',
        'cost': '₹350–650 for two',
    },
    {
        'query': 'Chantilly The Cafe Bandra West Mumbai',
        'id': 'mumbai-chantilly-cafe-bandra',
        'slug': 'chantilly-the-cafe-bandra',
        'name': 'Chantilly - The Cafe',
        'short_name': 'Chantilly Cafe',
        'category': 'cafes',
        'subcategory': 'Tiny Cozy Hot Chocolate & Cheesecake Hideout',
        'spot_tier': 'hidden_gem',
        'neighborhood': 'Pali Hill, Bandra West',
        'best_time': 'Evening hot chocolate & whipped-cream tiramisu date',
        'desc': 'An ultra-intimate, cozy little Bandra cafe famous for thick European hot chocolate, tiramisu, and unhurried quiet vibes.',
        'tags': ['date-spot', 'cosy', 'hot-chocolate', 'bandra', 'solo-friendly'],
        'budget': 'moderate',
        'cost': '₹600–1,000 for two',
    },
    {
        'query': 'The Village Shop Bandra West Mumbai',
        'id': 'mumbai-the-village-shop-bandra',
        'slug': 'the-village-shop-bandra-west',
        'name': 'The Village Shop',
        'short_name': 'The Village Shop',
        'category': 'cafes',
        'subcategory': 'Leafy Bandra Bungalow Porch & Slow Cafe',
        'spot_tier': 'hidden_gem',
        'neighborhood': 'Chimbai / Bandra West',
        'best_time': 'Unhurried morning coffee & sourdough in the shaded porch',
        'desc': 'Hidden inside a quiet Bandra bungalow compound with greenery, organic brews, and calm daytime energy.',
        'tags': ['solo-friendly', 'peaceful', 'cosy', 'bandra', 'greenery'],
        'budget': 'moderate',
        'cost': '₹700–1,200 for two',
    },
]


def load_api_key():
    if os.path.exists(ENV_FILE):
        with open(ENV_FILE, 'r', encoding='utf-8') as f:
            for line in f:
                if line.strip().startswith('GOOGLE_MAPS_API_KEY='):
                    return line.strip().split('=', 1)[1].strip().strip('"').strip("'")
    return os.environ.get('GOOGLE_MAPS_API_KEY')


def haversine_meters(lat1, lon1, lat2, lon2):
    R = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def load_existing():
    existing = []
    for cat in os.listdir(PLACES_DIR):
        cdir = os.path.join(PLACES_DIR, cat)
        if not os.path.isdir(cdir):
            continue
        for fn in os.listdir(cdir):
            if fn.endswith('.json'):
                try:
                    existing.append(json.load(open(os.path.join(cdir, fn), encoding='utf-8')))
                except Exception:
                    pass
    return existing


def search_google(query, api_key):
    req = urllib.request.Request(
        'https://places.googleapis.com/v1/places:searchText',
        data=json.dumps({
            'textQuery': query,
            'maxResultCount': 1,
            'locationBias': {
                'circle': {
                    'center': {'latitude': 19.01, 'longitude': 72.83},
                    'radius': 35000.0,
                }
            },
        }).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': api_key,
            'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.businessStatus',
        },
        method='POST',
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        arr = data.get('places', [])
        return arr[0] if arr else None


def search_nominatim(query, target_name):
    url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({
        'q': query,
        'format': 'jsonv2',
        'limit': 1,
        'viewbox': '72.75,19.45,73.15,18.85',
        'bounded': 1,
    })
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'KhojMumbaiDiscovery/1.0 (local-research)'},
    )
    time.sleep(1.1)
    with urllib.request.urlopen(req, timeout=10) as resp:
        arr = json.loads(resp.read().decode('utf-8'))
        if not arr:
            return None
        item = arr[0]
        # Verify returned display_name/name shares at least 1 meaningful word with target_name
        t_words = set(re.findall(r'[a-z0-9]{3,}', target_name.lower()))
        r_words = set(re.findall(r'[a-z0-9]{3,}', (item.get('display_name') or '').lower()))
        if not (t_words & r_words):
            return None
        return item


def main():
    api_key = load_api_key()
    existing = load_existing()
    seen_ids = {p.get('id') for p in existing}
    seen_gids = {p.get('gmaps_place_id') for p in existing if p.get('gmaps_place_id')}

    added_cafes = 0
    added_desserts = 0
    google_quota_exhausted = False

    for s in SPOTS:
        if s['id'] in seen_ids:
            print(f"[SKIP - ID] {s['name']}")
            continue

        gp = None
        osm_hit = None
        if api_key and not google_quota_exhausted:
            try:
                gp = search_google(s['query'], api_key)
            except urllib.error.HTTPError as e:
                if e.code == 429:
                    google_quota_exhausted = True
                else:
                    print(f"[ERR Google] {s['name']}: {e}")
            except Exception as e:
                print(f"[ERR Google] {s['name']}: {e}")

        if not gp:
            try:
                osm_hit = search_nominatim(s['query'], s['name'])
            except Exception as e:
                print(f"[ERR Nominatim] {s['name']}: {e}")
                continue

        if gp:
            if not gp.get('location') or gp.get('businessStatus') == 'CLOSED_PERMANENTLY':
                print(f"[SKIP - Closed/NoLoc] {s['name']}")
                continue
            gid = gp.get('id')
            if gid and gid in seen_gids:
                print(f"[SKIP - GID Exists] {s['name']}")
                continue
            lat = round(float(gp['location']['latitude']), 6)
            lng = round(float(gp['location']['longitude']), 6)
        elif osm_hit:
            gid = None
            lat = round(float(osm_hit['lat']), 6)
            lng = round(float(osm_hit['lon']), 6)
        else:
            print(f"[SKIP - NotFound] {s['name']}")
            continue
        if not (18.20 <= lat <= 20.10 and 72.60 <= lng <= 73.40):
            print(f"[SKIP - Bounds] {s['name']}")
            continue

        # Proximity dedup
        s_words = set(re.findall(r'[a-z0-9]{3,}', s['name'].lower()))
        dup = False
        for ex in existing:
            if haversine_meters(lat, lng, ex['latitude'], ex['longitude']) < 110:
                ex_words = set(re.findall(r'[a-z0-9]{3,}', (ex.get('name') or '').lower()))
                if len(s_words & ex_words) >= 2:
                    dup = True
                    print(f"[SKIP - NearDup] {s['name']} ~= {ex['name']}")
                    break
        if dup:
            continue

        cat = s['category']
        out_dir = os.path.join(PLACES_DIR, cat)
        os.makedirs(out_dir, exist_ok=True)
        rec = {
            'id': s['id'],
            'slug': s['slug'],
            'name': s['name'],
            'short_name': s['short_name'],
            'category': cat,
            'subcategory': s['subcategory'],
            'spot_tier': s['spot_tier'],
            'city': 'Mumbai',
            'neighborhood': s['neighborhood'],
            'latitude': lat,
            'longitude': lng,
            'access_type': 'commercial',
            'safety_level': 'high',
            'safety_notes': 'Verified cosy Mumbai spot; safe for solo visitors and dates.',
            'hiddenness_score': 0.72 if s['spot_tier'] == 'hidden_gem' else 0.62,
            'vibe_score': 0.94,
            'safety_score': 0.98,
            'accessibility_score': 0.93,
            'crowd_level': 2,
            'best_time_to_visit': s['best_time'],
            'description': s['desc'],
            'vibe_tags': s['tags'],
            'photo_url': DESSERT_PHOTO if cat == 'desserts' else CAFE_PHOTO,
            'source': 'curated_cosy_vibes',
            'budget_tier': s['budget'],
            'approx_cost': s['cost'],
            'price_level': 1 if s['budget'] == 'pocket_friendly' else 2,
        }
        if gp:
            rec['gmaps_verified'] = True
            rec['gmaps_place_id'] = gid
            rec['gmaps_address'] = gp.get('formattedAddress', '')
            rec['source_url'] = gp.get('googleMapsUri', '')
        elif osm_hit:
            rec['osm_id'] = osm_hit.get('osm_id')
            rec['osm_type'] = osm_hit.get('osm_type', 'node')
            rec['source_url'] = f"https://www.openstreetmap.org/{osm_hit.get('osm_type','node')}/{osm_hit.get('osm_id')}"
        if 'ac-sanctuary' in s['tags'] or 'wifi' in s['tags']:
            rec['amenities'] = {}
            if 'ac-sanctuary' in s['tags']:
                rec['amenities']['heavy_ac'] = True
            if 'wifi' in s['tags']:
                rec['amenities']['free_wifi'] = True

        json.dump(rec, open(os.path.join(out_dir, f"{s['slug']}.json"), 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
        existing.append(rec)
        seen_ids.add(rec['id'])
        if gid:
            seen_gids.add(gid)

        if cat == 'desserts':
            added_desserts += 1
        else:
            added_cafes += 1
        print(f"[ADDED {cat}] {s['name']} -> ({lat}, {lng})")
        time.sleep(0.08)

    print(f'\nDONE: Added {added_desserts} desserts & {added_cafes} cosy cafes.')


if __name__ == '__main__':
    main()
