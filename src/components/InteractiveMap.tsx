import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import { RouteOption, VehicleCategoryId, JourneyType, PaymentMode, CngStation, EvChargingStation, RouteTrafficSummary, ServiceCenter } from '../types';
import { formatINR } from '../utils/calculator';
import { computeRouteTrafficCongestion } from '../utils/trafficService';
import { 
  Layers, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Fuel, 
  Zap, 
  Navigation, 
  ExternalLink, 
  CheckCircle2, 
  Map as MapIcon,
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  Wrench
} from 'lucide-react';
import { GoogleMapView } from './GoogleMapView';

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeHttpUrl = (url: string | undefined, fallback: string): string => {
  if (!url) return fallback;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fallback if invalid URL
  }
  return fallback;
};

interface InteractiveMapProps {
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
  evStations?: EvChargingStation[];
  showEvChargers?: boolean;
  onToggleEvChargers?: (show: boolean) => void;
  highlightedEvStationId?: string;
  onEvStationClick?: (stationId: string) => void;
  mechanics?: ServiceCenter[];
  showMechanics?: boolean;
  onToggleMechanics?: (show: boolean) => void;
  highlightedMechanicId?: string;
  onMechanicClick?: (centerId: string) => void;
  showTraffic?: boolean;
  onToggleTraffic?: (show: boolean) => void;
  onTrafficSummaryChange?: (summary: RouteTrafficSummary) => void;
}

type MapLayerType = 'google_roads' | 'google_satellite' | 'osm';

const TILE_CONFIG: Record<
  MapLayerType,
  { url: string; trafficUrl?: string; subdomains: string[]; attribution: string; maxZoom: number }
