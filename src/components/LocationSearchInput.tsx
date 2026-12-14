import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Search, Loader2, Navigation2, X, Compass, Home, Building2, Trees } from 'lucide-react';
import { LocationSuggestion } from '../types';
import { searchAnyLocation, getInstantCuratedMatches } from '../utils/geoService';

interface LocationSearchInputProps {
  label: string;
  hindiLabel: string;
  placeholder: string;
  value: string;
  iconColorClass: string;
  onSelectLocation: (suggestion: LocationSuggestion) => void;
  onManualTextChange?: (text: string) => void;
  onSubmitText?: (text: string) => void;
}

const POPULAR_QUICK_PICKS = [
  'Delhi NCR',
  'Mumbai',
  'Jaipur',
  'Lucknow',
  'Bengaluru',
  'Chandigarh',
  'Pune',
  'Agra',
];

export const LocationSearchInput: React.FC<LocationSearchInputProps> = ({
  label,
  hindiLabel,
  placeholder,
  value,
  iconColorClass,
  onSelectLocation,
  onManualTextChange,
  onSubmitText,
}) => {
  const [inputValue, setInputValue] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Synchronize internal input value with external prop
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Click outside to dismiss dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Multi-tier fast search:
  // Step 1: Instant 0ms results from local curated villages/towns
  // Step 2: Live OpenStreetMap Nominatim jsonv2 + Photon search for any village or local area
  useEffect(() => {
    const trimmed = inputValue.trim();
    if (!trimmed || trimmed.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    // Immediate 0ms local match
    const instant = getInstantCuratedMatches(trimmed);
    if (instant.length > 0) {
      setSuggestions(instant);
    }

    setLoading(true);
    const handler = setTimeout(async () => {
      try {
        const results = await searchAnyLocation(trimmed);
        if (results.length > 0) {
          setSuggestions(results);
        } else if (instant.length > 0) {
          setSuggestions(instant);
        }
      } catch {
        if (instant.length > 0) {
          setSuggestions(instant);
        } else {
          setSuggestions([]);
        }
      } finally {
        setLoading(false);
      }
    }, 240);

    return () => clearTimeout(handler);
  }, [inputValue]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setInputValue(newVal);
    setIsOpen(true);
    setHighlightedIndex(-1);
    if (onManualTextChange) {
      onManualTextChange(newVal);
    }
  };

  const handleSelect = (item: LocationSuggestion) => {
    setInputValue(item.name);
    setIsOpen(false);
    onSelectLocation(item);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInputValue('');
    setSuggestions([]);
    if (onManualTextChange) {
      onManualTextChange('');
    }
    inputRef.current?.focus();
  };

  // Browser Geolocation / GPS with CORS-compliant reverse geocoding
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string | null>(null);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGpsErrorMsg('आपके ब्राउज़र में GPS लोकेशन सपोर्ट नहीं है। कृपया नाम टाइप करें।');
      setTimeout(() => setGpsErrorMsg(null), 4000);
      return;
    }

    setGpsLoading(true);
    setGpsErrorMsg(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        try {
          // Reverse geocode via OpenStreetMap Nominatim jsonv2 (CORS supported)
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&addressdetails=1`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            const placeName =
              addr.village ||
              addr.hamlet ||
              addr.suburb ||
              addr.neighbourhood ||
              addr.town ||
              addr.city ||
              addr.county ||
              'Current Location';
            const state = addr.state || 'India';
            const subdistrict = addr.county || addr.subdistrict || addr.tehsil;
            const district = addr.state_district || addr.district;

            const loc: LocationSuggestion = {
              name: placeName,
              state,
              district: district || undefined,
              subdistrict: subdistrict || undefined,
              formattedAddress: [subdistrict, district, state].filter(Boolean).join(', '),
              type: addr.village || addr.hamlet ? 'village' : addr.town ? 'town' : addr.suburb ? 'locality' : 'city',
              coords: [lat, lon],
            };
            handleSelect(loc);
            setGpsLoading(false);
            return;
          }
        } catch {
          // Fallback to coordinates
        }

        handleSelect({
          name: 'My GPS Location',
          state: 'India',
          type: 'locality',
          coords: [lat, lon],
        });
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setGpsErrorMsg('लोकेशन अनुमति नहीं मिली। कृपया अपने गाँव या शहर का नाम टाइप करें।');
        setTimeout(() => setGpsErrorMsg(null), 4000);
      },
      { timeout: 9000, enableHighAccuracy: true }
    );
  };

  const handleKeyDown = async (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      if (!isOpen) return;
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
        handleSelect(suggestions[highlightedIndex]);
      } else if (onSubmitText && inputValue.trim().length >= 2) {
        setIsOpen(false);
        onSubmitText(inputValue.trim());
      } else if (suggestions.length > 0) {
        handleSelect(suggestions[0]);
      } else if (inputValue.trim().length >= 2) {
        // Direct search on Enter
        setLoading(true);
        try {
          const direct = await searchAnyLocation(inputValue.trim());
          if (direct.length > 0) {
            handleSelect(direct[0]);
          }
        } finally {
          setLoading(false);
        }
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Label */}
      <div className="flex items-center justify-between mb-2 gap-2">
        <label className="text-xs font-bold text-[#171C28] flex items-center gap-1.5 min-w-0">
          <MapPin className={`w-3.5 h-3.5 shrink-0 ${iconColorClass}`} />
          <span className="truncate">{label}</span>
          <span className="text-[11px] text-slate-400 font-normal hidden sm:inline">({hindiLabel})</span>
        </label>

        {/* GPS Current Location button */}
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={gpsLoading}
          className="inline-flex items-center gap-1 text-[11px] text-[#FF9F1C] hover:text-amber-600 font-bold px-2.5 py-1 rounded-full bg-amber-50/80 hover:bg-amber-100/80 border border-amber-200/70 transition cursor-pointer whitespace-nowrap shrink-0"
          title="Use GPS current location"
        >
          {gpsLoading ? (
            <Loader2 className="w-3 h-3 animate-spin text-[#FF9F1C]" />
          ) : (
            <Navigation2 className="w-3 h-3 text-[#FF9F1C] rotate-45" />
          )}
          <span>{gpsLoading ? 'Locating...' : 'My Location'}</span>
        </button>
      </div>

      {gpsErrorMsg && (
        <div className="mb-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
          {gpsErrorMsg}
        </div>
      )}

      {/* Input container */}
      <div className="relative flex items-center">
        <div className="absolute left-3.5 text-slate-400 pointer-events-none">
          <Search className="w-4 h-4" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-10 pr-10 py-3 bg-[#F6F9FE] border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-[#FF9F1C] focus:ring-3 focus:ring-[#FF9F1C]/15 rounded-2xl text-sm font-semibold text-[#171C28] transition placeholder:text-slate-400 outline-none"
        />

        {/* Clear or loading indicator */}
        <div className="absolute right-3 flex items-center gap-1">
          {loading && <Loader2 className="w-4 h-4 text-[#FF9F1C] animate-spin" />}
          {inputValue && !loading && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1.5 text-slate-400 hover:text-[#171C28] rounded-full hover:bg-slate-200/60 transition cursor-pointer"
              title="Clear text"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Autocomplete Dropdown */}
      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-2 bg-white border border-slate-200/90 rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.2)] overflow-hidden max-h-84 overflow-y-auto divide-y divide-slate-100">
          {/* Quick info bar */}
          <div className="px-3.5 py-2.5 bg-[#F6F9FE] border-b border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 flex items-center gap-1">
              {loading && <Loader2 className="w-3 h-3 text-[#FF9F1C] animate-spin mr-1 inline" />}
              {suggestions.length > 0
                ? `Found ${suggestions.length} places (गाँव, कस्बा, तहसील व शहर)`
                : inputValue.trim().length >= 2
                ? 'गाँव और स्थानीय इलाके खोज रहे हैं...'
                : 'कोई भी गाँव, कस्बा, तहसील, मोहल्ला या शहर लिखें'}
            </span>
            <span className="text-[10px] text-amber-800 font-semibold shrink-0">
              गाँव व लोकल सर्च
            </span>
          </div>

          {/* Suggestions List */}
          {suggestions.length > 0 ? (
            <div className="py-1">
              {suggestions.map((item, idx) => {
                const isHighlighted = idx === highlightedIndex;

                let badgeText = 'text-slate-600';
                let typeLabel = 'Place';
                let IconComponent = MapPin;

                if (item.type === 'village') {
                  badgeText = 'text-emerald-700';
                  typeLabel = 'गाँव · Village';
                  IconComponent = Trees;
                } else if (item.type === 'locality') {
                  badgeText = 'text-purple-700';
                  typeLabel = 'इलाका · Area';
                  IconComponent = Home;
                } else if (item.type === 'town') {
                  badgeText = 'text-sky-700';
                  typeLabel = 'कस्बा · Town';
                  IconComponent = Building2;
                } else if (item.type === 'city') {
                  badgeText = 'text-amber-700';
                  typeLabel = 'शहर · City';
                  IconComponent = Building2;
                }

                // Format detail subtitle
                const detailParts = [];
                if (item.subdistrict && item.subdistrict !== item.name) {
                  detailParts.push(item.subdistrict);
                }
                if (item.district && item.district !== item.name && item.district !== item.subdistrict) {
                  detailParts.push(item.district);
                }
                if (item.state) {
                  detailParts.push(item.state);
                }
                const subtitle = item.formattedAddress || detailParts.join(', ');

                return (
                  <button
                    key={`${item.name}-${item.state}-${idx}`}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                      isHighlighted ? 'bg-amber-50/90' : 'hover:bg-[#F6F9FE]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          item.type === 'village'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.type === 'locality'
                            ? 'bg-purple-50 text-purple-700'
                            : item.type === 'town'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-amber-50 text-[#FF9F1C]'
                        }`}
                      >
                        <IconComponent className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#171C28] truncate flex items-center gap-1.5">
                          <span>{item.name}</span>
                          {item.hindiName && (
                            <span className="text-xs text-amber-700 font-medium">
                              ({item.hindiName})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {subtitle}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold ${badgeText} shrink-0 whitespace-nowrap`}
                    >
                      {typeLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : inputValue.trim().length >= 2 && !loading ? (
            <div className="p-4 text-center text-xs text-slate-500">
              "{inputValue}" के लिए शहर/गाँव का सुझाव नहीं मिला।
              {onSubmitText ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onSubmitText(inputValue.trim());
                  }}
                  className="mt-2.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FF9F1C] hover:bg-[#F59E0B] text-white text-xs font-bold transition cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>"{inputValue.trim()}" को Google Maps में खोजें</span>
                </button>
              ) : (
                <div className="mt-1 text-[11px] text-slate-400">
                  आप स्पेलिंग सही करें या निकटतम तहसील/शहर का नाम टाइप करें।
                </div>
              )}
            </div>
          ) : null}

          {/* Quick picks section if no input or few results */}
          <div className="p-3 bg-[#F6F9FE]">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#FF9F1C]" />
              <span>प्रमुख हाईवे जंक्शन व शहर</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_QUICK_PICKS.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={async () => {
                    const found = await searchAnyLocation(city);
                    if (found.length > 0) {
                      handleSelect(found[0]);
                    } else {
                      setInputValue(city);
                      setIsOpen(false);
                      if (onManualTextChange) onManualTextChange(city);
                    }
                  }}
                  className="px-3 py-1 rounded-full bg-white border border-slate-200 hover:border-[#FF9F1C] hover:text-[#FF9F1C] text-xs text-[#171C28] font-medium transition cursor-pointer"
                >
                  {city}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
