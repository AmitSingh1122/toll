import React from 'react';
import { RouteOption, VehicleCategoryId } from '../types';
import { formatMinutes, formatINR } from '../utils/calculator';
import { Compass, CheckCircle2, ArrowRightLeft } from 'lucide-react';

interface RouteOptionSelectorProps {
  availableRoutes: RouteOption[];
  selectedIndex: number;
  selectedVehicle: VehicleCategoryId;
  onSelectRoute: (index: number) => void;
}

export const RouteOptionSelector: React.FC<RouteOptionSelectorProps> = ({
  availableRoutes,
  selectedIndex,
  selectedVehicle,
  onSelectRoute,
}) => {
  if (availableRoutes.length <= 1) return null;

  // Calculate estimated toll for each route for the selected vehicle (single journey)
  const routeTolls = availableRoutes.map((route) => {
    return route.plazas.reduce((acc, plaza) => {
      const rate = plaza.rates[selectedVehicle]?.single || 0;
      return acc + rate;
    }, 0);
  });

  const activeToll = routeTolls[selectedIndex] ?? 0;
  const otherIndex = selectedIndex === 0 ? 1 : 0;
  const otherToll = routeTolls[otherIndex] ?? 0;
  const tollDiff = Math.abs(activeToll - otherToll);

  return (
    <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 shadow-[0_10px_30px_-15px_rgba(15,23,42,0.07)] p-3 sm:p-4 mb-4" id="route-options-selector">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-[#FF9F1C]/15 text-[#FF9F1C] flex items-center justify-center">
            <Compass className="w-3.5 h-3.5" />
          </div>
          <span className="font-extrabold text-xs sm:text-sm text-[#171C28]">
            मार्ग विकल्प (Alternate Routes)
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200">
            {availableRoutes.length} रास्ते
          </span>
        </div>

        {tollDiff > 0 && (
          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <span>टोल में अंतर:</span>
            <strong className="font-mono tabular-nums">{formatINR(tollDiff)}</strong>
          </span>
        )}
      </div>

      {/* Compact Route Choice Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {availableRoutes.map((route, idx) => {
          const isSelected = idx === selectedIndex;
          const isStateHighway =
            route.routeCategory === 'state_highway' ||
            route.highwayCode.toLowerCase().includes('sh') ||
            route.highwayCode.toLowerCase().includes('state');
          const tollTotal = routeTolls[idx];

          return (
            <button
              key={route.id}
              type="button"
              onClick={() => onSelectRoute(idx)}
              className={`text-left p-2.5 sm:p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                isSelected
                  ? isStateHighway
                    ? 'border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-500/25'
                    : 'border-[#FF9F1C] bg-amber-50/70 shadow-xs ring-1 ring-[#FF9F1C]/30'
                  : 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      isStateHighway
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {isStateHighway ? 'State Highway' : 'Expressway / NHAI'}
                  </span>
                  <span className="text-xs font-bold text-[#171C28] truncate">
                    {route.highwayCode}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 truncate mb-1">
                  {route.hindiTitle || route.title}
                </div>

                {/* Compact Metrics Row */}
                <div className="flex items-center gap-2 text-[10px] font-medium text-slate-600 flex-wrap">
                  <span className="font-bold text-[#171C28] tabular-nums">{route.distanceKm} km</span>
                  <span className="text-slate-300">•</span>
                  <span className="tabular-nums">{formatMinutes(route.estimatedTimeMin)}</span>
                  <span className="text-slate-300">•</span>
                  <span className="tabular-nums">{route.plazas.length} Tolls</span>
                </div>
              </div>

              {/* Right: Toll Amount & Checkmark */}
              <div className="text-right shrink-0 pl-2 border-l border-slate-200/70 flex flex-col items-end justify-center">
                <div className="text-[10px] text-slate-400 font-medium">टोल टैक्स</div>
                <div className={`font-mono tabular-nums font-black text-xs sm:text-sm ${
                  isStateHighway ? 'text-blue-900' : 'text-[#171C28]'
                }`}>
                  {formatINR(tollTotal)}
                </div>
                <div
                  className={`w-4 h-4 rounded-full mt-1 flex items-center justify-center text-[10px] ${
                    isSelected
                      ? isStateHighway
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#FF9F1C] text-white'
                      : 'border border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <CheckCircle2 className="w-3 h-3" />}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
