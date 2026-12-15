export type PlaceCategory =
  | 'all'
  | 'walks'
  | 'treks'
  | 'nature_trails'
  | 'gardens'
  | 'cafes'
  | 'forts'
  | 'viewpoints'
  | 'waterfront'
  | 'heritage'
  | 'books'
  | 'culture'
  | 'spiritual'
  | 'bazaars'
  | 'bars'
  | 'fast_food_chains'
  | 'local_fast_food'
  | 'desserts';

export type SpotTier = 'all' | 'hidden_gem' | 'underrated' | 'iconic';
export type BudgetTier = 'all' | 'free' | 'pocket_friendly' | 'moderate' | 'splurge';
export type AccessType = 'public' | 'permissive' | 'commercial' | 'trail_required';
export type SafetyLevel = 'low' | 'medium' | 'high';

export interface ChainOutlet {
  brand: string;        // 'mcdonalds' | 'kfc' | 'burger_king' | 'taco_bell' | 'subway' | 'dominos' | 'starbucks' | 'pizza_hut' | 'tim_hortons' | 'haldirams' | etc.
  name: string;         // e.g. "McDonald's"
  floor: string;        // e.g. "Level 3 Food Court"
  has_drive_thru?: boolean;
  is_late_night?: boolean;
  timing?: string;      // e.g. "11:00 AM – 11:30 PM"
}

export interface HubAmenities {
  heavy_ac?: boolean;
  plug_points?: boolean;
  free_wifi?: boolean;
  clean_washrooms?: boolean;
  late_night?: boolean;
  parking?: boolean;
  metro_connected?: boolean;
}

export interface Place {
  id: string;
  slug: string;
  name: string;
  short_name?: string;
  category: PlaceCategory;
  subcategory: string;
  spot_tier: SpotTier; // 'iconic' | 'underrated' | 'hidden_gem'
  budget_tier?: 'free' | 'pocket_friendly' | 'moderate' | 'splurge';
  approx_cost?: string; // e.g. 'Free', '₹150–350 for two', '₹85 entry'
  price_level?: number; // 0: Free, 1: ₹, 2: ₹₹, 3: ₹₹₹
  city: string;
  neighborhood?: string;
  latitude: number;
  longitude: number;
  access_type: AccessType;
  safety_level: SafetyLevel;
  safety_notes: string;
  hiddenness_score: number; // 0.0 to 1.0
  vibe_score: number;       // 0.0 to 1.0
  safety_score: number;     // 0.0 to 1.0
  accessibility_score: number; // 0.0 to 1.0
  crowd_level: number;      // 1 (empty/quiet) to 5 (crowded)
  best_time_to_visit: string;
  description: string;
  vibe_tags: string[];
  photo_url: string;
  source: string;
  distance_meters?: number;
  composite_score?: number;
  transit_profile?: any;

  // Youth Hubs, Malls & Fast Food Chains
  hub_type?: 'mall' | 'food_hub' | 'standalone_drive_thru';
  outlets?: ChainOutlet[];
  total_outlets_count?: number;
  more_outlets_text?: string;
  more_outlets_url?: string;
  entertainment?: string[];
  amenities?: HubAmenities;

  // Provenance & Ingestion Metadata (e.g. OpenStreetMap candidates)
  osm_id?: number | string;
  osm_type?: 'node' | 'way' | 'relation';
  source_url?: string;
  imported_at?: string;
  verification_status?: 'verified' | 'candidate_unverified' | 'curated' | 'closed_reported';
  possible_duplicate_of?: string;

  // Google Places API Verification Metadata
  gmaps_verified?: boolean;
  gmaps_place_id?: string;
  gmaps_address?: string;
  google_maps_url?: string;
}

export type TransitAccessFilter = 'all' | 'near_metro' | 'near_railway' | 'walkable_transit';
export type TransitFilterMode =
  | 'all'
  | 'local'
  | 'metro'
  | 'western'
  | 'central'
  | 'harbour'
  | 'metro_1'
  | 'metro_2a'
  | 'metro_7'
  | 'metro_3'
  | 'metro_navi';

export type IntentMode = 'all' | 'date' | 'solo' | 'friends' | 'sunset' | 'free' | 'ac_wifi';

export interface FilterState {
  category: PlaceCategory;
  spotTier: SpotTier;
  budget: BudgetTier;
  radiusKm: number;
  maxCrowdLevel: number;
  searchQuery: string;
  transitAccess?: TransitAccessFilter;
  transitLine?: TransitFilterMode;
  sortBy?: 'recommended' | 'nearest' | 'hidden';
  intent?: IntentMode;
}

export interface PlaceReportPayload {
  placeId: string;
  reason: 'private_property' | 'unsafe' | 'closed' | 'wrong_location' | 'other';
  details?: string;
}
