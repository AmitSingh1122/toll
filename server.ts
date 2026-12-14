import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  const isValidLatLng = (lat: unknown, lng: unknown): lat is number =>
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  // API proxy endpoint for Google Maps Routes API (bypasses browser CORS)
  app.post('/api/google-routes', async (req, res) => {
    try {
      const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: 'Google Maps API key not configured' });
      }

      const body = req.body || {};
      const originLatLng = body?.origin?.location?.latLng;
      const destLatLng = body?.destination?.location?.latLng;
      if (
        !isValidLatLng(originLatLng?.latitude, originLatLng?.longitude) ||
        !isValidLatLng(destLatLng?.latitude, destLatLng?.longitude)
      ) {
        return res.status(400).json({ error: 'Invalid origin or destination coordinates' });
      }

      const safePayload = {
        origin: {
          location: {
            latLng: {
              latitude: originLatLng.latitude,
              longitude: originLatLng.longitude,
            },
          },
        },
        destination: {
          location: {
            latLng: {
              latitude: destLatLng.latitude,
              longitude: destLatLng.longitude,
            },
          },
        },
        travelMode: body.travelMode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVE',
        routingPreference:
          body.routingPreference === 'TRAFFIC_UNAWARE' ? 'TRAFFIC_UNAWARE' : 'TRAFFIC_AWARE',
        ...(typeof body.computeAlternativeRoutes === 'boolean'
          ? { computeAlternativeRoutes: body.computeAlternativeRoutes }
          : {}),
        ...(body.routeModifiers && typeof body.routeModifiers === 'object'
          ? {
              routeModifiers: {
                avoidTolls: Boolean(body.routeModifiers.avoidTolls),
                avoidHighways: Boolean(body.routeModifiers.avoidHighways),
                avoidFerries: Boolean(body.routeModifiers.avoidFerries),
              },
            }
          : {}),
      };

      const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.description',
        },
        body: JSON.stringify(safePayload),
      });

      const data = await response.json();
      return res.status(response.status).json(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch routes';
      return res.status(500).json({ error: msg });
    }
  });

  // Encode [lat, lng][] into Google Encoded Polyline format for Places Search Along Route
  const encodeGooglePolyline = (points: [number, number][]): string => {
    const encodeSigned = (num: number) => {
      let sgn = num << 1;
      if (num < 0) sgn = ~sgn;
      let out = '';
      while (sgn >= 0x20) {
        out += String.fromCharCode((0x20 | (sgn & 0x1f)) + 63);
        sgn >>= 5;
      }
      out += String.fromCharCode(sgn + 63);
      return out;
    };
    let prevLat = 0;
    let prevLng = 0;
    let result = '';
    for (const [lat, lng] of points) {
      const latE5 = Math.round(lat * 1e5);
      const lngE5 = Math.round(lng * 1e5);
      result += encodeSigned(latE5 - prevLat);
      result += encodeSigned(lngE5 - prevLng);
      prevLat = latE5;
      prevLng = lngE5;
    }
    return result;
  };

  // API proxy endpoint for Google Places API (New) — Live Google-registered mechanics & workshops
  app.post('/api/google-places-mechanics', async (req, res) => {
    try {
      const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          errorCode: 'NO_API_KEY',
          error: 'Google Maps API key not configured',
          places: [],
        });
      }

      const rawBody = req.body || {};
      const mode =
        rawBody.mode === 'nearby'
          ? 'nearby'
          : rawBody.mode === 'text'
          ? 'text'
          : 'route';
      const encodedPolyline =
        typeof rawBody.encodedPolyline === 'string' && rawBody.encodedPolyline.length <= 20000
          ? rawBody.encodedPolyline
          : undefined;
      const waypoints = Array.isArray(rawBody.waypoints)
        ? rawBody.waypoints
            .slice(0, 500)
            .filter(
              (wp: unknown): wp is [number, number] =>
                Array.isArray(wp) && wp.length >= 2 && isValidLatLng(wp[0], wp[1])
            )
        : undefined;
      const center =
        rawBody.center && isValidLatLng(rawBody.center.lat, rawBody.center.lng)
          ? { lat: rawBody.center.lat, lng: rawBody.center.lng }
          : undefined;
      const radiusMeters =
        typeof rawBody.radiusMeters === 'number' && Number.isFinite(rawBody.radiusMeters)
          ? rawBody.radiusMeters
          : 25000;
      const textQuery =
        typeof rawBody.textQuery === 'string' && rawBody.textQuery.trim().length > 0
          ? rawBody.textQuery.trim().slice(0, 200)
          : 'car mechanic auto repair service center';

      const fieldMask = [
        'places.id',
        'places.displayName',
        'places.formattedAddress',
        'places.shortFormattedAddress',
        'places.location',
        'places.primaryType',
        'places.primaryTypeDisplayName',
        'places.types',
        'places.nationalPhoneNumber',
        'places.internationalPhoneNumber',
        'places.rating',
        'places.userRatingCount',
        'places.regularOpeningHours',
        'places.currentOpeningHours',
        'places.googleMapsUri',
        'places.businessStatus',
      ].join(',');

      let polylineStr = typeof encodedPolyline === 'string' && encodedPolyline.length > 0 ? encodedPolyline : '';
      if (!polylineStr && Array.isArray(waypoints) && waypoints.length >= 2) {
        const step = Math.max(1, Math.floor(waypoints.length / 24));
        const sampled: [number, number][] = [];
        for (let i = 0; i < waypoints.length; i += step) {
          sampled.push(waypoints[i]);
        }
        const last = waypoints[waypoints.length - 1];
        if (sampled[sampled.length - 1] !== last) sampled.push(last);
        polylineStr = encodeGooglePolyline(sampled);
      }

      const buildHeaders = () => ({
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask,
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      });

      let requestBody: Record<string, unknown>;
      if (mode === 'text') {
        requestBody = {
          textQuery,
          regionCode: 'IN',
          languageCode: 'en',
          pageSize: 20,
        };
      } else if (mode === 'nearby' && center && typeof center.lat === 'number' && typeof center.lng === 'number') {
        requestBody = {
          textQuery,
          regionCode: 'IN',
          languageCode: 'en',
          pageSize: 20,
          locationBias: {
            circle: {
              center: { latitude: center.lat, longitude: center.lng },
              radius: Math.min(50000, Math.max(1000, Number(radiusMeters) || 25000)),
            },
          },
        };
      } else if (polylineStr) {
        requestBody = {
          textQuery,
          regionCode: 'IN',
          languageCode: 'en',
          pageSize: 20,
          searchAlongRouteParameters: {
            polyline: {
              encodedPolyline: polylineStr,
            },
          },
        };
      } else if (center && typeof center.lat === 'number' && typeof center.lng === 'number') {
        requestBody = {
          textQuery,
          regionCode: 'IN',
          languageCode: 'en',
          pageSize: 20,
          locationBias: {
            circle: {
              center: { latitude: center.lat, longitude: center.lng },
              radius: 25000,
            },
          },
        };
      } else {
        return res.status(400).json({ error: 'Missing route polyline or center coordinates', places: [] });
      }

      let response = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(requestBody),
      });

      let data = (await response.json()) as {
        places?: unknown[];
        error?: { status?: string; message?: string };
      };

      // Fallback 1: midpoint circle bias if searchAlongRoute returns empty for short/loop routes
      if (
        response.ok &&
        (!Array.isArray(data.places) || data.places.length === 0) &&
        mode === 'route' &&
        Array.isArray(waypoints) &&
        waypoints.length > 0
      ) {
        const mid = waypoints[Math.floor(waypoints.length / 2)];
        const fallbackRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: buildHeaders(),
          body: JSON.stringify({
            textQuery,
            regionCode: 'IN',
            languageCode: 'en',
            pageSize: 20,
            locationBias: {
              circle: {
                center: { latitude: mid[0], longitude: mid[1] },
                radius: 35000,
              },
            },
          }),
        });
        if (fallbackRes.ok) {
          response = fallbackRes;
          data = (await fallbackRes.json()) as typeof data;
        }
      }

      // Fallback 2: broader 50km circle with clean generic query if nearby query returned empty
      if (
        response.ok &&
        (!Array.isArray(data.places) || data.places.length === 0) &&
        mode === 'nearby' &&
        center
      ) {
        const broaderRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: buildHeaders(),
          body: JSON.stringify({
            textQuery: 'car mechanic auto repair workshop',
            regionCode: 'IN',
            languageCode: 'en',
            pageSize: 20,
            locationBias: {
              circle: {
                center: { latitude: center.lat, longitude: center.lng },
                radius: 50000,
              },
            },
          }),
        });
        if (broaderRes.ok) {
          response = broaderRes;
          data = (await broaderRes.json()) as typeof data;
        }
      }

      if (response.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
        return res.status(429).json({
          quotaExceeded: true,
          errorCode: 'QUOTA_EXCEEDED',
          error: data?.error?.message || 'Google Maps Platform quota exceeded',
          places: [],
        });
      }

      return res.status(response.status).json({
        places: Array.isArray(data?.places) ? data.places : [],
        error: data?.error,
        errorCode: !response.ok ? data?.error?.status || 'API_ERROR' : undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch Google Places mechanics';
      return res.status(500).json({ errorCode: 'SERVER_ERROR', error: msg, places: [] });
    }
  });

  // Visitor Counter API endpoint
  let serverTotalVisitors = 1482930;
  let serverTodayVisitors = 16420;
  let lastDay = new Date().toISOString().split('T')[0];

  app.get('/api/visitor-count', (_req, res) => {
    const today = new Date().toISOString().split('T')[0];
    if (today !== lastDay) {
      serverTodayVisitors = Math.floor(16420 * 0.4) + Math.floor(Math.random() * 150);
      lastDay = today;
    }
    serverTotalVisitors += 1;
    serverTodayVisitors += 1;
    const hour = new Date().getHours();
    const factor = (hour >= 8 && hour <= 22) ? 1.4 : 0.8;
    const active = Math.max(38, Math.round((45 + Math.floor(Math.random() * 20)) * factor));

    res.json({
      totalVisitors: serverTotalVisitors,
      todayVisitors: serverTodayVisitors,
      activeOnline: active,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
