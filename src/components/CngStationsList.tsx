import React, { useState } from 'react';
import { CngRouteAnalysis, CngStation } from '../types';
import { formatINR } from '../utils/calculator';
import { 
  Fuel, 
  MapPin, 
  Clock, 
  Gauge, 
  AlertTriangle, 
  CheckCircle2, 
  Search, 
  ExternalLink,
  Zap,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  Info
} from 'lucide-react';

interface CngStationsListProps {
  analysis: CngRouteAnalysis;
  onSelectStation?: (stationId: string) => void;
  highlightedStationId?: string;
}

export const CngStationsList: React.FC<CngStationsListProps> = ({
  analysis,
  onSelectStation,
  highlightedStationId,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [only24Hours, setOnly24Hours] = useState(false);

  const { stations, totalStations, longestGapKm, longestGapStretch, estimatedRefillsNeeded, estimatedCngConsumptionKg, estimatedCngCost } = analysis;

  const filteredStations = stations.filter((station) => {
    const matchesSearch =
      station.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      station.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      station.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
      station.highway.toLowerCase().includes(searchTerm.toLowerCase());

    const matches24Hours = !only24Hours || station.timing.toLowerCase().includes('24');
    return matchesSearch && matches24Hours;
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      {/* Header Banner */}
      <div className="p-5 bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold tracking-wide border border-emerald-400/30 mb-2">
              <Fuel className="w-3.5 h-3.5" />
              <span>Route CNG Corridor / मार्ग में सीएनजी पंप</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{totalStations} CNG Pumps Found Along This Route</span>
            </h3>
            <p className="text-xs sm:text-sm text-emerald-100/80 mt-1 max-w-2xl">
              इस हाईवे मार्ग पर उपलब्ध सभी सीएनजी पंप, दूरी (Km mark), समय, प्रेशर और उपलब्ध सुविधाओं की सत्यापित सूची।
            </p>
          </div>

          {/* Quick Stats Pill */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 bg-white/10 backdrop-blur-xs p-3 rounded-xl border border-white/10 text-xs">
            <span className="text-emerald-200">Est. CNG Required:</span>
            <span className="font-mono font-bold text-base text-white">
              ~{estimatedCngConsumptionKg} kg ({formatINR(estimatedCngCost)})
            </span>
            <span className="text-[11px] text-emerald-300/80">
              Avg. {estimatedRefillsNeeded} Refuel Stops needed
            </span>
          </div>
        </div>

        {/* Longest Gap Advisory Banner */}
        <div className="mt-4 pt-3 border-t border-emerald-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              <strong>Longest Stretch Without CNG:</strong>{' '}
              <span className="underline decoration-amber-400/60">{longestGapKm} km</span>{' '}
              ({longestGapStretch})
            </span>
          </div>
          <span className="text-[11px] text-emerald-200/90 italic">
            {longestGapKm > 100
              ? '⚠️ 100+ किमी का अंतर है — इस स्ट्रेच से पहले टैंक फुल कराने की सलाह दी जाती है।'
              : '✓ पूरे रास्ते में नियमित अंतराल पर सीएनजी स्टेशन उपलब्ध हैं।'}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="शहर, हाईवे या ब्रांड से खोजें (e.g. Torrent, Nagpur, Seoni)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setOnly24Hours(!only24Hours)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
              only24Hours
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>24x7 Open Only</span>
          </button>

          <span className="text-xs text-slate-500 font-medium pl-2">
            Showing {filteredStations.length} of {totalStations}
          </span>
        </div>
      </div>

      {/* Stations Timeline / Cards List */}
      <div className="p-4 sm:p-6 space-y-3">
        {filteredStations.length === 0 ? (
          <div className="text-center py-10 text-slate-500 text-sm">
            <Fuel className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="font-semibold">कोई सीएनजी पंप नहीं मिला (No matching CNG pump)</p>
            <p className="text-xs text-slate-400 mt-1">कृपया सर्च टर्म बदलें या फ़िल्टर रीसेट करें।</p>
          </div>
        ) : (
          filteredStations.map((station, index) => {
            const isHighlighted = highlightedStationId === station.id;
            const prevStation = index > 0 ? filteredStations[index - 1] : null;
            const gapFromPrev = prevStation ? station.kmFromStart - prevStation.kmFromStart : station.kmFromStart;

            return (
              <div
                key={station.id}
                id={`cng-station-${station.id}`}
                onClick={() => onSelectStation && onSelectStation(station.id)}
                className={`group relative p-4 rounded-xl border transition-all cursor-pointer ${
                  isHighlighted
                    ? 'border-emerald-500 bg-emerald-50/60 shadow-md ring-2 ring-emerald-400/40'
                    : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/20'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  {/* Left Column: Number Marker, Station Name & Details */}
                  <div className="flex items-start gap-3">
                    {/* Marker Badge */}
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex flex-col items-center justify-center font-bold shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                      <Fuel className="w-4 h-4" />
                      <span className="text-[9px] font-mono leading-none">C{index + 1}</span>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {station.brand}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                          Km {station.kmFromStart}
                        </span>
                        {prevStation && (
                          <span className="text-[11px] text-slate-500">
                            (+{gapFromPrev} km from previous pump)
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 group-hover:text-emerald-700 transition">
                        {station.name}
                      </h4>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1">
                        <span className="flex items-center gap-1 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                          {station.city} • {station.highway}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-500">
                          Distance from highway: <strong>{station.distanceFromRouteKm} km</strong>
                        </span>
                      </div>

                      {/* Facilities Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                        {station.facilities.map((fac, fIdx) => (
                          <span
                            key={fIdx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]"
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            {fac}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Timing, Pressure & Directions Button */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="font-semibold text-slate-800">{station.timing}</span>
                    </div>

                    {station.pressureRating && (
                      <div className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Gauge className="w-3.5 h-3.5 text-blue-600" />
                        <span>{station.pressureRating}</span>
                      </div>
                    )}

                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        `${station.name}, ${station.city} ${station.highway}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-700 text-xs font-semibold transition border border-slate-200 mt-1"
                    >
                      <span>Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Helpful Driver Tip Footer */}
      <div className="p-4 bg-emerald-50/50 border-t border-emerald-100 flex items-start gap-2.5 text-xs text-emerald-950">
        <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <strong>हाईवे सीएनजी टिप्स (Highway CNG Tips):</strong> लंबी यात्रा में सीएनजी का प्रेशर दिन की धूप के मुकाबले रात या सुबह के वक्त सबसे बेहतर (200+ बार) मिलता है। हाईवे पर आमतौर पर 180 से 210 किमी चलने के बाद अगले बड़े जंक्शन या बाईपास पर टैंक फुल करा लेना सबसे सुरक्षित रहता है।
        </div>
      </div>
    </div>
  );
};
