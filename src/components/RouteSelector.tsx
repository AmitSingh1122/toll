import React, { useState } from 'react';
import { 
  ArrowLeftRight, 
  MapPin, 
  Sparkles, 
  Compass, 
  Clock, 
  Loader2,
  Car,
  Truck,
  Bus,
  Container,
  Boxes,
  Weight,
  Fuel,
  Plus,
  Minus,
  ShieldCheck,
  AlertTriangle,
  Info,
  Navigation2
} from 'lucide-react';
import { PRESET_ROUTES, VEHICLE_CATEGORIES } from '../data/routesData';
import { 
  LocationSuggestion, 
  RouteOption, 
  FuelSettings, 
  FuelType, 
  JourneyType, 
  PaymentMode,
  TripCalculationResult,
  VehicleCategoryId
} from '../types';
import { LocationSearchInput } from './LocationSearchInput';
import { formatINR, formatMinutes } from '../utils/calculator';
import { 
  resolveFuelMarketForLocation,
  detectStateKeyFromLocation, 
  getStateFuelRates, 
  getPriceForFuelType,
  detectUserLocationViaGps,
  getDailyRevisionTimestamp
} from '../utils/fuelPriceService';

interface RouteSelectorProps {
  selectedPresetId: string;
  originCity: string;
  originLocation?: LocationSuggestion;
  destinationCity: string;
  currentRoute: RouteOption;
  isRouteLoading?: boolean;
  onSelectPreset: (presetId: string) => void;
  onSelectOriginLocation: (loc: LocationSuggestion) => void;
  onSelectDestLocation: (loc: LocationSuggestion) => void;
  onSwapCities: () => void;
  onOpenFuelSettings?: () => void;
  onOpenAccuracyTip?: () => void;
  fuelSettings: FuelSettings;
  onUpdateFuelSettings: (settings: FuelSettings) => void;
  // Vehicle & Merged Journey Options
  selectedVehicle: VehicleCategoryId;
  onSelectVehicle: (v: VehicleCategoryId) => void;
  journeyType: JourneyType;
  paymentMode: PaymentMode;
  onSelectJourneyType: (j: JourneyType) => void;
  onSelectPaymentMode: (p: PaymentMode) => void;
  // Summary and Corridor quick jumps
  summary?: TripCalculationResult;
  cngStationsCount?: number;
  evStationsCount?: number;
  mechanicsCount?: number;
  onOpenCngTab?: () => void;
  onOpenEvTab?: () => void;
  onOpenMechanicsTab?: () => void;
}

const FUEL_TYPES_CONFIG: Record<
  FuelType,
  { label: string; hindi: string; icon: string; defaultMileage: number; unit: string; tip: string }
> = {
  petrol: {
    label: 'Petrol',
    hindi: 'पेट्रोल',
    icon: '⛽',
    defaultMileage: 16.5,
    unit: 'km/L',
    tip: 'औसत 14-18 km/L',
  },
  diesel: {
    label: 'Diesel',
    hindi: 'डीजल',
    icon: '🛢️',
    defaultMileage: 20.0,
    unit: 'km/L',
    tip: 'औसत 18-22 km/L',
  },
  cng: {
    label: 'CNG',
    hindi: 'सीएनजी',
    icon: '🟢',
    defaultMileage: 24.5,
    unit: 'km/kg',
    tip: 'औसत 22-28 km/kg',
  },
  ev: {
    label: 'EV',
    hindi: 'इलेक्ट्रिक',
    icon: '⚡',
    defaultMileage: 7.2,
    unit: 'km/kWh',
    tip: 'दक्षता 6.5-8.5 km/kWh',
  },
};

