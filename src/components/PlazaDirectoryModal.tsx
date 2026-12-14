import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, 
  Search, 
  Building2, 
  Phone, 
  MapPin, 
  Tag, 
  ShieldCheck, 
  Navigation, 
  Compass, 
  ExternalLink, 
  Loader2, 
  Sparkles, 
  CheckCircle2, 
  SlidersHorizontal,
  ChevronRight,
  Car
} from 'lucide-react';
import { ALL_DIRECTORY_PLAZAS } from '../data/allPlazas';
import { TollPlaza, LocationSuggestion } from '../types';
import { formatINR, calculateHaversineDistance } from '../utils/calculator';
import { CURATED_INDIAN_PLACES, searchAnyLocation } from '../utils/geoService';
import { detectUserLocationViaGps } from '../utils/fuelPriceService';

interface PlazaDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCity?: string;
}

// Quick Popular Indian Location Hubs for Instant 1-Click Nearby Toll Search
const POPULAR_HUBS = [
  { name: 'Delhi NCR', coords: [28.6139, 77.209] as [number, number] },
  { name: 'Jaipur', coords: [26.9124, 75.7873] as [number, number] },
  { name: 'Gurugram', coords: [28.4595, 77.0266] as [number, number] },
  { name: 'Agra', coords: [27.1767, 78.0081] as [number, number] },
  { name: 'Mumbai', coords: [19.076, 72.8777] as [number, number] },
  { name: 'Pune', coords: [18.5204, 73.8567] as [number, number] },
  { name: 'Lucknow', coords: [26.8467, 80.9462] as [number, number] },
  { name: 'Indore', coords: [22.7196, 75.8577] as [number, number] },
  { name: 'Ahmedabad', coords: [23.0225, 72.5714] as [number, number] },
  { name: 'Bengaluru', coords: [12.9716, 77.5946] as [number, number] },
  { name: 'Chandigarh', coords: [30.7333, 76.7794] as [number, number] },
  { name: 'Kanpur', coords: [26.4499, 80.3319] as [number, number] },
];

