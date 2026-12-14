import {
  MechanicRouteAnalysis,
  RouteOption,
  ServiceCenter,
  ServiceCenterType,
  VehicleCategoryId,
} from '../types';
import { VERIFIED_HIGHWAY_MECHANICS } from '../data/mechanicsData';
import { calculateHaversineDistance } from './calculator';

interface GooglePlaceItem {
  id?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  types?: string[];
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  googleMapsUri?: string;
  businessStatus?: string;
}

/**
 * Finds the minimum distance from a point to the route polyline waypoints
 * and estimates the km mark along the route.
 */
function findClosestRoutePoint(
  coords: [number, number],
  waypoints: [number, number][],
  totalDistanceKm: number
): { minDistanceKm: number; kmFromStart: number } {
  if (!waypoints || waypoints.length === 0) {
    return { minDistanceKm: 0, kmFromStart: 0 };
  }

  let minDistanceKm = Infinity;
  let closestWaypointIdx = 0;

  for (let i = 0; i < waypoints.length; i++) {
    const dist = calculateHaversineDistance(
      coords[0],
      coords[1],
      waypoints[i][0],
      waypoints[i][1]
    );
    if (dist < minDistanceKm) {
      minDistanceKm = dist;
      closestWaypointIdx = i;
    }
  }

  const fraction =
    waypoints.length > 1 ? closestWaypointIdx / (waypoints.length - 1) : 0;
  const kmFromStart = Math.round(fraction * totalDistanceKm);

  return {
    minDistanceKm: Number(minDistanceKm.toFixed(1)),
    kmFromStart,
  };
}

function classifyGooglePlaceType(place: GooglePlaceItem): ServiceCenterType {
  const name = (place.displayName?.text || '').toLowerCase();
  const primary = (place.primaryType || '').toLowerCase();
  const types = (place.types || []).join(' ').toLowerCase();

  if (name.includes('towing') || name.includes('crane') || name.includes('recovery')) {
    return 'towing';
  }
  if (name.includes('tyre') || name.includes('tire') || name.includes('puncture') || name.includes('wheel')) {
    return 'tyre_puncture';
  }
  if (name.includes('ev ') || name.includes('electric vehicle') || primary.includes('electric')) {
    return 'ev_repair';
  }
  if (
    primary === 'car_dealer' ||
    name.includes('authorized') ||
    name.includes('motors') ||
    name.includes('maruti') ||
    name.includes('hyundai') ||
    name.includes('tata') ||
    name.includes('mahindra') ||
    name.includes('toyota') ||
    name.includes('kia') ||
    name.includes('honda') ||
    name.includes('ashok leyland') ||
    name.includes('service center') ||
    name.includes('service centre')
  ) {
    return 'service_center';
  }
  if (types.includes('car_repair')) {
    return 'mechanic';
  }
  return 'mechanic';
}

function inferSupportedVehicles(name: string): VehicleCategoryId[] {
  const lower = name.toLowerCase();
  if (
    lower.includes('truck') ||
    lower.includes('ashok leyland') ||
    lower.includes('bharatbenz') ||
    lower.includes('commercial') ||
    lower.includes('eicher') ||
    lower.includes('heavy')
  ) {
    return ['lcv', 'bus_truck_2axle', 'truck_3axle', 'heavy_4_6axle'];
  }
  if (lower.includes('tyre') || lower.includes('puncture') || lower.includes('towing') || lower.includes('crane')) {
    return ['car', 'lcv', 'bus_truck_2axle'];
  }
  return ['car', 'lcv'];
}

function inferServicesFromPlace(place: GooglePlaceItem, centerType: ServiceCenterType): string[] {
  const name = (place.displayName?.text || '').toLowerCase();
  const services: string[] = [];

  if (centerType === 'towing' || name.includes('towing') || name.includes('crane')) {
    services.push('Towing / Crane');
  }
  if (centerType === 'tyre_puncture' || name.includes('tyre') || name.includes('puncture') || name.includes('alignment')) {
    services.push('Tyre & Puncture');
  }
  if (name.includes('battery')) services.push('Battery Jumpstart');
  if (name.includes('ac') || name.includes('electrical')) services.push('AC & Electrical');
  if (centerType === 'ev_repair') services.push('EV Charging / Repair');

  if (services.length === 0) {
    services.push('Engine & Breakdown', 'General Repair & Service');
  } else if (!services.includes('Engine & Breakdown') && centerType !== 'tyre_puncture') {
    services.push('Engine & Breakdown');
  }

  return services.slice(0, 5);
}

