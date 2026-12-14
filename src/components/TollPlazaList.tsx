import React, { useState } from 'react';
import { 
  TollPlaza, 
  VehicleCategoryId, 
  JourneyType, 
  PaymentMode,
} from '../types';
import { VEHICLE_CATEGORIES } from '../data/routesData';
import { formatINR } from '../utils/calculator';
import { 
  ShieldCheck, 
  Phone, 
  MapPin, 
  Building2, 
  Search, 
  ReceiptText, 
  SlidersHorizontal,
} from 'lucide-react';

interface TollPlazaListProps {
  plazas: TollPlaza[];
  selectedVehicle: VehicleCategoryId;
  journeyType: JourneyType;
  paymentMode: PaymentMode;
  highlightedPlazaId?: string;
  onSelectPlaza?: (id: string) => void;
}

export function getHighwayBadge(plaza: TollPlaza) {
  const hw = (plaza.highway || '').toLowerCase();
  const op = (plaza.operator || '').toLowerCase();
  const type = plaza.highwayType;

  if (
    type === 'expressway' ||
    hw.includes('expressway') ||
    hw.includes('mahamarg') ||
    hw.includes('ne-') ||
    op.includes('upeida') ||
    op.includes('yeida')
  ) {
    return {
      label: 'Expressway',
      colorClass: 'bg-purple-100 text-purple-800 border-purple-200',
    };
  }
  if (
    type === 'state_highway' ||
    hw.includes('sh-') ||
    hw.includes('state') ||
    hw.includes('mega') ||
    op.includes('ridcor') ||
    op.includes('msrdc') ||
    op.includes('hsiidc') ||
    op.includes('state')
  ) {
    return {
      label: 'State Highway / SH',
      colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    };
  }
  if (
    type === 'corridor' ||
    hw.includes('ring') ||
    hw.includes('peripheral') ||
    hw.includes('orr') ||
    hw.includes('nice') ||
    hw.includes('bypass')
  ) {
    return {
      label: 'Corridor / Ring Road',
      colorClass: 'bg-sky-100 text-sky-800 border-sky-200',
    };
  }
  return {
    label: 'National Highway (NHAI)',
    colorClass: 'bg-amber-100 text-amber-800 border-amber-200',
  };
}

