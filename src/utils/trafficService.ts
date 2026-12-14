import { RouteOption, RouteTrafficBottleneck, RouteTrafficSegment, RouteTrafficSummary, TrafficCongestionLevel } from '../types';
import { calculateHaversineDistance } from './calculator';

// Color palette for traffic congestion visualization
export const TRAFFIC_COLORS = {
  low: '#10b981',       // Emerald Green (Free Flow, 75-100 km/h)
  moderate: '#f59e0b',  // Amber / Orange (Moderate Slowdown, 45-70 km/h)
  heavy: '#ef4444',     // Bright Red (Congestion / Heavy Traffic, 20-40 km/h)
  severe: '#991b1b',    // Deep Crimson (Severe Jam / Long Toll Queue, < 20 km/h)
};

/**
 * Computes real-time traffic congestion along the calculated route.
 * Analyzes route waypoints, proximity to toll plazas (queue delays),
 * peri-urban entry/exit points, and simulates live peak/non-peak traffic flow.
 */
export function computeRouteTrafficCongestion(route: RouteOption): RouteTrafficSummary {
  const { waypoints, plazas, distanceKm, origin, destination } = route;

  if (!waypoints || waypoints.length < 2) {
    return {
      overallLevel: 'low',
      totalDelayMinutes: 0,
      freeFlowPercentage: 100,
      moderatePercentage: 0,
      congestedPercentage: 0,
      averageSpeedKmh: 75,
      segments: [],
      bottlenecks: [],
      lastUpdated: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };
  }

  // Check current hour for realistic time-of-day traffic patterns
  const currentHour = new Date().getHours();
  const isMorningPeak = currentHour >= 8 && currentHour <= 11;
  const isEveningPeak = currentHour >= 17 && currentHour <= 21;
  const isPeakHour = isMorningPeak || isEveningPeak;

  const totalWaypoints = waypoints.length;
  const segments: RouteTrafficSegment[] = [];
  const bottlenecks: RouteTrafficBottleneck[] = [];

  // Group waypoints into slices of ~8-15 points to form coherent road stretches
  const segmentChunkSize = Math.max(3, Math.min(14, Math.floor(totalWaypoints / 12)));
  let totalDelayMinutes = 0;
  let totalKmCounted = 0;
  let freeFlowKm = 0;
  let moderateKm = 0;
  let congestedKm = 0;

  for (let i = 0; i < totalWaypoints - 1; i += segmentChunkSize) {
    const endIndex = Math.min(totalWaypoints - 1, i + segmentChunkSize);
    const chunkCoords = waypoints.slice(i, endIndex + 1);
    if (chunkCoords.length < 2) continue;

    const progressFraction = (i + segmentChunkSize / 2) / totalWaypoints;
    const isStartApproach = progressFraction < 0.12; // Leaving city center / suburbs
    const isEndApproach = progressFraction > 0.88;   // Approaching destination city

    // Check proximity to any Toll Plaza along this slice
    const midPoint = chunkCoords[Math.floor(chunkCoords.length / 2)];
    let closestPlazaDist = Infinity;
    let closestPlazaName = '';

    for (const plaza of plazas) {
      const d = calculateHaversineDistance(
        midPoint[0],
        midPoint[1],
        plaza.coordinates[0],
        plaza.coordinates[1]
      );
      if (d < closestPlazaDist) {
        closestPlazaDist = d;
        closestPlazaName = plaza.name;
      }
    }

    // Estimate chunk distance
    let chunkDistKm = 0;
    for (let c = 0; c < chunkCoords.length - 1; c++) {
      chunkDistKm += calculateHaversineDistance(
        chunkCoords[c][0],
        chunkCoords[c][1],
        chunkCoords[c + 1][0],
        chunkCoords[c + 1][1]
      );
    }
    totalKmCounted += chunkDistKm;

    let level: TrafficCongestionLevel = 'low';
    let speed = 82;
    let label = 'Free Flow / सामान्य गति';
    let hindiLabel = 'तेज व सामान्य गति';
    let desc = 'खुला राष्ट्रीय राजमार्ग, सामान्य गति से आवागमन';
    let delay = 0;

    // Toll Plaza Slowdown (~2.5 km zone)
    if (closestPlazaDist <= 2.5) {
      if (isPeakHour) {
        level = 'heavy';
        speed = 22;
        delay = Math.round(4 + (closestPlazaDist < 1 ? 4 : 1));
        label = `Toll Plaza Queue Delay (${closestPlazaName})`;
        hindiLabel = `टोल प्लाजा कतार व धीमा ट्रैफिक (${closestPlazaName})`;
        desc = `FASTag लेन में वाहनों की कतार के कारण धीमी गति (+${delay} मिनट अतिरिक्त समय)`;
      } else {
        level = 'moderate';
        speed = 38;
        delay = Math.round(2 + (closestPlazaDist < 1 ? 2 : 0));
        label = `Toll Approach Slowdown (${closestPlazaName})`;
        hindiLabel = `टोल प्लाजा अप्रोच (${closestPlazaName})`;
        desc = `टोल लेन के पास सामान्य से धीमी गति (+${delay} मिनट)`;
      }

      bottlenecks.push({
        id: `btnk-toll-${i}`,
        locationName: closestPlazaName,
        delayMinutes: delay,
        reason: 'FASTag Toll Plaza Queue & Lane Merging',
        coordinates: midPoint,
        severity: level === 'heavy' ? 'heavy' : 'moderate',
      });
    }
    // Urban approach bottlenecks (City exit/entry)
    else if (isStartApproach || isEndApproach) {
      const cityName = isStartApproach ? origin : destination;
      if (isPeakHour) {
        level = 'heavy';
        speed = 32;
        delay = 6;
        label = `${cityName} City Limit Bottleneck`;
        hindiLabel = `${cityName} शहर सीमा / भारी ट्रैफिक`;
        desc = `पीक आवर्स में शहरी रिंग रोड / बाईपास पर वाहनों का दबाव (+${delay} मिनट)`;
      } else {
        level = 'moderate';
        speed = 52;
        delay = 2;
        label = `${cityName} Suburb / Moderate Flow`;
        hindiLabel = `${cityName} आउटर / मध्यम गति`;
        desc = `शहरी आउटर बाईपास पर मध्यम गति का ट्रैफिक`;
      }

      if (level === 'heavy') {
        bottlenecks.push({
          id: `btnk-city-${i}`,
          locationName: `${cityName} Outer Corridor`,
          delayMinutes: delay,
          reason: 'City Peripheral Traffic & Commuter Rush',
          coordinates: midPoint,
          severity: 'heavy',
        });
      }
    }
    // Periodic highway junctions or bridge works on long routes
    else if (distanceKm > 180 && i % (segmentChunkSize * 3) === 0) {
      level = 'moderate';
      speed = 55;
      delay = 2;
      label = 'Highway Junction / Flyover Slowdown';
      hindiLabel = 'हाईवे जंक्शन / फ्लाईओवर धीमा';
      desc = 'हाईवे चौराहे या फ्लाईओवर के पास सामान्य गति से हल्की कमी';
    } else {
      level = 'low';
      speed = 88;
      delay = 0;
      label = 'Open Corridor / Smooth Flow';
      hindiLabel = 'खुला एक्सप्रेसवे / तेज गति';
      desc = 'निर्बाध आवागमन, कोई जाम या रुकावट नहीं';
    }

    if (level === 'low') freeFlowKm += chunkDistKm;
    else if (level === 'moderate') moderateKm += chunkDistKm;
    else congestedKm += chunkDistKm;

    totalDelayMinutes += delay;

    segments.push({
      coordinates: chunkCoords,
      congestionLevel: level,
      color: TRAFFIC_COLORS[level],
      speedKmh: speed,
      label,
      hindiLabel,
      description: desc,
      delayMinutes: delay > 0 ? delay : undefined,
    });
  }

  // Calculate percentages
  const effectiveTotalKm = Math.max(1, totalKmCounted);
  const freeFlowPct = Math.round((freeFlowKm / effectiveTotalKm) * 100);
  const moderatePct = Math.round((moderateKm / effectiveTotalKm) * 100);
  const congestedPct = Math.max(0, 100 - freeFlowPct - moderatePct);

  let overallLevel: TrafficCongestionLevel = 'low';
  if (congestedPct > 20 || totalDelayMinutes > 25) {
    overallLevel = 'heavy';
  } else if (moderatePct + congestedPct > 25 || totalDelayMinutes > 10) {
    overallLevel = 'moderate';
  }

  const avgSpeed = Math.round(
    segments.reduce((acc, s) => acc + s.speedKmh, 0) / Math.max(1, segments.length)
  );

  return {
    overallLevel,
    totalDelayMinutes,
    freeFlowPercentage: freeFlowPct,
    moderatePercentage: moderatePct,
    congestedPercentage: congestedPct,
    averageSpeedKmh: avgSpeed,
    segments,
    bottlenecks,
    lastUpdated: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  };
}
