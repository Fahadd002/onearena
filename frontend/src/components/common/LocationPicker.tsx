"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleAlert, Loader2, MapPin, MapPinPlus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GET } from "@/lib/api/geolocation";
import { Input } from "../ui/input";

export type TurfLocation = {
  address: string;
  latitude: number;
  longitude: number;
  city: string;
  district: string;
  country: string;
};

type TurfLocationPickerProps = {
  value: TurfLocation | null;
  onChange: (location: TurfLocation) => void;
  onAddressChange?: (address: string) => void;
};

type LocationSuggestion = { display_name: string; lat: string; lon: string };

const DEFAULT_CENTER: [number, number] = [23.8103, 90.4125];
const API_BASE_URL = process.env.NODE_ENV === "development"? "http://localhost"
    : (typeof window !== "undefined" ? window.location.origin : "http://turf.onersystems.com:8601");

export async function reverseGeocodeLocation(lat: number, lng: number): Promise<TurfLocation> {
  const req = new Request(`${API_BASE_URL}/?type=reverse&lat=${lat}&lng=${lng}`);
  const response = await GET(req as any);
  const data = await response.json();

  return {
    address: data.display_name || "Selected location",
    latitude: lat,
    longitude: lng,
    city: data.address?.city || data.address?.town || data.address?.village || "",
    district: data.address?.state_district || data.address?.county || "",
    country: data.address?.country || "",
  };
}