export const TollPlazaList: React.FC<TollPlazaListProps> = ({
  plazas,
  selectedVehicle,
  journeyType,
  paymentMode,
  highlightedPlazaId,
  onSelectPlaza,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'cards' | 'table'>(() => {
    return typeof window !== 'undefined' ? window.innerWidth < 640 ? 'cards' : 'table' : 'table';
  });

  const filteredPlazas = plazas.filter((plaza) => {
    const matchesSearch = 
      plaza.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plaza.highway.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plaza.state.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      {/* Header & Controls */}
      <div className="p-3.5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <ReceiptText className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />
            <span>Toll Plaza Breakdown & Rates / टोल नाका विवरण और दरें</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Individual toll charges, distance markers, and facilities for each checkpoint along your journey.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
          {/* Search */}
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter plaza or state..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition w-full sm:w-52"
            />
          </div>

          {/* View Toggle */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs shrink-0">
            <button
              onClick={() => setActiveTab('table')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                activeTab === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Table View
            </button>
            <button
              onClick={() => setActiveTab('cards')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg font-medium transition cursor-pointer ${
                activeTab === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cards
            </button>
          </div>
        </div>
      </div>

      {/* Trip & Payment Context Bar */}
      <div className="bg-amber-50/70 border-b border-amber-200/60 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-amber-950 font-medium">
          <ShieldCheck className="w-4 h-4 text-amber-600" />
          <span>
            Tariff Class:{' '}
            <strong>
              {VEHICLE_CATEGORIES.find((v) => v.id === selectedVehicle)?.name || selectedVehicle}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-3 text-slate-600">
          <span>Mode: <strong className={paymentMode === 'cash' ? 'text-rose-600' : 'text-emerald-700'}>{paymentMode === 'cash' ? 'Cash (2x Penalty)' : 'FASTag'}</strong></span>
          <span>•</span>
          <span>Trip: <strong>{journeyType === 'return' ? 'Round Trip (24 hr Concession)' : 'Single Trip'}</strong></span>
        </div>
      </div>

      {/* Content: Table View */}
      {activeTab === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Toll Plaza & Highway</th>
                <th className="py-3 px-4">Location & State</th>
                <th className="py-3 px-4 text-center">Distance Marker</th>
                <th className="py-3 px-4 text-right">Single Rate</th>
                <th className="py-3 px-4 text-right">Return (24 hr)</th>
                <th className="py-3 px-4 text-right">Effective Toll</th>
                <th className="py-3 px-4">Facilities</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredPlazas.map((plaza, index) => {
                const rates = plaza.rates[selectedVehicle] || { single: 0, return: 0, monthly: 0 };
                const effectiveToll = 
                  journeyType === 'return'
                    ? (paymentMode === 'cash' ? rates.return * 2 : rates.return)
                    : (paymentMode === 'cash' ? rates.single * 2 : rates.single);

                const isHighlighted = highlightedPlazaId === plaza.id;

                return (
                  <tr
                    key={plaza.id}
                    onClick={() => onSelectPlaza && onSelectPlaza(plaza.id)}
                    className={`hover:bg-slate-50/80 transition cursor-pointer ${
                      isHighlighted ? 'bg-amber-50 ring-1 ring-inset ring-amber-400' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 text-center">
                      <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center mx-auto">
                        {index + 1}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 text-sm">{plaza.name}</span>
                        {(() => {
                          const badge = getHighwayBadge(plaza);
                          return (
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${badge.colorClass}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">{plaza.highway}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 font-medium">{plaza.state}</div>
                      <div className="text-[11px] text-slate-500">{plaza.operator}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs">
                        Km {plaza.kmFromStart}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-slate-700">
                      {formatINR(rates.single)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-slate-700">
                      {formatINR(rates.return)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className={`font-extrabold text-sm ${paymentMode === 'cash' ? 'text-rose-600' : 'text-amber-700'}`}>
                        {formatINR(effectiveToll)}
                      </div>
                      {paymentMode === 'cash' && (
                        <div className="text-[10px] text-rose-500 font-semibold">(2x Cash)</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {plaza.facilities.slice(0, 2).map((fac, i) => (
                          <span
                            key={i}
                            className="inline-block text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded"
                          >
                            {fac}
                          </span>
                        ))}
                        {plaza.facilities.length > 2 && (
                          <span className="text-[10px] text-slate-400">+{plaza.facilities.length - 2} more</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Cards View */
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPlazas.map((plaza, index) => {
            const rates = plaza.rates[selectedVehicle] || { single: 0, return: 0, monthly: 0 };
            const effectiveToll = 
              journeyType === 'return'
                ? (paymentMode === 'cash' ? rates.return * 2 : rates.return)
                : (paymentMode === 'cash' ? rates.single * 2 : rates.single);

            return (
              <div
                key={plaza.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-amber-300 transition shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-bold">
                        Toll Plaza #{index + 1}
                      </span>
                      {(() => {
                        const badge = getHighwayBadge(plaza);
                        return (
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${badge.colorClass}`}
                          >
                            {badge.label}
                          </span>
                        );
                      })()}
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded">
                      At Km {plaza.kmFromStart}
                    </span>
                  </div>

                  <h4 className="font-bold text-slate-900 text-base leading-snug">{plaza.name}</h4>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>{plaza.highway} • {plaza.state}</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200">
                  <div className="flex items-baseline justify-between mb-2">
                    <span className="text-xs text-slate-600">Rate ({journeyType === 'return' ? 'Return' : 'Single'}):</span>
                    <div className="text-right">
                      <span className={`text-lg font-extrabold ${paymentMode === 'cash' ? 'text-rose-600' : 'text-amber-700'}`}>
                        {formatINR(effectiveToll)}
                      </span>
                      {paymentMode === 'cash' && (
                        <div className="text-[10px] text-rose-600 font-bold">2x Cash Penalty Fee</div>
                      )}
                    </div>
                  </div>

                  {/* Multi-rate pills */}
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] bg-white p-2 rounded-lg border border-slate-200">
                    <div>
                      <div className="text-slate-400">Single</div>
                      <div className="font-bold text-slate-700">{formatINR(rates.single)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Return (24h)</div>
                      <div className="font-bold text-slate-700">{formatINR(rates.return)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Monthly Pass</div>
                      <div className="font-bold text-slate-700">{formatINR(rates.monthly)}</div>
                    </div>
                  </div>

                  {/* Amenities */}
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {plaza.facilities.map((fac, i) => (
                      <span key={i} className="text-[10px] bg-slate-200/70 text-slate-700 px-1.5 py-0.5 rounded">
                        {fac}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Summary Footer */}
      <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <Phone className="w-3.5 h-3.5 text-amber-600" />
          <span>For any toll overcharging or RFID disputes, dial NHAI National Highway Helpline: </span>
          <strong className="text-slate-900 font-bold">1033</strong>
        </div>
        <div className="font-mono text-slate-500">
          Showing {filteredPlazas.length} of {plazas.length} Toll Checkpoints
        </div>
      </div>
    </div>
  );
};
