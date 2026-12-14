import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Wrench,
  PhoneCall,
  MapPin,
  Clock,
  Search,
  ExternalLink,
  ShieldCheck,
  Truck,
  CheckCircle2,
  MessageCircle,
  AlertTriangle,
  Zap,
  Disc,
  Building2,
  Star,
  Loader2,
  RotateCcw,
  Navigation,
  X,
  Info,
} from 'lucide-react';
import {
  LocationSuggestion,
  MechanicRouteAnalysis,
  ServiceCenter,
  ServiceCenterType,
  VehicleCategoryId,
} from '../types';
import { LocationSearchInput } from './LocationSearchInput';
import { getInstantCuratedMatches, searchAnyLocation } from '../utils/geoService';
import { matchesServiceCenterQuery } from '../utils/mechanicService';

interface MechanicsListProps {
  analysis: MechanicRouteAnalysis;
  allCenters: ServiceCenter[];
  selectedVehicle: VehicleCategoryId;
  isLoadingGoogle?: boolean;
  nearbySearchLabel?: string | null;
  searchStatusNote?: string | null;
  onSearchNearby?: (loc: LocationSuggestion) => void;
  onSearchByText?: (query: string) => void;
  onResetToRoute?: () => void;
  onSelectCenter?: (centerId: string) => void;
  highlightedCenterId?: string;
}

const CENTER_TYPE_META: Record<
  ServiceCenterType,
  { label: string; hindi: string; badgeClass: string; iconBg: string }
> = {
  mechanic: {
    label: 'Mechanic & Workshop',
    hindi: 'मैकेनिक / वर्कशॉप',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    iconBg: 'bg-orange-600',
  },
  service_center: {
    label: 'Authorized Service',
    hindi: 'सर्विस सेंटर',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    iconBg: 'bg-indigo-600',
  },
  towing: {
    label: 'Towing & Crane',
    hindi: 'टोइंग व क्रेन',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    iconBg: 'bg-rose-600',
  },
  tyre_puncture: {
    label: 'Tyre & Puncture',
    hindi: 'टायर व पंक्चर',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    iconBg: 'bg-amber-600',
  },
  ev_repair: {
    label: 'EV Service & Aid',
    hindi: 'ईवी रिपेयर',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    iconBg: 'bg-cyan-600',
  },
};

const WORKSHOP_INTENT_REGEX =
  /\b(mechanic|repair|service|workshop|garage|towing|crane|tyre|tire|puncture|ev|motors|maruti|tata|hyundai|mahindra|honda|toyota|kia|ashok|bharatbenz|ac|battery)\b/i;

