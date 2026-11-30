import { calculateDistanceMeters } from '../scoring';
import { Place } from '../types';
import {
  TransitLineType,
  TransitStation,
  SanctuaryTransitProfile,
  SmartCommuteStep,
  SmartCommutePlan,
} from './types';
import { TRANSIT_STATIONS } from './stations';

const transitProfileCache = new Map<string, SanctuaryTransitProfile>();

/**
 * Calculates nearest suburban railway station & metro for any given coordinate.
 * Memoized with an in-memory spatial cache to avoid repeated O(N) loops.
 */
export function getSanctuaryTransitProfile(lat: number, lng: number): SanctuaryTransitProfile {
  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = transitProfileCache.get(cacheKey);
  if (cached) return cached;

  let nearestRail: TransitStation = TRANSIT_STATIONS[0];
  let minRailDist = Infinity;

  let nearestMetro: TransitStation | undefined = undefined;
  let minMetroDist = Infinity;

  const accessibleLinesSet = new Set<TransitLineType>();

  for (const stn of TRANSIT_STATIONS) {
    const dist = calculateDistanceMeters(lat, lng, stn.latitude, stn.longitude);

    if (dist <= 2500) {
      stn.lines.forEach((l) => accessibleLinesSet.add(l));
    }

    const hasMetro = stn.lines.some((l) => l.startsWith('metro'));
    const hasSuburban = stn.lines.some((l) => l === 'western' || l === 'central' || l === 'harbour');

    if (hasMetro && dist < minMetroDist) {
      minMetroDist = dist;
      nearestMetro = stn;
    }

    if (hasSuburban && dist < minRailDist) {
      minRailDist = dist;
      nearestRail = stn;
    }
  }

  const railDistKm = Math.round((minRailDist / 1000) * 10) / 10;
  const walkMinutes = Math.round(minRailDist / 80); // ~4.8 km/h walking speed
  const rickshawMinutes = Math.max(4, Math.round(minRailDist / 300)); // ~18 km/h suburban traffic speed

  let recommendedConnection = '';
  if (minRailDist <= 800) {
    recommendedConnection = `🚶 Quick ${walkMinutes} min walk from ${nearestRail.name} station. ${nearestRail.exit_tips}`;
  } else if (nearestRail.auto_rickshaw_available) {
    recommendedConnection = `🛺 ${rickshawMinutes} min meter rickshaw or shared auto from ${nearestRail.name}.`;
  } else {
    recommendedConnection = `🚕 Short kaali-peeli taxi ride or brisk walk from ${nearestRail.name}.`;
  }

  const profile: SanctuaryTransitProfile = {
    nearestRailway: {
      station: nearestRail,
      distanceMeters: Math.round(minRailDist),
      distanceKm: railDistKm,
      walkMinutes,
      rickshawMinutes,
    },
    nearestMetro: nearestMetro
      ? {
        station: nearestMetro,
        distanceMeters: Math.round(minMetroDist),
        distanceKm: Math.round((minMetroDist / 1000) * 10) / 10,
        walkMinutes: Math.round(minMetroDist / 80),
      }
      : undefined,
    recommendedConnection,
    accessibleLines: Array.from(accessibleLinesSet),
  };

  transitProfileCache.set(cacheKey, profile);
  return profile;
}

/**
 * Format transit distance cleanly: '450m' or '1.8 km'
 */
