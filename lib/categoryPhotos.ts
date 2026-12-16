export const CATEGORY_FALLBACK_PHOTOS: Record<string, string> = {
  bars: 'https://images.unsplash.com/photo-1572116469696-31de0f17cc34',
  bazaars: 'https://images.unsplash.com/photo-1513694203232-719a280e022f',
  books: 'https://images.unsplash.com/photo-1507842229452-772d2427a7c9',
  cafes: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd',
  culture: 'https://images.unsplash.com/photo-1536924940846-227afb31e2a5',
  desserts: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085',
  fast_food_chains: 'https://images.unsplash.com/photo-1567449303078-57ad995bd301',
  forts: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa',
  gardens: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f',
  heritage: 'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3',
  local_fast_food: 'https://images.unsplash.com/photo-1541167760496-1628856ab772',
  nature_trails: 'https://images.unsplash.com/photo-1473448912268-2022ce9509d8',
  spiritual: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa',
  treks: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa',
  viewpoints: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb',
  walks: 'https://images.unsplash.com/photo-1513694203232-719a280e022f',
  waterfront: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e',
};

export function getCategoryFallbackPhoto(category?: string, width: number = 900): string {
  const base =
    (category && CATEGORY_FALLBACK_PHOTOS[category]) ||
    CATEGORY_FALLBACK_PHOTOS.cafes;
  return `${base}?w=${width}&auto=format&fit=crop&q=75`;
}