export const MechanicsList: React.FC<MechanicsListProps> = ({
  analysis,
  allCenters,
  selectedVehicle,
  isLoadingGoogle = false,
  nearbySearchLabel = null,
  searchStatusNote = null,
  onSearchNearby,
  onSearchByText,
  onResetToRoute,
  onSelectCenter,
  highlightedCenterId,
}) => {
  const [scope, setScope] = useState<'route' | 'all'>('route');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'open_now' | ServiceCenterType>('all');
  const [nearbyInputText, setNearbyInputText] = useState(nearbySearchLabel || '');
  const [resolvingNearby, setResolvingNearby] = useState(false);
  const lastLiveSearchedTermRef = useRef<string>('');

  // Keep nearby input synchronized when route resets or external location search runs
  useEffect(() => {
    if (!nearbySearchLabel) {
      setNearbyInputText('');
    } else if (!nearbySearchLabel.startsWith('"')) {
      setNearbyInputText(nearbySearchLabel);
    }
  }, [nearbySearchLabel]);

  const isTextQueryMode = Boolean(
    nearbySearchLabel && nearbySearchLabel.startsWith('"') && nearbySearchLabel.endsWith('"')
  );

  const sourceList = nearbySearchLabel
    ? analysis.centers
    : scope === 'route'
    ? analysis.centers
    : allCenters;

  const { filteredCenters, expandedFromRoute } = useMemo(() => {
    const q = searchTerm.trim();
    const activeLiveQuery = isTextQueryMode
      ? nearbySearchLabel!.slice(1, -1).trim().toLowerCase()
      : '';
    // If results already came from a live Google search for this exact query, don't hide them with strict substring matching
    const shouldApplyTextFilter =
      Boolean(q) && !(isTextQueryMode && q.toLowerCase() === activeLiveQuery);

    const filterFn = (list: ServiceCenter[]) =>
      list.filter((center) => {
        const matchesSearch =
          !shouldApplyTextFilter || matchesServiceCenterQuery(center, q);

        const matchesType =
          typeFilter === 'all'
            ? true
            : typeFilter === 'open_now'
            ? Boolean(center.is24x7 || center.openNow)
            : center.centerType === typeFilter;

        return matchesSearch && matchesType;
      });

    const primaryResults = filterFn(sourceList);
    if (
      primaryResults.length === 0 &&
      !nearbySearchLabel &&
      scope === 'route' &&
      Boolean(q)
    ) {
      const directoryFallback = filterFn(allCenters);
      if (directoryFallback.length > 0) {
        return { filteredCenters: directoryFallback, expandedFromRoute: true };
      }
    }

    return { filteredCenters: primaryResults, expandedFromRoute: false };
  }, [
    sourceList,
    allCenters,
    nearbySearchLabel,
    isTextQueryMode,
    scope,
    searchTerm,
    typeFilter,
  ]);

  // Automatically trigger live Google Maps text search if local directory has 0 matches for a typed query
  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (!onSearchByText || trimmed.length < 3) return;
    if (filteredCenters.length > 0) return;
    if (typeFilter !== 'all') return;
    if (lastLiveSearchedTermRef.current.toLowerCase() === trimmed.toLowerCase()) return;

    const timer = setTimeout(() => {
      lastLiveSearchedTermRef.current = trimmed;
      onSearchByText(trimmed);
    }, 650);

    return () => clearTimeout(timer);
  }, [searchTerm, filteredCenters.length, typeFilter, onSearchByText]);

  const handleNearbySubmit = async (explicitText?: string) => {
    const text = (explicitText ?? nearbyInputText).trim();
    if (!text) return;

    // If user typed a workshop/brand/service query (e.g. "Tata workshop Jaipur", "towing"), run direct workshop search
    if (WORKSHOP_INTENT_REGEX.test(text) && onSearchByText) {
      lastLiveSearchedTermRef.current = text;
      onSearchByText(text);
      return;
    }

    if (!onSearchNearby) {
      if (onSearchByText) onSearchByText(text);
      return;
    }

    setResolvingNearby(true);
    try {
      const instant = getInstantCuratedMatches(text);
      const exactInstant = instant.find(
        (m) => m.name.toLowerCase() === text.toLowerCase()
      );
      if (exactInstant) {
        setNearbyInputText(exactInstant.name);
        setScope('route');
        onSearchNearby(exactInstant);
        return;
      }

      const geoResults = await searchAnyLocation(text);
      if (geoResults.length > 0) {
        setNearbyInputText(geoResults[0].name);
        setScope('route');
        onSearchNearby(geoResults[0]);
        return;
      }

      if (instant.length > 0) {
        setNearbyInputText(instant[0].name);
        setScope('route');
        onSearchNearby(instant[0]);
        return;
      }

      if (onSearchByText) {
        lastLiveSearchedTermRef.current = text;
        onSearchByText(text);
      }
    } finally {
      setResolvingNearby(false);
    }
  };

  const renderTypeIcon = (type: ServiceCenterType) => {
    switch (type) {
      case 'towing':
        return <Truck className="w-4 h-4" />;
      case 'service_center':
        return <Building2 className="w-4 h-4" />;
      case 'tyre_puncture':
        return <Disc className="w-4 h-4" />;
      case 'ev_repair':
        return <Zap className="w-4 h-4" />;
      default:
        return <Wrench className="w-4 h-4" />;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6">
      {/* Compact Header Bar */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-orange-950 text-white rounded-t-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-orange-300 uppercase tracking-wider mb-1">
              <Wrench className="w-3.5 h-3.5 text-orange-400" />
              <span>Google Maps Registered Mechanics & Service Centers</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white flex items-center gap-2 flex-wrap">
              <span>
                {nearbySearchLabel
                  ? `${analysis.totalCenters} Workshops Near ${nearbySearchLabel}`
                  : scope === 'route'
                  ? `${analysis.totalCenters} Mechanics & Workshops on This Route`
                  : `${allCenters.length} Highway & Google Listed Workshops`}
              </span>
              {isLoadingGoogle && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/10 text-orange-200 px-2 py-0.5 rounded-full">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Google Maps से खोज रहे हैं...</span>
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Google Maps पर पहले से रजिस्टर्ड मैकेनिक, ऑटो वर्कशॉप, टोइंग व अधिकृत सर्विस सेंटर — बिना किसी अलग रजिस्ट्रेशन के सीधे कॉल या नेविगेट करें।
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Google Maps Live: {analysis.googleLiveCount}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] text-slate-300 font-mono tabular-nums">
              <span>
                Open / 24x7: <strong className="text-emerald-300">{analysis.available24x7Count}</strong>
              </span>
              <span>•</span>
              <span>
                Towing: <strong className="text-orange-300">{analysis.towingCount}</strong>
              </span>
              <span>•</span>
              <span>
                Authorized: <strong className="text-sky-300">{analysis.authorizedCount}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Google Maps Nearby Location Picker */}
      {(onSearchNearby || onSearchByText) && (
        <div className="p-3 sm:p-4 bg-orange-50/50 border-b border-orange-100">
          <div className="flex flex-col md:flex-row md:items-end gap-2.5">
            <div className="flex-1">
              <LocationSearchInput
                label="Search Google Maps Workshops Near Any City / GPS"
                hindiLabel="किसी शहर, गाँव या वर्कशॉप नाम से Google मैकेनिक खोजें"
                placeholder="जैसे: Mathura, Jaipur, Gurgaon या Tata service center लिखें..."
                value={nearbyInputText}
                iconColorClass="text-orange-600"
                onManualTextChange={setNearbyInputText}
                onSelectLocation={(loc) => {
                  setNearbyInputText(loc.name);
                  setScope('route');
                  if (onSearchNearby) onSearchNearby(loc);
                }}
                onSubmitText={(txt) => {
                  void handleNearbySubmit(txt);
                }}
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleNearbySubmit()}
                disabled={resolvingNearby || isLoadingGoogle || !nearbyInputText.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:bg-orange-300 text-white text-xs font-bold transition cursor-pointer shrink-0 h-[42px] shadow-xs"
              >
                {resolvingNearby || isLoadingGoogle ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>खोजें (Search)</span>
              </button>

              {nearbySearchLabel && onResetToRoute && (
                <button
                  type="button"
                  onClick={() => {
                    setNearbyInputText('');
                    setSearchTerm('');
                    lastLiveSearchedTermRef.current = '';
                    onResetToRoute();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer shrink-0 h-[42px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>वापस सक्रिय रूट पर दिखाएं</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scope, Search & Filter Toolbar */}
      <div className="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          {/* Route vs All Toggle */}
          {!nearbySearchLabel ? (
            <div className="inline-grid grid-cols-2 p-1 bg-slate-200/80 rounded-xl border border-slate-200 w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={() => setScope('route')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  scope === 'route'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                इस मार्ग पर ({analysis.totalCenters})
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  scope === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                सभी डायरेक्टरी ({allCenters.length})
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-100 text-orange-900 border border-orange-200 text-xs font-bold">
              <Navigation className="w-3.5 h-3.5 text-orange-600" />
              <span>खोज परिणाम: {nearbySearchLabel}</span>
            </div>
          )}

          {/* Filter by keyword OR trigger live Google search */}
          <div className="flex items-center gap-1.5 flex-1 max-w-lg">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="वर्कशॉप नाम, शहर, ब्रांड (Maruti, Tata) या सर्विस खोजें..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchTerm.trim() && onSearchByText) {
                    e.preventDefault();
                    lastLiveSearchedTermRef.current = searchTerm.trim();
                    onSearchByText(searchTerm.trim());
                  }
                }}
                className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 text-slate-800"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    lastLiveSearchedTermRef.current = '';
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {onSearchByText && searchTerm.trim().length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  lastLiveSearchedTermRef.current = searchTerm.trim();
                  onSearchByText(searchTerm.trim());
                }}
                disabled={isLoadingGoogle}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-orange-600 disabled:bg-slate-400 text-white text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap"
                title="Google Maps पर पूरे भारत में खोजें"
              >
                Google खोज
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 font-medium font-mono tabular-nums shrink-0">
            {isLoadingGoogle
              ? 'Loading Google Maps...'
              : `Showing ${filteredCenters.length} of ${
                  expandedFromRoute ? allCenters.length : sourceList.length
                }`}
          </span>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: 'All (सभी)' },
            { id: 'open_now', label: 'Open Now / 24x7' },
            { id: 'service_center', label: 'Authorized Service' },
            { id: 'mechanic', label: 'Mechanic' },
            { id: 'towing', label: 'Towing / Crane' },
            { id: 'tyre_puncture', label: 'Puncture' },
          ].map((item) => {
            const active = typeFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTypeFilter(item.id as 'all' | 'open_now' | ServiceCenterType)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Centers List */}
      <div className="p-3 sm:p-5 space-y-3">
        {expandedFromRoute && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                सक्रिय मार्ग पर मैच नहीं मिला — पूरी डायरेक्टरी से <strong>{filteredCenters.length}</strong> मैचिंग परिणाम दिखाए जा रहे हैं।
              </span>
            </div>
            {onSearchByText && searchTerm.trim().length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  lastLiveSearchedTermRef.current = searchTerm.trim();
                  onSearchByText(searchTerm.trim());
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold cursor-pointer shrink-0"
              >
                Google पर और खोजें
              </button>
            )}
          </div>
        )}

        {searchStatusNote && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{searchStatusNote}</span>
          </div>
        )}

        {isLoadingGoogle && filteredCenters.length === 0 ? (
          <div className="text-center py-10 px-4 text-slate-500">
            <Loader2 className="w-9 h-9 mx-auto text-orange-500 animate-spin mb-2.5" />
            <p className="font-bold text-slate-800 text-sm">
              Google Maps से रजिस्टर्ड मैकेनिक और वर्कशॉप लोड हो रहे हैं...
            </p>
            <p className="text-xs text-slate-400 mt-1">
              कृपया कुछ सेकंड प्रतीक्षा करें।
            </p>
          </div>
        ) : filteredCenters.length === 0 ? (
          <div className="text-center py-8 px-4 text-slate-500">
            <Wrench className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="font-bold text-slate-700 text-sm">
              {nearbySearchLabel
                ? `${nearbySearchLabel} के पास इस फ़िल्टर में कोई वर्कशॉप नहीं मिला।`
                : scope === 'route'
                ? 'इस मार्ग कॉरिडोर में कोई मैचिंग मैकेनिक / सर्विस सेंटर नहीं मिला।'
                : 'कोई मैचिंग मैकेनिक / सर्विस सेंटर नहीं मिला।'}
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              आप फ़िल्टर हटाएं, नीचे बटन से Google Maps पर खोजें, या ऊपर किसी शहर का नाम चुनें।
            </p>
            <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
              {onSearchByText && searchTerm.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    lastLiveSearchedTermRef.current = searchTerm.trim();
                    onSearchByText(searchTerm.trim());
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-orange-600 text-white text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Google Maps पर "{searchTerm.trim()}" खोजें</span>
                </button>
              )}
              {(typeFilter !== 'all' || searchTerm) && (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setSearchTerm('');
                    lastLiveSearchedTermRef.current = '';
                  }}
                  className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition cursor-pointer"
                >
                  सभी फ़िल्टर हटाएं
                </button>
              )}
              {!nearbySearchLabel && scope === 'route' && (
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition cursor-pointer"
                >
                  सभी {allCenters.length} सेंटर देखें
                </button>
              )}
            </div>
          </div>
        ) : (
          filteredCenters.map((center, index) => {
            const meta = CENTER_TYPE_META[center.centerType] || CENTER_TYPE_META.mechanic;
            const isHighlighted = highlightedCenterId === center.id;
            const cleanTel = (center.helplineNumber || '').replace(/[^0-9+]/g, '');
            const hasPhone = cleanTel.length >= 6;
            const cleanWa = (center.whatsappNumber || '').replace(/[^0-9]/g, '');
            const waUrl = cleanWa
              ? `https://wa.me/${cleanWa.length === 10 ? `91${cleanWa}` : cleanWa}?text=${encodeURIComponent(
                  `नमस्ते ${center.shopName}, मुझे हाईवे ब्रेकडाउन सहायता चाहिए।`
                )}`
              : null;
            const fallbackMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${center.coordinates[0]},${center.coordinates[1]}`)}`;
            const mapsUrl = (() => {
              if (!center.googleMapsUri) return fallbackMapsUrl;
              try {
                const parsed = new URL(center.googleMapsUri);
                return parsed.protocol === 'https:' || parsed.protocol === 'http:'
                  ? parsed.toString()
                  : fallbackMapsUrl;
              } catch {
                return fallbackMapsUrl;
              }
            })();

            return (
              <div
                key={center.id}
                id={`mechanic-${center.id}`}
                onClick={() => onSelectCenter && onSelectCenter(center.id)}
                className={`group p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer ${
                  isHighlighted
                    ? 'border-orange-500 bg-orange-50/60 shadow-sm ring-2 ring-orange-400/30'
                    : 'border-slate-200 bg-white hover:border-orange-300 hover:bg-orange-50/15'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  {/* Left Details */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl ${meta.iconBg} text-white flex flex-col items-center justify-center font-bold shadow-xs shrink-0`}
                    >
                      {renderTypeIcon(center.centerType)}
                      <span className="text-[9px] font-mono tabular-nums leading-none mt-0.5">
                        M{index + 1}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${meta.badgeClass}`}
                        >
                          {meta.hindi}
                        </span>

                        {center.isGoogleVerified && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                            <ShieldCheck className="w-3 h-3 text-blue-600" />
                            <span>Google Maps Listed</span>
                          </span>
                        )}

                        {typeof center.rating === 'number' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 font-mono tabular-nums">
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                            <span>{center.rating.toFixed(1)}</span>
                            {typeof center.userRatingCount === 'number' && (
                              <span className="text-amber-700 font-normal">
                                ({center.userRatingCount})
                              </span>
                            )}
                          </span>
                        )}

                        {center.is24x7 ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            24x7 SOS
                          </span>
                        ) : center.openNow === true ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Open Now
                          </span>
                        ) : center.openNow === false ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Closed Now
                          </span>
                        ) : null}

                        {!nearbySearchLabel && scope === 'route' && center.kmFromStart > 0 && (
                          <span className="text-[11px] font-mono tabular-nums font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                            Km {center.kmFromStart}
                          </span>
                        )}

                        {center.brandAuthorized && (
                          <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                            {center.brandAuthorized}
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1.5 group-hover:text-orange-700 transition">
                        {center.shopName}
                      </h4>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 mt-1">
                        <span className="flex items-center gap-1 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                          <span>
                            {center.city}
                            {center.state && center.state !== center.city ? `, ${center.state}` : ''}
                          </span>
                        </span>
                        {center.highway && (
                          <>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-500">{center.highway}</span>
                          </>
                        )}
                        {center.distanceFromRouteKm > 0 && (
                          <span className="text-slate-500 font-mono tabular-nums">
                            ({center.distanceFromRouteKm} km{' '}
                            {nearbySearchLabel
                              ? 'away'
                              : scope === 'route'
                              ? 'from route'
                              : 'away'}
                            )
                          </span>
                        )}
                      </div>

                      {center.address && (
                        <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                          {center.address}
                        </p>
                      )}

                      {/* Services Row */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {center.services.map((srv, sIdx) => (
                          <span
                            key={sIdx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>{srv}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Actions Column */}
                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <div className="flex items-center gap-1 text-xs text-slate-700 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-orange-600" />
                      <span>{center.timing}</span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {hasPhone && (
                        <a
                          href={`tel:${cleanTel}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-mono tabular-nums shadow-xs transition min-h-[36px]"
                          title={`कॉल करें: ${center.helplineNumber}`}
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>{center.helplineNumber}</span>
                        </a>
                      )}

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-200 text-xs font-semibold transition min-h-[36px]"
                          title="WhatsApp पर लोकेशन भेजें"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">WhatsApp</span>
                        </a>
                      )}

                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-orange-600 text-white text-xs font-semibold transition min-h-[36px]"
                        title="Google Maps पर रास्ता व रिव्यू देखें"
                      >
                        <span>Google Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Emergency Helpline Tip Footer */}
      <div className="px-4 py-3 bg-orange-50/70 border-t border-orange-100 flex items-start gap-2 text-xs text-orange-950 rounded-b-2xl">
        <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
        <div>
          <strong>आपातकालीन सहायता (Highway Emergency):</strong> किसी भी नेशनल हाईवे पर दुर्घटना या गंभीर खराबी के लिए <strong>NHAI Helpline 1033</strong> पर निःशुल्क कॉल करें। Google Maps पर लिस्टेड किसी भी वर्कशॉप का पूरा नंबर, फोटो व लाइव दिशा देखने के लिए <strong>"Google Maps"</strong> बटन दबाएं।
        </div>
      </div>
    </div>
  );
};
