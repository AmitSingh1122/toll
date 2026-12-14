import { FuelSettings, JourneyType, PaymentMode, RouteOption, TollPlaza, TripCalculationResult, VehicleCategoryId } from '../types';
import { CITIES_LIST, PRESET_ROUTES } from '../data/routesData';

// Haversine formula to calculate great-circle distance between two points in km
export function calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Format currency in Indian format
export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

// Format duration
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} hr`;
  return `${hours} hr ${mins} min`;
}

// Generate dynamic route between two custom cities, towns, or villages
export function getOrCreateRoute(
  originName: string,
  destName: string,
  customOriginCoords?: [number, number],
  customDestCoords?: [number, number]
): RouteOption {
  // Check exact preset match (both directions)
  const directPreset = PRESET_ROUTES.find(
    (r) =>
      (r.origin.toLowerCase().includes(originName.toLowerCase()) || originName.toLowerCase().includes(r.origin.toLowerCase())) &&
      (r.destination.toLowerCase().includes(destName.toLowerCase()) || destName.toLowerCase().includes(r.destination.toLowerCase()))
  );
  if (directPreset) return directPreset;

  const reversePreset = PRESET_ROUTES.find(
    (r) =>
      (r.origin.toLowerCase().includes(destName.toLowerCase()) || destName.toLowerCase().includes(r.origin.toLowerCase())) &&
      (r.destination.toLowerCase().includes(originName.toLowerCase()) || originName.toLowerCase().includes(r.destination.toLowerCase()))
  );
  if (reversePreset) {
    // Reverse the route
    return {
      ...reversePreset,
      id: `${reversePreset.id}-reversed`,
      title: `${reversePreset.destination} to ${reversePreset.origin}`,
      hindiTitle: `${reversePreset.destination} से ${reversePreset.origin}`,
      origin: reversePreset.destination,
      destination: reversePreset.origin,
      originCoords: reversePreset.destCoords,
      destCoords: reversePreset.originCoords,
      waypoints: [...reversePreset.waypoints].reverse(),
      plazas: reversePreset.plazas.map((p, idx) => ({
        ...p,
        id: `${p.id}-rev`,
        kmFromStart: Math.max(15, reversePreset.distanceKm - p.kmFromStart),
      })).reverse(),
    };
  }

  // Look up coordinates from CITIES_LIST or fallback to provided custom coords
  const origCity = CITIES_LIST.find((c) => c.name.toLowerCase().includes(originName.toLowerCase())) || {
    name: originName,
    hindiName: originName,
    state: 'India',
    coords: customOriginCoords || CITIES_LIST[0].coords,
  };
  const destCity = CITIES_LIST.find((c) => c.name.toLowerCase().includes(destName.toLowerCase())) || {
    name: destName,
    hindiName: destName,
    state: 'India',
    coords: customDestCoords || CITIES_LIST[1].coords,
  };

  const origCoords: [number, number] = customOriginCoords || origCity.coords;
  const destCoords: [number, number] = customDestCoords || destCity.coords;

  const crowFly = calculateHaversineDistance(
    origCoords[0],
    origCoords[1],
    destCoords[0],
    destCoords[1]
  );
  // Real highway factor in India is ~1.28x
  const highwayDistance = Math.round(Math.max(15, crowFly * 1.28));
  const estimatedTime = Math.round((highwayDistance / 65) * 60);

  // In India, there is on average 1 toll plaza every 55-65 km on 4/6-lane National Highways
  const numTolls = highwayDistance < 25 ? 0 : Math.max(1, Math.round(highwayDistance / 60));
  const generatedPlazas: TollPlaza[] = [];

  for (let i = 1; i <= numTolls; i++) {
    const progress = i / (numTolls + 1);
    const lat = origCoords[0] + (destCoords[0] - origCoords[0]) * progress;
    const lng = origCoords[1] + (destCoords[1] - origCoords[1]) * progress;
    const kmMark = Math.round(highwayDistance * progress);

    // Approximate average car toll is ~₹85 to ₹135 per 60km section
    const baseCarSingle = 70 + (i % 4) * 25 + Math.round((highwayDistance / (numTolls || 1)) * 0.5);
    const baseCarReturn = Math.round(baseCarSingle * 1.5);
    const baseMonthly = Math.round(baseCarSingle * 33);

    generatedPlazas.push({
      id: `custom-plaza-${i}`,
      name: `Toll Plaza Km ${kmMark} (${origCity.name}-${destCity.name} Section)`,
      highway: `NH / Expressway Corridor`,
      state: i <= numTolls / 2 ? origCity.state : destCity.state,
      kmFromStart: kmMark,
      coordinates: [lat, lng],
      operator: 'NHAI / Highway Concessionaire',
      facilities: ['FASTag 100%', 'Highway Patrol', 'Emergency Medical Help 1033', 'Restrooms'],
      rates: {
        car: { single: baseCarSingle, return: baseCarReturn, monthly: baseMonthly },
        lcv: { single: Math.round(baseCarSingle * 1.62), return: Math.round(baseCarReturn * 1.62), monthly: Math.round(baseMonthly * 1.62) },
        bus_truck_2axle: { single: Math.round(baseCarSingle * 3.4), return: Math.round(baseCarReturn * 3.4), monthly: Math.round(baseMonthly * 3.4) },
        truck_3axle: { single: Math.round(baseCarSingle * 3.7), return: Math.round(baseCarReturn * 3.7), monthly: Math.round(baseMonthly * 3.7) },
        heavy_4_6axle: { single: Math.round(baseCarSingle * 5.35), return: Math.round(baseCarReturn * 5.35), monthly: Math.round(baseMonthly * 5.35) },
        oversized_7axle: { single: Math.round(baseCarSingle * 6.5), return: Math.round(baseCarReturn * 6.5), monthly: Math.round(baseMonthly * 6.5) },
      },
    });
  }

  // Create intermediate waypoints for smooth polyline
  const waypoints: [number, number][] = [origCoords];
  const steps = 8;
  for (let j = 1; j < steps; j++) {
    const fraction = j / steps;
    // Slight natural curve
    const curveOffset = Math.sin(fraction * Math.PI) * 0.08;
    const lat = origCoords[0] + (destCoords[0] - origCoords[0]) * fraction + curveOffset;
    const lng = origCoords[1] + (destCoords[1] - origCoords[1]) * fraction - curveOffset * 0.3;
    waypoints.push([lat, lng]);
  }
  waypoints.push(destCoords);

  return {
    id: `custom-${origCity.name.toLowerCase().replace(/\s+/g, '-')}-${destCity.name.toLowerCase().replace(/\s+/g, '-')}`,
    title: `${origCity.name} to ${destCity.name}`,
    hindiTitle: `${origCity.hindiName} से ${destCity.hindiName}`,
    origin: origCity.name,
    destination: destCity.name,
    originCoords: origCoords,
    destCoords: destCoords,
    distanceKm: highwayDistance,
    estimatedTimeMin: estimatedTime,
    highwayCode: 'National Highway Network',
    description: `Connecting ${origCity.name} to ${destCity.name} through designated NHAI highway corridors.`,
    plazas: generatedPlazas,
    waypoints: waypoints,
  };
}

// Calculate all trip metrics
export function calculateTripSummary(
  route: RouteOption,
  vehicle: VehicleCategoryId,
  journeyType: JourneyType,
  paymentMode: PaymentMode,
  fuelSettings: FuelSettings
): TripCalculationResult {
  let baseTollCost = 0;
  let returnTollCost = 0;

  for (const plaza of route.plazas) {
    const plazaRate = plaza.rates[vehicle] || { single: 0, return: 0, monthly: 0 };
    baseTollCost += plazaRate.single;
    returnTollCost += plazaRate.return;
  }

  // Journey type rate
  let activeTollRate = journeyType === 'return' ? returnTollCost : baseTollCost;

  // In India: NHAI strictly charges 2x cash penalty for non-FASTag or invalid tags in FASTag lanes
  let finalTollCost = activeTollRate;
  if (paymentMode === 'cash') {
    finalTollCost = activeTollRate * 2;
  }

  const fastagSavings = paymentMode === 'cash' ? finalTollCost - activeTollRate : (baseTollCost * 2 - returnTollCost);

  // Fuel calculation
  const totalTravelDistance = journeyType === 'return' ? route.distanceKm * 2 : route.distanceKm;
  const unitsNeeded = totalTravelDistance / Math.max(1, fuelSettings.mileageKmPerUnit);
  const estimatedFuelCost = Math.round(unitsNeeded * fuelSettings.fuelPricePerUnit);

  const totalTripCost = finalTollCost + estimatedFuelCost;
  const costPerKm = totalTripCost / Math.max(1, totalTravelDistance);

  return {
    route,
    selectedVehicle: vehicle,
    journeyType,
    paymentMode,
    totalDistanceKm: totalTravelDistance,
    totalTollPlazas: journeyType === 'return' ? route.plazas.length * 2 : route.plazas.length,
    totalTollCost: finalTollCost,
    totalReturnTollCost: returnTollCost,
    fastagSavings: fastagSavings,
    estimatedFuelCost,
    totalTripCost,
    costPerKm: Number(costPerKm.toFixed(2)),
  };
}
