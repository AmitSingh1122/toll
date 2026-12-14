import React, { useState } from 'react';
import { EvRouteAnalysis, EvChargingStation } from '../types';
import { formatINR } from '../utils/calculator';
import { 
  Zap, 
  MapPin, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Search, 
  ExternalLink,
  Sparkles,
  ChevronRight,
  BatteryCharging,
  Layers,
  ShieldCheck,
  Coffee,
  Navigation,
  Info
} from 'lucide-react';

interface EvChargingStationsListProps {
  analysis: EvRouteAnalysis;
  onSelectStation?: (stationId: string) => void;
  highlightedStationId?: string;
}

export const EvChargingStationsList: React.FC<EvChargingStationsListProps> = ({
  analysis,
  onSelectStation,
  highlightedStationId,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [fastOnly, setFastOnly] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState<string>('all');

  const {
    stations,
    totalStations,
    totalFastChargers,
    longestGapKm,
    longestGapStretch,
    estimatedStopsNeeded,
    estimatedKwhNeeded,
    estimatedEvCost,
  } = analysis;

  const networks = ['all', 'Tata Power', 'Statiq', 'Jio-bp', 'Zeon', 'Glida'];

  const filteredStations = stations.filter((station) => {
    const matchesSearch =
      station.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      station.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      station.network.toLowerCase().includes(searchTerm.toLowerCase()) ||
      station.highway.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFast = !fastOnly || station.maxPowerKw >= 50;
    const matchesNetwork =
      selectedNetwork === 'all' ||
      station.network.toLowerCase().includes(selectedNetwork.toLowerCase());

    return matchesSearch && matchesFast && matchesNetwork;
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      {/* Header Banner */}
      <div className="p-5 bg-gradient-to-r from-cyan-900 via-sky-950 to-slate-950 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-semibold tracking-wide border border-cyan-400/30 mb-2">
              <Zap className="w-3.5 h-3.5 fill-cyan-400 text-cyan-400" />
              <span>EV Highway Corridor / ईवी चार्जिंग स्टेशन</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{totalStations} EV Fast Chargers Found Along Route</span>
            </h3>
            <p className="text-xs sm:text-sm text-cyan-100/80 mt-1 max-w-2xl">
              इस हाईवे मार्ग पर स्थापित सभी प्रमाणित ईवी फास्ट चार्जर (CCS-2 / DC Fast), क्षमता (kW), नेटवर्क (Tata Power, Statiq, Jio-bp pulse) और लाइव दरें।
            </p>
          </div>

          {/* Quick Stats Pill */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 bg-white/10 backdrop-blur-xs p-3 rounded-xl border border-white/10 text-xs">
            <span className="text-cyan-200">Est. Power Required:</span>
            <span className="font-mono font-bold text-base text-white">
              ~{estimatedKwhNeeded} kWh ({formatINR(estimatedEvCost)})
            </span>
            <span className="text-[11px] text-cyan-300/80">
              Avg. {estimatedStopsNeeded} Fast Charging Stops
            </span>
          </div>
        </div>

        {/* Longest Gap Advisory Banner */}
        <div className="mt-4 pt-3 border-t border-cyan-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              <strong>Longest EV Gap:</strong>{' '}
              <span className="underline decoration-amber-400/60">{longestGapKm} km</span>{' '}
              ({longestGapStretch})
            </span>
          </div>
          <span className="text-[11px] text-cyan-200/90 italic">
            {longestGapKm > 140
              ? '⚠️ 140+ किमी का अंतर है — इस स्ट्रेच से पहले 80%+ चार्ज करने की सलाह दी जाती है।'
              : '✓ पूरे रास्ते में 100 किमी से कम के अंतराल पर फास्ट चार्जर्स उपलब्ध हैं।'}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search network (Tata Power, Statiq), town or highway..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFastOnly(!fastOnly)}
              className={`text-xs px-3 py-1.5 rounded-xl font-semibold transition border flex items-center gap-1.5 cursor-pointer ${
                fastOnly
                  ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <BatteryCharging className="w-3.5 h-3.5" />
              <span>Only DC Fast (50kW+) ({totalFastChargers})</span>
            </button>

            <span className="text-xs text-slate-500 font-medium pl-2">
              Showing {filteredStations.length} of {totalStations}
            </span>
          </div>
        </div>

        {/* Network Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-400 text-[11px] font-semibold mr-1">Network:</span>
          {networks.map((net) => (
            <button
              key={net}
              type="button"
              onClick={() => setSelectedNetwork(net)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedNetwork === net
                  ? 'bg-cyan-700 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {net === 'all' ? 'All Networks' : net}
            </button>
          ))}
        </div>
      </div>

      {/* Stations List */}
      <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
        {filteredStations.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            <Zap className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="font-semibold">कोई चार्जिंग स्टेशन नहीं मिला (No matching EV station)</p>
            <p className="text-xs text-slate-400 mt-1">कृपया सर्च फ़िल्टर बदलें या नेटवर्क फ़िल्टर रीसेट करें।</p>
          </div>
        ) : (
          filteredStations.map((station, index) => {
            const isHighlighted = highlightedStationId === station.id;

            return (
              <div
                key={station.id}
                id={`ev-station-${station.id}`}
                onClick={() => onSelectStation && onSelectStation(station.id)}
                className={`p-4 sm:p-5 transition hover:bg-slate-50/80 cursor-pointer ${
                  isHighlighted ? 'bg-cyan-50/80 border-l-4 border-cyan-600 ring-1 ring-cyan-200' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  {/* Left Column: Details */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-cyan-100 text-cyan-800 border border-cyan-200 flex items-center gap-1">
                        <Zap className="w-3 h-3 fill-cyan-700 text-cyan-700" />
                        <span>EV #{index + 1}</span>
                      </span>

                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
                        {station.network}
                      </span>

                      <span className="text-xs font-mono font-bold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded-md border border-cyan-100">
                        ⚡ {station.maxPowerKw} kW Fast DC
                      </span>

                      <span className="text-xs text-slate-500 font-mono">
                        • Km mark: <strong className="text-slate-800 font-bold">{station.kmFromStart} km</strong>
                      </span>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{station.name}</span>
                    </h4>

                    <p className="text-xs text-slate-600 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{station.city}, {station.highway} ({station.state})</span>
                    </p>

                    {/* Charger Connectors */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      <span className="text-[11px] text-slate-500 font-semibold">Connectors:</span>
                      {station.chargerTypes.map((type) => (
                        <span
                          key={type}
                          className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono"
                        >
                          {type}
                        </span>
                      ))}
                      <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                        {station.portsCount} Ports Available
                      </span>
                    </div>

                    {/* Amenities */}
                    {station.amenities && station.amenities.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[11px] text-slate-400">Amenities:</span>
                        {station.amenities.map((amenity) => (
                          <span
                            key={amenity}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-slate-50 text-slate-600 border border-slate-200"
                          >
                            {amenity}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right Column: Pricing & Action */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right">
                      <div className="text-sm sm:text-base font-bold text-slate-900 font-mono">
                        ₹{station.ratePerKwh.toFixed(1)} <span className="text-xs font-normal text-slate-500">/ kWh</span>
                      </div>
                      <div className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 justify-end">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{station.status}</span>
                      </div>
                      {station.operatorApp && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          via {station.operatorApp}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 mt-1">
                      {onSelectStation && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectStation(station.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-700 hover:text-cyan-800 text-xs font-semibold border border-cyan-200 transition cursor-pointer"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>Map</span>
                        </button>
                      )}

                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${station.name}, ${station.city} ${station.highway}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-cyan-600 hover:text-white text-slate-700 text-xs font-semibold transition border border-slate-200"
                        title="Open Station in Google Maps Navigation"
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

      {/* Helpful EV Highway Tips Footer */}
      <div className="p-4 bg-cyan-50/50 border-t border-cyan-100 flex items-start gap-2.5 text-xs text-cyan-950">
        <Info className="w-4 h-4 text-cyan-600 shrink-0 mt-0.5" />
        <div>
          <strong>ईवी हाईवे टिप्स (Electric Car Highway Tips):</strong> हाईवे पर डीसी फास्ट चार्जिंग (DC Fast Charger) से बैटरी को 10% से 80% तक चार्ज करने में लगभग 35-45 मिनट लगते हैं। 80% के बाद चार्जिंग गति धीमी हो जाती है, इसलिए लंबी यात्रा में 80% तक चार्ज करके अगला स्टॉप 200-240 किमी बाद लेना सबसे तेज़ और किफायती रहता है। टाटा पावर, स्टैतिक और जियो-बीपी ऐप से आप चार्जिंग स्लॉट पहले से बुक कर सकते हैं।
        </div>
      </div>
    </div>
  );
};
