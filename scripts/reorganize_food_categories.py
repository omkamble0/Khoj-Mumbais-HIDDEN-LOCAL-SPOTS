import os
import json
import glob

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CAFES_DIR = os.path.join(BASE_DIR, 'data', 'places', 'cafes')
CHAINS_DIR = os.path.join(BASE_DIR, 'data', 'places', 'fast_food_chains')
LOCAL_FF_DIR = os.path.join(BASE_DIR, 'data', 'places', 'local_fast_food')

LOCAL_FF_FILENAMES = {
    'amar-juice-centre-late-night-student-adda.json',
    'bachelorrs-1930s-marine-drive-seaside-nook.json',
    'kalyan-bhel-chowpatty-student-coffee-nook.json',
    'shivaji-park-juice-centre-student-adda.json',
    'aaswad-upahar-masala-chai-dadar.json',
    'aram-milk-bar-heritage-vada-pav-cst.json',
    'babu-vada-pav-chai-nook-vile-parle.json',
    'dattatray-refreshments-1930s-breakfast-girgaon.json',
    'dps-fast-food-ruia-college-matunga.json',
    'gupta-sandwiches-cold-coffee-stall-matunga.json',
    'keventers-heritage-milkshake-churchgate.json',
    'mama-kane-uphar-griha-1910-dadar.json',
    'prakash-shakahari-upahaar-dadar-west.json',
    'raju-sandwich-hr-college-churchgate.json',
    'right-place-softies-grilled-toast-breach-candy.json',
    'siddhivinayak-juice-bar-bedekar-college-thane.json',
    'anand-stall-mithibai-college-vile-parle.json',
}

def move_local_ff():
    cafe_files = glob.glob(os.path.join(CAFES_DIR, '*.json'))
    moved = 0
    for filepath in cafe_files:
        filename = os.path.basename(filepath)
        if filename in LOCAL_FF_FILENAMES:
            with open(filepath, 'r', encoding='utf-8') as f:
                data = json.load(f)
            data['category'] = 'local_fast_food'
            target_path = os.path.join(LOCAL_FF_DIR, filename)
            with open(target_path, 'w', encoding='utf-8') as out_f:
                json.dump(data, out_f, indent=2, ensure_ascii=False)
            os.remove(filepath)
            moved += 1
            print(f"Moved to local_fast_food: {filename}")

    # Also verify all files in local_fast_food have category = 'local_fast_food'
    for ff in glob.glob(os.path.join(LOCAL_FF_DIR, '*.json')):
        with open(ff, 'r', encoding='utf-8') as f:
            d = json.load(f)
        if d.get('category') != 'local_fast_food':
            d['category'] = 'local_fast_food'
            with open(ff, 'w', encoding='utf-8') as f:
                json.dump(d, f, indent=2, ensure_ascii=False)

    print(f"\nTotal moved to local_fast_food: {moved}")
    print(f"Current local_fast_food count: {len(glob.glob(os.path.join(LOCAL_FF_DIR, '*.json')))}")
    print(f"Current fast_food_chains count: {len(glob.glob(os.path.join(CHAINS_DIR, '*.json')))}")
    print(f"Current cafes count: {len(glob.glob(os.path.join(CAFES_DIR, '*.json')))}")

if __name__ == '__main__':
    move_local_ff()
