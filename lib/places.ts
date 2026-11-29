import fs from 'fs';
import path from 'path';
import { Place, PlaceCategory } from './types';

// Statically bundled fallback for zero-failure reliability in serverless/webpack
import fallbackPlaces from '../data/places_mumbai.json';

const PLACES_DIR = path.join(process.cwd(), 'data', 'places');
const SINGLE_FILE = path.join(process.cwd(), 'data', 'places_mumbai.json');

/**
 * Loads all places across modular category files in data/places/<category>/*.json
 * With multi-layer fallback to single JSON and statically bundled JSON.
 */
export function getAllPlaces(): Place[] {
  try {
    // 1. Try reading master single JSON file on disk (primary source of truth)
    if (fs.existsSync(SINGLE_FILE)) {
      const content = fs.readFileSync(SINGLE_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }

    // 2. Fallback to modular category directories
    if (fs.existsSync(PLACES_DIR)) {
      const categories = fs.readdirSync(PLACES_DIR);
      let allPlaces: Place[] = [];
      for (const cat of categories) {
        const catPath = path.join(PLACES_DIR, cat);
        if (fs.statSync(catPath).isDirectory()) {
          const files = fs.readdirSync(catPath).filter((f) => f.endsWith('.json'));
          for (const file of files) {
            const filePath = path.join(catPath, file);
            try {
              const content = fs.readFileSync(filePath, 'utf-8');
              const parsed: Place = JSON.parse(content);
              if (parsed && parsed.id) {
                allPlaces.push(parsed);
              }
            } catch (err) {
              console.error(`Error parsing ${filePath}:`, err);
            }
          }
        }
      }
      if (allPlaces.length > 0) {
        return allPlaces;
      }
    }
  } catch (error) {
    console.error('Error loading places from disk:', error);
  }

  // 3. Guaranteed fallback: statically bundled JSON
  return (fallbackPlaces as Place[]) || [];
}

/**
 * Finds a single place by ID or slug
 */
export function getPlaceById(id: string): Place | undefined {
  const places = getAllPlaces();
  return places.find((p) => p.id === id || p.slug === id);
}

/**
 * Filters places by category
 */
export function getPlacesByCategory(category: PlaceCategory): Place[] {
  const places = getAllPlaces();
  if (category === 'all') return places;
  return places.filter((p) => p.category === category);
}

/**
 * Regenerates the combined places_mumbai.json for backward compatibility or exports
 */
export function syncCombinedPlacesJson(): void {
  try {
    const places = getAllPlaces();
    if (places.length > 0) {
      fs.writeFileSync(SINGLE_FILE, JSON.stringify(places, null, 2), 'utf-8');
    }
  } catch (error) {
    console.error('Error syncing combined places json:', error);
  }
}