export const PlazaDirectoryModal: React.FC<PlazaDirectoryModalProps> = ({
  isOpen,
  onClose,
  defaultCity = 'Delhi NCR',
}) => {
  // Active search location: default to Delhi NCR or user selection
  const [activeLocation, setActiveLocation] = useState<{
    name: string;
    coords: [number, number] | null;
  }>({
    name: defaultCity,
    coords: [28.6139, 77.209],
  });

  const [locationInput, setLocationInput] = useState('');
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [locationSuggestions, setLocationSuggestions] = useState<LocationSuggestion[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  // Filters
  const [maxRadiusKm, setMaxRadiusKm] = useState<number>(150); // 50, 100, 150, 300, or 9999 (All)
  const [selectedState, setSelectedState] = useState<string>('all');
  const [textFilter, setTextFilter] = useState<string>('');
  const [isGpsLocating, setIsGpsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Mobile Tab View: 'list' or 'details'
  const [mobileTab, setMobileTab] = useState<'list' | 'details'>('list');

  // Selected plaza to view full tariff card
  const [selectedPlaza, setSelectedPlaza] = useState<TollPlaza>(ALL_DIRECTORY_PLAZAS[0]);

  // Extract unique states for dropdown
  const uniqueStates = useMemo(() => {
    const set = new Set<string>();
    ALL_DIRECTORY_PLAZAS.forEach((p) => {
      const stateClean = p.state.split('(')[0].trim();
      if (stateClean) set.add(stateClean);
    });
    return Array.from(set).sort();
  }, []);

  // Synchronize suggestions when typing a city or location
  useEffect(() => {
    const trimmed = locationInput.trim();
    if (trimmed.length < 2) {
      setLocationSuggestions([]);
      return;
    }

    // 1. Instant local curated matches
    const localMatches = CURATED_INDIAN_PLACES.filter(
      (c) =>
        c.name.toLowerCase().includes(trimmed.toLowerCase()) ||
        (c.hindiName && c.hindiName.includes(trimmed)) ||
        c.state.toLowerCase().includes(trimmed.toLowerCase())
    ).slice(0, 6);

    setLocationSuggestions(localMatches);

    // 2. Fetch live geocode in background if local is scarce
    const timer = setTimeout(async () => {
      try {
        setIsSearchingOnline(true);
        const results = await searchAnyLocation(trimmed);
        if (results && results.length > 0) {
          setLocationSuggestions((prev) => {
            const combined = [...prev];
            results.forEach((r) => {
              if (!combined.some((c) => c.name.toLowerCase() === r.name.toLowerCase())) {
                combined.push(r);
              }
            });
            return combined.slice(0, 8);
          });
        }
      } catch {
        // Fallback to local
      } finally {
        setIsSearchingOnline(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [locationInput]);

  // Detect GPS Location
  const handleUseGpsLocation = async () => {
    setIsGpsLocating(true);
    setGpsError(null);
    try {
      const res = await detectUserLocationViaGps();
      setActiveLocation({
        name: res.formattedLocation || 'मेरी GPS लोकेशन',
        coords: res.coords,
      });
      setLocationInput('');
      setShowDropdown(false);
    } catch {
      setGpsError('GPS लोकेशन नहीं मिल सकी। कृपया नीचे दिए गए शहरों में से चुनें या नाम टाइप करें।');
      setTimeout(() => setGpsError(null), 4000);
    } finally {
      setIsGpsLocating(false);
    }
  };

  // Compute nearby toll plazas sorted by distance from activeLocation
  const nearbyPlazas = useMemo(() => {
    const userCoords = activeLocation.coords;

    let list = ALL_DIRECTORY_PLAZAS.map((plaza) => {
      let distanceKm = 99999;
      if (userCoords && plaza.coordinates) {
        distanceKm = calculateHaversineDistance(
          userCoords[0],
          userCoords[1],
          plaza.coordinates[0],
          plaza.coordinates[1]
        );
      }
      return {
        ...plaza,
        distanceFromUserKm: Math.round(distanceKm),
      };
    });

    // Distance Radius Filter
    if (userCoords && maxRadiusKm < 9000) {
      list = list.filter((p) => p.distanceFromUserKm <= maxRadiusKm);
    }

    // State Filter
    if (selectedState !== 'all') {
      list = list.filter((p) => p.state.toLowerCase().includes(selectedState.toLowerCase()));
    }

    // Optional text filter (plaza name or highway)
    if (textFilter.trim()) {
      const tf = textFilter.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(tf) ||
          p.highway.toLowerCase().includes(tf) ||
          p.state.toLowerCase().includes(tf)
      );
    }

    // Sort by nearest distance first
    list.sort((a, b) => a.distanceFromUserKm - b.distanceFromUserKm);

    return list;
  }, [activeLocation, maxRadiusKm, selectedState, textFilter]);

  // Ensure a plaza is selected
  useEffect(() => {
    if (nearbyPlazas.length > 0) {
      if (!nearbyPlazas.some((p) => p.id === selectedPlaza.id)) {
        setSelectedPlaza(nearbyPlazas[0]);
      }
    }
  }, [nearbyPlazas, selectedPlaza.id]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 relative max-h-[92vh] flex flex-col overflow-hidden text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-100 flex-shrink-0 gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center font-bold shadow-md shadow-amber-500/20 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                  आस-पास के टोल प्लाजा व रेट कार्ड (Nearby Toll Finder)
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-300">
                  लोकेशन अनुसार टोल खोजें
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                टोल का नाम जाने बिना अपना <strong>शहर, गाँव या लोकेशन</strong> डालें — आस-पास के सभी टोल गेट्स, दूरी और ताज़ा <strong>FASTag रेट कार्ड</strong> तुरंत देखें।
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Location Search & Quick Hub Chips Area */}
        <div className="py-3 border-b border-slate-100 flex-shrink-0 bg-slate-50/60 -mx-4 sm:-mx-6 px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Search Input for Location */}
            <div className="relative flex-1">
              <MapPin className="w-4 h-4 text-rose-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="अपना शहर, कस्बा या गाँव खोजें (जैसे Jaipur, Gurugram, Agra, Pune, Kanpur)..."
                value={locationInput}
                onChange={(e) => {
                  setLocationInput(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                className="w-full pl-10 pr-24 py-2 bg-white border border-slate-300 hover:border-slate-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs sm:text-sm font-medium text-slate-900 shadow-xs"
              />

              {/* GPS Button inside search */}
              <button
                type="button"
                onClick={handleUseGpsLocation}
                disabled={isGpsLocating}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg flex items-center gap-1 transition cursor-pointer"
                title="Use current GPS location"
              >
                {isGpsLocating ? (
                  <Loader2 className="w-3 h-3 animate-spin text-amber-700" />
                ) : (
                  <Navigation className="w-3 h-3 text-amber-700 rotate-45" />
                )}
                <span>मेरी लोकेशन</span>
              </button>

              {/* Autocomplete Dropdown */}
              {showDropdown && locationSuggestions.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-slate-100 animate-in fade-in duration-100">
                  <div className="p-2 bg-slate-50 text-[10px] font-semibold text-slate-500 flex items-center justify-between">
                    <span>स्थान चुनें / Select Location</span>
                    {isSearchingOnline && <Loader2 className="w-3 h-3 animate-spin text-amber-600" />}
                  </div>
                  {locationSuggestions.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setActiveLocation({
                          name: item.name,
                          coords: item.coords,
                        });
                        setLocationInput(item.name);
                        setShowDropdown(false);
                      }}
                      className="w-full p-2.5 text-left hover:bg-amber-50/70 transition flex items-center justify-between text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <div>
                          <strong className="text-slate-900 font-bold">{item.name}</strong>
                          {item.hindiName && (
                            <span className="text-slate-500 ml-1.5 font-normal">({item.hindiName})</span>
                          )}
                          <div className="text-[10px] text-slate-400">
                            {item.district ? `${item.district}, ` : ''}{item.state}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        टोल खोजें →
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Distance Radius Filter Buttons */}
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs shrink-0 self-start sm:self-auto overflow-x-auto w-full sm:w-auto">
              <span className="text-[10px] font-bold text-slate-400 uppercase px-1.5 shrink-0">दूरी:</span>
              {[
                { label: '50 km', val: 50 },
                { label: '100 km', val: 100 },
                { label: '200 km', val: 200 },
                { label: 'सभी (All)', val: 9999 },
              ].map((r) => (
                <button
                  key={r.val}
                  type="button"
                  onClick={() => setMaxRadiusKm(r.val)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                    maxRadiusKm === r.val
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {gpsError && (
            <div className="mt-1 text-[11px] text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-md">
              {gpsError}
            </div>
          )}

          {/* Quick Hub Pills for Instant Click */}
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-0.5">
              लोकप्रिय शहर:
            </span>
            {POPULAR_HUBS.map((hub) => {
              const isActive = activeLocation.name.toLowerCase() === hub.name.toLowerCase();
              return (
                <button
                  key={hub.name}
                  type="button"
                  onClick={() => {
                    setActiveLocation({
                      name: hub.name,
                      coords: hub.coords,
                    });
                    setLocationInput(hub.name);
                    setShowDropdown(false);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-medium transition cursor-pointer border ${
                    isActive
                      ? 'bg-amber-600 text-white border-amber-600 font-bold shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {hub.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Current Search Banner Status */}
        <div className="py-2 px-1 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-600">
              <strong>{activeLocation.name}</strong> के आस-पास मिले:{' '}
              <strong className="text-amber-800 font-bold">{nearbyPlazas.length} टोल प्लाजा</strong>
              {maxRadiusKm < 9000 && <span className="text-slate-400 ml-1">({maxRadiusKm} km दायरे में)</span>}
            </span>
          </div>

          {/* State Filter dropdown & direct toll name search */}
          <div className="flex items-center gap-2 ml-auto">
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-700 focus:outline-none focus:border-amber-500"
            >
              <option value="all">सभी राज्य (All States)</option>
              {uniqueStates.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* Direct text filter */}
            <input
              type="text"
              placeholder="टोल नाम से छाँटें..."
              value={textFilter}
              onChange={(e) => setTextFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 w-32 sm:w-40 focus:outline-none focus:border-amber-500 hidden xs:block"
            />
          </div>
        </div>

        {/* Mobile Tab Switcher: List vs Rate Card */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl my-2 md:hidden flex-shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('list')}
            className={`py-1.5 text-xs font-bold rounded-lg transition ${
              mobileTab === 'list'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            आस-पास के टोल ({nearbyPlazas.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('details')}
            className={`py-1.5 text-xs font-bold rounded-lg transition ${
              mobileTab === 'details'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            रेट कार्ड ({selectedPlaza.name.split(' ')[0]})
          </button>
        </div>

        {/* Body: Two columns (Plaza list on left, detailed rate card on right) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 flex-1 overflow-hidden pt-2">
          {/* Left Column: Nearby Plaza List */}
          <div
            className={`md:col-span-5 overflow-y-auto space-y-2 pr-1 ${
              mobileTab === 'details' ? 'hidden md:block' : 'block'
            }`}
          >
            {nearbyPlazas.length === 0 ? (
              <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-300 p-4">
                <Compass className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <div className="font-bold text-slate-700 text-sm">
                  {maxRadiusKm < 9000 ? `${maxRadiusKm} km दायरे में कोई टोल नहीं मिला` : 'कोई टोल प्लाजा नहीं मिला'}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  दायरा बढ़ाकर <strong>"सभी (All)"</strong> पर क्लिक करें या किसी अन्य शहर का नाम टाइप करें।
                </p>
                <button
                  type="button"
                  onClick={() => setMaxRadiusKm(9999)}
                  className="mt-3 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg cursor-pointer transition shadow-xs"
                >
                  सभी टोल प्लाजा देखें (Show All)
                </button>
              </div>
            ) : (
              nearbyPlazas.map((plaza, idx) => {
                const isSelected = selectedPlaza.id === plaza.id;
                const dist = plaza.distanceFromUserKm;
                const isVeryClose = dist <= 40;
                const isModerate = dist > 40 && dist <= 100;

                return (
                  <button
                    key={plaza.id}
                    onClick={() => {
                      setSelectedPlaza(plaza);
                      setMobileTab('details'); // Auto-switch to details on mobile click
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition relative cursor-pointer ${
                      isSelected
                        ? 'border-amber-600 bg-amber-50/80 ring-2 ring-amber-500/20 shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center font-mono">
                          {idx + 1}
                        </span>
                        <div className="font-bold text-slate-900 text-xs sm:text-sm line-clamp-1">
                          {plaza.name}
                        </div>
                      </div>

                      {/* Distance Badge */}
                      {dist < 9000 ? (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 font-mono flex items-center gap-0.5 ${
                            isVeryClose
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              : isModerate
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          <span>{isVeryClose ? '🟢' : isModerate ? '🟡' : '📍'}</span>
                          <span>{dist} km दूर</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                          Car: {formatINR(plaza.rates.car.single)}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 mt-1 line-clamp-1 pl-6">
                      <strong className="text-slate-700 font-semibold">{plaza.highway}</strong>
                      <span className="mx-1">•</span>
                      <span>{plaza.state}</span>
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-slate-100 pl-6 flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">
                        कार टोल: <strong className="text-amber-800 font-bold">{formatINR(plaza.rates.car.single)}</strong>
                        <span className="text-slate-400 text-[10px] ml-1">(वापसी: {formatINR(plaza.rates.car.return)})</span>
                      </span>
                      <span className="text-amber-700 font-bold flex items-center gap-0.5 text-[10px]">
                        <span>दरें देखें</span>
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Selected Plaza Rate Matrix & Comprehensive Info */}
          <div
            className={`md:col-span-7 bg-slate-50/90 rounded-2xl border border-slate-200 p-3.5 sm:p-5 flex flex-col justify-between overflow-y-auto ${
              mobileTab === 'list' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div>
              {/* Header Info of Selected Plaza */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3 pb-3 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-extrabold text-slate-900 text-base sm:text-lg">
                      {selectedPlaza.name}
                    </h4>
                    {selectedPlaza.highwayType && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-amber-100 text-amber-900 border border-amber-300">
                        {selectedPlaza.highwayType.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-amber-900 mt-1">
                    🛣️ {selectedPlaza.highway}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    📍 {selectedPlaza.state} • Concessionaire: <strong>{selectedPlaza.operator}</strong>
                  </div>

                  {/* Distance Callout */}
                  {selectedPlaza.distanceFromUserKm !== undefined && selectedPlaza.distanceFromUserKm < 9000 && (
                    <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-semibold">
                      <span>📍</span>
                      <span>
                        आपके चुने स्थान (<strong>{activeLocation.name}</strong>) से मात्र{' '}
                        <strong className="font-bold text-emerald-800">{selectedPlaza.distanceFromUserKm} km</strong> दूरी पर
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-2.5 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>FASTag 100% Active</span>
                  </span>

                  {/* Direct Google Maps Direction Link */}
                  {selectedPlaza.coordinates && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${selectedPlaza.coordinates[0]},${selectedPlaza.coordinates[1]}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition shadow-xs cursor-pointer"
                      title="Open Toll Plaza Location in Google Maps"
                    >
                      <Navigation className="w-3 h-3 text-blue-600" />
                      <span>Google Maps पर देखें</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Complete Tariff Table for all Vehicle Categories */}
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-amber-600" />
                  <span>आधिकारिक वाहन दरें / Standard Vehicle Class Tariff Rates (NHAI)</span>
                </span>
                <span className="text-[10px] text-slate-500 font-normal">FASTag Rates 2026</span>
              </div>

              <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-xs">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-100/90 text-slate-700 border-b border-slate-200 font-bold text-[11px]">
                      <th className="p-2.5">वाहन वर्ग (Vehicle Category)</th>
                      <th className="p-2.5 text-right">एक तरफ (Single)</th>
                      <th className="p-2.5 text-right">वापसी (Return 24h)</th>
                      <th className="p-2.5 text-right">मासिक पास (Monthly)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {[
                      { name: 'कार / जीप / वैन / EV', sub: 'Car / Jeep / Van / EV', rates: selectedPlaza.rates.car, icon: '🚗' },
                      { name: 'एलसीवी / मिनी-बस', sub: 'LCV / Mini-Bus', rates: selectedPlaza.rates.lcv, icon: '🚐' },
                      { name: 'बस / 2-एक्सल ट्रक', sub: 'Bus / 2-Axle Truck', rates: selectedPlaza.rates.bus_truck_2axle, icon: '🚌' },
                      { name: '3-एक्सल कमर्शियल', sub: '3-Axle Commercial', rates: selectedPlaza.rates.truck_3axle, icon: '🚛' },
                      { name: 'भारी वाहन (4-6 एक्सल)', sub: 'MAV / Heavy (4-6 Axle)', rates: selectedPlaza.rates.heavy_4_6axle, icon: '🚚' },
                      { name: 'ओवरसाइज्ड (7+ एक्सल)', sub: 'Oversized (7+ Axle)', rates: selectedPlaza.rates.oversized_7axle, icon: '🏗️' },
                    ].map((row, idx) => (
                      <tr key={idx} className="hover:bg-amber-50/30 transition">
                        <td className="p-2.5 font-medium text-slate-800">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{row.icon}</span>
                            <div>
                              <div className="font-bold text-slate-900">{row.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono">{row.sub}</div>
                            </div>
                          </div>
                        </td>
                        <td className="p-2.5 text-right font-bold text-amber-800 font-mono text-sm">
                          {formatINR(row.rates.single)}
                        </td>
                        <td className="p-2.5 text-right text-slate-700 font-semibold font-mono">
                          {formatINR(row.rates.return)}
                        </td>
                        <td className="p-2.5 text-right text-slate-600 font-mono text-[11px]">
                          {formatINR(row.rates.monthly)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Plaza Facilities */}
              {selectedPlaza.facilities && selectedPlaza.facilities.length > 0 && (
                <div className="mt-3.5">
                  <div className="text-[11px] text-slate-600 font-bold mb-1.5">
                    टोल प्लाजा पर उपलब्ध सुविधाएं (Plaza Facilities):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedPlaza.facilities.map((fac, i) => (
                      <span
                        key={i}
                        className="text-[11px] bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-slate-700 font-medium flex items-center gap-1 shadow-xs"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{fac}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Helpline and tariff note */}
            <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
              <span className="flex items-center gap-1 text-slate-700 font-medium">
                <Phone className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                NHAI इमरजेंसी व क्रेन हेल्पलाइन: <strong className="text-amber-800 font-mono text-sm">1033 (टोल फ्री)</strong>
              </span>
              <span className="text-[11px] text-slate-400">
                NHAI आधिकारिक 2026 टैरिफ गजट अनुसार सत्यापित
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between flex-shrink-0">
          <div className="text-[11px] text-slate-500 hidden sm:block">
            💡 किसी भी स्थान से दूरी जानने के लिए ऊपर सर्च बॉक्स में अपना शहर या गाँव बदलें।
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition ml-auto cursor-pointer shadow-sm"
          >
            बंद करें / Close Directory
          </button>
        </div>
      </div>
    </div>
  );
};
