import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { buildApiUrl } from '@/lib/api';

export interface SelectedAddress {
  formattedAddress: string;
  lat?: number;
  lng?: number;
  source: 'google_places' | 'openstreetmap' | 'manual';
}

interface SuggestionItem {
  id: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
  lat?: number;
  lng?: number;
  placeId?: string;
}

declare global {
  interface Window {
    google?: {
      maps?: {
        places?: {
          AutocompleteService: new () => {
            getPlacePredictions: (
              req: { input: string },
              cb: (
                preds: Array<{
                  place_id: string;
                  description: string;
                  structured_formatting?: { main_text?: string; secondary_text?: string };
                }> | null,
                status: string,
              ) => void,
            ) => void;
          };
          PlacesService: new (div: HTMLDivElement) => {
            getDetails: (
              req: { placeId: string; fields: string[] },
              cb: (
                res: {
                  formatted_address?: string;
                  geometry?: { location?: { lat: () => number; lng: () => number } };
                } | null,
                status: string,
              ) => void,
            ) => void;
          };
        };
      };
    };
  }
}

let googleScriptPromise: Promise<boolean> | null = null;

function loadGooglePlacesScript(apiKey: string): Promise<boolean> {
  if (window.google?.maps?.places) return Promise.resolve(true);
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        apiKey,
      )}&libraries=places`;
      script.async = true;
      script.onload = () => resolve(Boolean(window.google?.maps?.places));
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }
  return googleScriptPromise;
}

export function AddressAutocompleteInput({
  value,
  onChange,
  onSelectAddress,
  placeholder = 'Start typing the street or shop name',
}: {
  value: string;
  onChange: (val: string) => void;
  onSelectAddress: (addr: SelectedAddress) => void;
  placeholder?: string;
}) {
  const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [googleReady, setGoogleReady] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const dummyDivRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (googleApiKey) {
      void loadGooglePlacesScript(googleApiKey).then(setGoogleReady);
    }
  }, [googleApiKey]);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (googleReady && window.google?.maps?.places) {
          const svc = new window.google.maps.places.AutocompleteService();
          svc.getPlacePredictions({ input: q }, (preds, status) => {
            if (status === 'OK' && preds) {
              setSuggestions(
                preds.map((p) => ({
                  id: p.place_id,
                  placeId: p.place_id,
                  mainText: p.structured_formatting?.main_text ?? p.description,
                  secondaryText: p.structured_formatting?.secondary_text ?? '',
                  fullText: p.description,
                })),
              );
              setOpen(true);
            } else {
              setSuggestions([]);
            }
            setLoading(false);
          });
          return;
        }

        // Built-in backend proxy -> OpenStreetMap Nominatim live address references
        const resp = await fetch(buildApiUrl(`/api/locations/autocomplete?q=${encodeURIComponent(q)}`));
        const json = (await resp.json().catch(() => null)) as {
          data?: Array<{ displayName: string; mainText: string; secondaryText: string; lat: number; lng: number }>;
        } | null;

        if (json?.data) {
          setSuggestions(
            json.data.map((item, idx) => ({
              id: `${idx}-${item.lat}-${item.lng}`,
              mainText: item.mainText,
              secondaryText: item.secondaryText,
              fullText: item.displayName,
              lat: item.lat,
              lng: item.lng,
            })),
          );
          setOpen(json.data.length > 0);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [value, googleReady]);

  function handlePick(item: SuggestionItem) {
    setOpen(false);
    if (googleReady && item.placeId && window.google?.maps?.places && dummyDivRef.current) {
      const detailsSvc = new window.google.maps.places.PlacesService(dummyDivRef.current);
      detailsSvc.getDetails(
        { placeId: item.placeId, fields: ['formatted_address', 'geometry'] },
        (place) => {
          const formatted = place?.formatted_address ?? item.fullText;
          onChange(formatted);
          onSelectAddress({
            formattedAddress: formatted,
            lat: place?.geometry?.location?.lat(),
            lng: place?.geometry?.location?.lng(),
            source: 'google_places',
          });
        },
      );
      return;
    }

    onChange(item.fullText);
    onSelectAddress({
      formattedAddress: item.fullText,
      lat: item.lat,
      lng: item.lng,
      source: 'openstreetmap',
    });
  }

  return (
    <div className="relative space-y-1.5">
      <div ref={dummyDivRef} className="hidden" />
      <label className="block text-[13px] font-bold text-[#111111]">
        Your shop’s address
      </label>
      <div className="relative">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            onSelectAddress({ formattedAddress: e.target.value, source: 'manual' });
          }}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          placeholder={placeholder}
          className="h-12 w-full rounded-xl border-2 border-[#B8F000] bg-white px-4 pr-10 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-4 focus:ring-[#B8F000]/25"
        />
        {loading && (
          <Loader2 className="absolute right-3.5 top-3.5 h-4 w-4 animate-spin text-[#5F5F59]" />
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1 max-h-60 w-full overflow-auto rounded-2xl border border-[#E3E3DD] bg-white py-1.5 shadow-xl"
        >
          {suggestions.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handlePick(item)}
                className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left hover:bg-[#F1F1ED]"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#5F5F59]" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#111111]">{item.mainText}</p>
                  {item.secondaryText && (
                    <p className="truncate text-xs text-[#5F5F59]">{item.secondaryText}</p>
                  )}
                </div>
              </button>
            </li>
          ))}
          <li className="border-t border-[#E3E3DD] px-4 py-1.5 text-right text-[10px] text-[#5F5F59]">
            {googleReady ? 'Powered by Google Maps' : 'Address suggestions via OpenStreetMap (add VITE_GOOGLE_MAPS_API_KEY for Google Places)'}
          </li>
        </ul>
      )}
    </div>
  );
}
