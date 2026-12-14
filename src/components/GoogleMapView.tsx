import React, { useEffect, useState } from 'react';
import { APIProvider, Map, useMap, AdvancedMarker } from '@vis.gl/react-google-maps';
import { RouteOption, VehicleCategoryId, JourneyType, PaymentMode, CngStation } from '../types';
import { formatINR } from '../utils/calculator';
import { Maximize2, Fuel, Navigation, ExternalLink, ShieldCheck } from 'lucide-react';

interface GoogleMapViewProps {
  route: RouteOption;
  alternateRoutes?: RouteOption[];
  selectedRouteIndex?: number;
  onSelectRoute?: (index: number) => void;
  selectedVehicle: VehicleCategoryId;
  journeyType: JourneyType;
  paymentMode: PaymentMode;
  onPlazaClick?: (plazaId: string) => void;
  cngStations?: CngStation[];
  showCngPumps?: boolean;
  onToggleCngPumps?: (show: boolean) => void;
  highlightedCngStationId?: string;
  onCngStationClick?: (stationId: string) => void;
  showTraffic?: boolean;
}

// Inner component for official Google Maps Traffic Layer
function GoogleMapsTrafficLayer({ enabled = true }: { enabled?: boolean }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !window.google || !window.google.maps) return;

    const trafficLayer = new window.google.maps.TrafficLayer();
    if (enabled) {
      trafficLayer.setMap(map);
    }

    return () => {
      trafficLayer.setMap(null);
    };
  }, [map, enabled]);

  return null;
}

// Inner component for custom polyline drawing via Google Maps JS API
function GoogleRoutePolyline({
  waypoints,
  strokeColor,
  strokeWeight = 6,
  strokeOpacity = 0.95,
  isDashed = false,
  zIndex = 10,
}: {
  key?: string;
  waypoints: [number, number][];
  strokeColor: string;
  strokeWeight?: number;
  strokeOpacity?: number;
  isDashed?: boolean;
  zIndex?: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !window.google || !window.google.maps || waypoints.length < 2) return;

    const path = waypoints.map((wp) => ({ lat: wp[0], lng: wp[1] }));

    const polyline = new window.google.maps.Polyline({
      path,
      strokeColor,
      strokeOpacity,
      strokeWeight,
      zIndex,
      map,
      icons: isDashed
        ? [
            {
              icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 },
              offset: '0',
              repeat: '14px',
            },
          ]
        : undefined,
    });

    return () => {
      polyline.setMap(null);
    };
  }, [map, waypoints, strokeColor, strokeWeight, strokeOpacity, isDashed, zIndex]);

  return null;
}

// Inner helper component to auto-fit map view to route bounds
function MapBoundsFitter({
  waypoints,
  highlightedCngCoords,
}: {
  waypoints: [number, number][];
  highlightedCngCoords?: [number, number];
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !window.google || !window.google.maps) return;

    if (highlightedCngCoords) {
      map.setCenter({ lat: highlightedCngCoords[0], lng: highlightedCngCoords[1] });
      map.setZoom(13);
      return;
    }

    if (waypoints.length >= 2) {
      const bounds = new window.google.maps.LatLngBounds();
      waypoints.forEach(([lat, lng]) => bounds.extend({ lat, lng }));
      map.fitBounds(bounds, { top: 50, bottom: 50, left: 50, right: 50 });
    }
  }, [map, waypoints, highlightedCngCoords]);

  return null;
}

