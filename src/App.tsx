import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { RouteSelector } from './components/RouteSelector';
import { InteractiveMap } from './components/InteractiveMap';
import { TollPlazaList } from './components/TollPlazaList';
import { FuelCalculatorModal } from './components/FuelCalculatorModal';
import { PlazaDirectoryModal } from './components/PlazaDirectoryModal';
import { FastagRulesModal } from './components/FastagRulesModal';
import { PrintableReportModal } from './components/PrintableReportModal';
import { DisclaimerModal } from './components/DisclaimerModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { AccuracyReminderModal } from './components/AccuracyReminderModal';
import { ContactModal } from './components/ContactModal';

import { PRESET_ROUTES } from './data/routesData';
import {
  MechanicRouteAnalysis,
  FuelSettings, 
  JourneyType, 
  PaymentMode, 
  VehicleCategoryId,
  LocationSuggestion,
  RouteOption,
  ServiceCenter,
} from './types';
import { calculateTripSummary, getOrCreateRoute, formatINR } from './utils/calculator';
import { fetchMultipleRouteOptions } from './utils/geoService';
import { RouteOptionSelector } from './components/RouteOptionSelector';
import { CngStationsList } from './components/CngStationsList';
import { getCngStationsForRoute } from './utils/cngService';
import { EvChargingStationsList } from './components/EvChargingStationsList';
import { getEvStationsForRoute } from './utils/evService';
import { computeRouteTrafficCongestion } from './utils/trafficService';
import { VisitorCounter } from './components/VisitorCounter';
import { getVisitorStats } from './utils/visitorService';
import { MechanicsList } from './components/MechanicsList';
import {
  fetchGoogleMechanicsAlongRoute,
  fetchGoogleMechanicsByText,
  fetchGoogleMechanicsNearbyDetailed,
  getAllMergedMechanics,
  getMechanicsForRoute,
  getNearbyCuratedMechanics,
  searchCuratedMechanics,
} from './utils/mechanicService';
import { calculateHaversineDistance } from './utils/calculator';
import { 
  resolveFuelMarketForLocation,
  getStateFuelRates, 
  getPriceForFuelType, 
  getDailyRevisionTimestamp 
} from './utils/fuelPriceService';
import heroHighwayImg from './assets/images/hero_highway_mobility_1797071533247.jpg';
import { 
  HelpCircle, 
  Compass,
  PhoneCall,
  Fuel,
  Zap,
  Wrench,
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  Navigation,
  Mail
} from 'lucide-react';

