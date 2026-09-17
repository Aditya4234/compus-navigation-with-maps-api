"use client";
import { useEffect, useRef, useState } from "react";
import { MUIT_CENTER } from "@/lib/campus";
import { MapPin, Plus, Minus } from "lucide-react";

type Location = {
  id: number; name: string; latitude: number; longitude: number;
  category: string; description?: string; marker_color?: string;
};

type RouteLine = { path: { lat: number; lng: number }[] };

type Props = {
  locations: Location[];
  selectedId?: number | null;
  onSelect?: (loc: Location) => void;
  routeLines?: RouteLine[];
  heightClass?: string;
};

const IMPORTANT_CATEGORIES = new Set(["ADMINISTRATION", "LIBRARY"]);
const IMPORTANT_NAMES = ["main gate", "central library", "fee portal", "engineering"];

function isImportant(loc: Location): boolean {
  if (loc.marker_color === "red") return true;
  if (loc.marker_color === "yellow") return false;
  if (IMPORTANT_CATEGORIES.has(loc.category)) return true;
  const n = loc.name.toLowerCase();
  return IMPORTANT_NAMES.some(k => n.includes(k));
}

function getMarkerColor(loc: Location): string {
  return isImportant(loc) ? "#ef4444" : "#facc15";
}

function getMarkerBorderColor(loc: Location): string {
  return isImportant(loc) ? "#dc2626" : "#eab308";
}

let googleMapsOptionsSet = false;

