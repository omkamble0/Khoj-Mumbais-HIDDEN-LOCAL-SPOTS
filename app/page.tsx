'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import DynamicMap from '@/components/map/DynamicMap';
import Header from '@/components/discovery/Header';
import PlaceCardDrawer from '@/components/discovery/PlaceCardDrawer';
import ZineLookbook from '@/components/discovery/ZineLookbook';
import TransitNavigatorView from '@/components/transit/TransitNavigatorView';
import ReportModal from '@/components/discovery/ReportModal';
import SavedPlacesDrawer from '@/components/discovery/SavedPlacesDrawer';
import RastaRouletteModal from '@/components/discovery/RastaRouletteModal';
import SmartCommuteModal from '@/components/transit/SmartCommuteModal';
import MiniTrailsModal from '@/components/discovery/MiniTrailsModal';
import { Place, FilterState } from '@/lib/types';
import { calculateDistanceMeters, computeCompositeScore } from '@/lib/scoring';
import {
  TransitStation,
  TRANSIT_STATIONS,
  SmartCommutePlan,
  getSanctuaryTransitProfile,
} from '@/lib/transit';
import { getPlacesFromCache, savePlacesToCache } from '@/lib/cache/placesCache';
import initialPlacesData from '@/data/places_mumbai.json';

// Default center: Mumbai (Bandra / Dadar central coordinates)
const DEFAULT_MUMBAI_CENTER = { lat: 19.0418, lng: 72.8398 };

// Memoized transit profile cache keyed by coordinates to avoid repeating ~150 station loops
const transitProfileCache = new Map<string, ReturnType<typeof getSanctuaryTransitProfile>>();
function getCachedTransitProfile(lat: number, lng: number) {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  let profile = transitProfileCache.get(key);
  if (!profile) {
    profile = getSanctuaryTransitProfile(lat, lng);
    transitProfileCache.set(key, profile);
  }
  return profile;
}

// Brand and chain search aliases (e.g. typing 'mcd' surfaces all McDonald's outlets & malls)
const BRAND_SEARCH_ALIASES: Record<string, string[]> = {
  mcd: ['mcd', 'mcdonald', 'mcdonalds', "mcdonald's", 'mcspicy', 'big mac', 'mcflurry'],
  mcdonald: ['mcd', 'mcdonald', 'mcdonalds', "mcdonald's"],
  mcdonalds: ['mcd', 'mcdonald', 'mcdonalds', "mcdonald's"],
  "mcdonald's": ['mcd', 'mcdonald', 'mcdonalds', "mcdonald's"],
  bk: ['bk', 'burger king', 'burgerking', 'whopper'],
  burgerking: ['bk', 'burger king', 'burgerking', 'whopper'],
  'burger king': ['bk', 'burger king', 'burgerking', 'whopper'],
  whopper: ['bk', 'burger king', 'burgerking', 'whopper'],
  kfc: ['kfc', 'kentucky', 'fried chicken', 'zinger', 'hot & crispy'],
  zinger: ['kfc', 'zinger'],
  subway: ['subway', 'subs', 'cookies'],
  sub: ['subway', 'subs'],
  subs: ['subway', 'subs'],
  dominos: ['domino', 'dominos', "domino's", 'pizza', 'garlic bread', 'cheese burst'],
  "domino's": ['domino', 'dominos', "domino's", 'pizza'],
  pizza: ['domino', 'dominos', "domino's", 'pizza', 'pizza hut'],
  'pizza hut': ['pizza hut', 'pizzahut', 'pan pizza', 'pizza'],
  starbucks: ['starbucks', 'coffee', 'frappe'],
  taco: ['taco', 'taco bell', 'burrito'],
  'taco bell': ['taco', 'taco bell', 'burrito', 'quesadilla'],
  tibbs: ['tibbs', 'frankie', 'roll', 'wrap'],
  frankie: ['tibbs', 'frankie', 'roll', 'wrap'],
  jumboking: ['jumboking', 'jumbo king', 'burger', 'vadapav'],
  'jumbo king': ['jumboking', 'jumbo king', 'burger', 'vadapav'],
  mall: ['mall', 'malls', 'food court'],
  malls: ['mall', 'malls', 'food court'],
  'food court': ['food court', 'mall', 'malls'],
  'fast-food': ['fast-food', 'fast food', 'food court', 'food-court', 'burger', 'pizza', 'kfc', 'mcd', 'subway'],
  'fast food': ['fast-food', 'fast food', 'food court', 'food-court', 'burger', 'pizza', 'kfc', 'mcd', 'subway'],
  'drive-thru': ['drive-thru', 'drive thru', 'drivethru'],
  'drive thru': ['drive-thru', 'drive thru', 'drivethru'],
};

