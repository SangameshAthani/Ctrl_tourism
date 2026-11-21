import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin, Navigation } from 'lucide-react';
import { api } from '../services/api';
import type { IndiaPlaceSuggestion } from '../types';

interface IndiaPlaceInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onSelectPlace?: (place: IndiaPlaceSuggestion) => void;
  onUseGps?: () => void;
  locating?: boolean;
  placeholder?: string;
  icon?: 'pin' | 'nav';
  required?: boolean;
  inputClassName?: string;
}

export function IndiaPlaceInput({
  id,
  value,
  onChange,
  onSelectPlace,
  onUseGps,
  locating = false,
  placeholder = 'Search any city, town or village in India…',
  icon = 'pin',
  required = false,
  inputClassName = '',
}: IndiaPlaceInputProps) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<IndiaPlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/places/autocomplete?q=${encodeURIComponent(value.trim())}`);
        setSuggestions(data?.items || []);
        setHighlightIdx(-1);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [value, open]);

  const selectItem = (item: IndiaPlaceSuggestion) => {
    onChange(item.name);
    onSelectPlace?.(item);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightIdx >= 0) {
      e.preventDefault();
      selectItem(suggestions[highlightIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const IconComp = icon === 'nav' ? Navigation : MapPin;

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <IconComp className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="text"
          required={required}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          className={`w-full pl-9 ${onUseGps ? 'pr-9' : 'pr-3'} py-2.5 text-sm border border-stone-300 rounded-lg text-stone-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#134E3A] ${inputClassName}`}
        />
        {onUseGps && (
          <button
            type="button"
            onClick={onUseGps}
            disabled={locating}
            title="Detect current GPS location"
            aria-label="Detect current GPS location"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#134E3A] hover:bg-emerald-50 rounded transition-colors"
          >
            <Crosshair className={`w-4 h-4 ${locating ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white border border-stone-200 rounded-xl shadow-lg max-h-64 overflow-y-auto py-1">
          {loading && suggestions.length === 0 ? (
            <p className="px-3.5 py-2.5 text-xs text-stone-500">Searching places across India…</p>
          ) : suggestions.length === 0 ? (
            <p className="px-3.5 py-2.5 text-xs text-stone-500">
              Press Enter to search or plan trip for “{value.trim() || 'India'}”.
            </p>
          ) : (
            suggestions.map((item, idx) => (
              <button
                key={`${item.name}-${item.lat}-${item.lng}`}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectItem(item)}
                className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm flex items-center justify-between gap-3 transition-colors ${
                  highlightIdx === idx ? 'bg-[#F1F7F4] text-[#134E3A]' : 'hover:bg-stone-50 text-stone-800'
                }`}
              >
                <span className="truncate font-medium">{item.displayName}</span>
                <span className="text-[11px] text-stone-500 shrink-0 whitespace-nowrap">
                  {item.source === 'portal' ? 'Verified Hub' : item.source === 'live_osm' ? 'Live Map' : 'India'}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