function mapGooglePlaceToServiceCenter(
  place: GooglePlaceItem,
  waypoints: [number, number][],
  totalDistanceKm: number,
  referencePoint?: [number, number]
): ServiceCenter | null {
  const lat = place.location?.latitude;
  const lng = place.location?.longitude;
  const shopName = place.displayName?.text?.trim();
  if (!shopName || typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  if (place.businessStatus === 'CLOSED_PERMANENTLY') {
    return null;
  }

  const coords: [number, number] = [lat, lng];
  const centerType = classifyGooglePlaceType(place);
  const address = place.formattedAddress || place.shortFormattedAddress || '';
  const addrParts = address.split(',').map((p) => p.trim()).filter(Boolean);
  const city =
    addrParts.length >= 3
      ? addrParts[addrParts.length - 3]
      : addrParts[0] || 'Highway Corridor';
  const stateRaw =
    addrParts.length >= 2 ? addrParts[addrParts.length - 2].replace(/\d+/g, '').trim() : 'India';

  const weekdayHours =
    place.currentOpeningHours?.weekdayDescriptions ||
    place.regularOpeningHours?.weekdayDescriptions ||
    [];
  const is24x7 = weekdayHours.some((d) => d.toLowerCase().includes('open 24 hours'));
  const openNow = place.currentOpeningHours?.openNow;

  let timing = 'Google Maps Hours';
  if (is24x7) {
    timing = '24 Hours Open';
  } else if (openNow === true) {
    timing = 'Open Now';
  } else if (openNow === false) {
    timing = 'Currently Closed';
  }

  const routeDist =
    waypoints.length >= 2
      ? findClosestRoutePoint(coords, waypoints, totalDistanceKm)
      : {
          minDistanceKm: referencePoint
            ? Number(calculateHaversineDistance(referencePoint[0], referencePoint[1], lat, lng).toFixed(1))
            : 0,
          kmFromStart: 0,
        };

  const phone = place.nationalPhoneNumber || place.internationalPhoneNumber || '';

  return {
    id: `gmp-${place.id || shopName.replace(/\W+/g, '-').toLowerCase()}`,
    shopName,
    contactPerson: place.primaryTypeDisplayName?.text || 'Google Maps Listed Workshop',
    helplineNumber: phone,
    centerType,
    brandAuthorized: centerType === 'service_center' ? 'Google Listed Service Center' : undefined,
    highway: addrParts[0] || 'Google Maps Verified Location',
    city,
    state: stateRaw || 'India',
    address,
    coordinates: coords,
    kmFromStart: routeDist.kmFromStart,
    distanceFromRouteKm: routeDist.minDistanceKm,
    is24x7,
    timing,
    supportedVehicles: inferSupportedVehicles(shopName),
    services: inferServicesFromPlace(place, centerType),
    isGoogleVerified: true,
    googlePlaceId: place.id,
    rating: place.rating,
    userRatingCount: place.userRatingCount,
    openNow,
    googleMapsUri: place.googleMapsUri,
  };
}

/**
 * Fetches live Google Maps registered mechanics & workshops along the active route
 * via our server-side Places API (New) proxy.
 */
export async function fetchGoogleMechanicsAlongRoute(
  route: RouteOption,
  textQuery: string = 'car mechanic auto repair service center'
): Promise<ServiceCenter[]> {
  try {
    const midWp =
      route.waypoints[Math.floor(route.waypoints.length / 2)] || route.originCoords;

    const response = await fetch('/api/google-places-mechanics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'route',
        encodedPolyline: route.encodedPolyline,
        waypoints: route.waypoints,
        center: { lat: midWp[0], lng: midWp[1] },
        textQuery,
      }),
    });

    const data = (await response.json()) as {
      places?: GooglePlaceItem[];
      quotaExceeded?: boolean;
      error?: string;
    };

    if (response.status === 429 || data?.quotaExceeded) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return [];
    }

    if (!response.ok || !Array.isArray(data.places)) {
      return [];
    }

    const mapped: ServiceCenter[] = [];
    for (const p of data.places) {
      const center = mapGooglePlaceToServiceCenter(p, route.waypoints, route.distanceKm);
      if (center) mapped.push(center);
    }

    return mapped;
  } catch {
    return [];
  }
}

export interface GoogleMechanicsSearchResult {
  centers: ServiceCenter[];
  ok: boolean;
  errorCode?: string;
}

function cleanLocationLabelForQuery(locationLabel?: string): string {
  if (!locationLabel) return '';
  const trimmed = locationLabel.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const lower = trimmed.toLowerCase();
  if (
    !trimmed ||
    lower === 'my gps location' ||
    lower === 'current location' ||
    lower === 'india'
  ) {
    return '';
  }
  return trimmed;
}