export default function HomePage() {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [allPlaces, setAllPlaces] = useState<Place[]>(
    Array.isArray(initialPlacesData) ? (initialPlacesData as Place[]) : []
  );
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [reportingPlace, setReportingPlace] = useState<Place | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [viewMode, setViewMode] = useState<'map' | 'zine' | 'transit'>('map');
  const [showTransitOverlay, setShowTransitOverlay] = useState(false);
  const [showPlacesOverlay, setShowPlacesOverlay] = useState(true);
  const [selectedTransitStation, setSelectedTransitStation] = useState<TransitStation | null>(null);
  const [activeCommutePlan, setActiveCommutePlan] = useState<SmartCommutePlan | null>(null);
  const [isSmartCommuteModalOpen, setIsSmartCommuteModalOpen] = useState(false);
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);
  const [isTrailsOpen, setIsTrailsOpen] = useState(false);
  const [savedPlaceIds, setSavedPlaceIds] = useState<string[]>([]);

  const [filters, setFilters] = useState<FilterState>({
    category: 'all',
    spotTier: 'all',
    budget: 'all',
    radiusKm: 120,
    maxCrowdLevel: 5,
    searchQuery: '',
    transitAccess: 'all',
    transitLine: 'all',
    sortBy: 'recommended',
    intent: 'all',
  });

  // Load master places dataset & saved favorites once on mount
  useEffect(() => {
    async function loadInitialPlaces() {
      try {
        // Tier 1: Instant 0ms load from browser IndexedDB cache
        const cached = await getPlacesFromCache();
        if (cached && cached.length >= initialPlacesData.length) {
          setAllPlaces(cached);
        }

        // Tier 2: Background network revalidation
        const res = await fetch('/api/places/nearby?radiusKm=500');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.places) && data.places.length >= initialPlacesData.length) {
            setAllPlaces(data.places);
            // Persist to local IndexedDB for future instant loads
            savePlacesToCache(data.places);
          }
        }
      } catch (e) {
        console.warn('Using bundled initial places dataset:', e);
      }
    }
    loadInitialPlaces();

    try {
      const favs = JSON.parse(localStorage.getItem('hidden_favs') || '[]');
      setSavedPlaceIds(favs);
    } catch {
      setSavedPlaceIds([]);
    }
  }, []);

  // Update favorites list whenever drawer state or storage changes
  const refreshFavorites = () => {
    try {
      const favs = JSON.parse(localStorage.getItem('hidden_favs') || '[]');
      setSavedPlaceIds(favs);
    } catch {
      setSavedPlaceIds([]);
    }
  };

  const handleRemoveFavorite = (placeId: string) => {
    const updated = savedPlaceIds.filter((id) => id !== placeId);
    setSavedPlaceIds(updated);
    localStorage.setItem('hidden_favs', JSON.stringify(updated));
  };

  const handleClearAllFavorites = () => {
    setSavedPlaceIds([]);
    localStorage.setItem('hidden_favs', JSON.stringify([]));
  };

  const savedPlaces = useMemo(() => {
    return allPlaces.filter((p) => savedPlaceIds.includes(p.id));
  }, [allPlaces, savedPlaceIds]);

  // 1. Calculate distances & scores ONLY when userLocation or allPlaces change (Never on search typing!)
  const placesWithScores = useMemo(() => {
    const center = userLocation || DEFAULT_MUMBAI_CENTER;
    return allPlaces.map((place) => {
      const distance = calculateDistanceMeters(
        center.lat,
        center.lng,
        place.latitude,
        place.longitude
      );
      return {
        ...place,
        distance_meters: Math.round(distance),
        composite_score: computeCompositeScore(place, distance),
        transit_profile: getCachedTransitProfile(place.latitude, place.longitude),
      };
    });
  }, [allPlaces, userLocation]);

  // 2. High-speed in-memory filtering: pure O(N) array filter running in <0.2ms
  const filteredPlaces = useMemo(() => {
    const radiusMeters = filters.radiusKm * 1000;
    const query = filters.searchQuery.toLowerCase().trim();

    return placesWithScores
      .filter((place) => {
        // Distance radius filter (skip distance cutoff when All MMR / 120km is active)
        if (filters.radiusKm < 120 && place.distance_meters !== undefined && place.distance_meters > radiusMeters) {
          return false;
        }

        // Category filter
        if (filters.category !== 'all' && place.category !== filters.category) {
          return false;
        }

        // Spot tier filter
        if (filters.spotTier !== 'all' && place.spot_tier !== filters.spotTier) {
          return false;
        }

        // Budget / Pocket-friendly filter
        if (filters.budget !== 'all' && place.budget_tier !== filters.budget) {
          return false;
        }

        // Transit proximity / Travelling options filter
        if (filters.transitAccess && filters.transitAccess !== 'all') {
          const profile = place.transit_profile || getCachedTransitProfile(place.latitude, place.longitude);
          if (filters.transitAccess === 'near_metro') {
            if (!profile.nearestMetro || profile.nearestMetro.distanceMeters > 1000) return false;
          } else if (filters.transitAccess === 'near_railway') {
            if (profile.nearestRailway.distanceMeters > 1000) return false;
          } else if (filters.transitAccess === 'walkable_transit') {
            const railDist = profile.nearestRailway.distanceMeters;
            const metroDist = profile.nearestMetro ? profile.nearestMetro.distanceMeters : Infinity;
            if (Math.min(railDist, metroDist) > 800) return false;
          }
        }

        // Specific Transit Line / Corridor filtering
        if (filters.transitLine && filters.transitLine !== 'all') {
          const profile = place.transit_profile || getCachedTransitProfile(place.latitude, place.longitude);
          if (filters.transitLine === 'local') {
            const isLocalClosest =
              !profile.nearestMetro ||
              profile.nearestRailway.distanceMeters <= profile.nearestMetro.distanceMeters;
            if (!isLocalClosest && profile.nearestRailway.distanceMeters > 2000) return false;
          } else if (filters.transitLine === 'metro') {
            if (!profile.nearestMetro || profile.nearestMetro.distanceMeters > 2500) return false;
          } else {
            const targetLine = filters.transitLine;
            if (!profile.accessibleLines.includes(targetLine)) return false;
          }
        }

        // Crowd filter
        if (place.crowd_level > filters.maxCrowdLevel) {
          return false;
        }

        // 1-Tap Intent / Mood Mode filter
        if (filters.intent && filters.intent !== 'all') {
          const tags = place.vibe_tags || [];
          if (filters.intent === 'date') {
            const isDate =
              tags.some((t) => ['date-spot', 'romantic', 'candlelit', 'rooftop', 'courtyard'].includes(t)) ||
              (place.category === 'cafes' && place.vibe_score >= 0.85 && place.crowd_level <= 3);
            if (!isDate) return false;
          } else if (filters.intent === 'solo') {
            const isSolo =
              tags.some((t) => ['solo-friendly', 'peaceful', 'quiet-corner', 'reading', 'quiet-walk'].includes(t)) ||
              (['books', 'gardens', 'nature_trails'].includes(place.category) && place.crowd_level <= 2);
            if (!isSolo) return false;
          } else if (filters.intent === 'friends') {
            const isFriends =
              tags.some((t) => ['friends-hangout', 'retro-dive', 'craft-beer', 'street-culture', 'chilling'].includes(t)) ||
              ['bars', 'local_fast_food', 'fast_food_chains'].includes(place.category);
            if (!isFriends) return false;
          } else if (filters.intent === 'sunset') {
            const isSunset =
              tags.some((t) => ['sunset', 'sea-breeze', 'viewpoint', 'sea-link'].includes(t)) ||
              ['viewpoints', 'waterfront'].includes(place.category);
            if (!isSunset) return false;
          } else if (filters.intent === 'free') {
            if (place.budget_tier !== 'free') return false;
          } else if (filters.intent === 'ac_wifi') {
            const hasComfort =
              Boolean(place.amenities?.heavy_ac || place.amenities?.free_wifi) ||
              tags.some((t) => ['ac-sanctuary', 'wifi', 'bookstore'].includes(t));
            if (!hasComfort) return false;
          }
        }

        // Instant text & brand query search (supports 'mcd', 'bk', 'kfc', 'subway', 'dominos', 'mall')
        if (query) {
          const mName = place.name.toLowerCase().includes(query);
          const mShort = place.short_name?.toLowerCase().includes(query);
          const mDesc = place.description.toLowerCase().includes(query);
          const mNeighbor = place.neighborhood?.toLowerCase().includes(query);
          const mCat = place.category.toLowerCase().includes(query);
          const mTags = place.vibe_tags.some((t) => t.toLowerCase().includes(query));
          const mCost = place.approx_cost?.toLowerCase().includes(query);

          // Fast Food Brand matching across nested mall outlets
          const targetBrands = BRAND_SEARCH_ALIASES[query] || [query];
          const mOutlet = place.outlets?.some((o) => {
            const b = o.brand.toLowerCase();
            const n = o.name.toLowerCase();
            return targetBrands.some((tb) => b.includes(tb) || n.includes(tb) || tb.includes(b));
          });

          // Mall hub keyword matching
          const mMall = (query === 'mall' || query === 'malls') && place.hub_type === 'mall';

          // Drive-thru keyword matching
          const mDriveThru = (query.includes('drive-thru') || query.includes('drive thru')) && (
            Boolean(place.outlets?.some((o) => o.has_drive_thru)) ||
            place.description.toLowerCase().includes('drive-thru') ||
            place.vibe_tags.some((t) => t.includes('drive-thru'))
          );

          if (!mName && !mShort && !mDesc && !mNeighbor && !mCat && !mTags && !mCost && !mOutlet && !mMall && !mDriveThru) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (filters.sortBy === 'nearest') {
          return (a.distance_meters ?? Infinity) - (b.distance_meters ?? Infinity);
        }
        if (filters.sortBy === 'hidden') {
          return (b.hiddenness_score || 0) - (a.hiddenness_score || 0);
        }
        return (b.composite_score || 0) - (a.composite_score || 0);
      });
  }, [placesWithScores, filters]);

  // Instant location toggle
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setIsLocating(false);
      },
      (err) => {
        console.warn('Geolocation denied or location off:', err.message);
        setUserLocation(null);
        setIsLocating(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handleFilterChange = useCallback((updated: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...updated }));
  }, []);

  const handleSearchChange = useCallback((q: string) => {
    setFilters((prev) => ({ ...prev, searchQuery: q }));
  }, []);

  const handleSelectPlace = useCallback((place: Place) => {
    setSelectedPlace(place);
  }, []);

  const handleSelectFromZine = useCallback((place: Place) => {
    setSelectedPlace(place);
    setViewMode('map');
  }, []);

  return (
    <div className={`relative w-screen bg-wabi flex flex-col font-sans ${viewMode === 'map' ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh] overflow-y-auto'}`}>
      {/* 1. Global App Header (Tier 1: Brand & Search & Actions, Tier 2: Views & Categories) */}
      <Header
        currentCity="Mumbai"
        onLocateMe={handleLocateMe}
        isLocating={isLocating}
        hasUserLocation={Boolean(userLocation)}
        searchQuery={filters.searchQuery}
        onSearchChange={handleSearchChange}
        viewMode={viewMode}
        onToggleView={(m) => setViewMode(m)}
        totalSpots={filteredPlaces.length}
        savedCount={savedPlaces.length}
        onOpenSaved={() => {
          refreshFavorites();
          setIsSavedDrawerOpen(true);
        }}
        onOpenRoulette={() => setIsRouletteOpen(true)}
        onOpenTrails={() => setIsTrailsOpen(true)}
        filters={filters}
        onFilterChange={handleFilterChange}
        showPlacesOverlay={showPlacesOverlay}
        onTogglePlacesOverlay={() => setShowPlacesOverlay((prev) => !prev)}
        showTransitOverlay={showTransitOverlay}
        onToggleTransitOverlay={(v) => setShowTransitOverlay(v)}
      />

      {/* 2. Interactive Workspace (Map vs Zine Lookbook vs Transit Navigator) */}
      <main className={`relative w-full ${viewMode === 'map' ? 'flex-1 overflow-hidden' : 'flex-1'}`}>
        {viewMode === 'map' ? (
          <div className="w-full h-full relative z-0">
            {/* Map Canvas - Full height unobstructed map */}
            <DynamicMap
              places={filteredPlaces}
              userLocation={userLocation}
              selectedPlace={selectedPlace}
              onSelectPlace={handleSelectPlace}
              radiusKm={filters.radiusKm}
              showTransitOverlay={showTransitOverlay}
              onToggleTransitOverlay={(v) => setShowTransitOverlay(v)}
              showPlacesOverlay={showPlacesOverlay}
              onTogglePlacesOverlay={(v) => setShowPlacesOverlay(v)}
              transitFilterMode={filters.transitLine || 'all'}
              selectedTransitStation={selectedTransitStation}
              onSelectTransitStation={(stn) => setSelectedTransitStation(stn)}
              onOpenTransitGuide={(stn, place) => {
                if (stn) setSelectedTransitStation(stn);
                if (place) setSelectedPlace(place);
                setViewMode('transit');
              }}
              activeCommutePlan={activeCommutePlan}
              onClearCommutePlan={() => setActiveCommutePlan(null)}
              onOpenSmartCommuteModal={() => setIsSmartCommuteModalOpen(true)}
            />
          </div>
        ) : viewMode === 'zine' ? (
          <div className="w-full relative z-0">
            {/* Zine Lookbook View */}
            <ZineLookbook
              places={filteredPlaces}
              onSelectPlace={handleSelectFromZine}
              filters={filters}
              onFilterChange={handleFilterChange}
            />
          </div>
        ) : (
          <div className="w-full relative z-0">
            {/* Mumbai Local Train & Metro Smart Directions View */}
            <TransitNavigatorView
              places={allPlaces}
              initialSelectedPlace={selectedPlace}
              initialSelectedStation={selectedTransitStation}
              onSelectPlace={(p) => setSelectedPlace(p)}
              onViewOnMap={(p, stn) => {
                setSelectedPlace(p);
                if (stn) setSelectedTransitStation(stn);
                setShowTransitOverlay(true);
                setViewMode('map');
              }}
              onExploreStationOnMap={(stn) => {
                setSelectedTransitStation(stn);
                setShowTransitOverlay(true);
                setViewMode('map');
              }}
            />
          </div>
        )}
      </main>

      {/* 3. Place Detail Card Drawer */}
      <PlaceCardDrawer
        place={selectedPlace}
        onClose={() => {
          setSelectedPlace(null);
          refreshFavorites();
        }}
        onFavoriteChange={refreshFavorites}
        onOpenReport={(p) => setReportingPlace(p)}
        onOpenTransit={(p) => {
          setSelectedPlace(p);
          setViewMode('transit');
        }}
        onOpenSmartCommute={(p) => {
          setSelectedPlace(p);
          setIsSmartCommuteModalOpen(true);
        }}
      />

      {/* 4. Saved Places Tray */}
      <SavedPlacesDrawer
        isOpen={isSavedDrawerOpen}
        onClose={() => setIsSavedDrawerOpen(false)}
        savedPlaces={savedPlaces}
        onSelectPlace={(p) => {
          setSelectedPlace(p);
          setViewMode('map');
        }}
        onRemoveFavorite={handleRemoveFavorite}
        onClearAll={handleClearAllFavorites}
      />

      {/* 5. Safety Report Modal */}
      {reportingPlace && (
        <ReportModal
          place={reportingPlace}
          isOpen={!!reportingPlace}
          onClose={() => setReportingPlace(null)}
        />
      )}

      {/* 6. Rasta Roulette (Serendipity Generator) Modal */}
      <RastaRouletteModal
        isOpen={isRouletteOpen}
        onClose={() => setIsRouletteOpen(false)}
        places={allPlaces}
        userLocation={userLocation}
        onSelectPlace={(place) => {
          setSelectedPlace(place);
          setViewMode('map');
        }}
        currentCategory={filters.category}
      />

      {/* 7. Smart Commute Route Planning Modal */}
      <SmartCommuteModal
        isOpen={isSmartCommuteModalOpen}
        onClose={() => setIsSmartCommuteModalOpen(false)}
        destinationPlace={selectedPlace}
        userLocation={userLocation}
        allPlaces={allPlaces}
        onSelectDestination={(p) => setSelectedPlace(p)}
        onTraceOnMap={(plan) => {
          setActiveCommutePlan(plan);
          setSelectedPlace(plan.destinationPlace);
          setSelectedTransitStation(plan.destinationStation);
          setShowTransitOverlay(true);
          setViewMode('map');
        }}
      />

      {/* 8. Curated 2-Hour Mini Trails Modal */}
      <MiniTrailsModal
        isOpen={isTrailsOpen}
        onClose={() => setIsTrailsOpen(false)}
        allPlaces={allPlaces}
        onSelectPlace={(p) => {
          setSelectedPlace(p);
          setViewMode('map');
        }}
      />
    </div>
  );
}