export default function CampusMapPublic({ locations, selectedId, onSelect, routeLines = [], heightClass = "h-[600px] lg:h-[calc(100vh-180px)]" }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const labelsRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [loaderError, setLoaderError] = useState<string | null>(null);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  const isConfigured = !!apiKey && apiKey !== "demo_key" && !apiKey.includes("your_google") && !apiKey.includes("YOUR_") && apiKey.length > 10;

  // Load Google Maps
  useEffect(() => {
    if (!isConfigured) return;
    let cancelled = false;
    const load = async () => {
      setLoaderError(null);
      try {
        const { setOptions, importLibrary } = await import("@googlemaps/js-api-loader");
        if (!googleMapsOptionsSet) {
          setOptions({ key: apiKey as string, v: "weekly", libraries: ["marker"] });
          googleMapsOptionsSet = true;
        }
        const { Map } = await importLibrary("maps") as unknown as { Map: typeof google.maps.Map };
        if (cancelled || !mapRef.current) return;

        const map = new Map(mapRef.current, {
          center: MUIT_CENTER,
          zoom: 17,
          mapId: "campusnav-public",
          mapTypeId: "satellite",
          disableDefaultUI: true,
          zoomControl: false,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          gestureHandling: "greedy",
        });

        mapInstance.current = map;
        infoWindowRef.current = new google.maps.InfoWindow();
        setMapLoaded(true);
      } catch (e: unknown) {
        setLoaderError(e instanceof Error ? e.message : "Failed to load Google Maps");
      }
    };
    load();
    return () => { cancelled = true; };
  }, [apiKey, isConfigured]);

  // Render markers
  useEffect(() => {
    if (!mapLoaded || !mapInstance.current) return;
    const map = mapInstance.current;
    let cancelled = false;

    (async () => {
      const { importLibrary } = await import("@googlemaps/js-api-loader");
      const { PinElement, AdvancedMarkerElement } = await importLibrary("marker") as unknown as {
        PinElement: typeof google.maps.marker.PinElement;
        AdvancedMarkerElement: typeof google.maps.marker.AdvancedMarkerElement;
      };

      if (cancelled) return;

      // Clear old
      markersRef.current.forEach(m => { m.map = null; });
      markersRef.current = [];
      labelsRef.current.forEach(l => { l.map = null; });
      labelsRef.current = [];

      locations.forEach(loc => {
        const color = getMarkerColor(loc);
        const border = getMarkerBorderColor(loc);
        const important = isImportant(loc);

        const pin = new PinElement({
          background: color,
          borderColor: border,
          glyphColor: important ? "#ffffff" : "#78350f",
          scale: important ? 1.2 : 1,
        });

        const marker = new AdvancedMarkerElement({
          position: { lat: loc.latitude, lng: loc.longitude },
          map,
          content: pin,
          title: loc.name,
          zIndex: important ? 20 : 10,
        });

      marker.addEventListener("gmp-click", () => {
        onSelect?.(loc);
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(`
            <div style="font-family:system-ui;max-width:220px;padding:4px 0">
              <div style="font-weight:700;font-size:14px;color:#18181b">${loc.name}</div>
              <div style="font-size:12px;color:#71717a;margin-top:2px">${loc.category}</div>
              ${loc.description ? `<div style="font-size:12px;color:#52525b;margin-top:4px;line-height:1.4">${loc.description.slice(0, 120)}${loc.description.length > 120 ? "..." : ""}</div>` : ""}
              <a href="/locations/${loc.id}" style="display:inline-block;margin-top:8px;font-size:12px;font-weight:600;color:#d97706;text-decoration:none">View Details →</a>
            </div>
          `);
          infoWindowRef.current.open({ anchor: marker, map });
        }
      });

      markersRef.current.push(marker);

      // Label overlay
      const label = document.createElement("div");
      label.style.cssText = `
        position:absolute;transform:translateX(-50%);pointer-events:none;
        font-size:${important ? "11px" : "10px"};font-weight:${important ? "700" : "600"};
        color:${important ? "#ffffff" : "#fefce8"};
        text-shadow:0 1px 3px rgba(0,0,0,0.8),0 0 6px rgba(0,0,0,0.5);
        white-space:nowrap;letter-spacing:0.02em;
        filter:drop-shadow(0 1px 2px rgba(0,0,0,0.6));
      `;
      label.textContent = loc.name;

      const labelMarker = new AdvancedMarkerElement({
        position: { lat: loc.latitude, lng: loc.longitude + 0.00008 },
        map,
        content: label,
        zIndex: important ? 25 : 15,
      });
      labelsRef.current.push(labelMarker);
    });

    // Fit bounds if locations exist
    if (locations.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      locations.slice(0, 50).forEach(l => bounds.extend({ lat: l.latitude, lng: l.longitude }));
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, 50);
        google.maps.event.addListenerOnce(map, "idle", () => {
          const zoom = map.getZoom() || 17;
          if (zoom > 18) map.setZoom(18);
          if (zoom < 14) map.setZoom(14);
        });
      }
    }
    })();

    return () => { cancelled = true; };
  }, [mapLoaded, locations, onSelect]);

  // Render route polylines
  useEffect(() => {
    if (!mapLoaded || !mapInstance.current) return;
    const map = mapInstance.current;

    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    routeLines.forEach(route => {
      if (route.path.length < 2) return;
      const polyline = new google.maps.Polyline({
        path: route.path,
        geodesic: true,
        strokeColor: "#ef4444",
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map,
      });
      polylinesRef.current.push(polyline);
    });
  }, [mapLoaded, routeLines]);

  // Re-center to selected
  useEffect(() => {
    if (!mapLoaded || !mapInstance.current || !selectedId) return;
    const loc = locations.find(l => l.id === selectedId);
    if (loc) {
      mapInstance.current.panTo({ lat: loc.latitude, lng: loc.longitude });
      mapInstance.current.setZoom(19);
    }
  }, [selectedId, locations, mapLoaded]);

  if (!isConfigured) {
    return (
      <div className={`w-full ${heightClass} bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex items-center justify-center p-6`}>
        <div className="text-center">
          <MapPin className="w-10 h-10 text-zinc-700 mx-auto" />
          <div className="mt-3 text-sm font-semibold text-zinc-400">Google Maps API key not configured</div>
          <div className="text-xs text-zinc-600 mt-1">Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local</div>
        </div>
      </div>
    );
  }

  if (loaderError) {
    return (
      <div className={`w-full ${heightClass} bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex items-center justify-center p-6`}>
        <div className="text-center">
          <div className="text-sm font-semibold text-zinc-400">Map failed to load</div>
          <div className="text-xs text-zinc-600 mt-1">{loaderError}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div ref={mapRef} className={`w-full ${heightClass} rounded-2xl overflow-hidden`} />
      {/* Zoom controls */}
      <div className="absolute right-3 bottom-20 sm:bottom-4 flex flex-col bg-zinc-900/90 backdrop-blur rounded-xl shadow-lg border border-zinc-700 overflow-hidden">
        <button onClick={() => mapInstance.current?.setZoom((mapInstance.current?.getZoom() || 17) + 1)}
          className="w-9 h-9 flex items-center justify-center hover:bg-zinc-800 border-b border-zinc-700 text-zinc-400 hover:text-white transition-colors" aria-label="Zoom in">
          <Plus className="w-4 h-4" />
        </button>
        <button onClick={() => mapInstance.current?.setZoom((mapInstance.current?.getZoom() || 17) - 1)}
          className="w-9 h-9 flex items-center justify-center hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors" aria-label="Zoom out">
          <Minus className="w-4 h-4" />
        </button>
      </div>
      {/* Location count */}
      <div className="absolute top-3 left-3 bg-zinc-900/90 backdrop-blur border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-zinc-400">
        {locations.length} locations
      </div>
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/80 rounded-2xl">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-zinc-700 border-t-amber-500 rounded-full mx-auto animate-spin" />
            <div className="mt-3 text-sm text-zinc-400">Loading satellite map...</div>
          </div>
        </div>
      )}
    </div>
  );
}
