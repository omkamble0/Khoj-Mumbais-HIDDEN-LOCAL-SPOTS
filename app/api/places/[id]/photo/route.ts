import { NextRequest, NextResponse } from 'next/server';
import { getPlaceByIdFromDb, isValidPlaceIdentifier } from '@/lib/supabase';
import { getCategoryFallbackPhoto } from '@/lib/categoryPhotos';

export const dynamic = 'force-dynamic';

interface CachedPhoto {
  url: string;
  expiresAt: number;
}

const photoCache = new Map<string, CachedPhoto>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === '169.254.169.254'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function extractMetaImage(html: string, baseUrl: string): string | null {
  const patterns = [
    /<meta[^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image)["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image)["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) {
      try {
        const resolved = new URL(m[1].trim(), baseUrl).toString();
        if (isSafePublicHttpsUrl(resolved)) return resolved;
      } catch {
        continue;
      }
    }
  }
  return null;
}

async function fetchWikipediaImage(placeName: string): Promise<string | null> {
  try {
    const cleanName = placeName.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
    const q = encodeURIComponent(`${cleanName} Mumbai`);
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&format=json&srlimit=1`,
      { headers: { 'User-Agent': 'KhojMumbai/1.0' }, signal: AbortSignal.timeout(3000) }
    );
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    const hit = searchData?.query?.search?.[0];
    if (!hit?.title) return null;

    // Require meaningful token overlap so we never return a generic "Mumbai" article image
    const stop = new Set(['mumbai', 'bandra', 'colaba', 'cafe', 'bar', 'restaurant', 'park', 'garden', 'museum', 'the', 'and']);
    const nameTokens = new Set((cleanName.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !stop.has(w)));
    const titleTokens = new Set((String(hit.title).toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !stop.has(w)));
    const overlap = Array.from(nameTokens).filter((t) => titleTokens.has(t)).length;
    if (overlap === 0) return null;

    const imgRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(hit.title)}&prop=pageimages&piprop=thumbnail&pithumbsize=900&format=json`,
      { headers: { 'User-Agent': 'KhojMumbai/1.0' }, signal: AbortSignal.timeout(3000) }
    );
    if (!imgRes.ok) return null;
    const imgData = await imgRes.json();
    const pages = imgData?.query?.pages || {};
    const firstPage = Object.values(pages)[0] as { thumbnail?: { source?: string } } | undefined;
    return firstPage?.thumbnail?.source || null;
  } catch {
    return null;
  }
}

const LANDMARK_CATEGORIES = new Set([
  'gardens', 'waterfront', 'forts', 'heritage', 'viewpoints',
  'walks', 'nature_trails', 'treks', 'spiritual', 'bazaars',
]);

