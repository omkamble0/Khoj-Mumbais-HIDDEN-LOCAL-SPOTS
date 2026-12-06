#!/usr/bin/env python3
"""
KHOJ MUMBAI: Apply Verified Place Updates from Gemini JSON Batches
==================================================================
Takes a JSON file (an array of verified place objects returned by Gemini)
and updates matching places in data/places/<category>/*.json:
  - Updates latitude & longitude when verified_lat / verified_lng are provided
  - Stores verified_google_maps_url as source_url (if valid https:// URL)
  - Flags CLOSED places for review without deleting files blindly

Usage:
  python scripts/apply_verified_places.py path/to/verified_batch.json
  python scripts/sync_places.py
"""

import json
import os
import sys

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACES_DIR = os.path.join(BASE_DIR, 'data', 'places')


def index_modular_files():
    index = {}
    for cat in os.listdir(PLACES_DIR):
        cat_dir = os.path.join(PLACES_DIR, cat)
        if not os.path.isdir(cat_dir):
            continue
        for fname in os.listdir(cat_dir):
            if fname.endswith('.json'):
                fpath = os.path.join(cat_dir, fname)
                try:
                    with open(fpath, 'r', encoding='utf-8') as f:
                        data = json.load(f)
                    if data.get('id'):
                        index[data['id']] = fpath
                except Exception:
                    pass
    return index


def main():
    if len(sys.argv) < 2 or sys.argv[1] in ('-h', '--help'):
        print(__doc__.strip())
        sys.exit(0)

    input_path = os.path.abspath(sys.argv[1])
    if not os.path.exists(input_path):
        print(f'ERROR: Input file not found: {input_path}')
        sys.exit(1)

    with open(input_path, 'r', encoding='utf-8') as f:
        updates = json.load(f)

    if not isinstance(updates, list):
        print('ERROR: Input JSON must be an array of verified place objects.')
        sys.exit(1)

    file_index = index_modular_files()
    updated_count = 0
    closed_flagged = []
    missing_ids = []

    for item in updates:
        pid = item.get('id')
        if not pid or pid not in file_index:
            missing_ids.append(pid)
            continue

        fpath = file_index[pid]
        with open(fpath, 'r', encoding='utf-8') as f:
            place = json.load(f)

        status = str(item.get('status', 'OPEN')).upper()
        if status == 'CLOSED':
            closed_flagged.append(f"{pid} ({place.get('name')})")
            place['verification_status'] = 'closed_reported'

        vlat = item.get('verified_lat')
        vlng = item.get('verified_lng')
        if isinstance(vlat, (int, float)) and isinstance(vlng, (int, float)):
            if 18.20 <= vlat <= 20.10 and 72.60 <= vlng <= 73.40:
                place['latitude'] = round(float(vlat), 6)
                place['longitude'] = round(float(vlng), 6)

        vurl = item.get('verified_google_maps_url')
        if isinstance(vurl, str) and vurl.startswith('https://'):
            place['source_url'] = vurl

        place['gmaps_verified'] = True

        with open(fpath, 'w', encoding='utf-8') as f:
            json.dump(place, f, indent=2, ensure_ascii=False)
        updated_count += 1

    print(f'Updated {updated_count} place files.')
    if closed_flagged:
        print('Flagged CLOSED places (review before removing):')
        for c in closed_flagged:
            print(f'  - {c}')
    if missing_ids:
        print(f'Skipped {len(missing_ids)} unknown IDs.')
    print('Run `python scripts/sync_places.py` to rebuild data/places_mumbai.json.')


if __name__ == '__main__':
    main()