export function formatTransitDistance(meters: number): string {
  if (meters < 1000) return `${meters}m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Format transit proximity with honest Mumbai commuter reality:
 * - Walking (<= 1000m): '6 min walk'
 * - Auto/Walk (1001m - 3500m): '~5 min auto / 22 min walk'
 * - Outskirts / Distant (> 3500m): '~12 min auto/cab'
 */
export function formatTransitProximity(meters: number, walkMinutes: number): string {
  const distStr = formatTransitDistance(meters);
  if (meters <= 1000) {
    return `${distStr} · ${walkMinutes} min walk`;
  }
  if (meters <= 3500) {
    const autoMin = Math.max(3, Math.round(meters / 350));
    return `${distStr} · ~${autoMin} min auto / ${walkMinutes} min walk`;
  }
  const autoMin = Math.round(meters / 350);
  return `${distStr} · ~${autoMin} min auto/cab`;
}

/**
 * Returns all sanctuaries reachable from a specific station within an accessible radius.
 */
export function getSanctuariesNearStation(station: TransitStation, places: Place[], radiusMeters: number = 3500) {
  return places
    .map((p) => {
      const dist = calculateDistanceMeters(station.latitude, station.longitude, p.latitude, p.longitude);
      return {
        ...p,
        distance_to_station: Math.round(dist),
        walk_minutes: Math.round(dist / 80),
      };
    })
    .filter((p) => p.distance_to_station <= radiusMeters)
    .sort((a, b) => a.distance_to_station - b.distance_to_station);
}

/**
 * Live Mumbai Suburban train rush hour advisory based on current local hour.
 */
export function getMumbaiTransitCrowdAdvisory() {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinutes = now.getMinutes();
  const totalMinutes = currentHour * 60 + currentMinutes;

  // Morning Rush: 8:30 AM to 11:30 AM (510 min to 690 min)
  const isMorningRush = totalMinutes >= 510 && totalMinutes <= 690;
  // Evening Rush: 5:30 PM to 9:00 PM (1050 min to 1260 min)
  const isEveningRush = totalMinutes >= 1050 && totalMinutes <= 1260;
  // Afternoon Lull: 1:00 PM to 4:30 PM (780 min to 990 min)
  const isAfternoonLull = totalMinutes >= 780 && totalMinutes <= 990;

  if (isMorningRush) {
    return {
      status: 'HIGH RUSH (MORNING PEAK)',
      color: 'bg-rose-600 text-white',
      badge: '⚠️ PEAK CONGESTION',
      directionTip: 'Southbound trains to Churchgate & CSMT are intensely packed. Reverse/Northbound trains are comfortable!',
      travelAdvice: 'Board AC Locals, Metro lines, or travel against the peak flow.',
    };
  }

  if (isEveningRush) {
    return {
      status: 'HIGH RUSH (EVENING PEAK)',
      color: 'bg-rose-600 text-white',
      badge: '⚠️ PEAK CONGESTION',
      directionTip: 'Northbound trains towards Borivali, Virar, Kalyan & Thane are heavily crowded. Southbound trains have plenty of room!',
      travelAdvice: 'Take reverse trains to South Mumbai sanctuaries or wait until 9:15 PM.',
    };
  }

  if (isAfternoonLull) {
    return {
      status: 'GOLDEN HOURS (AFTERNOON CALM)',
      color: 'bg-emerald-600 text-white',
      badge: '🌿 BREEZY & COMFORTABLE',
      directionTip: 'Trains across all lines have plenty of open seats and breezy window spots.',
      travelAdvice: 'Ideal time for station-hopping and crossing between suburbs.',
    };
  }

  return {
    status: 'MODERATE (SMOOTH TRANSIT)',
    color: 'bg-amber-600 text-white',
    badge: '● MODERATE FLOW',
    directionTip: 'Suburban trains run smoothly on 3-minute headway with comfortable room.',
    travelAdvice: 'Use UTS mobile app for instant paperless QR ticketing.',
  };
}


const WR_STATIONS_ORDER = [
  'stn-churchgate',
  'stn-marine-lines',
  'stn-charni-road',
  'stn-grant-road',
  'stn-mumbai-central',
  'stn-mahalaxmi',
  'stn-lower-parel',
  'stn-dadar-wr',
  'stn-bandra',
  'stn-khar-road',
  'stn-santacruz',
  'stn-vile-parle',
  'stn-andheri',
  'stn-jogeshwari',
  'stn-goregaon',
  'stn-malad',
  'stn-kandivali',
  'stn-borivali',
];

const CR_STATIONS_ORDER = [
  'stn-csmt',
  'stn-byculla',
  'stn-dadar-cr',
  'stn-matunga-cr',
  'stn-kurla',
  'stn-ghatkopar',
  'stn-bhandup',
  'stn-mulund',
  'stn-thane',
  'stn-kalyan',
];

/**
 * Calculates a foolproof, smart step-by-step transit route from any user location to any sanctuary.
 */
export function planSmartCommute(
  originLat: number,
  originLng: number,
  destinationPlace: Place,
  forcedOriginStationId?: string
): SmartCommutePlan {
  // 1. Resolve Origin Station (nearest to user or explicitly chosen)
  let originStation: TransitStation = TRANSIT_STATIONS[0];
  if (forcedOriginStationId) {
    const found = TRANSIT_STATIONS.find((s) => s.id === forcedOriginStationId);
    if (found) originStation = found;
  } else {
    let minDist = Infinity;
    for (const stn of TRANSIT_STATIONS) {
      const d = calculateDistanceMeters(originLat, originLng, stn.latitude, stn.longitude);
      if (d < minDist) {
        minDist = d;
        originStation = stn;
      }
    }
  }

  // 2. Resolve Destination Station (nearest to sanctuary)
  const destProfile = getSanctuaryTransitProfile(destinationPlace.latitude, destinationPlace.longitude);
  const destinationStation = destProfile.nearestRailway.station;

  // 3. First mile: From origin coordinates to originStation
  const firstMileDist = calculateDistanceMeters(originLat, originLng, originStation.latitude, originStation.longitude);
  const firstMileWalkMin = Math.round(firstMileDist / 80);
  const firstMileAutoMin = Math.max(3, Math.round(firstMileDist / 300));

  const steps: SmartCommuteStep[] = [];
  let totalDuration = 0;

  // Step 1: First Mile
  if (firstMileDist > 150) {
    const isWalkable = firstMileDist <= 800;
    steps.push({
      id: 'step-first-mile',
      type: 'first_mile',
      title: isWalkable ? 'Walk to Station' : 'Hop in Meter Auto / Taxi',
      instruction: isWalkable
        ? `Walk ${Math.round(firstMileDist)}m (~${firstMileWalkMin} mins) to ${originStation.name} station`
        : `Take ${originStation.auto_rickshaw_available ? 'meter auto' : 'kaali-peeli taxi'} (~${firstMileAutoMin} mins) to ${originStation.name}`,
      detail: `Enter via nearest skywalk or concourse at ${originStation.name}.`,
      durationMinutes: isWalkable ? firstMileWalkMin : firstMileAutoMin,
      distanceMeters: Math.round(firstMileDist),
      badge: isWalkable ? '🚶 WALK' : '🛺 FIRST MILE',
      badgeColor: 'bg-amber-100 text-amber-900',
    });
    totalDuration += isWalkable ? firstMileWalkMin : firstMileAutoMin;
  }

  // 4. Determine Train Segment Logic
  let trainTypeAdvice = {
    canTakeFast: false,
    label: 'Slow Local ("S")',
    warning: undefined as string | undefined,
  };

  const now = new Date();
  const currentHour = now.getHours();
  const currentDay = now.getDay(); // 0 is Sunday
  const isSundayMegaBlock = currentDay === 0 && currentHour >= 11 && currentHour <= 16;

  let crowdLevel: 'low' | 'moderate' | 'high' = 'moderate';
  let crowdHeadline = 'Normal Suburban Flow';
  let crowdDescription = 'Trains running on 3-4 minute frequency. Comfortable room in both slow and fast coaches.';
  let isReversePeak = false;

  // Case A: User is already at the destination station hub
  if (originStation.id === destinationStation.id) {
    trainTypeAdvice.label = 'Already at Destination Hub';
  } else {
    // Check line alignment
    const isBothWR = originStation.lines.includes('western') && destinationStation.lines.includes('western');
    const isBothCR = originStation.lines.includes('central') && destinationStation.lines.includes('central');

    if (isBothWR) {
      const origIdx = WR_STATIONS_ORDER.indexOf(originStation.id);
      const destIdx = WR_STATIONS_ORDER.indexOf(destinationStation.id);
      const diff = Math.abs(origIdx - destIdx);
      const isSouthbound = destIdx < origIdx;
      const directionLabel = isSouthbound ? 'Southbound (towards Churchgate)' : 'Northbound (towards Borivali / Virar)';

      // Fast Train Intelligence
      if (destinationStation.fast_train_stop && originStation.fast_train_stop && diff >= 4) {
        trainTypeAdvice = {
          canTakeFast: true,
          label: '⚡ FAST Train ("F") Recommended',
          warning: undefined,
        };
      } else if (!destinationStation.fast_train_stop) {
        trainTypeAdvice = {
          canTakeFast: false,
          label: '⚠️ SLOW Local ("S") Mandatory',
          warning: `${destinationStation.name} is a local stop. Fast trains ("F") skip this station! Only board trains marked "S" on the indicator.`,
        };
      }

      // Directional Crowding Intelligence
      const isMorningPeak = currentHour >= 8 && currentHour < 12;
      const isEveningPeak = currentHour >= 17 && currentHour < 21;

      if (isMorningPeak && isSouthbound) {
        crowdLevel = 'high';
        crowdHeadline = '⚠️ Morning Southbound Peak Crush';
        crowdDescription = 'Trains towards Churchgate are heavily congested. Board First Class coach or take AC Local.';
      } else if (isMorningPeak && !isSouthbound) {
        crowdLevel = 'low';
        isReversePeak = true;
        crowdHeadline = '🟢 Reverse-Peak Advantage';
        crowdDescription = 'Traveling against morning office rush. Coaches are breezy with open window seats!';
      } else if (isEveningPeak && !isSouthbound) {
        crowdLevel = 'high';
        crowdHeadline = '⚠️ Evening Northbound Peak Crush';
        crowdDescription = 'Intense crowding towards northern suburbs. Consider traveling after 9:15 PM or take AC Local.';
      } else if (isEveningPeak && isSouthbound) {
        crowdLevel = 'low';
        isReversePeak = true;
        crowdHeadline = '🟢 Reverse-Peak Advantage';
        crowdDescription = 'Southbound trains are calm and pleasant in the evening.';
      }

      const trainTime = trainTypeAdvice.canTakeFast ? Math.round(diff * 1.6) : Math.round(diff * 2.4);

      steps.push({
        id: 'step-train-wr',
        type: 'train',
        title: `Board Western Line ${trainTypeAdvice.canTakeFast ? 'Fast' : 'Slow'} Train`,
        instruction: `Board ${directionLabel} train at ${originStation.name} ➔ Ride ${diff} stops to ${destinationStation.name}`,
        detail: trainTypeAdvice.warning
          ? trainTypeAdvice.warning
          : `Indicators show 'F' for Fast, 'S' for Slow. UTS mobile paperless ticketing available.`,
        durationMinutes: trainTime,
        badge: trainTypeAdvice.canTakeFast ? '⚡ FAST TRAIN' : '🐌 SLOW TRAIN',
        badgeColor: trainTypeAdvice.canTakeFast ? 'bg-rose-600 text-white' : 'bg-amber-400 text-sumi',
      });
      totalDuration += trainTime;
    } else if (isBothCR) {
      const origIdx = CR_STATIONS_ORDER.indexOf(originStation.id);
      const destIdx = CR_STATIONS_ORDER.indexOf(destinationStation.id);
      const diff = Math.abs(origIdx - destIdx);
      const isSouthbound = destIdx < origIdx;
      const directionLabel = isSouthbound ? 'Southbound (towards CSMT)' : 'Northbound (towards Kalyan / Thane)';

      if (destinationStation.fast_train_stop && originStation.fast_train_stop && diff >= 3) {
        trainTypeAdvice = {
          canTakeFast: true,
          label: '⚡ FAST Train ("F") Recommended',
          warning: undefined,
        };
      } else if (!destinationStation.fast_train_stop) {
        trainTypeAdvice = {
          canTakeFast: false,
          label: '⚠️ SLOW Local ("S") Mandatory',
          warning: `${destinationStation.name} is a local stop. Fast trains skip this station! Board Slow local.`,
        };
      }

      const trainTime = trainTypeAdvice.canTakeFast ? Math.round(diff * 1.8) : Math.round(diff * 2.5);

      steps.push({
        id: 'step-train-cr',
        type: 'train',
        title: `Board Central Line Train`,
        instruction: `Board ${directionLabel} train at ${originStation.name} ➔ Ride ${diff} stops to ${destinationStation.name}`,
        detail: trainTypeAdvice.warning || 'Use UTS mobile ticketing. Platform indicators display coach positions.',
        durationMinutes: trainTime,
        badge: 'CR MAIN LINE',
        badgeColor: 'bg-amber-600 text-white',
      });
      totalDuration += trainTime;
    } else {
      // Cross-Line Interchange via Dadar Junction
      const interchangeStation = TRANSIT_STATIONS.find((s) => s.id === 'stn-dadar-wr') || TRANSIT_STATIONS[7];

      steps.push({
        id: 'step-train-leg1',
        type: 'train',
        title: `Leg 1: Train to Dadar Junction`,
        instruction: `Board local train to Dadar Junction from ${originStation.name}`,
        detail: 'Dadar is the central railway interchange connecting Western & Central lines.',
        durationMinutes: 12,
        badge: 'INTERCHANGE',
        badgeColor: 'bg-cobalt text-white',
      });

      steps.push({
        id: 'step-interchange',
        type: 'interchange',
        title: 'Switch Platforms via Foot Overbridge',
        instruction: 'Cross overbridge between Western and Central railway platforms (~4 mins)',
        detail: 'Follow overhead directional signs: Platforms 1-4 for Western, Platforms 5-8 for Central.',
        durationMinutes: 5,
        badge: '🚶 TRANSFER',
        badgeColor: 'bg-sumi text-wabi',
      });

      steps.push({
        id: 'step-train-leg2',
        type: 'train',
        title: `Leg 2: Train to ${destinationStation.name}`,
        instruction: `Board local train to ${destinationStation.name}`,
        detail: `Ride to ${destinationStation.name}. Exit as per advice below.`,
        durationMinutes: 15,
        badge: 'FINAL LEG',
        badgeColor: 'bg-emerald-600 text-white',
      });

      totalDuration += 32;
    }
  }

  // Sunday Mega Block override
  if (isSundayMegaBlock) {
    crowdLevel = 'moderate';
    crowdHeadline = '⚠️ Sunday Mega Block in Progress';
    crowdDescription = 'Indian Railways maintenance block is active (11:00 AM - 4:00 PM). Trains may run 15-20 mins behind schedule.';
  }

  // Step Last: Last Mile from destinationStation to Sanctuary
  const lastMileDist = destProfile.nearestRailway.distanceMeters;
  const lastMileWalkMin = destProfile.nearestRailway.walkMinutes;
  const isLastMileWalkable = lastMileDist <= 800;

  steps.push({
    id: 'step-last-mile',
    type: isLastMileWalkable ? 'walk_last_mile' : 'auto_last_mile',
    title: isLastMileWalkable ? 'Arrive on Foot' : 'Last Mile to Sanctuary',
    instruction: isLastMileWalkable
      ? `Walk ~${lastMileWalkMin} mins (${lastMileDist}m) from ${destinationStation.name} station`
      : `Take ${destinationStation.auto_rickshaw_available ? 'meter auto' : 'kaali-peeli taxi'} (~${destProfile.nearestRailway.rickshawMinutes} mins) to ${destinationPlace.name}`,
    detail: `Station exit: ${destinationStation.exit_tips}`,
    durationMinutes: isLastMileWalkable ? lastMileWalkMin : destProfile.nearestRailway.rickshawMinutes,
    distanceMeters: lastMileDist,
    badge: isLastMileWalkable ? '🚶 WALK' : '🛺 LAST MILE',
    badgeColor: 'bg-matcha-50 text-matcha-700',
  });
  totalDuration += isLastMileWalkable ? lastMileWalkMin : destProfile.nearestRailway.rickshawMinutes;

  return {
    originStation,
    destinationStation,
    destinationPlace,
    totalDurationMinutes: totalDuration,
    trainTypeAdvice,
    crowdAdvisory: {
      level: crowdLevel,
      headline: crowdHeadline,
      description: crowdDescription,
      isReversePeak,
    },
    steps,
  };
}

