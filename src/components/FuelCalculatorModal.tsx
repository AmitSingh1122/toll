import React, { useState, useEffect } from 'react';
import { 
  X, 
  Fuel, 
  Zap, 
  Flame, 
  Gauge, 
  Calculator, 
  RefreshCw, 
  CheckCircle2, 
  Radio, 
  Sparkles, 
  MapPin, 
  AlertCircle,
  HelpCircle,
  Navigation
} from 'lucide-react';
import { FuelSettings, FuelType, TripCalculationResult } from '../types';
import { formatINR } from '../utils/calculator';
import { 
  detectStateKeyFromLocation, 
  getStateFuelRates, 
  getPriceForFuelType, 
  getAvailableFuelStates, 
  getDailyRevisionTimestamp,
  detectUserLocationViaGps
} from '../utils/fuelPriceService';

interface FuelCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: FuelSettings;
  onChangeSettings: (settings: FuelSettings) => void;
  summary: TripCalculationResult;
  originCity?: string;
}

const DEFAULT_MILEAGE_PRESETS: Record<FuelType, { mileage: number; unit: string }> = {
  petrol: { mileage: 16.5, unit: 'km/L' },
  diesel: { mileage: 20.0, unit: 'km/L' },
  cng: { mileage: 24.5, unit: 'km/kg' },
  ev: { mileage: 7.2, unit: 'km/kWh' },
};