> = {
  google_roads: {
    url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    trafficUrl: 'https://mt{s}.google.com/vt/lyrs=m,traffic&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps Live Traffic',
    maxZoom: 20,
  },
  google_satellite: {
    url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps Satellite',
    maxZoom: 20,
  },
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
};

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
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
  evStations = [],
  showEvChargers = true,
  onToggleEvChargers,
  highlightedEvStationId,
  onEvStationClick,
  mechanics = [],
  showMechanics = true,
  onToggleMechanics,
  highlightedMechanicId,
  onMechanicClick,
  showTraffic: propShowTraffic,
  onToggleTraffic,
  onTrafficSummaryChange,
}) => {
  const [mapProvider, setMapProvider] = useState<MapLayerType>('google_roads');
  const [internalShowTraffic, setInternalShowTraffic] = useState<boolean>(true);
  const [trafficRefreshKey, setTrafficRefreshKey] = useState<number>(0);
  const [isRefreshingTraffic, setIsRefreshingTraffic] = useState<boolean>(false);
  const [isTrafficHudCollapsed, setIsTrafficHudCollapsed] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth < 640 : false;
  });

  const showTraffic = propShowTraffic !== undefined ? propShowTraffic : internalShowTraffic;

  const handleToggleTraffic = (val: boolean) => {
    if (onToggleTraffic) {
      onToggleTraffic(val);
    }
    setInternalShowTraffic(val);
  };

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const trafficTileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const cngMarkersRef = useRef<Record<string, L.Marker>>({});
  const evMarkersRef = useRef<Record<string, L.Marker>>({});
  const mechanicMarkersRef = useRef<Record<string, L.Marker>>({});

  // Compute live traffic congestion along route
  const trafficSummary = useMemo(() => {
    return computeRouteTrafficCongestion(route);
  }, [route, trafficRefreshKey]);

  // Sync traffic summary to parent callback if provided
  useEffect(() => {
    if (onTrafficSummaryChange) {
      onTrafficSummaryChange(trafficSummary);
    }
  }, [trafficSummary, onTrafficSummaryChange]);

  const handleRefreshTraffic = () => {
    setIsRefreshingTraffic(true);
    setTimeout(() => {
      setTrafficRefreshKey((prev) => prev + 1);
      setIsRefreshingTraffic(false);
    }, 400);
  };

  // When switching map style or toggling traffic, swap the active tile layer seamlessly
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_CONFIG[mapProvider];
    const tileUrl = showTraffic && cfg.trafficUrl ? cfg.trafficUrl : cfg.url;

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains,
      maxZoom: cfg.maxZoom,
    }).addTo(mapInstanceRef.current);

    // If on satellite or OSM and traffic is enabled, overlay transparent Google Traffic tiles
    if (showTraffic && mapProvider !== 'google_roads') {
      if (!trafficTileLayerRef.current) {
        trafficTileLayerRef.current = L.tileLayer(
          'https://mt{s}.google.com/vt?lyrs=h@159000000,traffic|seconds_into_week:-1&style=3&x={x}&y={y}&z={z}',
          {
            subdomains: ['0', '1', '2', '3'],
            maxZoom: 20,
            opacity: 0.92,
            zIndex: 10,
            attribution: '&copy; Google Live Traffic',
          }
        );
      }
      if (!mapInstanceRef.current.hasLayer(trafficTileLayerRef.current)) {
        trafficTileLayerRef.current.addTo(mapInstanceRef.current);
      }
    } else {
      if (trafficTileLayerRef.current && mapInstanceRef.current.hasLayer(trafficTileLayerRef.current)) {
        mapInstanceRef.current.removeLayer(trafficTileLayerRef.current);
      }
    }

    setTimeout(() => {
      mapInstanceRef.current?.invalidateSize();
    }, 50);
  }, [mapProvider, showTraffic]);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Initialize map if not already done
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: true,
      }).setView(route.originCoords, 6);

      const cfg = TILE_CONFIG[mapProvider];
      const initialUrl = showTraffic && cfg.trafficUrl ? cfg.trafficUrl : cfg.url;
      tileLayerRef.current = L.tileLayer(initialUrl, {
        attribution: cfg.attribution,
        subdomains: cfg.subdomains,
        maxZoom: cfg.maxZoom,
      }).addTo(map);

      // Zoom control
      L.control.zoom({ position: 'bottomright' }).addTo(map);

      layerGroupRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;

    if (!map || !layerGroup) return;

    // Clear previous layers
    layerGroup.clearLayers();
    cngMarkersRef.current = {};
    evMarkersRef.current = {};
    mechanicMarkersRef.current = {};

    const isCurrentStateHighway =
      route.routeCategory === 'state_highway' ||
      route.highwayCode.toLowerCase().includes('sh') ||
      route.highwayCode.toLowerCase().includes('state');

    const activeColor = isCurrentStateHighway ? '#2563eb' : '#d97706'; // Blue for State Highway, Amber for NHAI/Expressway
    const glowColor = isCurrentStateHighway ? '#dbeafe' : '#fef3c7';

    // 0. Draw Inactive Alternate Routes (if any)
    if (alternateRoutes && alternateRoutes.length > 1) {
      alternateRoutes.forEach((altRoute, altIdx) => {
        if (altIdx === selectedRouteIndex) return;
        const altLatLngs = altRoute.waypoints.map((wp) => [wp[0], wp[1]] as [number, number]);
        const isAltSH =
          altRoute.routeCategory === 'state_highway' ||
          altRoute.highwayCode.toLowerCase().includes('sh') ||
          altRoute.highwayCode.toLowerCase().includes('state');

        const altLine = L.polyline(altLatLngs, {
          color: isAltSH ? '#3b82f6' : '#d97706',
          weight: 4,
          opacity: 0.55,
          dashArray: '6, 8',
          lineCap: 'round',
        }).addTo(layerGroup);

        altLine.bindTooltip(
          `<div style="font-size: 12px; font-family: sans-serif;">
            <strong>${altRoute.hindiTitle || altRoute.title}</strong>
            <div style="font-size: 11px; color: #475569; margin-top: 2px;">
              ${altRoute.distanceKm} km • ${altRoute.plazas.length} Tolls
            </div>
            <div style="font-size: 10px; color: #2563eb; font-weight: bold; margin-top: 2px;">
              क्लिक करके यह मार्ग चुनें (Click to switch)
            </div>
          </div>`,
          { sticky: true }
        );

        altLine.on('click', () => {
          if (onSelectRoute) {
            onSelectRoute(altIdx);
          }
        });
      });
    }

    // 1. Draw Active Route Polyline / Real-Time Traffic Congestion Segments
    const latLngs = route.waypoints.map((wp) => [wp[0], wp[1]] as [number, number]);

    if (showTraffic && trafficSummary.segments.length > 0) {
      // 1.1 Dark Highway Base Casing under Traffic Colors
      L.polyline(latLngs, {
        color: '#0f172a',
        weight: 9,
        opacity: 0.7,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(layerGroup);

      // 1.2 Multi-Colored Live Traffic Congestion Segments
      trafficSummary.segments.forEach((seg) => {
        const segLine = L.polyline(seg.coordinates, {
          color: seg.color,
          weight: 6,
          opacity: 0.98,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layerGroup);

        const levelColor =
          seg.congestionLevel === 'low'
            ? '#059669'
            : seg.congestionLevel === 'moderate'
            ? '#d97706'
            : '#dc2626';

        segLine.bindTooltip(
          `<div style="font-family: sans-serif; font-size: 11px; padding: 4px; min-width: 190px;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 3px;">
              <span style="font-weight: 800; color: ${levelColor}; font-size: 12px;">
                ${seg.congestionLevel === 'low' ? '🟢' : seg.congestionLevel === 'moderate' ? '🟡' : '🔴'} ${seg.label}
              </span>
              <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; padding: 1px 5px; border-radius: 4px; color: #334155;">
                ~${seg.speedKmh} km/h
              </span>
            </div>
            <div style="font-size: 11px; color: #475569; line-height: 1.3;">
              ${seg.hindiLabel}
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 3px;">
              ${seg.description}
            </div>
            ${
              seg.delayMinutes
                ? `<div style="font-size: 10px; font-weight: 700; color: #dc2626; margin-top: 4px; padding-top: 3px; border-top: 1px solid #fee2e2;">
                    ⚠️ अनुमानित देरी: +${seg.delayMinutes} मिनट (Live Delay)
                  </div>`
                : ''
            }
          </div>`,
          { sticky: true }
        );
      });

      // 1.3 Toll Queue / Severe Bottleneck Warning Markers on Route
      trafficSummary.bottlenecks.forEach((btnk) => {
        const isSevere = btnk.severity === 'heavy' || btnk.severity === 'severe';
        const bottleneckIcon = L.divIcon({
          className: 'custom-traffic-bottleneck-icon',
          html: `<div style="
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 22px;
          ">
            <span style="
              position: absolute;
              width: 100%;
              height: 100%;
              border-radius: 50%;
              background-color: ${isSevere ? '#ef4444' : '#f59e0b'};
              opacity: 0.65;
              animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
            "></span>
            <span style="
              position: relative;
              background-color: ${isSevere ? '#b91c1c' : '#d97706'};
              color: white;
              width: 18px;
              height: 18px;
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 9px;
              font-weight: 900;
              border: 1.5px solid white;
              box-shadow: 0 2px 5px rgba(0,0,0,0.3);
            ">⚠️</span>
          </div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });

        L.marker(btnk.coordinates, { icon: bottleneckIcon })
          .bindPopup(
            `<div style="font-family: sans-serif; font-size: 11px; padding: 3px; min-width: 180px;">
              <div style="font-weight: 800; color: #b91c1c; font-size: 12px; margin-bottom: 2px;">
                ⚠️ ${escapeHtml(btnk.reason)}
              </div>
              <div style="font-weight: 600; color: #1e293b; font-size: 12px;">
                ${escapeHtml(btnk.locationName)}
              </div>
              <div style="margin-top: 4px; padding-top: 4px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #dc2626; font-weight: 700;">
                Delay: +${Number(btnk.delayMinutes) || 0} mins slowdown
              </div>
            </div>`
          )
          .addTo(layerGroup);
      });
    } else {
      // Standard Unified Route Polyline (When Traffic Layer is Off)
      L.polyline(latLngs, {
        color: activeColor,
        weight: 5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(layerGroup);

      // Outer glow for highway line
      L.polyline(latLngs, {
        color: glowColor,
        weight: 10,
        opacity: 0.45,
        lineCap: 'round',
      }).addTo(layerGroup);
    }

    // 2. Custom Icons
    const createMarkerIcon = (text: string, bgClass: string, isSmall = false) => {
      return L.divIcon({
        className: 'custom-map-icon',
        html: `<div style="
          background-color: ${bgClass};
          color: white;
          width: ${isSmall ? '24px' : '30px'};
          height: ${isSmall ? '24px' : '30px'};
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          font-size: ${isSmall ? '11px' : '13px'};
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.25);
          border: 2px solid white;
        ">${text}</div>`,
        iconSize: [isSmall ? 24 : 30, isSmall ? 24 : 30],
        iconAnchor: [isSmall ? 12 : 15, isSmall ? 12 : 15],
      });
    };

    // Origin Marker
    const originIcon = createMarkerIcon('A', '#10b981'); // emerald-500
    L.marker(route.originCoords, { icon: originIcon })
      .bindPopup(
        `<div style="font-family: sans-serif; padding: 4px;">
          <strong style="color: #059669; font-size: 13px;">Departure Point (प्रस्थान)</strong>
          <div style="font-weight: 700; font-size: 14px; margin-top: 2px;">${escapeHtml(route.origin)}</div>
          <div style="color: #64748b; font-size: 11px; margin-top: 2px;">Start of Journey</div>
        </div>`
      )
      .addTo(layerGroup);

    // Destination Marker
    const destIcon = createMarkerIcon('B', '#ef4444'); // red-500
    L.marker(route.destCoords, { icon: destIcon })
      .bindPopup(
        `<div style="font-family: sans-serif; padding: 4px;">
          <strong style="color: #dc2626; font-size: 13px;">Destination Point (गंतव्य)</strong>
          <div style="font-weight: 700; font-size: 14px; margin-top: 2px;">${escapeHtml(route.destination)}</div>
          <div style="color: #64748b; font-size: 11px; margin-top: 2px;">End of Journey • Total: ${Number(route.distanceKm) || 0} km</div>
        </div>`
      )
      .addTo(layerGroup);

    // 3. Toll Plaza Markers
    route.plazas.forEach((plaza, index) => {
      const plazaRate = plaza.rates[selectedVehicle] || { single: 0, return: 0 };
      const effectiveRate =
        journeyType === 'return'
          ? (paymentMode === 'cash' ? plazaRate.return * 2 : plazaRate.return)
          : (paymentMode === 'cash' ? plazaRate.single * 2 : plazaRate.single);

      const plazaMarkerBg =
        plaza.highwayType === 'state_highway'
          ? '#2563eb'
          : isCurrentStateHighway
          ? '#2563eb'
          : '#d97706';

      const plazaIcon = L.divIcon({
        className: 'custom-toll-icon',
        html: `<div style="
          background-color: ${plazaMarkerBg};
          color: white;
          min-width: 26px;
          height: 26px;
          padding: 0 4px;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 11px;
          box-shadow: 0 3px 6px rgba(0, 0, 0, 0.3);
          border: 2px solid #ffffff;
        ">T${index + 1}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const popupContent = `
        <div style="font-family: sans-serif; min-width: 200px; padding: 2px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
            <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; background: ${
              plaza.highwayType === 'state_highway' || isCurrentStateHighway ? '#dbeafe' : '#fef3c7'
            }; color: ${
              plaza.highwayType === 'state_highway' || isCurrentStateHighway ? '#1e40af' : '#92400e'
            }; padding: 2px 6px; border-radius: 4px;">
              ${plaza.highwayType === 'state_highway' || isCurrentStateHighway ? 'State Highway Toll' : 'NHAI Toll Plaza'} #${index + 1}
            </span>
            <span style="font-size: 11px; color: #64748b; font-weight: 600;">Km ${plaza.kmFromStart}</span>
          </div>
          <div style="font-weight: 700; font-size: 13px; color: #0f172a; line-height: 1.3;">
            ${plaza.name}
          </div>
          <div style="font-size: 11px; color: #475569; margin-top: 2px;">
            ${plaza.highway} • ${plaza.state}
          </div>
          <div style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; align-items: baseline;">
            <span style="font-size: 11px; color: #64748b;">Vehicle Toll:</span>
            <strong style="font-size: 14px; color: ${plazaMarkerBg};">${formatINR(effectiveRate)}</strong>
          </div>
          ${paymentMode === 'cash' ? '<div style="font-size: 10px; color: #e11d48; margin-top: 2px; font-weight: 600;">(2x Cash Penalty Rate)</div>' : ''}
          <div style="font-size: 10px; color: #059669; margin-top: 4px;">
            ✓ ${plaza.operator}
          </div>
        </div>
      `;

      const marker = L.marker(plaza.coordinates, { icon: plazaIcon })
        .bindPopup(popupContent)
        .addTo(layerGroup);

      marker.on('click', () => {
        if (onPlazaClick) onPlazaClick(plaza.id);
      });
    });

    // 4. CNG Station Markers (If enabled)
    if (showCngPumps && cngStations && cngStations.length > 0) {
      cngStations.forEach((cng, index) => {
        const cngIcon = L.divIcon({
          className: 'custom-cng-icon',
          html: `<div style="
            background: linear-gradient(135deg, #059669 0%, #047857 100%);
            color: white;
            min-width: 28px;
            height: 26px;
            padding: 0 4px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 800;
            font-size: 10px;
            box-shadow: 0 3px 6px rgba(5, 150, 105, 0.45);
            border: 2px solid #ffffff;
            gap: 2px;
          ">
            <span>⛽</span>
            <span>C${index + 1}</span>
          </div>`,
          iconSize: [32, 26],
          iconAnchor: [16, 13],
        });

        const cngPopupContent = `
          <div style="font-family: sans-serif; min-width: 220px; padding: 2px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; background: #d1fae5; color: #065f46; padding: 2px 6px; border-radius: 4px; border: 1px solid #a7f3d0;">
                ⛽ ${cng.brand}
              </span>
              <span style="font-size: 11px; color: #059669; font-weight: 700;">Km ${cng.kmFromStart}</span>
            </div>
            <div style="font-weight: 700; font-size: 13px; color: #064e3b; line-height: 1.3;">
              ${cng.name}
            </div>
            <div style="font-size: 11px; color: #475569; margin-top: 3px;">
              ${cng.city} • ${cng.highway}
            </div>
            <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; font-size: 11px;">
              <span style="color: #64748b;">Timing:</span>
              <strong style="color: #047857;">${cng.timing}</strong>
            </div>
            ${
              cng.pressureRating
                ? `<div style="display: flex; justify-content: space-between; font-size: 11px; margin-top: 2px;">
                    <span style="color: #64748b;">Pressure:</span>
                    <strong style="color: #2563eb;">${cng.pressureRating}</strong>
                  </div>`
                : ''
            }
            <div style="font-size: 10px; color: #64748b; margin-top: 4px;">
              Highway corridor distance: <strong>${cng.distanceFromRouteKm} km</strong>
            </div>
            <div style="margin-top: 8px;">
              <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${cng.name}, ${cng.city}`
              )}" target="_blank" rel="noopener noreferrer" style="display: block; text-align: center; background: #059669; color: #ffffff; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; text-decoration: none;">
                Navigate in Google Maps ↗
              </a>
            </div>
          </div>
        `;

        const marker = L.marker(cng.coordinates, { icon: cngIcon })
          .bindPopup(cngPopupContent)
          .addTo(layerGroup);

        cngMarkersRef.current[cng.id] = marker;

        marker.on('click', () => {
          if (onCngStationClick) onCngStationClick(cng.id);
        });
      });
    }

    // 5. EV Charging Station Markers (If enabled)
    if (showEvChargers && evStations && evStations.length > 0) {
      evStations.forEach((ev, index) => {
        const evIcon = L.divIcon({
          className: 'custom-ev-icon',
          html: `<div style="
            background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
            color: white;
            min-width: 28px;
            height: 26px;
            padding: 0 4px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 800;
            font-size: 10px;
            box-shadow: 0 3px 6px rgba(2, 132, 199, 0.45);
            border: 2px solid #ffffff;
            gap: 2px;
          ">
            <span>⚡</span>
            <span>E${index + 1}</span>
          </div>`,
          iconSize: [32, 26],
          iconAnchor: [16, 13],
        });

        const evPopupContent = `
          <div style="font-family: sans-serif; min-width: 230px; padding: 2px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 4px; border: 1px solid #bae6fd;">
                ⚡ ${ev.network}
              </span>
              <span style="font-size: 11px; color: #0284c7; font-weight: 700;">Km ${ev.kmFromStart}</span>
            </div>
            <div style="font-weight: 700; font-size: 13px; color: #0c4a6e; line-height: 1.3;">
              ${ev.name}
            </div>
            <div style="font-size: 11px; color: #475569; margin-top: 3px;">
              ${ev.city} • ${ev.highway}
            </div>
            <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; font-size: 11px;">
              <span style="color: #64748b;">Fast Charging:</span>
              <strong style="color: #0369a1;">${ev.maxPowerKw} kW DC Fast</strong>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 11px; margin-top: 2px;">
              <span style="color: #64748b;">Tariff:</span>
              <strong style="color: #059669;">₹${ev.ratePerKwh}/kWh (${ev.status})</strong>
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 4px;">
              Connectors: <strong>${ev.chargerTypes.join(', ')}</strong>
            </div>
            <div style="margin-top: 8px;">
              <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${ev.name}, ${ev.city}`
              )}" target="_blank" rel="noopener noreferrer" style="display: block; text-align: center; background: #0284c7; color: #ffffff; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; text-decoration: none;">
                Navigate to EV Station ↗
              </a>
            </div>
          </div>
        `;

        const marker = L.marker(ev.coordinates, { icon: evIcon })
          .bindPopup(evPopupContent)
          .addTo(layerGroup);

        evMarkersRef.current[ev.id] = marker;

        marker.on('click', () => {
          if (onEvStationClick) onEvStationClick(ev.id);
        });
      });
    }

    // 6. Mechanics & Service Center Markers (If enabled)
    if (showMechanics && mechanics && mechanics.length > 0) {
      mechanics.forEach((mech, index) => {
        const mechIcon = L.divIcon({
          className: 'custom-mechanic-icon',
          html: `<div style="
            background: linear-gradient(135deg, #ea580c 0%, #c2410c 100%);
            color: white;
            min-width: 28px;
            height: 26px;
            padding: 0 4px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 800;
            font-size: 10px;
            box-shadow: 0 3px 6px rgba(234, 88, 12, 0.45);
            border: 2px solid #ffffff;
            gap: 2px;
          ">
            <span>🔧</span>
            <span>M${index + 1}</span>
          </div>`,
          iconSize: [34, 26],
          iconAnchor: [17, 13],
        });

        const safePhone = (mech.helplineNumber || '').replace(/[^0-9+]/g, '');
        const hasPhone = safePhone.length >= 6;
        const fallbackMapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${mech.coordinates[0]},${mech.coordinates[1]}`)}`;
        const mapsLink = escapeHtml(sanitizeHttpUrl(mech.googleMapsUri, fallbackMapsLink));
        const ratingBadge =
          typeof mech.rating === 'number'
            ? `<span style="font-size: 11px; color: #b45309; font-weight: 700;">★ ${mech.rating.toFixed(1)}</span>`
            : `<span style="font-size: 11px; color: #ea580c; font-weight: 700;">Km ${Number(mech.kmFromStart) || 0}</span>`;

        const mechPopupContent = `
          <div style="font-family: sans-serif; min-width: 225px; padding: 2px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; gap: 4px;">
              <span style="font-size: 10px; font-weight: 800; text-transform: uppercase; background: #ffedd5; color: #9a3412; padding: 2px 6px; border-radius: 4px; border: 1px solid #fed7aa;">
                🔧 ${mech.is24x7 ? '24x7 SOS' : mech.openNow ? 'Open Now' : mech.isGoogleVerified ? 'Google Listed' : 'Service Center'}
              </span>
              ${ratingBadge}
            </div>
            <div style="font-weight: 700; font-size: 13px; color: #0f172a; line-height: 1.3;">
              ${escapeHtml(mech.shopName)}
            </div>
            <div style="font-size: 11px; color: #475569; margin-top: 2px;">
              ${escapeHtml(mech.city)} • ${escapeHtml(mech.highway)}
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 4px;">
              Services: <strong>${escapeHtml(mech.services.slice(0, 3).join(', '))}</strong>
            </div>
            <div style="margin-top: 8px; display: flex; gap: 6px;">
              ${
                hasPhone
                  ? `<a href="tel:${escapeHtml(safePhone)}" style="flex: 1; text-align: center; background: #059669; color: #ffffff; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; text-decoration: none;">📞 Call</a>`
                  : ''
              }
              <a href="${mapsLink}" target="_blank" rel="noopener noreferrer" style="flex: 1; text-align: center; background: #ea580c; color: #ffffff; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; text-decoration: none;">
                Google Maps ↗
              </a>
            </div>
          </div>
        `;

        const marker = L.marker(mech.coordinates, { icon: mechIcon })
          .bindPopup(mechPopupContent)
          .addTo(layerGroup);

        mechanicMarkersRef.current[mech.id] = marker;

        marker.on('click', () => {
          if (onMechanicClick) onMechanicClick(mech.id);
        });
      });
    }

    // Fit map view to route bounds
    const bounds = L.latLngBounds(latLngs);
    map.fitBounds(bounds, { padding: [40, 40] });

    // Invalidate size after short render delay
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => clearTimeout(timer);
  }, [
    route,
    selectedVehicle,
    journeyType,
    paymentMode,
    onPlazaClick,
    showCngPumps,
    cngStations,
    onCngStationClick,
    showEvChargers,
    evStations,
    onEvStationClick,
    showMechanics,
    mechanics,
    onMechanicClick,
    showTraffic,
    trafficSummary,
  ]);

  // Handle zooming to highlighted CNG station
  useEffect(() => {
    if (highlightedCngStationId && cngMarkersRef.current[highlightedCngStationId] && mapInstanceRef.current) {
      const marker = cngMarkersRef.current[highlightedCngStationId];
      mapInstanceRef.current.setView(marker.getLatLng(), 12, { animate: true });
      marker.openPopup();
    }
  }, [highlightedCngStationId]);

  // Handle zooming to highlighted EV station
  useEffect(() => {
    if (highlightedEvStationId && evMarkersRef.current[highlightedEvStationId] && mapInstanceRef.current) {
      const marker = evMarkersRef.current[highlightedEvStationId];
      mapInstanceRef.current.setView(marker.getLatLng(), 12, { animate: true });
      marker.openPopup();
    }
  }, [highlightedEvStationId]);

  // Handle zooming to highlighted Mechanic / Service Center
  useEffect(() => {
    if (highlightedMechanicId && mechanicMarkersRef.current[highlightedMechanicId] && mapInstanceRef.current) {
      const marker = mechanicMarkersRef.current[highlightedMechanicId];
      mapInstanceRef.current.setView(marker.getLatLng(), 12, { animate: true });
      marker.openPopup();
    }
  }, [highlightedMechanicId]);

  const handleResetZoom = () => {
    if (mapInstanceRef.current && layerGroupRef.current) {
      const bounds = L.latLngBounds(route.waypoints.map((wp) => [wp[0], wp[1]]));
      mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40] });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      {/* Map Header Bar */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-slate-50 border-b border-slate-200 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Layers className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Route & Toll Map
            </span>
          </div>

          {/* Map Provider Engine Switcher */}
          <div className="flex items-center gap-0.5 sm:gap-1 bg-slate-200/90 p-0.5 rounded-lg border border-slate-300">
            <button
              type="button"
              onClick={() => setMapProvider('google_roads')}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-md transition cursor-pointer ${
                mapProvider === 'google_roads'
                  ? 'bg-white text-blue-900 shadow-xs ring-1 ring-blue-300'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Google Maps: गूगल रोडमैप और हाईवे दृश्य"
            >
              <MapIcon className="w-3 h-3 text-blue-600" />
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => setMapProvider('google_satellite')}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-md transition cursor-pointer ${
                mapProvider === 'google_satellite'
                  ? 'bg-white text-indigo-900 shadow-xs ring-1 ring-indigo-300'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="गूगल सैटेलाइट: असली सैटेलाइट दृश्य व सड़कें"
            >
              <Layers className="w-3 h-3 text-indigo-600" />
              <span>सैटेलाइट</span>
            </button>
            <button
              type="button"
              onClick={() => setMapProvider('osm')}
              className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-md transition cursor-pointer ${
                mapProvider === 'osm'
                  ? 'bg-white text-emerald-800 shadow-xs ring-1 ring-emerald-300'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="OpenStreetMap: 100% मुफ़्त ओपन-सोर्स नक्शा"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>OSM</span>
            </button>
          </div>
        </div>

        {/* Action Controls & Legend row */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-200/60">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Real-Time Live Traffic Layer Toggle Button */}
            <button
              type="button"
              onClick={() => handleToggleTraffic(!showTraffic)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition border cursor-pointer ${
                showTraffic
                  ? 'bg-rose-600 text-white border-rose-700 shadow-xs ring-1 ring-rose-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title="Toggle Live Real-Time Highway Traffic & Congestion (लाइव ट्रैफिक)"
            >
              <span className="relative flex h-2 w-2">
                {showTraffic && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    showTraffic ? 'bg-white' : 'bg-rose-500'
                  }`}
                ></span>
              </span>
              <span>Live Traffic ({showTraffic ? 'ON' : 'OFF'})</span>
            </button>

            {/* EV Charging Stations Layer Toggle Button */}
            {evStations.length > 0 && (
              <button
                onClick={() => onToggleEvChargers && onToggleEvChargers(!showEvChargers)}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition border cursor-pointer ${
                  showEvChargers
                    ? 'bg-cyan-600 text-white border-cyan-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
                title="Toggle EV Fast Charging Stations on Map"
              >
                <Zap className="w-3 h-3 fill-current" />
                <span>EV ({evStations.length})</span>
              </button>
            )}

            {/* CNG Pump Layer Toggle Button */}
            {cngStations.length > 0 && (
              <button
                onClick={() => onToggleCngPumps && onToggleCngPumps(!showCngPumps)}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition border cursor-pointer ${
                  showCngPumps
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
                title="Toggle CNG Pumps on Map"
              >
                <Fuel className="w-3 h-3" />
                <span>CNG ({cngStations.length})</span>
              </button>
            )}

            {/* Mechanics & Service Centers Layer Toggle Button */}
            {mechanics.length > 0 && (
              <button
                onClick={() => onToggleMechanics && onToggleMechanics(!showMechanics)}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition border cursor-pointer ${
                  showMechanics
                    ? 'bg-orange-600 text-white border-orange-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
                title="Toggle Registered Mechanics & Service Centers on Map"
              >
                <Wrench className="w-3 h-3" />
                <span>Mechanics ({mechanics.length})</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            {/* Direct Link to Open in Google Maps */}
            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                route.origin
              )}&destination=${encodeURIComponent(route.destination)}&travelmode=driving`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition shadow-xs cursor-pointer"
              title="गूगल मैप्स ऐप में टर्न-बाय-टर्न ड्राइविंग नेविगेशन खोलें (मुफ़्त GPS)"
            >
              <Navigation className="w-3 h-3 text-blue-600" />
              <span>GPS नेविगेशन</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-70" />
            </a>

            <button
              onClick={handleResetZoom}
              className="flex items-center gap-1 px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 shadow-xs transition cursor-pointer"
              title="Reset Zoom to Fit Highway"
            >
              <Maximize2 className="w-3 h-3 text-slate-500" />
              <span>Fit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Map Container with Floating Real-Time Traffic HUD Overlay */}
      <div className="relative w-full h-[360px] sm:h-[430px] bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-full" style={{ zIndex: 1 }} />

        {/* Floating Real-Time Traffic Congestion HUD Panel */}
        {showTraffic && (
          <div className="absolute top-2.5 left-2.5 z-10 max-w-[calc(100%-20px)] sm:max-w-xs bg-white/95 backdrop-blur-md rounded-xl p-2.5 sm:p-3 border border-slate-200/90 shadow-lg text-slate-800 transition-all">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                </span>
                <span>Live Route Congestion (ट्रैफिक)</span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleRefreshTraffic}
                  disabled={isRefreshingTraffic}
                  className="p-1 text-slate-500 hover:text-slate-800 rounded transition cursor-pointer disabled:opacity-50"
                  title="Refresh Live Traffic Flow"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingTraffic ? 'animate-spin text-rose-600' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsTrafficHudCollapsed(!isTrafficHudCollapsed)}
                  className="p-0.5 text-slate-400 hover:text-slate-700 rounded transition cursor-pointer"
                  title={isTrafficHudCollapsed ? 'Expand Details' : 'Collapse Details'}
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isTrafficHudCollapsed ? '-rotate-90' : 'rotate-0'}`} />
                </button>
              </div>
            </div>

            {!isTrafficHudCollapsed && (
              <>
                {/* Traffic Status KPI Row */}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                        trafficSummary.overallLevel === 'low'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : trafficSummary.overallLevel === 'moderate'
                          ? 'bg-amber-100 text-amber-900 border border-amber-200'
                          : 'bg-rose-100 text-rose-900 border border-rose-200'
                      }`}
                    >
                      <span>
                        {trafficSummary.overallLevel === 'low'
                          ? '🟢 Free Flow'
                          : trafficSummary.overallLevel === 'moderate'
                          ? '🟡 Moderate'
                          : '🔴 Heavy Congestion'}
                      </span>
                    </span>
                  </div>

                  <div className="text-right text-[11px]">
                    <span className="text-slate-500">Delay: </span>
                    <strong
                      className={`font-mono ${
                        trafficSummary.totalDelayMinutes > 0 ? 'text-rose-600 font-bold' : 'text-emerald-700'
                      }`}
                    >
                      {trafficSummary.totalDelayMinutes > 0
                        ? `+${trafficSummary.totalDelayMinutes} min`
                        : '0 min'}
                    </strong>
                  </div>
                </div>

                {/* Progress Bar of Congestion Levels along Route */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                    <span>Route Condition</span>
                    <span className="font-mono text-slate-700 font-semibold">
                      Avg Speed: ~{trafficSummary.averageSpeedKmh} km/h
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 flex overflow-hidden border border-slate-200">
                    <div
                      style={{ width: `${trafficSummary.freeFlowPercentage}%` }}
                      className="bg-emerald-500 h-full"
                      title={`Free Flow: ${trafficSummary.freeFlowPercentage}% of route`}
                    />
                    <div
                      style={{ width: `${trafficSummary.moderatePercentage}%` }}
                      className="bg-amber-400 h-full"
                      title={`Moderate: ${trafficSummary.moderatePercentage}% of route`}
                    />
                    <div
                      style={{ width: `${trafficSummary.congestedPercentage}%` }}
                      className="bg-rose-500 h-full"
                      title={`Congested / Toll Queue: ${trafficSummary.congestedPercentage}% of route`}
                    />
                  </div>
                </div>

                {/* Micro Legend */}
                <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Fast ({trafficSummary.freeFlowPercentage}%)
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span> Slow ({trafficSummary.moderatePercentage}%)
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-rose-500"></span> Jam ({trafficSummary.congestedPercentage}%)
                  </span>
                </div>

                {/* Bottleneck Warning Note if delays found */}
                {trafficSummary.bottlenecks.length > 0 && (
                  <div className="mt-2 pt-1.5 border-t border-slate-100 text-[10px] text-rose-700 flex items-start gap-1">
                    <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0 mt-0.5" />
                    <span className="leading-tight">
                      <strong>Toll / Junction Queue:</strong> {trafficSummary.bottlenecks[0].locationName} (+{trafficSummary.bottlenecks[0].delayMinutes}m)
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Map Footer Info */}
      <div className="px-4 py-2 bg-slate-50/80 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5 flex-wrap">
          <span>Click numbered markers:</span>
          <strong className="text-amber-700 font-bold">T1, T2</strong> (Tolls) |
          <strong className="text-cyan-700 font-bold">⚡ E1, E2</strong> (EV) |
          <strong className="text-emerald-700 font-bold">⛽ C1, C2</strong> (CNG) |
          <strong className="text-orange-700 font-bold">🔧 M1, M2</strong> (Mechanics) |
          {showTraffic ? (
            <span className="text-rose-700 font-semibold inline-flex items-center gap-1 ml-1">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
              Live Traffic Segments: 🟢 Fast • 🟡 Moderate • 🔴 Congested
            </span>
          ) : (
            <span className="text-slate-400">Traffic Layer Off</span>
          )}
        </span>
        <span className="font-mono">
          {route.plazas.length} Tolls • {evStations.length} EV • {cngStations.length} CNG • {mechanics.length} Mechanics
          {showTraffic && trafficSummary.totalDelayMinutes > 0 && (
            <span className="text-rose-600 font-bold ml-1.5">
              • (+{trafficSummary.totalDelayMinutes}m Traffic Delay)
            </span>
          )}
        </span>
      </div>
    </div>
  );
};