async function fetchWikimediaCommonsImage(
  placeName: string,
  category: string,
  lat: number,
  lng: number
): Promise<string | null> {
  try {
    const cleanName = placeName.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
    const stop = new Set(['mumbai', 'bandra', 'colaba', 'cafe', 'bar', 'restaurant', 'park', 'garden', 'museum', 'the', 'and', 'fort', 'beach']);
    const nameTokens = new Set((cleanName.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !stop.has(w)));

    // 1. Exact title search on Wikimedia Commons (works for named places across all categories)
    if (nameTokens.size > 0) {
      const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(cleanName + ' Mumbai')}&gsrlimit=3&prop=imageinfo&iiprop=url|mime&iiurlwidth=900&format=json`;
      const sRes = await fetch(searchUrl, { headers: { 'User-Agent': 'KhojMumbai/1.0' }, signal: AbortSignal.timeout(3000) });
      if (sRes.ok) {
        const sData = await sRes.json();
        const pages = Object.values(sData?.query?.pages || {}) as Array<{ title?: string; imageinfo?: Array<{ thumburl?: string; mime?: string }> }>;
        for (const p of pages) {
          const mime = p.imageinfo?.[0]?.mime || '';
          const thumb = p.imageinfo?.[0]?.thumburl;
          const titleLow = (p.title || '').toLowerCase();
          if (!thumb || !mime.startsWith('image/') || mime.includes('svg')) continue;
          const overlap = Array.from(nameTokens).filter((t) => titleLow.includes(t)).length;
          if (overlap >= 1) return thumb;
        }
      }
    }

    // 2. Geotagged Wikimedia Commons fallback (only for outdoor/landmark categories within 200m)
    if (LANDMARK_CATEGORIES.has(category)) {
      const geoUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggsprimary=all&ggsnamespace=6&ggsradius=200&ggscoord=${lat}|${lng}&ggslimit=4&prop=imageinfo&iiprop=url|mime&iiurlwidth=900&format=json`;
      const gRes = await fetch(geoUrl, { headers: { 'User-Agent': 'KhojMumbai/1.0' }, signal: AbortSignal.timeout(3000) });
      if (gRes.ok) {
        const gData = await gRes.json();
        const pages = Object.values(gData?.query?.pages || {}) as Array<{ title?: string; imageinfo?: Array<{ thumburl?: string; mime?: string }> }>;
        for (const p of pages) {
          const mime = p.imageinfo?.[0]?.mime || '';
          const thumb = p.imageinfo?.[0]?.thumburl;
          const titleLow = (p.title || '').toLowerCase();
          if (!thumb || !mime.startsWith('image/') || mime.includes('svg') || titleLow.includes('map') || titleLow.includes('logo')) continue;
          return thumb;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function resolveRealPlacePhoto(
  placeName: string,
  category: string,
  lat: number,
  lng: number,
  gmapsPlaceId: string | undefined,
  width: number
): Promise<string | null> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (apiKey && gmapsPlaceId) {
    try {
      const res = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(gmapsPlaceId)}`,
        {
          headers: {
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'photos,websiteUri',
          },
          signal: AbortSignal.timeout(3500),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const photoName = data?.photos?.[0]?.name;
        if (photoName) {
          const mediaRes = await fetch(
            `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${width}&skipHttpRedirect=true`,
            {
              headers: { 'X-Goog-Api-Key': apiKey },
              signal: AbortSignal.timeout(3500),
            }
          );
          if (mediaRes.ok) {
            const mediaData = await mediaRes.json();
            if (mediaData?.photoUri && isSafePublicHttpsUrl(mediaData.photoUri)) {
              return mediaData.photoUri;
            }
          }
        }

        const websiteUri = data?.websiteUri;
        if (websiteUri && isSafePublicHttpsUrl(websiteUri)) {
          try {
            const siteRes = await fetch(websiteUri, {
              headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KhojMumbaiBot/1.0)' },
              signal: AbortSignal.timeout(3500),
            });
            if (siteRes.ok && (siteRes.headers.get('content-type') || '').includes('text/html')) {
              const html = (await siteRes.text()).slice(0, 120_000);
              const metaImg = extractMetaImage(html, websiteUri);
              if (metaImg) return metaImg;
            }
          } catch {
            // Website fetch failed; continue to Wikipedia fallback
          }
        }
      }
    } catch {
      // Places API failed; continue to Wikipedia fallback
    }
  }

  const wikiImg = await fetchWikipediaImage(placeName);
  if (wikiImg) return wikiImg;
  return fetchWikimediaCommonsImage(placeName, category, lat, lng);
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  if (!id || !isValidPlaceIdentifier(id)) {
    return NextResponse.json({ error: 'Invalid place identifier' }, { status: 400 });
  }

  const place = await getPlaceByIdFromDb(id);
  if (!place) {
    return NextResponse.json({ error: 'Place not found' }, { status: 404 });
  }

  const widthParam = Number(request.nextUrl.searchParams.get('w') || '900');
  const width = Number.isFinite(widthParam) ? Math.min(1200, Math.max(200, widthParam)) : 900;

  if (place.photo_url && isSafePublicHttpsUrl(place.photo_url)) {
    return NextResponse.redirect(place.photo_url, {
      status: 302,
      headers: { 'Cache-Control': 'public, max-age=86400' },
    });
  }

  const cacheKey = `${place.id}:${width}`;
  const cached = photoCache.get(cacheKey);
  let resolvedUrl = cached && cached.expiresAt > Date.now() ? cached.url : null;

  if (!resolvedUrl) {
    resolvedUrl = await resolveRealPlacePhoto(place.name, place.category, place.latitude, place.longitude, place.gmaps_place_id, width);
    if (resolvedUrl) {
      photoCache.set(cacheKey, { url: resolvedUrl, expiresAt: Date.now() + CACHE_TTL_MS });
    }
  }

  // Proxy third-party website/Google photo bytes through 'self' so CSP img-src never blocks them
  if (resolvedUrl && isSafePublicHttpsUrl(resolvedUrl)) {
    try {
      const imgRes = await fetch(resolvedUrl, { signal: AbortSignal.timeout(4500) });
      const contentType = imgRes.headers.get('content-type') || '';
      if (imgRes.ok && contentType.startsWith('image/')) {
        const buffer = await imgRes.arrayBuffer();
        if (buffer.byteLength > 0 && buffer.byteLength <= 5 * 1024 * 1024) {
          return new NextResponse(buffer, {
            status: 200,
            headers: {
              'Content-Type': contentType,
              'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
            },
          });
        }
      }
    } catch {
      // Fall through to category fallback
    }
  }

  return NextResponse.redirect(getCategoryFallbackPhoto(place.category, width), {
    status: 302,
    headers: { 'Cache-Control': 'public, max-age=3600' },
  });
}
