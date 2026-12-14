import { INDIAN_STATE_FUEL_RATES, DEFAULT_STATE_KEY } from '../data/fuelRatesData';
import { FuelType, LocationSuggestion, StateFuelRates } from '../types';
import { CURATED_INDIAN_PLACES } from './geoService';

/**
 * Returns formatted current date with IST 06:00 AM daily revision stamp
 */
export function getDailyRevisionTimestamp(): string {
  const now = new Date();
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  };
  const formattedDate = now.toLocaleDateString('en-IN', options);
  return `${formattedDate} (Rev. 06:00 AM IST)`;
}

export interface DetectedGpsLocation {
  city: string;
  state: string;
  district?: string;
  coords: [number, number];
  stateKey: string;
  formattedLocation: string;
}

const STATE_HUB_COORDS: { key: string; coords: [number, number] }[] = [
  { key: 'delhi', coords: [28.6139, 77.209] },
  { key: 'haryana', coords: [28.4595, 77.0266] },
  { key: 'uttar-pradesh', coords: [26.8467, 80.9462] },
  { key: 'rajasthan', coords: [26.9124, 75.7873] },
  { key: 'jabalpur', coords: [23.1815, 79.9864] },
  { key: 'bhopal', coords: [23.2599, 77.4126] },
  { key: 'indore', coords: [22.7196, 75.8577] },
  { key: 'mumbai', coords: [19.076, 72.8777] },
  { key: 'pune', coords: [18.5204, 73.8567] },
  { key: 'nagpur', coords: [21.1458, 79.0882] },
  { key: 'shirdi', coords: [19.7645, 74.4762] },
  { key: 'gujarat', coords: [23.0225, 72.5714] },
  { key: 'karnataka', coords: [12.9716, 77.5946] },
  { key: 'tamil-nadu', coords: [13.0827, 80.2707] },
  { key: 'telangana', coords: [17.385, 78.4867] },
  { key: 'andhra-pradesh', coords: [16.5062, 80.648] },
  { key: 'kerala', coords: [9.9312, 76.2673] },
  { key: 'west-bengal', coords: [22.5726, 88.3639] },
  { key: 'bihar', coords: [25.5941, 85.1376] },
  { key: 'jharkhand', coords: [23.3441, 85.3096] },
  { key: 'chhattisgarh', coords: [21.2514, 81.6296] },
  { key: 'odisha', coords: [20.2961, 85.8245] },
  { key: 'punjab', coords: [30.901, 75.8573] },
  { key: 'chandigarh', coords: [30.7333, 76.7794] },
  { key: 'uttarakhand', coords: [30.3165, 78.0322] },
  { key: 'himachal-pradesh', coords: [31.1048, 77.1734] },
  { key: 'jammu-kashmir', coords: [32.7266, 74.857] },
  { key: 'assam', coords: [26.1445, 91.7362] },
  { key: 'goa', coords: [15.4909, 73.8278] },
];

/**
 * Fallback: maps coordinates [lat, lng] to the closest Indian state/city fuel market.
 */
export function detectStateKeyFromCoords(coords?: [number, number]): string {
  if (!coords || coords.length < 2 || !isFinite(coords[0]) || !isFinite(coords[1])) {
    return DEFAULT_STATE_KEY;
  }

  const [lat, lon] = coords;

  // Check nearest curated Indian place first for accurate state attribution
  let closestPlaceState: string | null = null;
  let minPlaceDist = Infinity;
  for (const place of CURATED_INDIAN_PLACES) {
    const d = Math.hypot(lat - place.coords[0], lon - place.coords[1]);
    if (d < minPlaceDist) {
      minPlaceDist = d;
      closestPlaceState = `${place.name} ${place.state}`;
    }
  }

  // If within ~1.2 degrees (~130km) of a known curated city/town, match via its state/city
  if (closestPlaceState && minPlaceDist < 1.2) {
    const key = matchStateKeyFromTextOnly(closestPlaceState);
    if (key) return key;
  }

  // Otherwise choose closest state hub centroid
  let bestKey = DEFAULT_STATE_KEY;
  let minHubDist = Infinity;
  for (const hub of STATE_HUB_COORDS) {
    const d = Math.hypot(lat - hub.coords[0], lon - hub.coords[1]);
    if (d < minHubDist) {
      minHubDist = d;
      bestKey = hub.key;
    }
  }

  return bestKey;
}

/**
 * Detects the user's city and state from mobile / browser GPS coordinates
 */
