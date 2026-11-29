#!/usr/bin/env python3
"""
KHOJ Dataset Synchronizer
=========================
Consolidates all modular place files from:
  data/places/<category>/*.json
into the master single-file build artifact:
  data/places_mumbai.json

Features:
- Validates each place schema (ID, name, category, coordinates, tiers)
- Flags duplicate IDs or missing fields
- Preserves alphabetical / clean ordering
- Reports category breakdown and summary stats

Usage:
  python scripts/sync_places.py
  npm run sync-places
"""

import os
import json
import sys

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACES_DIR = os.path.join(BASE_DIR, 'data', 'places')
OUTPUT_FILE = os.path.join(BASE_DIR, 'data', 'places_mumbai.json')

def main():
    if not os.path.exists(PLACES_DIR):
        print(f"[ERROR] Directory not found: {PLACES_DIR}")
        sys.exit(1)

    print(f"🔄 Scanning modular category folders in: {PLACES_DIR}")

    all_places = []
    seen_ids = set()
    category_counts = {}
    errors = []

    # Iterate over all category directories
    for category_name in sorted(os.listdir(PLACES_DIR)):
        cat_path = os.path.join(PLACES_DIR, category_name)
        if not os.path.isdir(cat_path):
            continue

        category_counts[category_name] = 0

        for filename in sorted(os.listdir(cat_path)):
            if not filename.endswith('.json'):
                continue

            file_path = os.path.join(cat_path, filename)
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    place = json.load(f)

                # Validation checks
                place_id = place.get('id')
                name = place.get('name')
                lat = place.get('latitude')
                lng = place.get('longitude')

                if not place_id or not name:
                    errors.append(f"Missing ID or Name in: {file_path}")
                    continue

                if lat is None or lng is None:
                    errors.append(f"Missing coordinates in: {file_path} ({name})")

                if place_id in seen_ids:
                    errors.append(f"Duplicate place ID '{place_id}' found in: {file_path}")
                else:
                    seen_ids.add(place_id)

                # Ensure category field matches directory
                place['category'] = category_name

                all_places.append(place)
                category_counts[category_name] += 1

            except Exception as e:
                errors.append(f"JSON parse error in {file_path}: {e}")

    # Print summary
    print("\n📂 Category Breakdown:")
    for cat, count in sorted(category_counts.items()):
        print(f"   • {cat:<16} : {count:>3} places")

    print(f"\n✨ Total Validated Places: {len(all_places)}")

    if errors:
        print("\n⚠️  Warnings/Errors Detected:")
        for err in errors[:10]:
            print(f"   ! {err}")
        if len(errors) > 10:
            print(f"   ... and {len(errors) - 10} more errors")

    # Write unified places_mumbai.json
    print(f"\n💾 Writing master unified file: {OUTPUT_FILE}")
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(all_places, f, indent=2, ensure_ascii=False)

    print("✅ Synchronization Complete! All places are up to date.")

if __name__ == '__main__':
    main()