/**
 * Fetches live Google Maps registered mechanics & workshops near a specific coordinate or city,
 * returning both mapped results and API status metadata.
 */
export async function fetchGoogleMechanicsNearbyDetailed(
  coords: [number, number],
  locationLabel?: string,
  textQuery: string = 'car mechanic auto repair service center towing'
): Promise<GoogleMechanicsSearchResult> {
  try {
    const cleanLabel = cleanLocationLabelForQuery(locationLabel);
    const queryWithLocation = cleanLabel ? `${textQuery} near ${cleanLabel}` : textQuery;

    const response = await fetch('/api/google-places-mechanics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'nearby',
        center: { lat: coords[0], lng: coords[1] },
        radiusMeters: 30000,
        textQuery: queryWithLocation,
      }),
    });

    const data = (await response.json()) as {
      places?: GooglePlaceItem[];
      quotaExceeded?: boolean;
      errorCode?: string;
    };

    if (response.status === 429 || data?.quotaExceeded) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return { centers: [], ok: false, errorCode: 'QUOTA_EXCEEDED' };
    }

    if (!response.ok || !Array.isArray(data.places)) {
      return { centers: [], ok: false, errorCode: data?.errorCode || `HTTP_${response.status}` };
    }

    const mapped: ServiceCenter[] = [];
    for (const p of data.places) {
      const center = mapGooglePlaceToServiceCenter(p, [], 0, coords);
      if (center) mapped.push(center);
    }

    mapped.sort((a, b) => a.distanceFromRouteKm - b.distanceFromRouteKm);
    return { centers: mapped, ok: true };
  } catch {
    return { centers: [], ok: false, errorCode: 'NETWORK_ERROR' };
  }
}

/**
 * Fetches live Google Maps registered mechanics & workshops near a specific coordinate or city.
 */
export async function fetchGoogleMechanicsNearby(
  coords: [number, number],
  locationLabel?: string,
  textQuery: string = 'car mechanic auto repair service center towing'
): Promise<ServiceCenter[]> {
  const result = await fetchGoogleMechanicsNearbyDetailed(coords, locationLabel, textQuery);
  return result.centers;
}

const MECHANIC_QUERY_KEYWORDS =
  /\b(mechanic|repair|service|workshop|garage|towing|crane|tyre|tire|puncture|car|bike|auto|ev|motors|maruti|tata|hyundai|mahindra|honda|toyota|kia|ashok|bharatbenz)\b/i;

/**
 * Performs a global India Google Maps text search for any workshop, brand, service, or city query.
 */
export async function fetchGoogleMechanicsByText(
  rawQuery: string,
  referenceCoords?: [number, number]
): Promise<GoogleMechanicsSearchResult> {
  const cleaned = rawQuery.trim();
  if (!cleaned) {
    return { centers: [], ok: true };
  }

  const enrichedQuery = MECHANIC_QUERY_KEYWORDS.test(cleaned)
    ? cleaned
    : `${cleaned} car mechanic auto repair service center`;

  try {
    const response = await fetch('/api/google-places-mechanics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'text',
        textQuery: enrichedQuery,
      }),
    });

    const data = (await response.json()) as {
      places?: GooglePlaceItem[];
      quotaExceeded?: boolean;
      errorCode?: string;
    };

    if (response.status === 429 || data?.quotaExceeded) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return { centers: [], ok: false, errorCode: 'QUOTA_EXCEEDED' };
    }

    if (!response.ok || !Array.isArray(data.places)) {
      return { centers: [], ok: false, errorCode: data?.errorCode || `HTTP_${response.status}` };
    }

    const mapped: ServiceCenter[] = [];
    for (const p of data.places) {
      const center = mapGooglePlaceToServiceCenter(p, [], 0, referenceCoords);
      if (center) mapped.push(center);
    }

    return { centers: mapped, ok: true };
  } catch {
    return { centers: [], ok: false, errorCode: 'NETWORK_ERROR' };
  }
}

/**
 * Returns curated highway mechanics within maxRadiusKm of coords (or nearest minFallback centers).
 */
export function getNearbyCuratedMechanics(
  coords: [number, number],
  maxRadiusKm: number = 100,
  minFallback: number = 5
): ServiceCenter[] {
  const withDist = VERIFIED_HIGHWAY_MECHANICS.map((center) => ({
    ...center,
    distanceFromRouteKm: Number(
      calculateHaversineDistance(
        coords[0],
        coords[1],
        center.coordinates[0],
        center.coordinates[1]
      ).toFixed(1)
    ),
  })).sort((a, b) => a.distanceFromRouteKm - b.distanceFromRouteKm);

  const withinRadius = withDist.filter((c) => c.distanceFromRouteKm <= maxRadiusKm);
  return withinRadius.length > 0 ? withinRadius : withDist.slice(0, minFallback);
}

