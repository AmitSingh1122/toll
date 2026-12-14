import React from 'react';
import { 
  Milestone, 
  Clock, 
  CircleDollarSign, 
  Fuel, 
  ShieldAlert, 
  BadgePercent, 
  CheckCircle2, 
  Sparkles,
  Zap,
  Sliders,
  AlertCircle
} from 'lucide-react';
import { TripCalculationResult, RouteTrafficSummary, FuelSettings } from '../types';
import { formatINR, formatMinutes } from '../utils/calculator';

interface TripSummaryCardsProps {
  summary: TripCalculationResult;
  fuelSettings?: FuelSettings;
  cngStationsCount?: number;
  onOpenCngTab?: () => void;
  evStationsCount?: number;
  onOpenEvTab?: () => void;
  trafficSummary?: RouteTrafficSummary;
}

export const TripSummaryCards: React.FC<TripSummaryCardsProps> = ({
  summary,
  fuelSettings,
  cngStationsCount,
  onOpenCngTab,
  evStationsCount,
  onOpenEvTab,
  trafficSummary,
}) => {
  const isReturn = summary.journeyType === 'return';
  const isCash = summary.paymentMode === 'cash';

  return (
    <div className="space-y-4 mb-6">
      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Distance & Time */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500/80"></div>
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Distance / कुल दूरी</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Milestone className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {summary.totalDistanceKm.toLocaleString('en-IN')}{' '}
              <span className="text-sm font-semibold text-slate-500">km</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 mt-2">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Est. Drive: </span>
              <strong className="text-slate-800 font-bold">
                {formatMinutes(isReturn ? summary.route.estimatedTimeMin * 2 : summary.route.estimatedTimeMin)}
              </strong>
              {trafficSummary && trafficSummary.totalDelayMinutes > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                  +{trafficSummary.totalDelayMinutes}m delay
                </span>
              )}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px] text-slate-500 flex-wrap">
            <span className="text-emerald-700 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              Verified Corridor
            </span>
            {trafficSummary && (
              <span className="text-[10px] font-semibold text-slate-600 flex items-center gap-1">
                <span
                  className={`w-2 h-2 rounded-full ${
                    trafficSummary.overallLevel === 'low'
                      ? 'bg-emerald-500'
                      : trafficSummary.overallLevel === 'moderate'
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                  }`}
                />
                <span>Live Traffic: {trafficSummary.freeFlowPercentage}% Clear</span>
              </span>
            )}
            {isReturn && (
              <span className="font-semibold text-amber-700">Round Trip</span>
            )}
          </div>
        </div>

        {/* 2. Number of Toll Plazas */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500/80"></div>
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Toll Gates / टोल नाके</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {summary.totalTollPlazas}{' '}
              <span className="text-sm font-semibold text-slate-500">Plazas</span>
            </div>
            <div className="text-xs text-slate-600 mt-2 flex items-center gap-1">
              <span>Avg 1 gate every </span>
              <strong className="text-slate-800 font-bold">
                {Math.round(summary.totalDistanceKm / Math.max(1, summary.totalTollPlazas))} km
              </strong>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-blue-700 font-semibold">
            <span>100% ETC Electronic Lanes Active</span>
          </div>
        </div>

        {/* 3. Total Toll Amount / Rates */}
        <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs hover:shadow-md transition-all duration-200 relative overflow-hidden flex flex-col justify-between ${
          isCash 
            ? 'bg-rose-50/90 border-rose-300' 
            : 'bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 border-amber-600 text-white shadow-amber-500/10'
        }`}>
          <div>
            <div className={`flex items-center justify-between mb-2 ${isCash ? 'text-rose-700' : 'text-amber-100'}`}>
              <span className="text-[11px] font-bold uppercase tracking-wider">Total Toll Rate / कुल टोल</span>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                isCash ? 'bg-rose-100 text-rose-700' : 'bg-white/20 text-white'
              }`}>
                <CircleDollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className={`text-2xl sm:text-3xl font-black tracking-tight ${isCash ? 'text-rose-950' : 'text-white'}`}>
              {formatINR(summary.totalTollCost)}
            </div>
            <div className={`text-xs mt-2 flex items-center gap-1 ${isCash ? 'text-rose-800 font-semibold' : 'text-amber-100'}`}>
              {isCash ? (
                <span className="flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                  Includes 2x Cash Lane Penalty
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <BadgePercent className="w-3.5 h-3.5 text-amber-200" />
                  FASTag Concession Rate
                </span>
              )}
            </div>
          </div>
          <div className={`mt-3 pt-2.5 border-t text-[11px] font-semibold ${
            isCash 
              ? 'border-rose-200 text-rose-800' 
              : 'border-white/20 text-white/90'
          }`}>
            {isCash ? (
              <span>Non-FASTag Cash Surcharge</span>
            ) : isReturn ? (
              <span>Return 24h Discount Applied</span>
            ) : (
              <span>Standard Fastag · Zero Cash Surcharge</span>
            )}
          </div>
        </div>

        {/* 4. Estimated Fuel + Total Trip Cost */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500/80"></div>
          <div>
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Trip Expense / कुल खर्च</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Fuel className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {formatINR(summary.totalTripCost)}
            </div>
            <div className="text-xs text-slate-600 mt-2 flex items-center gap-2">
              <span>Fuel: <strong className="text-slate-800 font-bold">{formatINR(summary.estimatedFuelCost)}</strong></span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>Toll: <strong className="text-slate-800 font-bold">{formatINR(summary.totalTollCost)}</strong></span>
            </div>

            {/* Fuel Breakdown Info */}
            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span className="truncate">
                {fuelSettings ? (
                  <>
                    ईंधन: <strong className="text-slate-700 uppercase font-semibold">{fuelSettings.fuelType}</strong> (₹{fuelSettings.fuelPricePerUnit} • {fuelSettings.mileageKmPerUnit} {fuelSettings.fuelType === 'cng' ? 'km/kg' : fuelSettings.fuelType === 'ev' ? 'km/kWh' : 'km/L'})
                  </>
                ) : (
                  <span>लाइव ईंधन व माइलेज ऊपर सेट है</span>
                )}
              </span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px] flex-wrap">
            <span className="text-slate-500 font-medium font-mono">
              ₹{summary.costPerKm}/km cost
            </span>
            <div className="flex items-center gap-2">
              {evStationsCount !== undefined && evStationsCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenEvTab}
                  className="font-bold text-cyan-700 hover:text-cyan-800 flex items-center gap-1 transition cursor-pointer hover:underline"
                  title="View all EV Fast Chargers on this route"
                >
                  <span>⚡ {evStationsCount} EV</span>
                </button>
              )}
              {cngStationsCount !== undefined && cngStationsCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenCngTab}
                  className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 transition cursor-pointer hover:underline"
                  title="View all CNG pumps on this route"
                >
                  <span>⛽ {cngStationsCount} CNG</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Savings / Warning Alert Strip */}
      <div className="bg-slate-950 text-white rounded-xl px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-sm border border-slate-800 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>
            {isCash ? (
              <span className="text-rose-300">
                You are paying <strong className="text-white font-bold">{formatINR(summary.totalTollCost / 2)}</strong> extra in cash penalty. Switch to FASTag to save immediately!
              </span>
            ) : isReturn ? (
              <span>
                24-Hour Return concession saves you approx <strong className="text-amber-300 font-bold">{formatINR(summary.fastagSavings)}</strong> on this round trip!
              </span>
            ) : (
              <span>
                Standard FASTag rate applied across all {summary.totalTollPlazas} highway toll plazas.
              </span>
            )}
          </span>
        </div>
        <div className="text-slate-400 text-[11px] self-end sm:self-auto font-mono">
          Corridor: {summary.route.highwayCode}
        </div>
      </div>
    </div>
  );
};
