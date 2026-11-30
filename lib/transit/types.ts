import { Place } from '../types';

export type TransitLineType = 'western' | 'central' | 'harbour' | 'metro_1' | 'metro_2a' | 'metro_7' | 'metro_3' | 'metro_navi';

export interface TransitLineFilterChip {
  id: TransitLineType;
  code: string;
  name: string;
  color: string;
  sliderAccent: string;
  isMetro: boolean;
}

export const TRANSIT_FILTER_CHIPS: TransitLineFilterChip[] = [
  { id: 'western', code: 'WR', name: 'Western Railway', color: '#be123c', sliderAccent: 'bg-rose-700', isMetro: false },
  { id: 'central', code: 'CR', name: 'Central Main', color: '#d97706', sliderAccent: 'bg-amber-600', isMetro: false },
  { id: 'harbour', code: 'HR', name: 'Harbour Line', color: '#2563eb', sliderAccent: 'bg-blue-600', isMetro: false },
  { id: 'metro_1', code: 'M1', name: 'Metro 1 Blue', color: '#0284c7', sliderAccent: 'bg-sky-600', isMetro: true },
  { id: 'metro_2a', code: 'M2A', name: 'Metro 2A Yellow', color: '#ca8a04', sliderAccent: 'bg-yellow-600', isMetro: true },
  { id: 'metro_7', code: 'M7', name: 'Metro 7 Red', color: '#dc2626', sliderAccent: 'bg-red-600', isMetro: true },
  { id: 'metro_3', code: 'M3', name: 'Aqua Line 3', color: '#0d9488', sliderAccent: 'bg-teal-600', isMetro: true },
  { id: 'metro_navi', code: 'NMM', name: 'Navi Mumbai', color: '#ea580c', sliderAccent: 'bg-orange-600', isMetro: true },
];

export interface TransitStation {
  id: string;
  name: string;
  hindi_name: string;
  marathi_name: string;
  lines: TransitLineType[];
  latitude: number;
  longitude: number;
  zone: 'South Mumbai' | 'Western Suburbs' | 'Central Suburbs' | 'Navi Mumbai' | 'Thane / Beyond';
  fast_train_stop?: boolean;
  operational_status?: 'operational' | 'under_construction';
  exit_tips: string;
  auto_rickshaw_available: boolean; // Autos operate north of Bandra / Sion
}

export interface TransitLineTrack {
  id: TransitLineType;
  name: string;
  code: string;
  color: string;
  coordinates: [number, number][];
}


export interface SanctuaryTransitProfile {
  nearestRailway: {
    station: TransitStation;
    distanceMeters: number;
    distanceKm: number;
    walkMinutes: number;
    rickshawMinutes: number;
  };
  nearestMetro?: {
    station: TransitStation;
    distanceMeters: number;
    distanceKm: number;
    walkMinutes: number;
  };
  recommendedConnection: string;
  accessibleLines: TransitLineType[];
}


export interface SmartCommuteStep {
  id: string;
  type: 'first_mile' | 'train' | 'metro' | 'interchange' | 'last_mile' | 'walk_last_mile' | 'auto_last_mile';
  title: string;
  instruction: string;
  detail: string;
  durationMinutes: number;
  distanceMeters?: number;
  badge?: string;
  badgeColor?: string;
}

export interface SmartCommutePlan {
  originStation: TransitStation;
  destinationStation: TransitStation;
  destinationPlace: Place;
  totalDurationMinutes: number;
  trainTypeAdvice: {
    canTakeFast: boolean;
    label: string;
    warning?: string;
  };
  crowdAdvisory: {
    level: 'low' | 'moderate' | 'high';
    headline: string;
    description: string;
    isReversePeak: boolean;
  };
  interchangeStation?: TransitStation;
  steps: SmartCommuteStep[];
}