/**
 * Multi-token match against any ServiceCenter fields (supports queries like "tata agra" or "pune ev").
 */
export function matchesServiceCenterQuery(center: ServiceCenter, query: string): boolean {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = [
    center.shopName,
    center.city,
    center.state,
    center.highway,
    center.address,
    center.contactPerson,
    center.brandAuthorized || '',
    ...center.services,
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((t) => haystack.includes(t));
}

export function searchCuratedMechanics(
  query: string,
  referenceCoords?: [number, number]
): ServiceCenter[] {
  const matched = VERIFIED_HIGHWAY_MECHANICS.filter((c) => matchesServiceCenterQuery(c, query));
  if (!referenceCoords) return matched;
  return matched
    .map((c) => ({
      ...c,
      distanceFromRouteKm: Number(
        calculateHaversineDistance(
          referenceCoords[0],
          referenceCoords[1],
          c.coordinates[0],
          c.coordinates[1]
        ).toFixed(1)
      ),
    }))
    .sort((a, b) => a.distanceFromRouteKm - b.distanceFromRouteKm);
}

/**
 * Merges live Google Maps registered mechanics with curated highway workshops
 * along the active route, deduplicating overlapping entries.
 */
export function getMechanicsForRoute(
  route: RouteOption,
  googlePlacesCenters: ServiceCenter[] = []
): MechanicRouteAnalysis {
  const { waypoints, distanceKm } = route;
  const matchedCenters: ServiceCenter[] = [];
  const seenIds = new Set<string>();

  // 1. Add live Google Maps registered centers along this route first
  for (const center of googlePlacesCenters) {
    if (seenIds.has(center.id)) continue;
    seenIds.add(center.id);

    const { minDistanceKm, kmFromStart } = findClosestRoutePoint(
      center.coordinates,
      waypoints,
      distanceKm
    );

    if (minDistanceKm <= 25) {
      matchedCenters.push({
        ...center,
        kmFromStart,
        distanceFromRouteKm: minDistanceKm,
      });
    }
  }

  // 2. Supplement with curated verified highway mechanics & towing hubs
  for (const center of VERIFIED_HIGHWAY_MECHANICS) {
    if (seenIds.has(center.id)) continue;

    const { minDistanceKm, kmFromStart } = findClosestRoutePoint(
      center.coordinates,
      waypoints,
      distanceKm
    );

    if (minDistanceKm <= 18) {
      // Avoid duplicating if Google already returned a very close place with similar name
      const isDuplicate = matchedCenters.some(
        (existing) =>
          calculateHaversineDistance(
            existing.coordinates[0],
            existing.coordinates[1],
            center.coordinates[0],
            center.coordinates[1]
          ) < 0.8
      );
      if (!isDuplicate) {
        seenIds.add(center.id);
        matchedCenters.push({
          ...center,
          kmFromStart: center.kmFromStart > 0 ? center.kmFromStart : kmFromStart,
          distanceFromRouteKm: minDistanceKm,
        });
      }
    }
  }

  matchedCenters.sort((a, b) => a.kmFromStart - b.kmFromStart);

  return {
    centers: matchedCenters,
    totalCenters: matchedCenters.length,
    available24x7Count: matchedCenters.filter((c) => c.is24x7 || c.openNow).length,
    towingCount: matchedCenters.filter(
      (c) =>
        c.centerType === 'towing' ||
        c.services.some((s) => s.toLowerCase().includes('towing') || s.toLowerCase().includes('crane'))
    ).length,
    authorizedCount: matchedCenters.filter((c) => c.centerType === 'service_center').length,
    googleLiveCount: matchedCenters.filter((c) => c.isGoogleVerified).length,
  };
}

/**
 * Returns curated + live Google centers sorted by proximity to a point.
 */
export function getAllMergedMechanics(
  googleCenters: ServiceCenter[] = [],
  referenceCoords?: [number, number]
): ServiceCenter[] {
  const seen = new Set<string>();
  const all: ServiceCenter[] = [];

  for (const c of [...googleCenters, ...VERIFIED_HIGHWAY_MECHANICS]) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    if (referenceCoords) {
      const dist = calculateHaversineDistance(
        referenceCoords[0],
        referenceCoords[1],
        c.coordinates[0],
        c.coordinates[1]
      );
      all.push({
        ...c,
        distanceFromRouteKm: Number(dist.toFixed(1)),
      });
    } else {
      all.push(c);
    }
  }

  if (referenceCoords) {
    all.sort((a, b) => a.distanceFromRouteKm - b.distanceFromRouteKm);
  }

  return all;
}