export const GoogleMapView: React.FC<GoogleMapViewProps> = ({
  route,
  alternateRoutes,
  selectedRouteIndex = 0,
  onSelectRoute,
  selectedVehicle,
  journeyType,
  paymentMode,
  onPlazaClick,
  cngStations = [],
  showCngPumps = true,
  onToggleCngPumps,
  highlightedCngStationId,
  onCngStationClick,
  showTraffic = true,
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '') as string;
  const [selectedPlazaId, setSelectedPlazaId] = useState<string | null>(null);
  const [selectedCngId, setSelectedCngId] = useState<string | null>(null);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'satellite' | 'terrain'>('roadmap');

  const isCurrentStateHighway =
    route.routeCategory === 'state_highway' ||
    route.highwayCode.toLowerCase().includes('sh') ||
    route.highwayCode.toLowerCase().includes('state');

  const activeColor = isCurrentStateHighway ? '#2563eb' : '#d97706';

  const centerLat = route.originCoords[0] + (route.destCoords[0] - route.originCoords[0]) / 2;
  const centerLng = route.originCoords[1] + (route.destCoords[1] - route.originCoords[1]) / 2;

  const highlightedStation = cngStations.find((s) => s.id === highlightedCngStationId);

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    route.origin
  )}&destination=${encodeURIComponent(route.destination)}&travelmode=driving`;

  return (
    <APIProvider apiKey={apiKey} language="hi" region="IN">
      <div className="relative w-full h-[380px] sm:h-[440px] bg-slate-100">
        <Map
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={{ lat: centerLat, lng: centerLng }}
          defaultZoom={6}
          mapTypeId={mapTypeId}
          gestureHandling="greedy"
          disableDefaultUI={false}
          className="w-full h-full"
        >
          {/* 0. Official Real-Time Traffic Layer */}
          <GoogleMapsTrafficLayer enabled={showTraffic} />

          {/* 1. Auto Fit Bounds */}
          <MapBoundsFitter
            waypoints={route.waypoints}
            highlightedCngCoords={highlightedStation?.coordinates}
          />

          {/* 2. Inactive Alternate Routes (if any) */}
          {alternateRoutes &&
            alternateRoutes.map((altRoute, altIdx) => {
              if (altIdx === selectedRouteIndex) return null;
              return (
                <GoogleRoutePolyline
                  key={altRoute.id}
                  waypoints={altRoute.waypoints}
                  strokeColor="#64748b"
                  strokeWeight={4}
                  strokeOpacity={0.6}
                  isDashed={true}
                  zIndex={5}
                />
              );
            })}

          {/* 3. Primary Route Polyline */}
          <GoogleRoutePolyline
            waypoints={route.waypoints}
            strokeColor={activeColor}
            strokeWeight={6}
            strokeOpacity={0.95}
            zIndex={20}
          />

          {/* 4. Origin Marker (A) */}
          <AdvancedMarker
            position={{ lat: route.originCoords[0], lng: route.originCoords[1] }}
            title={`प्रस्थान: ${route.origin}`}
          >
            <div className="flex flex-col items-center">
              <div className="px-2 py-0.5 bg-emerald-700 text-white text-[10px] font-bold rounded-md shadow-sm mb-1 whitespace-nowrap">
                Start: {route.origin}
              </div>
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-black text-sm flex items-center justify-center border-2 border-white shadow-lg">
                A
              </div>
            </div>
          </AdvancedMarker>

          {/* 5. Destination Marker (B) */}
          <AdvancedMarker
            position={{ lat: route.destCoords[0], lng: route.destCoords[1] }}
            title={`गंतव्य: ${route.destination}`}
          >
            <div className="flex flex-col items-center">
              <div className="px-2 py-0.5 bg-rose-700 text-white text-[10px] font-bold rounded-md shadow-sm mb-1 whitespace-nowrap">
                End: {route.destination}
              </div>
              <div className="w-8 h-8 rounded-full bg-rose-600 text-white font-black text-sm flex items-center justify-center border-2 border-white shadow-lg">
                B
              </div>
            </div>
          </AdvancedMarker>

          {/* 6. Toll Plaza Markers */}
          {route.plazas.map((plaza, index) => {
            const plazaRate = plaza.rates[selectedVehicle] || { single: 0, return: 0 };
            const effectiveRate =
              journeyType === 'return'
                ? paymentMode === 'cash'
                  ? plazaRate.return * 2
                  : plazaRate.return
                : paymentMode === 'cash'
                ? plazaRate.single * 2
                : plazaRate.single;

            const isSelected = selectedPlazaId === plaza.id;
            const bgClass =
              plaza.highwayType === 'state_highway' || isCurrentStateHighway
                ? 'bg-blue-600'
                : 'bg-amber-600';

            return (
              <AdvancedMarker
                key={plaza.id}
                position={{ lat: plaza.coordinates[0], lng: plaza.coordinates[1] }}
                onClick={() => {
                  setSelectedPlazaId(isSelected ? null : plaza.id);
                  if (onPlazaClick) onPlazaClick(plaza.id);
                }}
              >
                <div className="relative cursor-pointer group">
                  <div
                    className={`${bgClass} text-white px-1.5 py-0.5 rounded-md font-extrabold text-[11px] border-2 border-white shadow-md flex items-center gap-0.5 transition-transform group-hover:scale-110`}
                  >
                    <span>T{index + 1}</span>
                  </div>

                  {/* Toll Info Popup on click */}
                  {isSelected && (
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-8 z-50 bg-white rounded-xl shadow-xl border border-slate-200 p-3 min-w-[210px] text-left text-slate-800 pointer-events-auto">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                          {plaza.highwayType === 'state_highway' ? 'State Highway' : 'NHAI Toll'}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          Km {plaza.kmFromStart}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-900 leading-snug">
                        {plaza.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {plaza.highway} • {plaza.state}
                      </div>
                      <div className="mt-2 pt-1.5 border-t border-dashed border-slate-200 flex justify-between items-baseline">
                        <span className="text-[11px] text-slate-600">Rate ({selectedVehicle}):</span>
                        <span className="text-xs font-bold text-amber-700">
                          {formatINR(effectiveRate)}
                        </span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPlazaId(null);
                        }}
                        className="mt-2 w-full py-0.5 text-[10px] font-bold text-slate-500 hover:text-slate-800 text-center bg-slate-100 rounded"
                      >
                        ✕ Close
                      </button>
                    </div>
                  )}
                </div>
              </AdvancedMarker>
            );
          })}

          {/* 7. CNG Pump Markers */}
          {showCngPumps &&
            cngStations.map((station, cIdx) => {
              const isSelected = selectedCngId === station.id;
              const isHigh = highlightedCngStationId === station.id;

              return (
                <AdvancedMarker
                  key={station.id}
                  position={{ lat: station.coordinates[0], lng: station.coordinates[1] }}
                  onClick={() => {
                    setSelectedCngId(isSelected ? null : station.id);
                    if (onCngStationClick) onCngStationClick(station.id);
                  }}
                >
                  <div className="relative cursor-pointer group">
                    <div
                      className={`px-1.5 py-0.5 rounded-md font-bold text-[10px] border-2 border-white shadow-md flex items-center gap-0.5 transition-transform group-hover:scale-110 ${
                        isHigh
                          ? 'bg-rose-600 text-white scale-125 ring-2 ring-rose-400'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      <span>⛽ C{cIdx + 1}</span>
                    </div>

                    {isSelected && (
                      <div className="absolute left-1/2 -translate-x-1/2 bottom-8 z-50 bg-white rounded-xl shadow-xl border border-slate-200 p-3 min-w-[210px] text-left text-slate-800">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            CNG Station #{cIdx + 1}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            Km {station.kmFromStart}
                          </span>
                        </div>
                        <div className="font-bold text-xs text-slate-900 leading-snug">
                          {station.name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {station.operator} • {station.city}
                        </div>
                        <div className="mt-2 pt-1.5 border-t border-slate-100 flex justify-between items-baseline">
                          <span className="text-[11px] text-slate-600">CNG Rate:</span>
                          <span className="text-xs font-bold text-emerald-700">
                            ₹{station.cngPricePerKg}/kg
                          </span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCngId(null);
                          }}
                          className="mt-2 w-full py-0.5 text-[10px] font-bold text-slate-500 hover:text-slate-800 text-center bg-slate-100 rounded"
                        >
                          ✕ Close
                        </button>
                      </div>
                    )}
                  </div>
                </AdvancedMarker>
              );
            })}
        </Map>

        {/* Floating Google Map Controls: Layer Styles & Direct Navigation Link */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-white/95 backdrop-blur-sm p-1 rounded-xl shadow-md border border-slate-200 text-xs">
          <button
            type="button"
            onClick={() => setMapTypeId('roadmap')}
            className={`px-2 py-1 rounded-lg font-medium transition cursor-pointer ${
              mapTypeId === 'roadmap' ? 'bg-amber-600 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Roads
          </button>
          <button
            type="button"
            onClick={() => setMapTypeId('satellite')}
            className={`px-2 py-1 rounded-lg font-medium transition cursor-pointer ${
              mapTypeId === 'satellite' ? 'bg-amber-600 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Satellite
          </button>
          <button
            type="button"
            onClick={() => setMapTypeId('terrain')}
            className={`px-2 py-1 rounded-lg font-medium transition cursor-pointer ${
              mapTypeId === 'terrain' ? 'bg-amber-600 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Terrain
          </button>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold border border-blue-200 transition"
            title="Open in Google Maps for live turn-by-turn navigation"
          >
            <Navigation className="w-3 h-3 text-blue-600" />
            <span className="hidden sm:inline">Google Maps App</span>
            <ExternalLink className="w-2.5 h-2.5 opacity-70" />
          </a>
        </div>
      </div>
    </APIProvider>
  );
};
