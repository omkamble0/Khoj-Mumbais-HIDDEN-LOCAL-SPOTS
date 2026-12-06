import { NextRequest, NextResponse } from 'next/server';
import { Place, PlaceCategory, SpotTier, BudgetTier } from '@/lib/types';
import { calculateDistanceMeters, computeCompositeScore } from '@/lib/scoring';
import { getPlacesFromDb } from '@/lib/supabase';

const BRAND_SEARCH_ALIASES: Record<string, string[]> = {
  mcd: ['mcd', 'mcdonald', 'mcdonalds', "mcdonald's", 'mcspicy', 'big mac'],
  mcdonald: ['mcd', 'mcdonald', 'mcdonalds', "mcdonald's"],
  mcdonalds: ['mcd', 'mcdonald', 'mcdonalds', "mcdonald's"],
  bk: ['bk', 'burger king', 'burgerking', 'whopper'],
  burgerking: ['bk', 'burger king', 'burgerking', 'whopper'],
  'burger king': ['bk', 'burger king', 'burgerking', 'whopper'],
  kfc: ['kfc', 'kentucky', 'fried chicken', 'zinger'],
  subway: ['subway', 'subs'],
  dominos: ['domino', 'dominos', "domino's", 'pizza'],
  pizza: ['domino', 'dominos', "domino's", 'pizza'],
  mall: ['mall', 'malls'],
  malls: ['mall', 'malls'],
};

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const rawLat = parseFloat(searchParams.get('lat') || '19.0418');
    const rawLng = parseFloat(searchParams.get('lng') || '72.8398');
    const rawRadiusKm = parseFloat(searchParams.get('radiusKm') || '40');
    const rawMaxCrowd = parseInt(searchParams.get('maxCrowd') || '5', 10);

    const lat = Number.isFinite(rawLat) ? Math.min(90, Math.max(-90, rawLat)) : 19.0418;
    const lng = Number.isFinite(rawLng) ? Math.min(180, Math.max(-180, rawLng)) : 72.8398;
    const radiusKm = Number.isFinite(rawRadiusKm) ? Math.min(500, Math.max(0.5, rawRadiusKm)) : 40;
    const maxCrowd = Number.isFinite(rawMaxCrowd) ? Math.min(5, Math.max(1, rawMaxCrowd)) : 5;

    const category = (searchParams.get('category') || 'all') as PlaceCategory;
    const spotTier = (searchParams.get('spotTier') || 'all') as SpotTier;
    const budget = (searchParams.get('budget') || 'all') as BudgetTier;
    const query = (searchParams.get('q') || '').toLowerCase().trim().slice(0, 100);

    const places: Place[] = await getPlacesFromDb();
    if (places.length === 0) {
      return NextResponse.json({ error: 'No places found' }, { status: 404 });
    }

    const enrichedPlaces: Place[] = places.map((place) => {
      const distance = calculateDistanceMeters(lat, lng, place.latitude, place.longitude);
      const compositeScore = computeCompositeScore(place, distance);
      return {
        ...place,
        distance_meters: Math.round(distance),
        composite_score: compositeScore,
      };
    });

    const radiusMeters = radiusKm * 1000;
    const filtered = enrichedPlaces.filter((place) => {
      // Radius filter (skip distance cutoff when radiusKm >= 120 / All MMR)
      if (radiusKm < 120 && place.distance_meters !== undefined && place.distance_meters > radiusMeters) {
        return false;
      }

      // Category filter (cafes, forts, parks, viewpoints, waterfront, heritage)
      if (category !== 'all' && place.category !== category) {
        return false;
      }

      // Tier filter (hidden_gem, underrated, iconic)
      if (spotTier !== 'all' && place.spot_tier !== spotTier) {
        return false;
      }

      // Budget filter (free, pocket_friendly, moderate, splurge)
      if (budget !== 'all' && place.budget_tier !== budget) {
        return false;
      }

      // Crowd level filter
      if (place.crowd_level > maxCrowd) {
        return false;
      }

      // Text & Brand query search
      if (query) {
        const matchName = place.name.toLowerCase().includes(query);
        const matchShort = place.short_name?.toLowerCase().includes(query);
        const matchDesc = place.description.toLowerCase().includes(query);
        const matchNeighborhood = place.neighborhood?.toLowerCase().includes(query);
        const matchCategory = place.category.toLowerCase().includes(query);
        const matchTags = place.vibe_tags.some((tag) => tag.toLowerCase().includes(query));

        // Brand & Mall Matching
        const targetBrands = BRAND_SEARCH_ALIASES[query] || [query];
        const matchOutlet = place.outlets?.some((o) => {
          const b = o.brand.toLowerCase();
          const n = o.name.toLowerCase();
          return targetBrands.some((tb) => b.includes(tb) || n.includes(tb) || tb.includes(b));
        });
        const matchMall = (query === 'mall' || query === 'malls') && place.hub_type === 'mall';

        if (!matchName && !matchShort && !matchDesc && !matchNeighborhood && !matchCategory && !matchTags && !matchOutlet && !matchMall) {
          return false;
        }
      }

      return true;
    });

    // Sort by composite score
    filtered.sort((a, b) => (b.composite_score || 0) - (a.composite_score || 0));

    return NextResponse.json({
      status: 'success',
      center: { lat, lng },
      count: filtered.length,
      places: filtered,
    });
  } catch (error) {
    console.error('Failed to get nearby places:', error);
    return NextResponse.json(
      { status: 'error', message: 'Failed to process location discovery query' },
      { status: 500 }
    );
  }
}