export default function App() {
  // Preset or Custom Route
  const [selectedPresetId, setSelectedPresetId] = useState<string>('delhi-agra');

  // Google Maps Platform Quota Handling
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Origin & Destination state
  const [originLocation, setOriginLocation] = useState<LocationSuggestion>({
    name: 'Delhi NCR',
    hindiName: 'दिल्ली एनसीआर',
    state: 'Delhi',
    type: 'city',
    coords: [28.6139, 77.209],
  });

  const [destLocation, setDestLocation] = useState<LocationSuggestion>({
    name: 'Agra',
    hindiName: 'आगरा',
    state: 'Uttar Pradesh',
    type: 'city',
    coords: [27.1767, 78.0081],
  });

  // Multiple Route Options (NHAI vs State Highway)
  const [availableRoutes, setAvailableRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
  const [isRouteLoading, setIsRouteLoading] = useState<boolean>(false);

  // Fare preferences
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleCategoryId>('car');
  const [journeyType, setJourneyType] = useState<JourneyType>('single');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('fastag');

  const [fuelSettings, setFuelSettings] = useState<FuelSettings>(() => {
    const initialState = resolveFuelMarketForLocation({
      name: 'Delhi NCR',
      state: 'Delhi',
      coords: [28.6139, 77.209],
    });
    const initialRates = getStateFuelRates(initialState);
    return {
      fuelType: 'petrol',
      fuelPricePerUnit: initialRates.petrol,
      mileageKmPerUnit: 16.5,
      autoUpdateDailyRates: true,
      selectedStateOrCity: initialState,
      lastUpdatedDate: getDailyRevisionTimestamp(),
      isCustomPrice: false,
    };
  });

  // Auto-sync daily fuel rate whenever Departure location changes
  const originCoordLat = originLocation.coords[0];
  const originCoordLng = originLocation.coords[1];
  useEffect(() => {
    setFuelSettings((prev) => {
      if (prev.autoUpdateDailyRates === false) return prev;
      const stateKey = resolveFuelMarketForLocation(originLocation);
      const rates = getStateFuelRates(stateKey);
      const livePrice = getPriceForFuelType(rates, prev.fuelType);
      return {
        ...prev,
        selectedStateOrCity: stateKey,
        fuelPricePerUnit: livePrice,
        lastUpdatedDate: getDailyRevisionTimestamp(),
        isCustomPrice: false,
      };
    });
  }, [originLocation.name, originLocation.state, originLocation.district, originCoordLat, originCoordLng]);

  // Modals state
  const [isFuelModalOpen, setIsFuelModalOpen] = useState(false);
  const [isDirectoryModalOpen, setIsDirectoryModalOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isDisclaimerModalOpen, setIsDisclaimerModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isAccuracyModalOpen, setIsAccuracyModalOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [highlightedPlazaId, setHighlightedPlazaId] = useState<string | undefined>(undefined);

  // Show accuracy reminder popup once automatically unless user opted out or dismissed this session
  useEffect(() => {
    try {
      const hiddenForever = localStorage.getItem('tollcalc_hide_accuracy_popup') === '1';
      const seenSession = sessionStorage.getItem('tollcalc_seen_accuracy_popup') === '1';
      if (hiddenForever || seenSession) return;
      const timer = setTimeout(() => {
        setIsAccuracyModalOpen(true);
      }, 650);
      return () => clearTimeout(timer);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const handleCloseAccuracyModal = (dontShowAgain: boolean) => {
    setIsAccuracyModalOpen(false);
    try {
      sessionStorage.setItem('tollcalc_seen_accuracy_popup', '1');
      if (dontShowAgain) {
        localStorage.setItem('tollcalc_hide_accuracy_popup', '1');
      }
    } catch {
      // Ignore storage errors
    }
  };

  // CNG Stations State
  const [showCngPumps, setShowCngPumps] = useState<boolean>(true);
  const [highlightedCngStationId, setHighlightedCngStationId] = useState<string | undefined>(undefined);

  // EV Charging Stations State
  const [showEvChargers, setShowEvChargers] = useState<boolean>(true);
  const [highlightedEvStationId, setHighlightedEvStationId] = useState<string | undefined>(undefined);

  // Google Maps Registered Mechanics & Curated Highway Workshops State
  const [googleRouteMechanics, setGoogleRouteMechanics] = useState<ServiceCenter[]>([]);
  const [googleNearbyMechanics, setGoogleNearbyMechanics] = useState<ServiceCenter[] | null>(null);
  const [nearbySearchLabel, setNearbySearchLabel] = useState<string | null>(null);
  const [mechanicsSearchNote, setMechanicsSearchNote] = useState<string | null>(null);
  const [isLoadingMechanics, setIsLoadingMechanics] = useState<boolean>(false);
  const [showMechanics, setShowMechanics] = useState<boolean>(true);
  const [highlightedMechanicId, setHighlightedMechanicId] = useState<string | undefined>(undefined);
  const googleRouteCacheRef = useRef<Record<string, ServiceCenter[]>>({});

  const [activeCorridorTab, setActiveCorridorTab] = useState<'tolls' | 'cng' | 'ev' | 'mechanics'>('tolls');

  // Whenever originLocation or destLocation changes, fetch dual route options (NHAI vs State Highway)
  useEffect(() => {
    let isMounted = true;
    setIsRouteLoading(true);

    async function computeRoutes() {
      try {
        const routes = await fetchMultipleRouteOptions(
          originLocation.coords,
          destLocation.coords,
          originLocation.name,
          destLocation.name
        );

        if (!isMounted) return;

        setAvailableRoutes(routes);

        if (selectedPresetId) {
          const idx = routes.findIndex((r) => r.id === selectedPresetId);
          setSelectedRouteIndex(idx >= 0 ? idx : 0);
        } else {
          setSelectedRouteIndex(0);
        }
        setIsRouteLoading(false);
      } catch {
        if (isMounted) {
          setIsRouteLoading(false);
        }
      }
    }

    computeRoutes();

    return () => {
      isMounted = false;
    };
  }, [originLocation, destLocation, selectedPresetId]);

  // Current active route object
  const currentRoute: RouteOption = useMemo(() => {
    if (availableRoutes.length > 0 && availableRoutes[selectedRouteIndex]) {
      return availableRoutes[selectedRouteIndex];
    }
    if (selectedPresetId) {
      const preset = PRESET_ROUTES.find((p) => p.id === selectedPresetId);
      if (preset) return preset;
    }
    return getOrCreateRoute(
      originLocation.name,
      destLocation.name,
      originLocation.coords,
      destLocation.coords
    );
  }, [availableRoutes, selectedRouteIndex, selectedPresetId, originLocation, destLocation]);

  // Trip Summary (recalculated on journey type, payment mode, fuel, or route change)
  const tripSummary = useMemo(() => {
    return calculateTripSummary(
      currentRoute,
      selectedVehicle,
      journeyType,
      paymentMode,
      fuelSettings
    );
  }, [currentRoute, selectedVehicle, journeyType, paymentMode, fuelSettings]);

  // CNG Analysis along current route
  const cngAnalysis = useMemo(() => {
    return getCngStationsForRoute(
      currentRoute,
      fuelSettings.fuelPricePerUnit,
      fuelSettings.mileageKmPerUnit
    );
  }, [currentRoute, fuelSettings]);

  // EV Charging Stations Analysis along current route
  const evAnalysis = useMemo(() => {
    return getEvStationsForRoute(
      currentRoute,
      fuelSettings.fuelType === 'ev' ? fuelSettings.fuelPricePerUnit : 19.5,
      fuelSettings.fuelType === 'ev' ? fuelSettings.mileageKmPerUnit : 6.2
    );
  }, [currentRoute, fuelSettings]);

  // Fetch live Google Maps registered mechanics & workshops along the active route
  useEffect(() => {
    let mounted = true;
    const routeKey = `${currentRoute.id}:${currentRoute.originCoords.join(',')}:${currentRoute.destCoords.join(',')}:${currentRoute.distanceKm}`;

    if (googleRouteCacheRef.current[routeKey]) {
      setGoogleRouteMechanics(googleRouteCacheRef.current[routeKey]);
      return;
    }

    setIsLoadingMechanics(true);
    const timer = setTimeout(() => {
      fetchGoogleMechanicsAlongRoute(currentRoute)
        .then((centers) => {
          if (!mounted) return;
          googleRouteCacheRef.current[routeKey] = centers;
          setGoogleRouteMechanics(centers);
        })
        .catch(() => {
          // Curated highway mechanics remain available if Places API call fails
        })
        .finally(() => {
          if (mounted) {
            setIsLoadingMechanics(false);
          }
        });
    }, 250);

    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [currentRoute]);

  // Reset nearby override when origin or destination changes
  useEffect(() => {
    setGoogleNearbyMechanics(null);
    setNearbySearchLabel(null);
    setMechanicsSearchNote(null);
  }, [originLocation, destLocation]);

  // Highway Mechanics & Google Maps Registered Service Centers along current route
  const mechanicAnalysis: MechanicRouteAnalysis = useMemo(() => {
    if (googleNearbyMechanics !== null && nearbySearchLabel !== null) {
      return {
        centers: googleNearbyMechanics,
        totalCenters: googleNearbyMechanics.length,
        available24x7Count: googleNearbyMechanics.filter((c) => c.is24x7 || c.openNow).length,
        towingCount: googleNearbyMechanics.filter(
          (c) =>
            c.centerType === 'towing' ||
            c.services.some((s) => s.toLowerCase().includes('towing') || s.toLowerCase().includes('crane'))
        ).length,
        authorizedCount: googleNearbyMechanics.filter((c) => c.centerType === 'service_center').length,
        googleLiveCount: googleNearbyMechanics.filter((c) => c.isGoogleVerified).length,
      };
    }
    return getMechanicsForRoute(currentRoute, googleRouteMechanics);
  }, [currentRoute, googleRouteMechanics, googleNearbyMechanics, nearbySearchLabel]);

  const allMergedMechanics = useMemo(() => {
    const combinedGoogle = [...(googleNearbyMechanics || []), ...googleRouteMechanics];
    return getAllMergedMechanics(combinedGoogle, originLocation.coords);
  }, [googleRouteMechanics, googleNearbyMechanics, originLocation.coords]);

  // Real-Time Traffic Congestion Analysis along current route
  const [showTraffic, setShowTraffic] = useState<boolean>(true);
  const trafficAnalysis = useMemo(() => {
    return computeRouteTrafficCongestion(currentRoute);
  }, [currentRoute]);

  // Handlers
  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = PRESET_ROUTES.find((p) => p.id === presetId);
    if (preset) {
      setOriginLocation({
        name: preset.origin,
        state: 'India',
        type: 'city',
        coords: preset.originCoords,
      });
      setDestLocation({
        name: preset.destination,
        state: 'India',
        type: 'city',
        coords: preset.destCoords,
      });
    }
  };

  const handleSelectOriginLocation = (loc: LocationSuggestion) => {
    setSelectedPresetId('');
    setOriginLocation(loc);
  };

  const handleSelectDestLocation = (loc: LocationSuggestion) => {
    setSelectedPresetId('');
    setDestLocation(loc);
  };

  const handleSwapCities = () => {
    setSelectedPresetId('');
    const temp = originLocation;
    setOriginLocation(destLocation);
    setDestLocation(temp);
  };

  const handlePlazaSelect = (id: string) => {
    setHighlightedPlazaId(id);
    setActiveCorridorTab('tolls');
    const element = document.getElementById(`plaza-${id}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCngStationSelect = (stationId: string) => {
    setHighlightedCngStationId(stationId);
    setActiveCorridorTab('cng');
    const element = document.getElementById(`cng-station-${stationId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleEvStationSelect = (stationId: string) => {
    setHighlightedEvStationId(stationId);
    setActiveCorridorTab('ev');
    const element = document.getElementById(`ev-station-${stationId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleMechanicSelect = (centerId: string) => {
    setHighlightedMechanicId(centerId);
    setActiveCorridorTab('mechanics');
    const element = document.getElementById(`mechanic-${centerId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const mergeDeduplicatedMechanics = (
    primary: ServiceCenter[],
    secondary: ServiceCenter[]
  ): ServiceCenter[] => {
    const merged: ServiceCenter[] = [...primary];
    const seen = new Set(primary.map((c) => c.id));
    for (const item of secondary) {
      if (seen.has(item.id)) continue;
      const tooClose = merged.some(
        (existing) =>
          calculateHaversineDistance(
            existing.coordinates[0],
            existing.coordinates[1],
            item.coordinates[0],
            item.coordinates[1]
          ) < 0.8 &&
          existing.shopName.toLowerCase() === item.shopName.toLowerCase()
      );
      if (!tooClose) {
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  };

  const handleSearchNearbyMechanics = async (loc: LocationSuggestion) => {
    setNearbySearchLabel(loc.name);
    setMechanicsSearchNote(null);
    setIsLoadingMechanics(true);
    try {
      const [googleResult, curatedNearby] = await Promise.all([
        fetchGoogleMechanicsNearbyDetailed(loc.coords, loc.name),
        Promise.resolve(getNearbyCuratedMechanics(loc.coords, 100, 5)),
      ]);

      const merged = mergeDeduplicatedMechanics(googleResult.centers, curatedNearby);
      setGoogleNearbyMechanics(merged);

      if (!googleResult.ok) {
        setMechanicsSearchNote(
          'Google Maps लाइव खोज अभी उपलब्ध नहीं है — नजदीकी वेरिफाइड हाईवे वर्कशॉप व 1033 सहायता केंद्र दिखाए जा रहे हैं।'
        );
      } else if (googleResult.centers.length === 0) {
        setMechanicsSearchNote(
          `${loc.name} के ठीक पास कोई Google रिजल्ट नहीं मिला — सबसे नजदीकी हाईवे वर्कशॉप दिखाए जा रहे हैं।`
        );
      }
    } finally {
      setIsLoadingMechanics(false);
    }
  };

  const handleSearchMechanicsByText = async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    setNearbySearchLabel(`"${trimmed}"`);
    setMechanicsSearchNote(null);
    setIsLoadingMechanics(true);
    try {
      const googleResult = await fetchGoogleMechanicsByText(trimmed, originLocation.coords);
      const curatedMatches = searchCuratedMechanics(trimmed, originLocation.coords);
      const merged = mergeDeduplicatedMechanics(googleResult.centers, curatedMatches);
      setGoogleNearbyMechanics(merged);

      if (!googleResult.ok && merged.length === 0) {
        setMechanicsSearchNote(
          'Google Maps लाइव खोज से संपर्क नहीं हो सका और इस नाम से कोई स्थानीय डायरेक्टरी मैच नहीं मिला। ऊपर शहर/GPS चुनकर या अलग शब्द से खोजें।'
        );
      } else if (!googleResult.ok) {
        setMechanicsSearchNote(
          'Google Maps लाइव खोज अभी उपलब्ध नहीं है — हाईवे डायरेक्टरी के मैचिंग वर्कशॉप दिखाए जा रहे हैं।'
        );
      } else if (merged.length === 0) {
        setMechanicsSearchNote(
          `"${trimmed}" के लिए कोई वर्कशॉप नहीं मिला — कृपया शहर का नाम (जैसे: Mathura, Jaipur) या ब्रांड नाम जांचें।`
        );
      }
    } finally {
      setIsLoadingMechanics(false);
    }
  };

  const handleResetMechanicsToRoute = () => {
    setGoogleNearbyMechanics(null);
    setNearbySearchLabel(null);
    setMechanicsSearchNote(null);
  };

  const [heroImgError, setHeroImgError] = useState(false);
  const portalStats = useMemo(() => getVisitorStats(), []);

  const scrollToWorkspace = () => {
    const el = document.getElementById('planner-workspace');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const jumpToCorridorTab = (tab: 'tolls' | 'ev' | 'cng' | 'mechanics') => {
    setActiveCorridorTab(tab);
    const el = document.getElementById('corridor-details-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div id="top" className="min-h-screen ecsm-mesh-bg text-[#171C28] flex flex-col font-sans selection:bg-[#FF9F1C] selection:text-white overflow-x-clip">
      {/* Google Maps Quota Defense Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Floating Pill Navbar */}
      <Navbar
        onOpenDirectory={() => setIsDirectoryModalOpen(true)}
        onOpenRules={() => setIsRulesModalOpen(true)}
        onOpenFuelSettings={() => setIsFuelModalOpen(true)}
        onOpenPrint={() => setIsPrintModalOpen(true)}
        onOpenMechanics={() => jumpToCorridorTab('mechanics')}
        onOpenContact={() => setIsContactModalOpen(true)}
        fuelPrice={fuelSettings.fuelPricePerUnit}
        autoUpdateDailyRates={fuelSettings.autoUpdateDailyRates}
      />

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-10">
        {/* Hero Section (ecsm Split Editorial Hero) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pb-8 sm:pb-12">
          {/* Left Column */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FF9F1C] mb-3.5">
              <span className="w-5 h-0.5 bg-[#FF9F1C]" aria-hidden="true" />
              <span>National Highways · Expressways · FASTag 2026</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold text-[#171C28] tracking-tight leading-[1.08]">
              Plan Your Highway{' '}
              <span className="text-[#FF9F1C]">Toll &amp; Trip Cost.</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 mt-4 max-w-2xl leading-relaxed">
              सर्च में भारत का कोई भी <strong>शहर (City)</strong>, <strong>कस्बा (Town)</strong> अथवा{' '}
              <strong>गांव (Village)</strong> दर्ज करें — NHAI हाईवे, एक्सप्रेसवे और स्टेट हाईवे के सभी टोल गेट्स, सटीक सड़क दूरी,{' '}
              <strong>FASTag रेट्स</strong> और ईंधन खर्च तुरंत देखें।
            </p>

            {/* Primary & Secondary Pill CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToWorkspace}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FF9F1C] hover:bg-[#F59E0B] text-white text-sm font-bold shadow-[0_10px_25px_-6px_rgba(255,159,28,0.55)] transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Calculate Trip</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsDirectoryModalOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-slate-50 text-[#171C28] text-sm font-semibold border border-slate-200 shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Browse Plazas</span>
              </button>
            </div>
          </div>

          {/* Right Column: Circular Highway Visual + Live Floating Summary Cards */}
          <div className="lg:col-span-5 relative flex justify-center">
            <div className="relative w-full max-w-[320px] sm:max-w-[360px] aspect-square">
              <div className="w-full h-full rounded-full p-2.5 bg-white shadow-[0_24px_60px_-18px_rgba(23,28,40,0.18)] border border-slate-200/80 overflow-hidden">
                {!heroImgError ? (
                  <img
                    src={heroHighwayImg}
                    alt="Indian Expressway Highway Travel"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full ecsm-dark-card flex flex-col items-center justify-center text-white p-6 text-center">
                    <Compass className="w-12 h-12 text-[#FF9F1C] mb-2" />
                    <div className="font-extrabold text-lg">TollCalc India</div>
                    <div className="text-xs text-slate-300 mt-1">NHAI &amp; State Highway Route Planner</div>
                  </div>
                )}
              </div>

              {/* Floating Card 1: Total Trip Cost (Top Right) */}
              <div className="absolute -top-2 -right-2 sm:top-2 sm:-right-4 bg-white rounded-2xl px-3.5 py-2.5 shadow-[0_14px_32px_-10px_rgba(15,23,42,0.18)] border border-slate-100">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Trip Cost
                </div>
                <div className="text-base sm:text-lg font-black font-mono tabular-nums text-[#171C28] mt-0.5">
                  {formatINR(tripSummary.totalTripCost)}
                </div>
              </div>

              {/* Floating Card 2: Toll Gates (Bottom Left) */}
              <div className="absolute -bottom-2 -left-2 sm:bottom-4 sm:-left-6 bg-white rounded-2xl px-3.5 py-2.5 shadow-[0_14px_32px_-10px_rgba(15,23,42,0.18)] border border-slate-100">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Toll Gates
                </div>
                <div className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-[#171C28] mt-0.5">
                  {tripSummary.plazasCount} Plazas · {formatINR(tripSummary.totalTollCost)}
                </div>
              </div>

              {/* Floating Card 3: Daily Fuel Rate (Bottom Right) */}
              <div className="hidden sm:block absolute bottom-10 -right-5 bg-[#191E2D] text-white rounded-2xl px-3.5 py-2.5 shadow-[0_14px_32px_-10px_rgba(15,23,42,0.3)] border border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Live Fuel Rate
                </div>
                <div className="text-xs sm:text-sm font-extrabold font-mono tabular-nums text-[#FF9F1C] mt-0.5">
                  ₹{fuelSettings.fuelPricePerUnit} · {fuelSettings.fuelType.toUpperCase()}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Planner Workspace */}
        <section id="planner-workspace" className="scroll-mt-20">
          {/* 1. All-In-One Unified Trip, Fuel Planner & Real-Time Cost Summary */}
          <RouteSelector
            selectedPresetId={selectedPresetId}
            originCity={originLocation.name}
            originLocation={originLocation}
            destinationCity={destLocation.name}
            currentRoute={currentRoute}
            isRouteLoading={isRouteLoading}
            onSelectPreset={handleSelectPreset}
            onSelectOriginLocation={handleSelectOriginLocation}
            onSelectDestLocation={handleSelectDestLocation}
            onSwapCities={handleSwapCities}
            onOpenFuelSettings={() => setIsFuelModalOpen(true)}
            onOpenAccuracyTip={() => setIsAccuracyModalOpen(true)}
            fuelSettings={fuelSettings}
            onUpdateFuelSettings={setFuelSettings}
            selectedVehicle={selectedVehicle}
            onSelectVehicle={setSelectedVehicle}
            journeyType={journeyType}
            paymentMode={paymentMode}
            onSelectJourneyType={setJourneyType}
            onSelectPaymentMode={setPaymentMode}
            summary={tripSummary}
            cngStationsCount={cngAnalysis.totalStations}
            onOpenCngTab={() => jumpToCorridorTab('cng')}
            evStationsCount={evAnalysis.totalStations}
            onOpenEvTab={() => jumpToCorridorTab('ev')}
            mechanicsCount={mechanicAnalysis.totalCenters}
            onOpenMechanicsTab={() => jumpToCorridorTab('mechanics')}
          />

          {/* 1.5 Route Option Selector (NHAI Expressway vs State Highway) */}
          <RouteOptionSelector
            availableRoutes={availableRoutes}
            selectedIndex={selectedRouteIndex}
            selectedVehicle={selectedVehicle}
            onSelectRoute={(index) => {
              setSelectedRouteIndex(index);
              const targetRoute = availableRoutes[index];
              if (targetRoute && PRESET_ROUTES.some((p) => p.id === targetRoute.id)) {
                setSelectedPresetId(targetRoute.id);
              }
            }}
          />

          {/* 2. Interactive Route, Toll Plaza, Live Traffic, EV & CNG Map */}
          <div id="interactive-map-section" className="scroll-mt-20">
            <InteractiveMap
              route={currentRoute}
              alternateRoutes={availableRoutes}
              selectedRouteIndex={selectedRouteIndex}
              onSelectRoute={(index) => {
                setSelectedRouteIndex(index);
                const targetRoute = availableRoutes[index];
                if (targetRoute && PRESET_ROUTES.some((p) => p.id === targetRoute.id)) {
                  setSelectedPresetId(targetRoute.id);
                }
              }}
              selectedVehicle={selectedVehicle}
              journeyType={journeyType}
              paymentMode={paymentMode}
              onPlazaClick={handlePlazaSelect}
              cngStations={cngAnalysis.stations}
              showCngPumps={showCngPumps}
              onToggleCngPumps={setShowCngPumps}
              highlightedCngStationId={highlightedCngStationId}
              onCngStationClick={handleCngStationSelect}
              evStations={evAnalysis.stations}
              showEvChargers={showEvChargers}
              onToggleEvChargers={setShowEvChargers}
              highlightedEvStationId={highlightedEvStationId}
              onEvStationClick={handleEvStationSelect}
              mechanics={mechanicAnalysis.centers}
              showMechanics={showMechanics}
              onToggleMechanics={setShowMechanics}
              highlightedMechanicId={highlightedMechanicId}
              onMechanicClick={handleMechanicSelect}
              showTraffic={showTraffic}
              onToggleTraffic={setShowTraffic}
            />
          </div>

          {/* 3. Corridor Details Tabs: Toll Plazas vs EV Fast Chargers vs CNG Pumps vs Mechanics */}
          <div id="corridor-details-section" className="mb-5 scroll-mt-20">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 p-2.5 bg-white/95 rounded-2xl border border-slate-200/80 shadow-[0_10px_30px_-15px_rgba(15,23,42,0.07)]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => setActiveCorridorTab('tolls')}
                  className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                    activeCorridorTab === 'tolls'
                      ? 'bg-[#FF9F1C] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28] hover:bg-white/70'
                  }`}
                >
                  <span>🛣️ Tolls</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono tabular-nums ${
                    activeCorridorTab === 'tolls' ? 'bg-black/15 text-white' : 'bg-white text-slate-700 border border-slate-200'
                  }`}>
                    {currentRoute.plazas.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCorridorTab('ev')}
                  className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                    activeCorridorTab === 'ev'
                      ? 'bg-cyan-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28] hover:bg-white/70'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>EV</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono tabular-nums ${
                    activeCorridorTab === 'ev' ? 'bg-cyan-700 text-white' : 'bg-cyan-50 text-cyan-800 border border-cyan-200 font-bold'
                  }`}>
                    {evAnalysis.totalStations}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCorridorTab('cng')}
                  className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                    activeCorridorTab === 'cng'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28] hover:bg-white/70'
                  }`}
                >
                  <Fuel className="w-3.5 h-3.5 shrink-0" />
                  <span>CNG</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono tabular-nums ${
                    activeCorridorTab === 'cng' ? 'bg-emerald-700 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold'
                  }`}>
                    {cngAnalysis.totalStations}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCorridorTab('mechanics')}
                  className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                    activeCorridorTab === 'mechanics'
                      ? 'bg-[#171C28] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#171C28] hover:bg-white/70'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span>Mechanics</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono tabular-nums ${
                    activeCorridorTab === 'mechanics' ? 'bg-white/15 text-white' : 'bg-amber-50 text-amber-800 border border-amber-200 font-bold'
                  }`}>
                    {mechanicAnalysis.totalCenters}
                  </span>
                </button>
              </div>

              <div className="text-[11px] sm:text-xs text-slate-500 px-2 flex items-center justify-between gap-2">
                {activeCorridorTab === 'tolls' ? (
                  <span>
                    Showing all active <strong>NHAI, State Highway &amp; Expressway</strong> toll gates
                  </span>
                ) : activeCorridorTab === 'ev' ? (
                  <span>
                    Showing <strong>{evAnalysis.totalStations} verified EV Fast Chargers</strong> along this route
                  </span>
                ) : activeCorridorTab === 'cng' ? (
                  <span>
                    Showing <strong>{cngAnalysis.totalStations} verified CNG stations</strong> along this route
                  </span>
                ) : (
                  <span>
                    <strong>{mechanicAnalysis.totalCenters}</strong> {nearbySearchLabel ? `near ${nearbySearchLabel}` : 'on route'} •{' '}
                    <strong>{mechanicAnalysis.googleLiveCount} Google Maps listed</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Corridor Lists */}
          {activeCorridorTab === 'tolls' ? (
            <TollPlazaList
              plazas={currentRoute.plazas}
              selectedVehicle={selectedVehicle}
              journeyType={journeyType}
              paymentMode={paymentMode}
              highlightedPlazaId={highlightedPlazaId}
              onSelectPlaza={handlePlazaSelect}
            />
          ) : activeCorridorTab === 'ev' ? (
            <EvChargingStationsList
              analysis={evAnalysis}
              onSelectStation={handleEvStationSelect}
              highlightedStationId={highlightedEvStationId}
            />
          ) : activeCorridorTab === 'cng' ? (
            <CngStationsList
              analysis={cngAnalysis}
              onSelectStation={handleCngStationSelect}
              highlightedStationId={highlightedCngStationId}
            />
          ) : (
            <MechanicsList
              analysis={mechanicAnalysis}
              allCenters={allMergedMechanics}
              selectedVehicle={selectedVehicle}
              isLoadingGoogle={isLoadingMechanics}
              nearbySearchLabel={nearbySearchLabel}
              searchStatusNote={mechanicsSearchNote}
              onSearchNearby={handleSearchNearbyMechanics}
              onSearchByText={handleSearchMechanicsByText}
              onResetToRoute={handleResetMechanicsToRoute}
              onSelectCenter={handleMechanicSelect}
              highlightedCenterId={highlightedMechanicId}
            />
          )}
        </section>

        {/* 4. Highway Intelligence 3-Card Highlights Section (ecsm Screenshot 2) */}
        <section className="mt-10 mb-8">
          <div className="mb-6">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FF9F1C] mb-2">
              <span className="w-5 h-0.5 bg-[#FF9F1C]" aria-hidden="true" />
              <span>Highway Intelligence</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#171C28] tracking-tight">
              Everything for smooth travel.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Highlight Card 1 */}
            <div className="rounded-3xl bg-white/95 border border-slate-200/80 p-6 shadow-[0_14px_45px_-15px_rgba(15,23,42,0.06)] flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-2xl bg-amber-50 text-[#FF9F1C] flex items-center justify-center mb-4">
                  <Navigation className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-[#171C28]">NHAI &amp; State Tolls</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  एक्सप्रेसवे और स्टेट हाईवे रूट्स की सीधी तुलना करें — एक तरफ व 24 घंटे वापसी की सटीक FASTag छूट के साथ।
                </p>
              </div>
              <button
                type="button"
                onClick={() => jumpToCorridorTab('tolls')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#FF9F1C] hover:text-amber-600 transition cursor-pointer self-start"
              >
                <span>Explore Toll Gates</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Highlight Card 2 */}
            <div className="rounded-3xl bg-white/95 border border-slate-200/80 p-6 shadow-[0_14px_45px_-15px_rgba(15,23,42,0.06)] flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                  <Fuel className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-[#171C28]">EV &amp; CNG Corridors</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  रूट पर मौजूद IGL, Torrent, Adani CNG पंप और Tata Power / Statiq DC फास्ट चार्जर्स की दूरी व अंतर देखें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => jumpToCorridorTab('cng')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 hover:text-emerald-700 transition cursor-pointer self-start"
              >
                <span>Explore Fuel &amp; EV</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Highlight Card 3 */}
            <div className="rounded-3xl bg-white/95 border border-slate-200/80 p-6 shadow-[0_14px_45px_-15px_rgba(15,23,42,0.06)] flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
                  <Wrench className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-extrabold text-[#171C28]">24×7 Mechanics &amp; Towing</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  आपातकाल में किसी भी शहर या कस्बे के पास Google Maps लिस्टेड वर्कशॉप, क्रेन टोइंग और 1033 सहायता पाएं।
                </p>
              </div>
              <button
                type="button"
                onClick={() => jumpToCorridorTab('mechanics')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-sky-600 hover:text-sky-700 transition cursor-pointer self-start"
              >
                <span>Find Nearby Mechanics</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* 5. Dark Obsidian Credibility Block (ecsm Screenshot 3) */}
        <section className="ecsm-dark-card rounded-3xl p-6 sm:p-10 text-white shadow-[0_24px_60px_-20px_rgba(23,28,40,0.45)] mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FF9F1C] mb-3">
                <span className="w-5 h-0.5 bg-[#FF9F1C]" aria-hidden="true" />
                <span>National Coverage</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Built for Indian roads.{' '}
                <span className="text-[#FF9F1C]">Backed by live data.</span>
              </h2>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                GPS आधारित लाइव ईंधन दरें, डुअल NHAI बनाम स्टेट हाईवे तुलना और वेरिफाइड टोल प्लाजा डायरेक्टरी — हर यात्रा से पहले सटीक बजट बनाएं।
              </p>

              <button
                type="button"
                onClick={() => setIsDirectoryModalOpen(true)}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF9F1C] hover:bg-[#F59E0B] text-white text-xs sm:text-sm font-bold shadow-[0_8px_20px_-4px_rgba(255,159,28,0.55)] transition cursor-pointer"
              >
                <span>Browse Plaza Directory</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white/[0.05] border border-white/10 rounded-2xl p-4">
                <div className="text-2xl font-black font-mono tabular-nums text-[#FF9F1C]">
                  {PRESET_ROUTES.length}+
                </div>
                <div className="text-xs font-bold text-white mt-1">Major Expressways</div>
                <div className="text-[11px] text-slate-400 mt-0.5">All-India city &amp; village routing</div>
              </div>

              <div className="bg-white/[0.05] border border-white/10 rounded-2xl p-4">
                <div className="text-2xl font-black font-mono tabular-nums text-emerald-400">
                  {portalStats.tripsCalculated.toLocaleString('en-IN')}
                </div>
                <div className="text-xs font-bold text-white mt-1">Trips Calculated</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{portalStats.activeOnline} drivers active now</div>
              </div>

              <div className="bg-white/[0.05] border border-white/10 rounded-2xl p-4">
                <div className="text-2xl font-black font-mono tabular-nums text-sky-400">
                  24h
                </div>
                <div className="text-xs font-bold text-white mt-1">FASTag Return Sync</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Auto 25–50% return rebate</div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Quick Guidelines & FAQs */}
        <section className="bg-white/95 rounded-3xl border border-slate-200/80 p-5 sm:p-7 shadow-[0_14px_45px_-15px_rgba(15,23,42,0.06)] mb-8">
          <h3 className="text-base sm:text-lg font-extrabold text-[#171C28] flex items-center gap-2 mb-4">
            <HelpCircle className="w-5 h-5 text-[#FF9F1C]" />
            <span>Frequently Asked Questions / जरूरी सवाल-जवाब</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80">
              <div className="font-bold text-[#171C28] mb-1.5">
                क्या किसी भी छोटे गांव या कस्बे का रूट निकाल सकते हैं?
              </div>
              <p className="text-slate-600 leading-relaxed">
                हाँ! आप भारत के किसी भी गांव (Village), कस्बे (Town) या शहर (City) का नाम सर्च बार में टाइप कर सकते हैं। सिस्टम वास्तविक सड़क मार्ग और टोल रेट्स की तुरंत गणना करता है।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80">
              <div className="font-bold text-[#171C28] mb-1.5">
                24 घंटे में वापसी पर कितना डिस्काउंट मिलता है?
              </div>
              <p className="text-slate-600 leading-relaxed">
                NHAI नियमों के अनुसार यदि आप उसी टोल प्लाजा से 24 घंटे के भीतर वापस लौटते हैं, तो वापसी पर लगभग 50% की छूट (दोनों तरफ ~25% बचत) मिलती है।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200/80">
              <div className="font-bold text-[#171C28] mb-1.5">
                कैश (नकद) में 2x टोल क्यों लिया जाता है?
              </div>
              <p className="text-slate-600 leading-relaxed">
                नियमानुसार यदि बिना चालू FASTag वाला वाहन FASTag लेन में प्रवेश करता है, तो जुर्माने के रूप में नियत टोल का दोगुना (2x) कैश वसूला जाता है।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-cyan-50/40 border border-cyan-200/70">
              <div className="font-bold text-cyan-950 mb-1.5 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-cyan-600 fill-cyan-600" />
                <span>ई-कार (EV) चार्जिंग स्टेशन कैसे देखें?</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                मैप पर <strong>⚡ E1, E2</strong> मार्कर और <strong>EV</strong> टैब में Tata Power, Statiq, Jio-bp, Zeon के DC फास्ट चार्जर्स (60kW–120kW) व दरें उपलब्ध हैं।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200/70">
              <div className="font-bold text-emerald-950 mb-1.5 flex items-center gap-1.5">
                <Fuel className="w-3.5 h-3.5 text-emerald-600" />
                <span>मार्ग में CNG पंप की लोकेशन कैसे देखें?</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                सर्च किए गए रूट पर हरे रंग के <strong>⛽ C1, C2</strong> मार्कर और <strong>CNG</strong> टैब में Torrent, GAIL, IGL, Adani स्टेशनों की दूरी तुरंत देख सकते हैं।
              </p>
            </div>
          </div>
        </section>

        {/* 7. Dark Obsidian Final Contact CTA Block (ecsm Screenshot 4) */}
        <section className="ecsm-dark-card rounded-3xl p-7 sm:p-11 text-white text-center shadow-[0_24px_60px_-20px_rgba(23,28,40,0.45)]">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#FF9F1C] mb-3">
            <span>Contact &amp; Suggestions</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight max-w-2xl mx-auto">
            Have a route update worth sharing?
          </h2>
          <p className="text-sm text-slate-300 mt-3 max-w-xl mx-auto leading-relaxed">
            कोई नया टोल प्लाजा, अपडेटेड रेट, CNG पंप या मैकेनिक जोड़ना हो — हमें तुरंत सुझाव भेजें।
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setIsContactModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FF9F1C] hover:bg-[#F59E0B] text-white text-sm font-bold shadow-[0_10px_25px_-6px_rgba(255,159,28,0.55)] transition cursor-pointer"
            >
              <span>Send Route Suggestion</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>

            <a
              href="mailto:softspace.in@gmail.com"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-slate-200 text-sm font-medium transition"
            >
              <Mail className="w-4 h-4 text-[#FF9F1C]" />
              <span>softspace.in@gmail.com</span>
            </a>
          </div>
        </section>
      </main>

      {/* Clean 3-Column Light Footer (ecsm Screenshot 4) */}
      <footer className="bg-[#EAF1FB]/90 border-t border-slate-200/80 text-slate-600 py-8 sm:py-10 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          {/* Column 1: Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-[#FF9F1C] text-white flex items-center justify-center shadow-xs shrink-0">
                <Compass className="w-4 h-4" />
              </span>
              <span className="font-extrabold text-base text-[#171C28]">
                TollCalc<span className="text-[#FF9F1C]">.</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
              Accurate distance, toll plaza count, FASTag estimates, fuel cost, and highway assistance across Indian National &amp; State Highways.
            </p>
            <VisitorCounter variant="badge" />
          </div>

          {/* Column 2: Quick Tools */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
              Navigation
            </div>
            <div className="flex flex-col gap-2 text-xs font-medium text-slate-700">
              <button
                type="button"
                onClick={scrollToWorkspace}
                className="text-left hover:text-[#FF9F1C] transition cursor-pointer"
              >
                Calculate Trip
              </button>
              <button
                type="button"
                onClick={() => setIsDirectoryModalOpen(true)}
                className="text-left hover:text-[#FF9F1C] transition cursor-pointer"
              >
                Plaza Directory
              </button>
              <button
                type="button"
                onClick={() => setIsRulesModalOpen(true)}
                className="text-left hover:text-[#FF9F1C] transition cursor-pointer"
              >
                FASTag Guidelines
              </button>
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(true)}
                className="text-left hover:text-[#FF9F1C] transition cursor-pointer"
              >
                Print Trip Receipt
              </button>
            </div>
          </div>

          {/* Column 3: Legal & Support */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
              Support &amp; Legal
            </div>
            <div className="flex flex-col gap-2 text-xs font-medium text-slate-700">
              <button
                type="button"
                onClick={() => setIsContactModalOpen(true)}
                className="text-left hover:text-[#FF9F1C] transition cursor-pointer"
              >
                संपर्क व सुझाव (Contact)
              </button>
              <button
                type="button"
                onClick={() => setIsDisclaimerModalOpen(true)}
                className="text-left hover:text-[#FF9F1C] transition cursor-pointer"
              >
                डिस्क्लेमर (Disclaimer)
              </button>
              <button
                type="button"
                onClick={() => setIsPrivacyModalOpen(true)}
                className="text-left hover:text-[#FF9F1C] transition cursor-pointer"
              >
                प्राइवेसी पॉलिसी (Privacy Policy)
              </button>
              <div className="flex items-center gap-3 pt-1 text-slate-500">
                <a
                  href="mailto:softspace.in@gmail.com"
                  className="hover:text-[#171C28] font-mono transition"
                >
                  softspace.in@gmail.com
                </a>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                  <PhoneCall className="w-3 h-3 text-[#FF9F1C]" />
                  1033
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <FuelCalculatorModal
        isOpen={isFuelModalOpen}
        onClose={() => setIsFuelModalOpen(false)}
        settings={fuelSettings}
        onChangeSettings={setFuelSettings}
        summary={tripSummary}
        originCity={originLocation.name}
      />

      <PlazaDirectoryModal
        isOpen={isDirectoryModalOpen}
        onClose={() => setIsDirectoryModalOpen(false)}
        defaultCity={originLocation.name}
      />

      <FastagRulesModal
        isOpen={isRulesModalOpen}
        onClose={() => setIsRulesModalOpen(false)}
      />

      <PrintableReportModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        summary={tripSummary}
      />

      <DisclaimerModal
        isOpen={isDisclaimerModalOpen}
        onClose={() => setIsDisclaimerModalOpen(false)}
      />

      <PrivacyPolicyModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
      />

      <AccuracyReminderModal
        isOpen={isAccuracyModalOpen}
        onClose={handleCloseAccuracyModal}
        fuelSettings={fuelSettings}
        onUpdateFuelSettings={setFuelSettings}
        originCity={originLocation.name}
      />

      <ContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        currentRouteLabel={`${currentRoute.origin} → ${currentRoute.destination}`}
      />
    </div>
  );
}
