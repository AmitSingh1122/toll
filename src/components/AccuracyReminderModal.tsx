import React, { useState, useEffect } from 'react';
import { X, Gauge, Fuel, CheckCircle2, Sparkles, RotateCcw } from 'lucide-react';
import { FuelSettings, FuelType } from '../types';
import {
  detectStateKeyFromLocation,
  getPriceForFuelType,
  getStateFuelRates,
} from '../utils/fuelPriceService';

interface AccuracyReminderModalProps {
  isOpen: boolean;
  onClose: (dontShowAgain: boolean) => void;
  fuelSettings: FuelSettings;
  onUpdateFuelSettings: (settings: FuelSettings) => void;
  originCity: string;
}

const FUEL_META: Record<
  FuelType,
  { label: string; hindi: string; unit: string; defaultMileage: number; hint: string }
> = {
  petrol: {
    label: 'Petrol',
    hindi: 'पेट्रोल',
    unit: 'km/L',
    defaultMileage: 16.5,
    hint: 'कार/SUV हाईवे औसत: 14–19 km/L',
  },
  diesel: {
    label: 'Diesel',
    hindi: 'डीजल',
    unit: 'km/L',
    defaultMileage: 20.0,
    hint: 'डीजल कार/ट्रक औसत: 16–23 km/L',
  },
  cng: {
    label: 'CNG',
    hindi: 'सीएनजी',
    unit: 'km/kg',
    defaultMileage: 24.5,
    hint: 'CNG कार हाईवे औसत: 22–28 km/kg',
  },
  ev: {
    label: 'EV',
    hindi: 'इलेक्ट्रिक',
    unit: 'km/kWh',
    defaultMileage: 7.2,
    hint: 'EV रेंज दक्षता: 6.5–8.5 km/kWh',
  },
};

export const AccuracyReminderModal: React.FC<AccuracyReminderModalProps> = ({
  isOpen,
  onClose,
  fuelSettings,
  onUpdateFuelSettings,
  originCity,
}) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [draftFuelType, setDraftFuelType] = useState<FuelType>(fuelSettings.fuelType || 'petrol');
  const [draftPrice, setDraftPrice] = useState<string>(String(fuelSettings.fuelPricePerUnit || 94.77));
  const [draftMileage, setDraftMileage] = useState<string>(String(fuelSettings.mileageKmPerUnit || 16.5));

  useEffect(() => {
    if (isOpen) {
      setDraftFuelType(fuelSettings.fuelType || 'petrol');
      setDraftPrice(String(fuelSettings.fuelPricePerUnit || ''));
      setDraftMileage(String(fuelSettings.mileageKmPerUnit || ''));
    }
  }, [isOpen, fuelSettings]);

  if (!isOpen) return null;

  const stateKey = fuelSettings.selectedStateOrCity || detectStateKeyFromLocation(originCity);
  const stateRates = getStateFuelRates(stateKey);
  const meta = FUEL_META[draftFuelType];
  const officialPrice = getPriceForFuelType(stateRates, draftFuelType);

  const handleFuelTypeChange = (nextType: FuelType) => {
    setDraftFuelType(nextType);
    const liveRate = getPriceForFuelType(stateRates, nextType);
    setDraftPrice(String(liveRate));
    setDraftMileage(String(FUEL_META[nextType].defaultMileage));
  };

  const handleResetRate = () => {
    setDraftPrice(String(officialPrice));
  };

  const handleApplyAndClose = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = parseFloat(draftPrice);
    const parsedMileage = parseFloat(draftMileage);
    const validPrice = !isNaN(parsedPrice) && parsedPrice > 0 ? parsedPrice : officialPrice;
    const validMileage =
      !isNaN(parsedMileage) && parsedMileage > 0 ? parsedMileage : meta.defaultMileage;
    const isCustom = Math.abs(validPrice - officialPrice) > 0.05;

    onUpdateFuelSettings({
      ...fuelSettings,
      fuelType: draftFuelType,
      fuelPricePerUnit: Number(validPrice.toFixed(2)),
      mileageKmPerUnit: Number(validMileage.toFixed(1)),
      selectedStateOrCity: stateKey,
      isCustomPrice: isCustom,
      autoUpdateDailyRates: !isCustom,
    });

    onClose(dontShowAgain);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accuracy-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-2xl border border-slate-200 relative text-slate-800 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="accuracy-modal-title"
                className="font-extrabold text-slate-900 text-base leading-tight"
              >
                सटीक रिजल्ट के लिए ज़रूरी जानकारी
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                For Most Accurate Fuel & Trip Cost Results
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onClose(dontShowAgain)}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close popup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Highlighted Notice */}
        <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>सही जानकारी के लिए फ़्यूल और एवरेज सही डालें:</strong> ताकि आपको टोल के साथ-साथ कुल यात्रा खर्च का <strong>ज़्यादा से ज़्यादा सटीक (Accurate)</strong> परिणाम मिल सके।
          </div>
        </div>

        {/* Quick Edit Form */}
        <form onSubmit={handleApplyAndClose} className="mt-3.5 space-y-3">
          {/* Fuel Type Selector */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Fuel className="w-3.5 h-3.5 text-amber-600" />
              <span>ईंधन चुनें (Fuel Type)</span>
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {(['petrol', 'diesel', 'cng', 'ev'] as FuelType[]).map((type) => {
                const active = draftFuelType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleFuelTypeChange(type)}
                    className={`py-2 px-1 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                    }`}
                  >
                    {FUEL_META[type].hindi}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fuel Price & Vehicle Mileage */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="popup-fuel-rate"
                  className="text-[11px] font-bold text-slate-700"
                >
                  फ्यूल रेट (₹)
                </label>
                <button
                  type="button"
                  onClick={handleResetRate}
                  className="text-[10px] text-amber-700 hover:underline font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                  title="आधिकारिक रेट लागू करें"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>₹{officialPrice}</span>
                </button>
              </div>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  ₹
                </span>
                <input
                  id="popup-fuel-rate"
                  type="number"
                  step="0.1"
                  min="1"
                  max="500"
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg pl-6 pr-2 py-1.5 text-sm font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1 truncate">
                {stateRates.city || originCity} के अनुसार
              </p>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="popup-vehicle-mileage"
                  className="text-[11px] font-bold text-slate-700"
                >
                  गाड़ी का एवरेज
                </label>
                <span className="text-[10px] font-mono font-bold text-amber-800">
                  {meta.unit}
                </span>
              </div>
              <input
                id="popup-vehicle-mileage"
                type="number"
                step="0.5"
                min="1"
                max="80"
                value={draftMileage}
                onChange={(e) => setDraftMileage(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <p className="text-[10px] text-slate-500 mt-1 truncate">{meta.hint}</p>
            </div>
          </div>

          {/* Don't Show Again */}
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
            />
            <span>दोबारा न दिखाएं (Don't show this tip again)</span>
          </label>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-amber-600 text-white font-bold text-xs sm:text-sm transition shadow-xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>लागू करें व सटीक रिजल्ट देखें</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
