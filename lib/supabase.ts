import { createClient } from '@supabase/supabase-js';
import { Place } from './types';
import { getAllPlaces, getPlaceById } from './places';

// Prefer server-only env vars when available; fallback to NEXT_PUBLIC_ for backward compatibility
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const SAFE_IDENTIFIER_REGEX = /^[a-zA-Z0-9_-]{1,120}$/;

export function isValidPlaceIdentifier(id: string): boolean {
  return SAFE_IDENTIFIER_REGEX.test(id);
}

/**
 * Fetch all places from Supabase Cloud Database with automatic edge caching
 * and zero-downtime fallback to local JSON file.
 */
export async function getPlacesFromDb(): Promise<Place[]> {
  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const endpoint = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/places?select=*&order=id.asc`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(endpoint, {
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
        },
        signal: controller.signal,
        // Edge CDN Cache on Vercel/Next.js for 1 hour (Instant response, zero database exhaustion)
        next: { revalidate: 3600 },
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const localPlaces = getAllPlaces();
        if (Array.isArray(data) && data.length >= localPlaces.length) {
          return data as Place[];
        }
      } else {
        console.warn(`Supabase returned status ${res.status}, falling back to local dataset`);
      }
    } catch (error) {
      console.warn('Supabase fetch failed, gracefully falling back to local JSON:', error);
    }
  }

  // Multi-tier fallback to local disk / static bundle
  return getAllPlaces();
}

/**
 * Fetch a single place by ID or slug from Supabase or local fallback.
 */
export async function getPlaceByIdFromDb(id: string): Promise<Place | undefined> {
  if (!isValidPlaceIdentifier(id)) {
    return undefined;
  }

  if (SUPABASE_URL && SUPABASE_KEY) {
    try {
      const encodedId = encodeURIComponent(id);
      const endpoint = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/places?or=(id.eq.${encodedId},slug.eq.${encodedId})&limit=1`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(endpoint, {
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
        },
        signal: controller.signal,
        next: { revalidate: 3600 },
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          return data[0] as Place;
        }
      }
    } catch (error) {
      console.warn('Supabase place by id failed, using fallback:', error);
    }
  }

  return getPlaceById(id);
}

const PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const PUBLIC_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase =
  PUBLIC_SUPABASE_URL && PUBLIC_SUPABASE_ANON_KEY
    ? createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY)
    : null;
