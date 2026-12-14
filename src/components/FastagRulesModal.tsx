import React from 'react';
import { X, HelpCircle, ShieldAlert, CheckCircle2, RotateCcw, PhoneCall, Info } from 'lucide-react';

interface FastagRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FastagRulesModal: React.FC<FastagRulesModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                FASTag & Highway Toll Rules Guide (नियम और दिशानिर्देश)
              </h3>
              <p className="text-xs text-slate-500">
                Official NHAI rules on 24-hour concessions, cash penalties, and monthly exemptions.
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

        {/* Rule Blocks */}
        <div className="space-y-4 text-xs text-slate-700">
          {/* 1. Return Journey Concession */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm mb-1 text-amber-700">
              <RotateCcw className="w-4 h-4 text-amber-600" />
              <span>1. 24-Hour Return Journey Concession (24 घंटे में वापसी रियायत)</span>
            </div>
            <p className="leading-relaxed text-slate-600">
              When a vehicle returns through the same toll plaza within 24 hours of passing through in the forward direction, a concession is automatically applied through FASTag. Usually, the return trip fee is charged at approximately <strong>50% of the single journey rate</strong>, giving an effective 25% overall discount on the round trip.
            </p>
          </div>

          {/* 2. Cash Penalty */}
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
            <div className="flex items-center gap-2 font-bold text-rose-900 text-sm mb-1">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>2. Mandatory 2x Cash Penalty (दोगुना कैश जुर्माना)</span>
            </div>
            <p className="leading-relaxed text-rose-800">
              As per the National Highways Fee (Determination of Rates and Collection) Rules, any motor vehicle not fitted with a valid functional FASTag entering a dedicated FASTag lane is liable to pay a fee equivalent to <strong>two times (2x) the fee applicable</strong> for that vehicle category in cash.
            </p>
          </div>

          {/* 3. Local Resident Monthly Pass */}
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="flex items-center gap-2 font-bold text-emerald-900 text-sm mb-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>3. Local Resident Discount (स्थानीय निवासी मासिक पास)</span>
            </div>
            <p className="leading-relaxed text-emerald-800">
              Private, non-commercial vehicle owners residing within a 20-kilometer radius of a toll plaza are eligible for a monthly local pass (currently set at ₹340 per calendar month). Valid address proof (Aadhaar/Voter ID) and vehicle RC are required.
            </p>
          </div>

          {/* 4. Commercial Vehicles Overloading */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm mb-1">
              <Info className="w-4 h-4 text-slate-600" />
              <span>4. Weigh-in-Motion (WIM) & Overload Surcharge</span>
            </div>
            <p className="leading-relaxed text-slate-600">
              Commercial trucks passing toll plazas with Weigh-in-Motion sensors that exceed permissible gross vehicle weight are charged up to 10 times the standard toll rate and may be denied passage until overloaded cargo is offloaded.
            </p>
          </div>

          {/* Emergency 1033 */}
          <div className="p-4 rounded-xl bg-slate-900 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm">National Highway Helpline 1033</div>
                <div className="text-xs text-slate-400">24x7 Ambulance, Crane, Route Info & FASTag Assistance</div>
              </div>
            </div>
            <div className="text-right font-mono font-bold text-amber-400 text-lg">
              1033
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 mt-5 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