export function detectUserLocationViaGps(): Promise<DetectedGpsLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser or device.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        try {
          // Reverse-geocode via OpenStreetMap Nominatim
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=14&addressdetails=1`,
            { signal: AbortSignal.timeout(5000) }
          );

          if (response.ok) {
            const data = await response.json();
            const addr = data.address || {};
            const city =
              addr.city ||
              addr.town ||
              addr.village ||
              addr.suburb ||
              addr.county ||
              addr.state_district ||
              'Current City';
            const state = addr.state || 'India';
            const district = addr.county || addr.state_district;
            const stateKey = detectStateKeyFromLocation(`${city} ${district || ''} ${state}`, [
              lat,
              lon,
            ]);

            resolve({
              city,
              state,
              district,
              coords: [lat, lon],
              stateKey,
              formattedLocation: `${city}, ${state}`,
            });
            return;
          }
        } catch {
          // Fallback to local distance matching
        }

        // Offline / fallback: match nearest city from CURATED_INDIAN_PLACES
        let closestCity = 'New Delhi';
        let closestState = 'Delhi';
        let minDist = Infinity;

        for (const place of CURATED_INDIAN_PLACES) {
          const d = Math.hypot(lat - place.coords[0], lon - place.coords[1]);
          if (d < minDist) {
            minDist = d;
            closestCity = place.name;
            closestState = place.state;
          }
        }

        const stateKey = detectStateKeyFromLocation(`${closestCity} ${closestState}`, [lat, lon]);
        resolve({
          city: closestCity,
          state: closestState,
          coords: [lat, lon],
          stateKey,
          formattedLocation: `${closestCity}, ${closestState}`,
        });
      },
      (error) => {
        reject(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: 60000,
      }
    );
  });
}

function matchStateKeyFromTextOnly(locationText: string): string | null {
  if (!locationText) return null;

  const text = locationText.toLowerCase().trim();
  const hasWord = (word: string) => new RegExp(`\\b${word}\\b`, 'i').test(text);

  // 1. Direct City-Level Specific Markets First
  if (text.includes('jabalpur')) return 'jabalpur';
  if (text.includes('shirdi') || text.includes('ahmednagar') || text.includes('ahilyanagar')) return 'shirdi';
  if (text.includes('mumbai') || text.includes('bombay') || text.includes('navi mumbai') || text.includes('thane')) return 'mumbai';
  if (text.includes('pune') || text.includes('pimpri') || text.includes('chinchwad') || text.includes('lonavala')) return 'pune';
  if (text.includes('nagpur')) return 'nagpur';
  if (text.includes('bhopal')) return 'bhopal';
  if (text.includes('indore')) return 'indore';
  if (text.includes('chandigarh') || text.includes('mohali') || text.includes('panchkula')) return 'chandigarh';
  if (
    text.includes('delhi') ||
    text.includes('new delhi') ||
    hasWord('ncr') ||
    text.includes('dwarka') ||
    text.includes('rohini')
  ) {
    return 'delhi';
  }

  // 2. State & Major Cities (using word boundaries for short abbreviations like mp/up/goa)
  if (
    text.includes('madhya pradesh') ||
    hasWord('mp') ||
    text.includes('gwalior') ||
    text.includes('ujjain') ||
    text.includes('seoni') ||
    text.includes('chhindwara') ||
    text.includes('katni') ||
    text.includes('satna') ||
    text.includes('rewa') ||
    text.includes('sagar') ||
    text.includes('hoshangabad') ||
    text.includes('narmadapuram') ||
    text.includes('itarsi') ||
    text.includes('khajuraho') ||
    text.includes('khandwa') ||
    text.includes('ratlam') ||
    text.includes('dewas')
  ) {
    return 'madhya-pradesh';
  }

  if (
    text.includes('maharashtra') ||
    text.includes('nashik') ||
    text.includes('aurangabad') ||
    text.includes('chhatrapati sambhajinagar') ||
    text.includes('kolhapur') ||
    text.includes('solapur') ||
    text.includes('jalna') ||
    text.includes('wardha') ||
    text.includes('amravati') ||
    text.includes('akola') ||
    text.includes('satara') ||
    text.includes('sangli')
  ) {
    return 'maharashtra';
  }

  if (
    text.includes('uttar pradesh') ||
    hasWord('up') ||
    text.includes('agra') ||
    text.includes('lucknow') ||
    text.includes('kanpur') ||
    text.includes('noida') ||
    text.includes('greater noida') ||
    text.includes('ghaziabad') ||
    text.includes('varanasi') ||
    text.includes('prayagraj') ||
    text.includes('allahabad') ||
    text.includes('mathura') ||
    text.includes('vrindavan') ||
    text.includes('meerut') ||
    text.includes('aligarh') ||
    text.includes('bareilly') ||
    text.includes('moradabad') ||
    text.includes('ayodhya') ||
    text.includes('jhansi') ||
    text.includes('gorakhpur')
  ) {
    return 'uttar-pradesh';
  }

  if (
    text.includes('rajasthan') ||
    text.includes('jaipur') ||
    text.includes('udaipur') ||
    text.includes('jodhpur') ||
    text.includes('kota') ||
    text.includes('ajmer') ||
    text.includes('bikaner') ||
    text.includes('alwar') ||
    text.includes('bhilwara') ||
    text.includes('neemrana') ||
    text.includes('bagru') ||
    text.includes('kishangarh') ||
    text.includes('mount abu')
  ) {
    return 'rajasthan';
  }

  if (
    text.includes('karnataka') ||
    text.includes('bengaluru') ||
    text.includes('bangalore') ||
    text.includes('mysuru') ||
    text.includes('mysore') ||
    text.includes('hubli') ||
    text.includes('mangalore') ||
    text.includes('mangaluru') ||
    text.includes('belgaum') ||
    text.includes('belagavi') ||
    text.includes('dharwad') ||
    text.includes('udupi')
  ) {
    return 'karnataka';
  }

  if (
    text.includes('gujarat') ||
    text.includes('ahmedabad') ||
    text.includes('surat') ||
    text.includes('vadodara') ||
    text.includes('baroda') ||
    text.includes('rajkot') ||
    text.includes('bhavnagar') ||
    text.includes('gandhinagar') ||
    text.includes('bharuch') ||
    text.includes('vapi') ||
    text.includes('jamnagar')
  ) {
    return 'gujarat';
  }

  if (
    text.includes('haryana') ||
    text.includes('gurgaon') ||
    text.includes('gurugram') ||
    text.includes('faridabad') ||
    text.includes('panipat') ||
    text.includes('ambala') ||
    text.includes('rohtak') ||
    text.includes('hisar') ||
    text.includes('karnal') ||
    text.includes('sonipat') ||
    text.includes('rewari') ||
    text.includes('manesar') ||
    text.includes('palwal') ||
    text.includes('kurukshetra')
  ) {
    return 'haryana';
  }

  if (
    text.includes('tamil nadu') ||
    text.includes('chennai') ||
    text.includes('coimbatore') ||
    text.includes('madurai') ||
    text.includes('salem') ||
    text.includes('trichy') ||
    text.includes('tiruchirappalli') ||
    text.includes('vellore') ||
    text.includes('hosur') ||
    text.includes('puducherry') ||
    text.includes('pondicherry')
  ) {
    return 'tamil-nadu';
  }

  if (
    text.includes('telangana') ||
    text.includes('hyderabad') ||
    text.includes('secunderabad') ||
    text.includes('warangal') ||
    text.includes('karimnagar') ||
    text.includes('nizamabad')
  ) {
    return 'telangana';
  }

  if (
    text.includes('west bengal') ||
    text.includes('bengal') ||
    text.includes('kolkata') ||
    text.includes('calcutta') ||
    text.includes('howrah') ||
    text.includes('durgapur') ||
    text.includes('asansol') ||
    text.includes('siliguri') ||
    text.includes('kharagpur')
  ) {
    return 'west-bengal';
  }

  if (
    text.includes('punjab') ||
    text.includes('amritsar') ||
    text.includes('ludhiana') ||
    text.includes('jalandhar') ||
    text.includes('patiala') ||
    text.includes('bathinda') ||
    text.includes('pathankot')
  ) {
    return 'punjab';
  }

  if (
    text.includes('bihar') ||
    text.includes('patna') ||
    text.includes('gaya') ||
    text.includes('bhagalpur') ||
    text.includes('muzaffarpur') ||
    text.includes('darbhanga')
  ) {
    return 'bihar';
  }

  if (
    text.includes('kerala') ||
    text.includes('kochi') ||
    text.includes('cochin') ||
    text.includes('thiruvananthapuram') ||
    text.includes('trivandrum') ||
    text.includes('kozhikode') ||
    text.includes('calicut') ||
    text.includes('thrissur')
  ) {
    return 'kerala';
  }

  if (
    text.includes('andhra') ||
    text.includes('visakhapatnam') ||
    text.includes('vizag') ||
    text.includes('vijayawada') ||
    text.includes('guntur') ||
    text.includes('tirupati') ||
    text.includes('kurnool') ||
    text.includes('nellore')
  ) {
    return 'andhra-pradesh';
  }

  if (
    text.includes('chhattisgarh') ||
    text.includes('raipur') ||
    text.includes('bilaspur') ||
    text.includes('bhilai') ||
    text.includes('durg') ||
    text.includes('korba')
  ) {
    return 'chhattisgarh';
  }

  if (
    text.includes('jharkhand') ||
    text.includes('ranchi') ||
    text.includes('jamshedpur') ||
    text.includes('dhanbad') ||
    text.includes('bokaro') ||
    text.includes('hazaribagh')
  ) {
    return 'jharkhand';
  }

  if (
    text.includes('uttarakhand') ||
    text.includes('dehradun') ||
    text.includes('haridwar') ||
    text.includes('rishikesh') ||
    text.includes('haldwani') ||
    text.includes('nainital') ||
    text.includes('roorkee') ||
    text.includes('rudrapur')
  ) {
    return 'uttarakhand';
  }

  if (
    text.includes('himachal') ||
    text.includes('shimla') ||
    text.includes('manali') ||
    text.includes('mandi') ||
    text.includes('dharamshala') ||
    text.includes('kullu') ||
    text.includes('solan')
  ) {
    return 'himachal-pradesh';
  }

  if (
    text.includes('odisha') ||
    text.includes('orissa') ||
    text.includes('bhubaneswar') ||
    text.includes('cuttack') ||
    text.includes('rourkela') ||
    text.includes('puri')
  ) {
    return 'odisha';
  }

  if (
    text.includes('assam') ||
    text.includes('guwahati') ||
    text.includes('dibrugarh') ||
    text.includes('silchar') ||
    text.includes('jorhat')
  ) {
    return 'assam';
  }

  if (
    text.includes('jammu') ||
    text.includes('kashmir') ||
    text.includes('srinagar') ||
    text.includes('katra') ||
    text.includes('udhampur') ||
    text.includes('ladakh') ||
    text.includes('leh')
  ) {
    return 'jammu-kashmir';
  }

  if (hasWord('goa') || text.includes('panaji') || text.includes('margao') || text.includes('vasco')) {
    return 'goa';
  }

  return null;
}

/**
 * Maps any city/state string (and optional coordinates fallback)
 * to the corresponding Indian City/State key in the fuel rates database.
 */
export function detectStateKeyFromLocation(
  locationText: string,
  coords?: [number, number]
): string {
  const matched = matchStateKeyFromTextOnly(locationText);
  if (matched) return matched;

  if (coords) {
    return detectStateKeyFromCoords(coords);
  }

  return DEFAULT_STATE_KEY;
}

/**
 * Resolves the exact fuel market key for a full LocationSuggestion object
 * (checks city name, district, subdistrict, state, formattedAddress, and coordinates).
 */
export function resolveFuelMarketForLocation(location: Pick<LocationSuggestion, 'name' | 'state' | 'district' | 'subdistrict' | 'formattedAddress' | 'coords'>): string {
  // Check specific city/name first so city-level markets (e.g. Pune, Indore, Shirdi) take priority over state name
  const cityFirstMatch = matchStateKeyFromTextOnly(location.name || '');
  if (cityFirstMatch) return cityFirstMatch;

  // Then check district, subdistrict, state, and formatted address
  const combinedText = [
    location.district,
    location.subdistrict,
    location.state && location.state !== 'India' ? location.state : '',
    location.formattedAddress,
  ]
    .filter(Boolean)
    .join(' ');

  const secondaryMatch = matchStateKeyFromTextOnly(combinedText);
  if (secondaryMatch) return secondaryMatch;

  // Finally fall back to coordinates
  return detectStateKeyFromCoords(location.coords);
}

/**
 * Returns the StateFuelRates record for a given state key.
 */
export function getStateFuelRates(stateKey: string): StateFuelRates {
  const key = stateKey?.toLowerCase().trim();
  if (INDIAN_STATE_FUEL_RATES[key]) {
    return INDIAN_STATE_FUEL_RATES[key];
  }
  return INDIAN_STATE_FUEL_RATES[DEFAULT_STATE_KEY];
}

/**
 * Returns the specific price per unit for a given fuel type and state.
 */
export function getPriceForFuelType(rates: StateFuelRates, fuelType: FuelType): number {
  switch (fuelType) {
    case 'petrol':
      return rates.petrol;
    case 'diesel':
      return rates.diesel;
    case 'cng':
      return rates.cng;
    case 'ev':
      return rates.ev;
    default:
      return rates.petrol;
  }
}

/**
 * List of all available states for dropdown selection
 */
export function getAvailableFuelStates(): { key: string; label: string; state: string }[] {
  return Object.entries(INDIAN_STATE_FUEL_RATES).map(([key, data]) => ({
    key,
    label: `${data.city} - ${data.state} (Diesel: ₹${data.diesel}, Petrol: ₹${data.petrol})`,
    state: data.state,
  }));
}
