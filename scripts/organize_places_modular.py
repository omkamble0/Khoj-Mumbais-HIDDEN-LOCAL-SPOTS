#!/usr/bin/env python3
"""
KHOJ Modular Places Organizer
=============================
Re-architects the places dataset into clean, dedicated category folders.
Each place is stored as an individual, self-contained JSON file under:
  data/places/<category>/<slug>.json

This allows effortless adding, editing, scaling, and removing of spots
without risk of merge conflicts or monolithic file corruption.
"""

import os
import json
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_FILE = os.path.join(BASE_DIR, 'data', 'places_mumbai.json')
TARGET_DIR = os.path.join(BASE_DIR, 'data', 'places')

# Keywords that classify a spot into nature_trails
NATURE_TRAIL_KEYWORDS = [
    'nature park', 'nature trail', 'boardwalk', 'mangrove', 'butterfly',
    'ecological park', 'bamboo walk', 'bamboo grove', 'bird sanctuary',
    'stream trail', 'forest stream', 'botanical glade', 'wetland', 'wildlife'
]

# Explicit slugs/IDs that belong to nature_trails
NATURE_TRAIL_SLUGS = {
    'maharashtra-nature-park-urban-forest',
    'soonabai-godrej-marine-ecology-park-mangroves',
    'dmonte-park-nature-sanctuary-bamboo-walk',
    'ovalekar-wadi-butterfly-farm-ghodbunder',
    'bhavans-nature-butterfly-glade-andheri',
    'urban-haat-terraced-forest-gardens-belapur',
    'vikhroli-hillside-botanical-smarak-udyan',
    'gaurav-valley-forest-rockery-mira-road',
    'shilonda-nature-trail-rainforest-stream',
    'yeoor-bamboo-trail-natural-spring-hike',
    'gaimukh-mangrove-boardwalk-thane-creek',
    'karnala-bird-sanctuary-rainforest-trail',
    'parsik-mountain-bamboo-grove-stream-trail',
    'airoli-mangrove-boardwalk-coastal-marine-biodiversity-centre',
    'vikhroli-mangrove-boardwalk-eastern-express-wetlands',
    'kopri-creek-mangrove-boardwalk-wetland-trail',
    'versova-mangrove-boardwalk-creek-pier',
    'dahisar-river-forest-stream-trail',
    'gorai-manori-coastal-cliff-pine-trail',
    'kalyan-durgadi-creek-mangrove-edge-walk',
    'alibaug-kihim-silent-coconut-trails',
    'kihim-coastal-woods-bird-sanctuary',
    'tungareshwar-stream-trail-waterfall-basin',
    'tulsi-lake-rainforest-ridge-restricted-trail',
    'kanheri-upper-hill-caves-monsoon-stream-trail',
}

def clean_slug(slug_str: str) -> str:
    cleaned = re.sub(r'[^a-zA-Z0-9_-]', '-', slug_str.lower())
    cleaned = re.sub(r'-+', '-', cleaned).strip('-')
    return cleaned or 'place'

def main():
    print("[1/4] Loading master dataset from:", SOURCE_FILE)
    with open(SOURCE_FILE, 'r', encoding='utf-8') as f:
        places = json.load(f)

    total_count = len(places)
    print(f"      Total places loaded: {total_count}")

    os.makedirs(TARGET_DIR, exist_ok=True)

    # Clean existing category folders inside data/places if present
    # (keeps everything tidy)
    category_counts = {}
    updated_places = []

    print("[2/4] Categorizing and splitting places into dedicated category directories...")

    for place in places:
        current_cat = place.get('category', 'walks')
        slug = place.get('slug') or clean_slug(place.get('name', 'place'))
        name_lower = (place.get('name') or '').lower()
        sub_lower = (place.get('subcategory') or '').lower()
        tags_str = ' '.join(place.get('vibe_tags', [])).lower()

        # Check if this belongs in nature_trails
        is_nature_trail = False
        if slug in NATURE_TRAIL_SLUGS:
            is_nature_trail = True
        elif current_cat in ['gardens', 'walks', 'treks']:
            for kw in NATURE_TRAIL_KEYWORDS:
                if kw in name_lower or kw in sub_lower or kw in tags_str:
                    is_nature_trail = True
                    break

        # Exceptions: keep iconic botanical gardens in 'gardens'
        if is_nature_trail and ('hanging gardens' in name_lower or 'horniman circle' in name_lower or 'sagar upvan' in name_lower):
            is_nature_trail = False

        if is_nature_trail:
            assigned_cat = 'nature_trails'
        else:
            assigned_cat = current_cat

        place['category'] = assigned_cat
        updated_places.append(place)

        # Ensure category folder exists: data/places/<category>/
        cat_dir = os.path.join(TARGET_DIR, assigned_cat)
        os.makedirs(cat_dir, exist_ok=True)

        # File name based on clean slug
        filename = f"{clean_slug(slug)}.json"
        file_path = os.path.join(cat_dir, filename)

        with open(file_path, 'w', encoding='utf-8') as out_f:
            json.dump(place, out_f, indent=2, ensure_ascii=False)

        category_counts[assigned_cat] = category_counts.get(assigned_cat, 0) + 1

    print("[3/4] Modular breakdown written to data/places/:")
    for cat in sorted(category_counts.keys()):
        print(f"      📁 data/places/{cat:<16} : {category_counts[cat]:>3} places")

    total_written = sum(category_counts.values())
    print(f"      Total places written: {total_written} / {total_count}")

    # Re-sync unified data/places_mumbai.json with updated categories
    print("[4/4] Synchronizing updated data/places_mumbai.json...")
    with open(SOURCE_FILE, 'w', encoding='utf-8') as f:
        json.dump(updated_places, f, indent=2, ensure_ascii=False)

    print("✅ All places organized successfully into individual category files!")

if __name__ == '__main__':
    main()