export const RouteSelector: React.FC<RouteSelectorProps> = ({
  selectedPresetId,
  originCity,
  originLocation,
  destinationCity,
  currentRoute,
  isRouteLoading = false,
  onSelectPreset,
  onSelectOriginLocation,
  onSelectDestLocation,
  onSwapCities,
  onOpenFuelSettings,
  onOpenAccuracyTip,
  fuelSettings,
  onUpdateFuelSettings,
  selectedVehicle,
  onSelectVehicle,
  journeyType,
  paymentMode,
  onSelectJourneyType,
  onSelectPaymentMode,
  summary,
  cngStationsCount,
  evStationsCount,
  mechanicsCount,
  onOpenCngTab,
  onOpenEvTab,
  onOpenMechanicsTab,
}) => {
  const [showExpressways, setShowExpressways] = useState(false);
  const [isSyncingGpsRate, setIsSyncingGpsRate] = useState(false);

  const activeVehicleObj =
    VEHICLE_CATEGORIES.find((v) => v.id === selectedVehicle) || VEHICLE_CATEGORIES[0];

  const renderVehicleIcon = (iconName: string, isSelected: boolean) => {
    const cls = `w-4 h-4 ${isSelected ? 'text-white' : 'text-[#FF9F1C]'}`;
    switch (iconName) {
      case 'Truck':
        return <Truck className={cls} />;
      case 'Bus':
        return <Bus className={cls} />;
      case 'Container':
        return <Container className={cls} />;
      case 'Boxes':
        return <Boxes className={cls} />;
      case 'Weight':
        return <Weight className={cls} />;
      default:
        return <Car className={cls} />;
    }
  };

  // Active state key: prefer synced/selected market from fuelSettings, otherwise resolve from full originLocation
  const originStateKey =
    fuelSettings.selectedStateOrCity ||
    (originLocation
      ? resolveFuelMarketForLocation(originLocation)
      : detectStateKeyFromLocation(originCity));
  const currentRates = getStateFuelRates(originStateKey);

  // Active fuel values
  const activeFuelType: FuelType = fuelSettings.fuelType || 'petrol';
  const activeMileage = fuelSettings.mileageKmPerUnit || FUEL_TYPES_CONFIG[activeFuelType].defaultMileage;
  const activePrice = fuelSettings.fuelPricePerUnit || getPriceForFuelType(currentRates, activeFuelType);
  const isCustomPrice = fuelSettings.isCustomPrice ?? false;
  const activeConfig = FUEL_TYPES_CONFIG[activeFuelType];

  // Trip fuel calculation preview
  const fuelQuantityNeeded = currentRoute.distanceKm / (activeMileage || 1);
  const estimatedFuelCost = Math.round(fuelQuantityNeeded * activePrice);

  // Handlers for merging fuel settings into city selection flow
  const handleSelectFuelType = (type: FuelType) => {
    const rates = getStateFuelRates(originStateKey);
    const livePrice = getPriceForFuelType(rates, type);
    const defMileage = FUEL_TYPES_CONFIG[type].defaultMileage;

    onUpdateFuelSettings({
      ...fuelSettings,
      fuelType: type,
      fuelPricePerUnit: livePrice,
      mileageKmPerUnit: defMileage,
      selectedStateOrCity: originStateKey,
      autoUpdateDailyRates: true,
      isCustomPrice: false,
    });
  };

  const handleAdjustPrice = (newPrice: number) => {
    onUpdateFuelSettings({
      ...fuelSettings,
      fuelPricePerUnit: Math.max(1, parseFloat(newPrice.toFixed(2))),
      isCustomPrice: true,
    });
  };

  const handleAdjustMileage = (delta: number) => {
    const current = fuelSettings.mileageKmPerUnit || 16.5;
    const next = Math.max(1, parseFloat((current + delta).toFixed(1)));
    onUpdateFuelSettings({
      ...fuelSettings,
      mileageKmPerUnit: next,
    });
  };

  const handleSetDirectMileage = (val: number) => {
    onUpdateFuelSettings({
      ...fuelSettings,
      mileageKmPerUnit: Math.max(1, parseFloat(val.toFixed(1))),
    });
  };

  const handleResetToOfficialPrice = () => {
    const livePrice = getPriceForFuelType(currentRates, activeFuelType);
    onUpdateFuelSettings({
      ...fuelSettings,
      fuelPricePerUnit: livePrice,
      selectedStateOrCity: originStateKey,
      autoUpdateDailyRates: true,
      lastUpdatedDate: getDailyRevisionTimestamp(),
      isCustomPrice: false,
    });
  };

  const handleSyncGpsFuelRate = async () => {
    setIsSyncingGpsRate(true);
    try {
      const loc = await detectUserLocationViaGps();
      const gpsRates = getStateFuelRates(loc.stateKey);
      const livePrice = getPriceForFuelType(gpsRates, activeFuelType);
      onUpdateFuelSettings({
        ...fuelSettings,
        autoUpdateDailyRates: true,
        selectedStateOrCity: loc.stateKey,
        fuelPricePerUnit: livePrice,
        lastUpdatedDate: getDailyRevisionTimestamp(),
        isCustomPrice: false,
      });
    } catch {
      if (onOpenFuelSettings) onOpenFuelSettings();
    } finally {
      setIsSyncingGpsRate(false);
    }
  };

  const totalTripCostDisplay = summary
    ? summary.totalTripCost
    : estimatedFuelCost +
      currentRoute.plazas.reduce(
        (acc, p) => acc + (p.rates?.[selectedVehicle]?.single || 0),
        0
      );

  return (
    <div className="space-y-4 mb-5">
      {/* BLOCK 1: Route Search Block (ecsm Light Elevated Card) */}
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200/80 shadow-[0_14px_45px_-15px_rgba(15,23,42,0.07)] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100 flex-wrap gap-2">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FF9F1C] mb-1">
              <span className="w-4 h-0.5 bg-[#FF9F1C]" aria-hidden="true" />
              <span>Route Search</span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#171C28] flex items-center gap-2 flex-wrap">
              <span>सफ़र चुनें (Origin &amp; Destination)</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowExpressways(!showExpressways)}
            className={`text-xs px-3.5 py-1.5 rounded-full font-semibold transition border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              showExpressways
                ? 'bg-[#171C28] text-white border-[#171C28] shadow-xs'
                : 'bg-[#F6F9FE] text-[#171C28] border-slate-200 hover:border-[#FF9F1C]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FF9F1C]" />
            <span>{showExpressways ? 'एक्सप्रेसवे बंद करें' : 'प्रमुख एक्सप्रेसवे'}</span>
          </button>
        </div>

        {/* City / Village Search Inputs + Swap */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4 mb-4">
          <div className="w-full">
            <LocationSearchInput
              label="Departure Point / प्रस्थान"
              hindiLabel="कहाँ से शुरू करना है"
              placeholder="प्रस्थान शहर या गाँव खोजें (जैसे Delhi, Jaipur, Bagru)..."
              value={originCity}
              iconColorClass="text-emerald-600"
              onSelectLocation={onSelectOriginLocation}
              onManualTextChange={(txt) => {
                if (!txt) return;
              }}
            />
          </div>

          <div className="flex justify-center my-0 lg:pt-6">
            <button
              type="button"
              onClick={onSwapCities}
              className="group w-10 h-10 rounded-full bg-[#F6F9FE] hover:bg-[#FF9F1C] text-[#171C28] hover:text-white border border-slate-200 hover:border-[#FF9F1C] flex items-center justify-center transition active:scale-95 shadow-xs cursor-pointer"
              title="Swap Origin & Destination (स्थान आपस में बदलें)"
            >
              <ArrowLeftRight className="w-4 h-4 transition-transform duration-300 group-hover:rotate-180" />
            </button>
          </div>

          <div className="w-full">
            <LocationSearchInput
              label="Destination Point / गंतव्य"
              hindiLabel="कहाँ पहुँचना है"
              placeholder="गंतव्य शहर या गाँव खोजें (जैसे Agra, Mumbai, Pune)..."
              value={destinationCity}
              iconColorClass="text-rose-600"
              onSelectLocation={onSelectDestLocation}
              onManualTextChange={(txt) => {
                if (!txt) return;
              }}
            />
          </div>
        </div>

        {/* Popular Quick Route Chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-0.5">
            Popular:
          </span>
          {PRESET_ROUTES.slice(0, 5).map((preset) => {
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1.5 border cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#FF9F1C] text-white border-[#FF9F1C] font-bold shadow-[0_6px_16px_-4px_rgba(255,159,28,0.5)]'
                    : 'bg-[#F6F9FE] hover:bg-slate-100 text-[#171C28] border-slate-200'
                }`}
              >
                <span>{preset.origin} → {preset.destination}</span>
                <span className={`text-[10px] font-mono tabular-nums ${isSelected ? 'text-amber-50' : 'text-slate-500'}`}>
                  {preset.distanceKm}km
                </span>
              </button>
            );
          })}
        </div>

        {/* Expressway Presets Drawer (optional collapse) */}
        {showExpressways && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FF9F1C]" />
              <span>प्रमुख एक्सप्रेसवे कॉरिडोर (Direct 1-Click Routes)</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {PRESET_ROUTES.map((preset) => {
                const isSelected = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className={`px-3.5 py-2 rounded-2xl text-xs font-medium transition flex items-center gap-2 border text-left cursor-pointer ${
                      isSelected
                        ? 'bg-[#FF9F1C] text-white border-[#FF9F1C] shadow-xs'
                        : 'bg-[#F6F9FE] text-[#171C28] border-slate-200 hover:border-[#FF9F1C]'
                    }`}
                  >
                    <span className="font-bold">
                      {preset.origin} → {preset.destination}
                    </span>
                    <span className={`text-[10px] font-mono tabular-nums ${isSelected ? 'text-amber-50' : 'text-slate-500'}`}>
                      {preset.distanceKm} km
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* BLOCK 2: Vehicle, Fuel, Mileage & Journey Mode Block */}
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl border border-slate-200/80 shadow-[0_14px_45px_-15px_rgba(15,23,42,0.07)] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100 flex-wrap gap-2">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FF9F1C] mb-1">
              <span className="w-4 h-0.5 bg-[#FF9F1C]" aria-hidden="true" />
              <span>Vehicle, Fuel &amp; Toll Settings</span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#171C28]">
              गाड़ी, ईंधन व यात्रा विकल्प (Vehicle, Fuel &amp; Journey Mode)
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenAccuracyTip && (
              <button
                type="button"
                onClick={onOpenAccuracyTip}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 px-3 py-1.5 rounded-full transition cursor-pointer whitespace-nowrap shrink-0"
                title="सटीक परिणाम के लिए फ्यूल व एवरेज गाइड"
              >
                <Info className="w-3.5 h-3.5 text-[#FF9F1C]" />
                <span>सटीक टिप</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSyncGpsFuelRate}
              disabled={isSyncingGpsRate}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-full transition cursor-pointer whitespace-nowrap shrink-0"
              title="GPS लोकेशन के अनुसार आज का फ्यूल रेट अपडेट करें"
            >
              {isSyncingGpsRate ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Navigation2 className="w-3.5 h-3.5 rotate-45" />
              )}
              <span className="truncate max-w-[140px]">
                {isSyncingGpsRate ? 'GPS...' : `GPS · ${currentRates.city || originCity}`}
              </span>
            </button>
          </div>
        </div>

        {/* Vehicle Category Selector (NHAI Toll Class) */}
        <div className="mb-4 pb-4 border-b border-slate-100">
          <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
            <span className="text-xs font-bold text-slate-500">
              वाहन श्रेणी चुनें · Select Vehicle (NHAI Toll Class)
            </span>
            <span className="text-[11px] font-bold text-[#171C28] tabular-nums">
              {activeVehicleObj.hindiName} · {activeVehicleObj.nhaiClass}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {VEHICLE_CATEGORIES.map((vehicle) => {
              const isSelected = selectedVehicle === vehicle.id;
              return (
                <button
                  key={vehicle.id}
                  type="button"
                  onClick={() => onSelectVehicle(vehicle.id)}
                  title={vehicle.description}
                  className={`p-2.5 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                    isSelected
                      ? 'bg-[#FF9F1C] text-white border-[#FF9F1C] shadow-[0_8px_20px_-6px_rgba(255,159,28,0.55)]'
                      : 'bg-[#F6F9FE] hover:bg-slate-100 text-[#171C28] border-slate-200/90'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-white/20' : 'bg-white border border-slate-200/70'
                    }`}
                  >
                    {renderVehicleIcon(vehicle.iconName, isSelected)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold leading-tight truncate">
                      {vehicle.hindiName}
                    </div>
                    <div
                      className={`text-[10px] leading-tight mt-0.5 truncate ${
                        isSelected ? 'text-amber-50' : 'text-slate-500'
                      }`}
                    >
                      {vehicle.nhaiClass}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Fuel Type Selector (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div className="text-xs font-bold text-slate-500 mb-2">
              ईंधन चुनें · Select Fuel
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['petrol', 'diesel', 'cng', 'ev'] as FuelType[]).map((type) => {
                const config = FUEL_TYPES_CONFIG[type];
                const isSelected = activeFuelType === type;
                const price = getPriceForFuelType(currentRates, type);

                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleSelectFuelType(type)}
                    className={`py-2.5 px-2 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                      isSelected
                        ? 'bg-[#FF9F1C] text-white border-[#FF9F1C] font-bold shadow-[0_8px_20px_-6px_rgba(255,159,28,0.55)]'
                        : 'bg-[#F6F9FE] hover:bg-slate-100 text-[#171C28] border-slate-200/90'
                    }`}
                  >
                    <span className="text-sm leading-none">{config.icon}</span>
                    <span className="text-[11px] font-bold leading-tight mt-1 truncate">{config.hindi}</span>
                    <span className={`text-[10px] font-mono tabular-nums leading-none mt-1 ${isSelected ? 'text-amber-50' : 'text-slate-500'}`}>
                      ₹{Math.round(price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mileage & Fuel Rate Inputs (4 cols) */}
          <div className="lg:col-span-4 flex flex-col justify-between">
            <div className="text-xs font-bold text-slate-500 mb-2">
              एवरेज व रेट · Mileage &amp; Price
            </div>
            <div className="grid grid-cols-2 gap-2.5 h-full">
              {/* Mileage Stepper */}
              <div className="bg-[#F6F9FE] px-3 py-2.5 rounded-2xl border border-slate-200/90 flex flex-col justify-between">
                <div className="text-[11px] font-bold text-slate-600 flex items-center justify-between gap-1">
                  <span>माइलेज</span>
                  <span className="font-mono text-amber-700">{activeConfig.unit}</span>
                </div>
                <div className="flex items-center justify-between gap-1 mt-1.5">
                  <button
                    type="button"
                    onClick={() => handleAdjustMileage(-0.5)}
                    className="w-7 h-7 rounded-full bg-white hover:bg-slate-200 border border-slate-200 text-[#171C28] font-bold flex items-center justify-center text-xs transition cursor-pointer shrink-0"
                    title="कम करें (-0.5)"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="80"
                    value={activeMileage}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!isNaN(val)) handleSetDirectMileage(val);
                    }}
                    className="w-14 text-center py-1 text-sm font-mono tabular-nums font-extrabold text-[#171C28] bg-white border border-slate-200 rounded-xl focus:border-[#FF9F1C] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAdjustMileage(0.5)}
                    className="w-7 h-7 rounded-full bg-white hover:bg-slate-200 border border-slate-200 text-[#171C28] font-bold flex items-center justify-center text-xs transition cursor-pointer shrink-0"
                    title="बढ़ाएं (+0.5)"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Price Edit */}
              <div className="bg-[#F6F9FE] px-3 py-2.5 rounded-2xl border border-slate-200/90 flex flex-col justify-between">
                <div className="text-[11px] font-bold text-slate-600 flex items-center justify-between gap-1">
                  <span>भाव (Rate)</span>
                  {isCustomPrice && (
                    <button
                      type="button"
                      onClick={handleResetToOfficialPrice}
                      className="text-[10px] text-[#FF9F1C] font-bold underline cursor-pointer"
                      title="रीसेट"
                    >
                      रीसेट
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <span className="text-xs font-extrabold text-slate-500">₹</span>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="500"
                    value={activePrice}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!isNaN(val)) handleAdjustPrice(val);
                    }}
                    className="w-full text-center py-1 text-sm font-mono tabular-nums font-extrabold text-[#171C28] bg-white border border-slate-200 rounded-xl focus:border-[#FF9F1C] outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Journey Mode & Payment Mode (3 cols) */}
          <div className="lg:col-span-3 flex flex-col justify-between">
            <div className="text-xs font-bold text-slate-500 mb-2">
              यात्रा व टोल · Trip &amp; FASTag
            </div>
            <div className="flex flex-col gap-2 h-full justify-center">
              {/* Single / Return Toggle */}
              <div className="grid grid-cols-2 gap-1 bg-[#F6F9FE] p-1 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => onSelectJourneyType('single')}
                  className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap ${
                    journeyType === 'single'
                      ? 'bg-[#171C28] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28]'
                  }`}
                >
                  एक तरफ
                </button>
                <button
                  type="button"
                  onClick={() => onSelectJourneyType('return')}
                  className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap ${
                    journeyType === 'return'
                      ? 'bg-[#FF9F1C] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28]'
                  }`}
                  title="24 घंटे में वापसी पर ~25-50% टोल छूट"
                >
                  24h वापसी
                </button>
              </div>

              {/* FASTag / Cash Toggle */}
              <div className="grid grid-cols-2 gap-1 bg-[#F6F9FE] p-1 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => onSelectPaymentMode('fastag')}
                  className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                    paymentMode === 'fastag'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>FASTag</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPaymentMode('cash')}
                  className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                    paymentMode === 'cash'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28]'
                  }`}
                  title="बिना FASTag कैश पर 2 गुना पेनल्टी"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>कैश (2x)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BLOCK 3: Active Route & Total Expense Showcase Block (ecsm Dark Obsidian Card) */}
      <div className="ecsm-dark-card rounded-3xl p-5 sm:p-7 text-white shadow-[0_24px_60px_-20px_rgba(23,28,40,0.45)] border border-white/10 space-y-5">
        {/* Route Header & Quick Corridor Links */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FF9F1C] text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-4px_rgba(255,159,28,0.55)]">
              {isRouteLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Compass className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-base sm:text-xl font-extrabold text-white flex items-center gap-2 flex-wrap">
                <span>{currentRoute.origin}</span>
                <span className="text-[#FF9F1C]">→</span>
                <span>{currentRoute.destination}</span>
                {summary && summary.costPerKm > 0 && (
                  <span className="text-xs font-mono tabular-nums font-bold text-[#FF9F1C]">
                    · ₹{summary.costPerKm}/km
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {currentRoute.highwayCode} · {activeVehicleObj.name}
              </div>
            </div>
          </div>

          {/* CNG, EV & Mechanics Quick Jumps */}
          <div className="flex items-center gap-2 flex-wrap">
            {cngStationsCount !== undefined && cngStationsCount > 0 && onOpenCngTab && (
              <button
                type="button"
                onClick={onOpenCngTab}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-emerald-500/20 border border-white/15 text-emerald-300 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                title="रूट पर सीएनजी पंप देखें"
              >
                <span>🟢 {cngStationsCount} CNG</span>
              </button>
            )}

            {evStationsCount !== undefined && evStationsCount > 0 && onOpenEvTab && (
              <button
                type="button"
                onClick={onOpenEvTab}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-sky-500/20 border border-white/15 text-sky-300 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                title="रूट पर ईवी चार्जिंग स्टेशन देखें"
              >
                <span>⚡ {evStationsCount} EV</span>
              </button>
            )}

            {mechanicsCount !== undefined && onOpenMechanicsTab && (
              <button
                type="button"
                onClick={onOpenMechanicsTab}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-amber-500/20 border border-white/15 text-[#FF9F1C] text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                title="रूट पर मैकेनिक व सर्विस सेंटर देखें"
              >
                <span>🔧 {mechanicsCount} Mechanics</span>
              </button>
            )}
          </div>
        </div>

        {/* Asymmetric Summary Showcase: Prominent Total Trip Expense + 5 Route Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Dominant Focal Card: Total Trip Expense */}
          <div
            className="lg:col-span-4 p-5 rounded-2xl bg-white/[0.07] border border-[#FF9F1C]/45 flex flex-col justify-between"
            title="कुल यात्रा खर्च (टोल + ईंधन)"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-slate-300">
                कुल यात्रा खर्च
              </span>
              <span className="text-[11px] font-bold text-[#FF9F1C]">
                {activeVehicleObj.nhaiClass}
              </span>
            </div>

            <div className="text-3xl sm:text-4xl font-black font-mono tabular-nums tracking-tight text-[#FF9F1C] my-2">
              {formatINR(totalTripCostDisplay)}
            </div>

            <div className="text-xs text-slate-300 flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <span>टोल + ईंधन मिलाकर</span>
              <span className="font-mono tabular-nums text-white font-semibold">
                {journeyType === 'return' ? '24h Return' : 'Single Trip'}
              </span>
            </div>
          </div>

          {/* 5 Clean Supporting Metric Tiles */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-5 gap-3">
            {/* Distance */}
            <div
              className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col justify-between"
              title="कुल सड़क दूरी"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>दूरी</span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-white mt-2">
                {summary ? summary.totalDistanceKm : currentRoute.distanceKm} <span className="text-xs font-normal text-slate-400">km</span>
              </div>
            </div>

            {/* Time */}
            <div
              className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col justify-between"
              title="अनुमानित ड्राइविंग समय"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>समय</span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-white mt-2">
                {formatMinutes(summary ? summary.estimatedTimeMinutes : currentRoute.estimatedTimeMin)}
              </div>
            </div>

            {/* Toll Plazas count */}
            <div
              className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col justify-between"
              title="कुल टोल गेट्स"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FF9F1C]">
                <Car className="w-3.5 h-3.5 shrink-0" />
                <span>टोल गेट्स</span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-white mt-2">
                {summary ? summary.plazasCount : currentRoute.plazas.length} <span className="text-xs font-normal text-slate-400">Tolls</span>
              </div>
            </div>

            {/* Toll Tax */}
            <div
              className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col justify-between"
              title="कुल टोल टैक्स"
            >
              <div className="text-[11px] font-semibold text-indigo-300">
                टोल टैक्स
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-white mt-2">
                {formatINR(summary ? summary.totalTollCost : 0)}
              </div>
            </div>

            {/* Fuel Cost */}
            <div
              className="col-span-2 sm:col-span-1 p-3.5 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col justify-between"
              title="ईंधन खर्च"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                <Fuel className="w-3.5 h-3.5 shrink-0" />
                <span>ईंधन खर्च</span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-white mt-2">
                {formatINR(summary ? summary.estimatedFuelCost : estimatedFuelCost)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
