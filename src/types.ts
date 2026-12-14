export type VehicleCategoryId = 
  | 'car'
  | 'lcv'
  | 'bus_truck_2axle'
  | 'truck_3axle'
  | 'heavy_4_6axle'
  | 'oversized_7axle';

export interface LocationSuggestion {
  name: string;
  hindiName?: string;
  state: string;
  district?: string;
  subdistrict?: string;
  formattedAddress?: string;
  type: 'city' | 'town' | 'village' | 'locality' | 'highway';
  coords: [number, number]; // [lat, lng]
}

export interface VehicleCategory {
  id: VehicleCategoryId;
  name: string;
  hindiName: string;
  description: string;
  iconName: string;
  nhaiClass: string;
}

export type JourneyType = 'single' | 'return';
export type PaymentMode = 'fastag' | 'cash';
export type FuelType = 'petrol' | 'diesel' | 'cng' | 'ev';

export type HighwayType = 'expressway' | 'national_highway' | 'state_highway' | 'corridor';

export interface TollPlaza {
  id: string;
  name: string;
  highway: string;
  state: string;
  highwayType?: HighwayType;
  kmFromStart: number;
  coordinates: [number, number]; // [lat, lng]
  rates: {
    [key in VehicleCategoryId]: {
      single: number;
      return: number;
      monthly: number;
    };
  };
  operator: string;
  facilities: string[];
}

export interface RouteOption {
  id: string;
  title: string;
  hindiTitle: string;
  origin: string;
  destination: string;
  originCoords: [number, number];
  destCoords: [number, number];
  distanceKm: number;
  estimatedTimeMin: number;
  highwayCode: string;
  routeCategory?: 'nhai_expressway' | 'state_highway' | 'alternate';
  routeCategoryLabel?: string;
  badge?: string;
  description: string;
  plazas: TollPlaza[];
  waypoints: [number, number][];
  isGoogleVerified?: boolean;
  encodedPolyline?: string;
}

export interface FuelSettings {
  fuelType: FuelType;
  fuelPricePerUnit: number;
  mileageKmPerUnit: number;
  autoUpdateDailyRates?: boolean;
  selectedStateOrCity?: string;
  lastUpdatedDate?: string;
  isCustomPrice?: boolean;
}

export interface StateFuelRates {
  state: string;
  city: string;
  petrol: number;
  diesel: number;
  cng: number;
  ev: number;
  trend: 'stable' | 'up' | 'down';
  changeAmount?: number;
  lastUpdated: string;
  source: string;
}

export interface CngStation {
  id: string;
  name: string;
  brand: string;
  highway: string;
  city: string;
  state: string;
  coordinates: [number, number]; // [lat, lng]
  kmFromStart: number;
  distanceFromRouteKm: number;
  timing: string;
  pressureRating?: 'High (200+ bar)' | 'Medium (180-200 bar)' | 'Standard';
  facilities: string[];
  address?: string;
  phone?: string;
}

export interface CngRouteAnalysis {
  stations: CngStation[];
  totalStations: number;
  longestGapKm: number;
  longestGapStretch: string;
  estimatedRefillsNeeded: number;
  estimatedCngConsumptionKg: number;
  estimatedCngCost: number;
}

export interface EvChargingStation {
  id: string;
  name: string;
  network: string; // e.g. 'Tata Power EZ Charge', 'Statiq', 'Jio-bp pulse', 'Zeon Charging', 'Glida'
  highway: string;
  city: string;
  state: string;
  coordinates: [number, number]; // [lat, lng]
  kmFromStart: number;
  distanceFromRouteKm: number;
  chargerTypes: string[]; // e.g. ['CCS-2 (60kW DC Fast)', 'Type-2 AC (22kW)']
  maxPowerKw: number; // e.g. 60, 120, 30
  portsCount: number;
  ratePerKwh: number;
  status: 'Available' | 'Occupied' | '24x7 Active';
  timing: string;
  amenities: string[];
  address?: string;
  operatorApp?: string;
}

export interface EvRouteAnalysis {
  stations: EvChargingStation[];
  totalStations: number;
  totalFastChargers: number;
  longestGapKm: number;
  longestGapStretch: string;
  estimatedStopsNeeded: number;
  estimatedKwhNeeded: number;
  estimatedEvCost: number;
}

export interface TripCalculationResult {
  route: RouteOption;
  selectedVehicle: VehicleCategoryId;
  journeyType: JourneyType;
  paymentMode: PaymentMode;
  totalDistanceKm: number;
  totalTollPlazas: number;
  totalTollCost: number;
  totalReturnTollCost: number;
  fastagSavings: number;
  estimatedFuelCost: number;
  totalTripCost: number;
  costPerKm: number;
}

export type TrafficCongestionLevel = 'low' | 'moderate' | 'heavy' | 'severe';

export interface RouteTrafficSegment {
  coordinates: [number, number][];
  congestionLevel: TrafficCongestionLevel;
  color: string;
  speedKmh: number;
  label: string;
  hindiLabel: string;
  description: string;
  delayMinutes?: number;
}

export interface RouteTrafficBottleneck {
  id: string;
  locationName: string;
  delayMinutes: number;
  reason: string;
  coordinates: [number, number];
  severity: 'moderate' | 'heavy' | 'severe';
}

export interface RouteTrafficSummary {
  overallLevel: TrafficCongestionLevel;
  totalDelayMinutes: number;
  freeFlowPercentage: number;
  moderatePercentage: number;
  congestedPercentage: number;
  averageSpeedKmh: number;
  segments: RouteTrafficSegment[];
  bottlenecks: RouteTrafficBottleneck[];
  lastUpdated: string;
}

export type ServiceCenterType =
  | 'mechanic'
  | 'service_center'
  | 'towing'
  | 'tyre_puncture'
  | 'ev_repair';

export interface ServiceCenter {
  id: string;
  shopName: string;
  contactPerson: string;
  helplineNumber: string;
  whatsappNumber?: string;
  centerType: ServiceCenterType;
  brandAuthorized?: string;
  highway: string;
  city: string;
  state: string;
  address: string;
  coordinates: [number, number]; // [lat, lng]
  kmFromStart: number;
  distanceFromRouteKm: number;
  is24x7: boolean;
  timing: string;
  supportedVehicles: VehicleCategoryId[];
  services: string[];
  isGoogleVerified?: boolean;
  googlePlaceId?: string;
  rating?: number;
  userRatingCount?: number;
  openNow?: boolean;
  googleMapsUri?: string;
}

export interface MechanicRouteAnalysis {
  centers: ServiceCenter[];
  totalCenters: number;
  available24x7Count: number;
  towingCount: number;
  authorizedCount: number;
  googleLiveCount: number;
}