export const FuelCalculatorModal: React.FC<FuelCalculatorModalProps> = ({
  isOpen,
  onClose,
  settings,
  onChangeSettings,
  summary,
  originCity = 'Jabalpur',
}) => {
  if (!isOpen) return null;

  // Determine current active state key
  const currentStateKey = settings.selectedStateOrCity || detectStateKeyFromLocation(originCity);
  const stateRates = getStateFuelRates(currentStateKey);
  const livePriceForCurrentType = getPriceForFuelType(stateRates, settings.fuelType);
  const isAutoUpdateActive = settings.autoUpdateDailyRates ?? true;

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showRefreshToast, setShowRefreshToast] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string | null>(null);
  const [gpsSuccessMsg, setGpsSuccessMsg] = useState<string | null>(null);

  const availableStates = getAvailableFuelStates();

  const handleDetectGpsLocation = async () => {
    setIsLocatingGps(true);
    setGpsErrorMsg(null);
    setGpsSuccessMsg(null);

    try {
      const loc = await detectUserLocationViaGps();
      const detectedKey = loc.stateKey;
      const detectedRates = getStateFuelRates(detectedKey);
      const livePrice = getPriceForFuelType(detectedRates, settings.fuelType);

      onChangeSettings({
        ...settings,
        autoUpdateDailyRates: true,
        selectedStateOrCity: detectedKey,
        fuelPricePerUnit: livePrice,
        lastUpdatedDate: getDailyRevisionTimestamp(),
        isCustomPrice: false,
      });

      setGpsSuccessMsg(`📍 आपकी लोकेशन पहचानी गई: ${loc.formattedLocation} (आज का आधिकारिक भाव ₹${livePrice})`);
      setTimeout(() => setGpsSuccessMsg(null), 6000);
    } catch {
      setGpsErrorMsg('मोबाइल/डिवाइस से जीपीएस लोकेशन नहीं मिल सकी। आप नीचे दी गई सूची से अपना शहर (जैसे Jabalpur) सीधे चुन सकते हैं।');
      setTimeout(() => setGpsErrorMsg(null), 5000);
    } finally {
      setIsLocatingGps(false);
    }
  };

  const handleSelectFuelType = (type: FuelType) => {
    const updatedMileage = DEFAULT_MILEAGE_PRESETS[type].mileage;
    const priceToSet = isAutoUpdateActive ? getPriceForFuelType(stateRates, type) : settings.fuelPricePerUnit;

    onChangeSettings({
      ...settings,
      fuelType: type,
      fuelPricePerUnit: priceToSet,
      mileageKmPerUnit: updatedMileage,
      isCustomPrice: !isAutoUpdateActive,
    });
  };

  const handleToggleAutoUpdate = (enabled: boolean) => {
    if (enabled) {
      // Re-apply live rate for current fuel type and state
      onChangeSettings({
        ...settings,
        autoUpdateDailyRates: true,
        selectedStateOrCity: currentStateKey,
        fuelPricePerUnit: livePriceForCurrentType,
        lastUpdatedDate: getDailyRevisionTimestamp(),
        isCustomPrice: false,
      });
    } else {
      onChangeSettings({
        ...settings,
        autoUpdateDailyRates: false,
      });
    }
  };

  const handleStateChange = (newKey: string) => {
    const newRates = getStateFuelRates(newKey);
    const newPrice = getPriceForFuelType(newRates, settings.fuelType);

    onChangeSettings({
      ...settings,
      selectedStateOrCity: newKey,
      fuelPricePerUnit: isAutoUpdateActive ? newPrice : settings.fuelPricePerUnit,
      lastUpdatedDate: getDailyRevisionTimestamp(),
      isCustomPrice: false,
    });
  };

  const handleRefreshLiveRates = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      onChangeSettings({
        ...settings,
        autoUpdateDailyRates: true,
        selectedStateOrCity: currentStateKey,
        fuelPricePerUnit: livePriceForCurrentType,
        lastUpdatedDate: getDailyRevisionTimestamp(),
        isCustomPrice: false,
      });
      setIsRefreshing(false);
      setShowRefreshToast(true);
      setTimeout(() => setShowRefreshToast(false), 3000);
    }, 450);
  };

  const handlePriceChange = (val: number) => {
    onChangeSettings({
      ...settings,
      fuelPricePerUnit: Math.max(1, val),
      isCustomPrice: true,
      autoUpdateDailyRates: false,
    });
  };

  const handleMileageChange = (val: number) => {
    onChangeSettings({
      ...settings,
      mileageKmPerUnit: Math.max(1, val),
    });
  };

  const currentUnit = DEFAULT_MILEAGE_PRESETS[settings.fuelType].unit;
  const unitsNeeded = (summary.totalDistanceKm / settings.mileageKmPerUnit).toFixed(1);
  const isCustomModified = settings.isCustomPrice || Math.abs(settings.fuelPricePerUnit - livePriceForCurrentType) > 0.01;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 relative max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <span>Fuel & Travel Cost Settings</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                  Daily Live Sync
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                दैनिक फ्यूल रेट्स (Petrol, Diesel, CNG, EV) का लाइव ऑटो-अपडेट
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Accuracy Advisory Notice */}
        <div className="mb-4 p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 flex items-start gap-2.5">
          <span className="text-base shrink-0">💡</span>
          <div className="leading-relaxed">
            <strong className="text-amber-950 font-bold">सटीक सर्च परिणाम के लिए जरूरी:</strong> अपनी गाड़ी का वास्तविक माइलेज (Mileage) और लाइव रेट सही सेट करें ताकि टोल के साथ पूरी यात्रा का कुल बजट (Total Expense) शत-प्रतिशत सटीक निकले।
          </div>
        </div>

        {/* 1. Daily Auto-Update Master Card */}
        <div className="bg-gradient-to-br from-emerald-50 via-teal-50/70 to-slate-50 border border-emerald-200 rounded-2xl p-4 mb-5 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-200/60">
            <div>
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  {isAutoUpdateActive && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  )}
                  <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isAutoUpdateActive ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                </span>
                <span className="font-bold text-xs sm:text-sm text-slate-900">
                  Daily Rates Auto-Update (रोजाना लाइव रेट्स ऑटो-अपडेट)
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {isAutoUpdateActive 
                  ? 'चालू: प्रस्थान शहर/राज्य के अनुसार आज के आधिकारिक OMC/CGD रेट्स स्वतः लागू हो रहे हैं।' 
                  : 'बंद: आपने कस्टम या मैन्युअल रेट सेट किया हुआ है।'}
              </p>
            </div>

            {/* Toggle Switch */}
            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => handleToggleAutoUpdate(!isAutoUpdateActive)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isAutoUpdateActive ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
                role="switch"
                aria-checked={isAutoUpdateActive}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    isAutoUpdateActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* GPS Auto-Detect Button for Mobile / Device Location */}
          <div className="mt-3">
            <button
              type="button"
              onClick={handleDetectGpsLocation}
              disabled={isLocatingGps}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold text-xs shadow-xs transition disabled:opacity-60 cursor-pointer"
            >
              {isLocatingGps ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>मोबाइल जीपीएस से लोकेशन पहचानी जा रही है...</span>
                </>
              ) : (
                <>
                  <Navigation className="w-3.5 h-3.5 rotate-45 text-amber-300" />
                  <span>📍 मोबाइल लोकेशन से शहर व आज के भाव अपने आप लें (Auto-Detect Live Location)</span>
                </>
              )}
            </button>
          </div>

          {/* GPS Feedback Banners */}
          {gpsSuccessMsg && (
            <div className="mt-2 text-xs text-emerald-950 bg-emerald-100 border border-emerald-300 p-2.5 rounded-xl flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-semibold">{gpsSuccessMsg}</span>
            </div>
          )}

          {gpsErrorMsg && (
            <div className="mt-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 p-2.5 rounded-xl flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{gpsErrorMsg}</span>
            </div>
          )}

          {/* State / City Selector & Live Timestamp Bar */}
          <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="flex-1">
                <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">
                  Selected State / Fuel Market:
                </label>
                <select
                  value={currentStateKey}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full bg-white border border-emerald-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {availableStates.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleRefreshLiveRates}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-600 hover:text-white text-emerald-700 font-bold border border-emerald-300 shadow-2xs transition disabled:opacity-50 text-xs"
                title="Fetch today's 06:00 AM revised rates"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Sync Today's Rates</span>
              </button>
            </div>
          </div>

          {/* Success Toast */}
          {showRefreshToast && (
            <div className="mt-2 text-xs text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-3 py-1.5 rounded-lg flex items-center gap-1.5 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>आज के आधिकारिक रेट्स ({stateRates.lastUpdated}) सफलतापूर्वक सिंक हो गए हैं!</span>
            </div>
          )}

          {/* Live Rates Mini Strip */}
          <div className="mt-3 pt-2.5 border-t border-emerald-200/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
            <span className="font-semibold text-slate-600">
              Today's Live ({stateRates.state}):
            </span>
            <div className="flex items-center gap-3 font-mono font-bold">
              <span className={settings.fuelType === 'petrol' ? 'text-emerald-700 font-extrabold underline' : ''}>
                P: ₹{stateRates.petrol}/L
              </span>
              <span>•</span>
              <span className={settings.fuelType === 'diesel' ? 'text-emerald-700 font-extrabold underline' : ''}>
                D: ₹{stateRates.diesel}/L
              </span>
              <span>•</span>
              <span className={settings.fuelType === 'cng' ? 'text-emerald-700 font-extrabold underline' : ''}>
                CNG: ₹{stateRates.cng}/kg
              </span>
              <span>•</span>
              <span className={settings.fuelType === 'ev' ? 'text-emerald-700 font-extrabold underline' : ''}>
                EV: ₹{stateRates.ev}/kWh
              </span>
            </div>
          </div>
        </div>

        {/* 2. Fuel Type Tabs */}
        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
            Vehicle Fuel Type / ईंधन प्रकार
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[
              { id: 'petrol', label: 'Petrol', icon: <Flame className="w-4 h-4" />, rate: stateRates.petrol },
              { id: 'diesel', label: 'Diesel', icon: <Fuel className="w-4 h-4" />, rate: stateRates.diesel },
              { id: 'cng', label: 'CNG', icon: <Gauge className="w-4 h-4" />, rate: stateRates.cng },
              { id: 'ev', label: 'Electric (EV)', icon: <Zap className="w-4 h-4" />, rate: stateRates.ev },
            ].map((item) => {
              const active = settings.fuelType === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectFuelType(item.id as FuelType)}
                  className={`py-2 px-1.5 rounded-xl text-xs font-semibold border flex flex-col items-center gap-1 transition ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span className="font-bold">{item.label}</span>
                  <span className={`text-[10px] font-mono ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                    ₹{item.rate}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Fuel Price & Mileage Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-4">
          {/* Price per unit */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Rate (₹ / {settings.fuelType === 'cng' ? 'kg' : settings.fuelType === 'ev' ? 'kWh' : 'Litre'})
              </label>
              {isAutoUpdateActive && !isCustomModified ? (
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.2 rounded-md">
                  Auto-Live
                </span>
              ) : (
                <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.2 rounded-md">
                  Custom
                </span>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
              <input
                type="number"
                step="0.05"
                value={settings.fuelPricePerUnit}
                onChange={(e) => handlePriceChange(parseFloat(e.target.value) || 0)}
                className="w-full bg-white border border-slate-300 rounded-lg pl-7 pr-3 py-1.5 text-sm font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            {isCustomModified && (
              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                <span className="text-amber-700">मैन्युअल दर दर्ज है</span>
                <button
                  onClick={() => handleToggleAutoUpdate(true)}
                  className="text-emerald-700 hover:underline font-bold"
                >
                  Reset to Live (₹{livePriceForCurrentType})
                </button>
              </div>
            )}
          </div>

          {/* Mileage */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Vehicle Mileage / एवरेज ({currentUnit})
              </label>
              <span className="text-[10px] font-mono text-slate-500">
                Standard: {DEFAULT_MILEAGE_PRESETS[settings.fuelType].mileage} {currentUnit}
              </span>
            </div>
            <input
              type="number"
              step="0.5"
              value={settings.mileageKmPerUnit}
              onChange={(e) => handleMileageChange(parseFloat(e.target.value) || 0)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            <div className="mt-1.5 text-[11px] text-slate-500">
              अपनी गाड़ी के वास्तविक हाईवे माइलेज के अनुसार बदलें।
            </div>
          </div>
        </div>

        {/* 4. Real-time Calculation Breakdown Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl p-4 mb-4 shadow-sm">
          <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-amber-400" />
              <span>Trip Expense Summary ({summary.route.origin} → {summary.route.destination})</span>
            </div>
            <span className="text-[11px] text-emerald-400 font-mono">
              @ ₹{settings.fuelPricePerUnit} / unit
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-slate-700 text-xs">
            <div>
              <div className="text-slate-400">Total Distance:</div>
              <div className="font-bold text-white text-sm">{summary.totalDistanceKm} km</div>
            </div>
            <div>
              <div className="text-slate-400">Fuel Required:</div>
              <div className="font-bold text-emerald-400 text-sm">
                {unitsNeeded} {settings.fuelType === 'cng' ? 'kg' : settings.fuelType === 'ev' ? 'kWh' : 'Litres'}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Estimated Fuel Cost:</div>
              <div className="font-bold text-white text-sm">{formatINR(summary.estimatedFuelCost)}</div>
            </div>
            <div>
              <div className="text-slate-400">Toll Fee ({summary.totalTollPlazas} Plazas):</div>
              <div className="font-bold text-amber-400 text-sm">{formatINR(summary.totalTollCost)}</div>
            </div>
          </div>

          <div className="flex items-baseline justify-between pt-3">
            <div>
              <div className="text-xs text-slate-400">Total Highway Travel Expense:</div>
              <div className="text-xl font-extrabold text-white">{formatINR(summary.totalTripCost)}</div>
            </div>
            <div className="text-right">
              <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-mono font-bold">
                ₹{summary.costPerKm} per km
              </span>
            </div>
          </div>
        </div>

        {/* Info Note on Daily Revision */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 mb-4 flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <strong>दैनिक गतिशील ईंधन मूल्य निर्धारण (Daily Dynamic Fuel Pricing):</strong> भारत में पेट्रोल, डीजल और सीएनजी के खुदरा रेट तेल विपणन कंपनियों (IOCL, BPCL, HPCL, CGD) द्वारा प्रतिदिन सुबह 06:00 बजे अपडेट किए जाते हैं। ऑटो-अपडेट चालू रहने पर सिस्टम हमेशा उस दिन का ताजा भाव उपयोग करेगा।
          </div>
        </div>

        {/* Done button */}
        <button
          onClick={onClose}
          className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold text-sm transition shadow-sm cursor-pointer"
        >
          लागू करें और कैलकुलेटर पर लौटें (Apply & Return)
        </button>
      </div>
    </div>
  );
};