export function LocationSearch({ onChange, onAddressChange }: TurfLocationPickerProps) {
  const addressInputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchVersionRef = useRef(0);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const forwardGeocode = useCallback(async (query: string, version: number) => {
    if (!query.trim()) return null;
    setSearching(true);
    setError("");
    try {
      const req = new Request(`${API_BASE_URL}/?type=search&q=${encodeURIComponent(query)}`);
      const response = await GET(req as any);
      const data = await response.json() as LocationSuggestion[];
      if (version !== searchVersionRef.current) return null;
      setSuggestions(data);
      setShowSuggestions(true);
      if (!data.length) setError("No location found for that search.");
      return data;
    } catch (err: unknown) {
      if (version !== searchVersionRef.current) return null;
      const msg = err instanceof Error ? err.message : String(err);
      console.error("Location search failed:", msg);
      setError(`Failed to search locations: ${msg}`);
      setSuggestions([]);
      return null;
    } finally {
      if (version === searchVersionRef.current) setSearching(false);
    }
  }, []);

  useEffect(() => () => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchVersionRef.current += 1;
  }, []);

  const handleSuggestionClick = async (suggestion: LocationSuggestion) => {
    const lat = parseFloat(suggestion.lat);
    const lng = parseFloat(suggestion.lon);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchVersionRef.current += 1;
    setSearching(false);
    setError("");
    setSearchQuery(suggestion.display_name);
    setShowSuggestions(false);
    setSuggestions([]);
    addressInputRef.current?.blur();
    try {
      const location = await reverseGeocodeLocation(lat, lng);
      onChange(location);
      onAddressChange?.(location.address);
    } catch {
      setError("Could not retrieve the selected location.");
    }
  };

  const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    const version = ++searchVersionRef.current;
    setSearchQuery(value);
    setSearching(false);
    setError("");
    setSuggestions([]);
    setShowSuggestions(false);
    onAddressChange?.(value);
    if (value.trim()) {
      searchTimeoutRef.current = setTimeout(() => void forwardGeocode(value, version), 300);
    }
  };

  const handleAddressBlur = () => setTimeout(() => setShowSuggestions(false), 200);
  const handleAddressFocus = () => { if (searchQuery.trim() && suggestions.length > 0) setShowSuggestions(true); };
  const clearSearch = () => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchVersionRef.current += 1;
    setSearching(false);
    setError("");
    setSearchQuery("");
    setSuggestions([]);
    setShowSuggestions(false);
    addressInputRef.current?.focus();
  };

  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={addressInputRef}
        type="text"
        placeholder="Search address, area, landmark..."
        value={searchQuery}
        onChange={handleAddressChange}
        onFocus={handleAddressFocus}
        onBlur={handleAddressBlur}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
            const version = ++searchVersionRef.current;
            void forwardGeocode(searchQuery, version).then((results) => {
              if (results?.length) void handleSuggestionClick(results[0]);
            });
          }
        }}
        className="h-9 pl-8 pr-10 text-sm"
      />
      {searchQuery && (
        <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-9 w-9 text-muted-foreground hover:text-foreground" onClick={clearSearch} aria-label="Clear location search">
          <X className="size-3.5" />
        </Button>
      )}
      {searching && <Loader2 className="absolute right-10 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      {error && <p className="flex items-center gap-2 text-[10px] text-destructive"><CircleAlert className="size-3" />{error}</p>}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border bg-popover shadow-lg">
          {suggestions.map((suggestion, index) => (
            <button key={index} type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-foreground hover:bg-accent focus:bg-accent focus:outline-none" onClick={() => void handleSuggestionClick(suggestion)}>
              <MapPin className="size-4 text-muted-foreground" />
              <span className="truncate">{suggestion.display_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TurfLocationPicker({ value, onChange, onAddressChange }: TurfLocationPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const [L, setL] = useState<any>(null);

  useEffect(() => {
    import("leaflet").then((leaflet) => {
      setL(leaflet.default);
      if (!document.querySelector('link[href*="leaflet.css"]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
    });
  }, []);

  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    try {
      const location = await reverseGeocodeLocation(lat, lng);
      onChange(location);
      onAddressChange?.(location.address);
    } catch {
      const location = { address: "Selected location", latitude: lat, longitude: lng, city: "", district: "", country: "" };
      onChange(location);
      onAddressChange?.("Selected location");
    }
  }, [onChange, onAddressChange]);

  useEffect(() => {
    if (!L || !mapRef.current || mapInstanceRef.current) return;

    const initialCenter = value ? [value.latitude, value.longitude] as [number, number] : DEFAULT_CENTER;
    const map = L.map(mapRef.current, { center: initialCenter, zoom: 16, zoomControl: false, scrollWheelZoom: true, doubleClickZoom: true });
    mapInstanceRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19 }).addTo(map);

    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });

    if (value) {
      const marker = L.marker([value.latitude, value.longitude] as [number, number], { draggable: true }).addTo(map);
      markerRef.current = marker;
      marker.on("dragend", () => { const pos = marker.getLatLng(); reverseGeocode(pos.lat, pos.lng); });
    }

    map.on("click", (e: any) => {
      const { lat, lng } = e.latlng;
      if (markerRef.current) markerRef.current.setLatLng([lat, lng] as [number, number]);
      else { markerRef.current = L.marker([lat, lng] as [number, number], { draggable: true }).addTo(map); markerRef.current.on("dragend", () => { const pos = markerRef.current!.getLatLng(); reverseGeocode(pos.lat, pos.lng); }); }
      reverseGeocode(lat, lng);
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);

    return () => { map.remove(); mapInstanceRef.current = null; markerRef.current = null; };
  }, [L, reverseGeocode, value]);

  useEffect(() => {
    if (!mapInstanceRef.current || !L) return;
    if (value) {
      mapInstanceRef.current.setView([value.latitude, value.longitude] as [number, number], 16);
      if (markerRef.current) markerRef.current.setLatLng([value.latitude, value.longitude] as [number, number]);
      else { const marker = L.marker([value.latitude, value.longitude] as [number, number], { draggable: true }).addTo(mapInstanceRef.current); markerRef.current = marker; marker.on("dragend", () => { const pos = marker.getLatLng(); reverseGeocode(pos.lat, pos.lng); }); }
    } else if (markerRef.current) { mapInstanceRef.current.removeLayer(markerRef.current); markerRef.current = null; }
  }, [value, L, reverseGeocode]);

  return (
    <div className="space-y-3 overflow-hidden rounded-lg border bg-card shadow-sm sm:space-y-4">
      <div className="space-y-3 p-3 sm:p-4">
        <div className="space-y-3">
          {/* Map */}
          <div className="relative h-[260px] sm:h-[340px]">
            <div
              ref={mapRef}
              className="size-full rounded-lg border overflow-hidden"
              style={{ zIndex: 1 }}
              aria-label="Interactive map for location selection"
            />
            <div className="absolute bottom-2 right-2 flex flex-col gap-1">
              <Button type="button" variant="default" size="icon" className="shadow-md h-7 w-7 sm:h-8 sm:w-8" onClick={() => mapInstanceRef.current?.zoomIn()} aria-label="Zoom in"><MapPinPlus className="size-3" /></Button>
              <Button type="button" variant="default" size="icon" className="shadow-md h-7 w-7 sm:h-8 sm:w-8" onClick={() => mapInstanceRef.current?.zoomOut()} aria-label="Zoom out"><MapPin className="size-3" /></Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}