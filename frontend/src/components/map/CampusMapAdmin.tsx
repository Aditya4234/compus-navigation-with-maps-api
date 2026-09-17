"use client";
import { useEffect, useRef, useState } from "react";
import { MUIT_CENTER } from "@/lib/campus";
import { MapPin, Plus, Minus } from "lucide-react";

type Location = {
  id: number; name: string; latitude: number; longitude: number;
  category: string; description?: string; marker_color?: string;
};

type RouteLine = { id: number; path: { lat: number; lng: number }[] };

type Props = {
  locations: Location[];
  mode: string;
  routeLines: RouteLine[];
  pinPreview?: { lat: number; lng: number } | null;
  connectPreview?: { from: Location; to: Location } | null;
  connectFromId?: number | null;
  onMapClickForPin?: (lat: number, lng: number) => void;
  onMarkerClickForConnect?: (loc: Location) => void;
  onRouteClickForDelete?: (edge: { id: number; from_node_id: number; to_node_id: number }) => void;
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

function getMarkerBorder(loc: Location): string {
  return isImportant(loc) ? "#dc2626" : "#eab308";
}

let googleMapsOptionsSet = false;

export default function CampusMapAdmin({
  locations, mode, routeLines, pinPreview, connectPreview, connectFromId,
  onMapClickForPin, onMarkerClickForConnect, onRouteClickForDelete,
  heightClass = "h-[600px] lg:h-[calc(100vh-220px)]"
}: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const labelsRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const previewMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const previewLineRef = useRef<google.maps.Polyline | null>(null);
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
          mapId: "campusnav-admin",
          mapTypeId: "satellite",
          tilt: 45,
          heading: 0,
          disableDefaultUI: true,
          zoomControl: false,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
          gestureHandling: "greedy",
        });

        mapInstance.current = map;

        // Map click for add-pin mode
        map.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (e.latLng && onMapClickForPin) {
            onMapClickForPin(e.latLng.lat(), e.latLng.lng());
          }
        });

        setMapLoaded(true);
      } catch (e: unknown) {
        setLoaderError(e instanceof Error ? e.message : "Failed to load Google Maps");
      }
    };
    load();
    return () => { cancelled = true; };
  }, [apiKey, isConfigured, onMapClickForPin]);

  // Render markers
  useEffect(() => {
    if (!mapLoaded || !mapInstance.current) return;
    const g = (window as unknown as { google: typeof google }).google;
    const map = mapInstance.current;

    markersRef.current.forEach(m => { m.map = null; });
    markersRef.current = [];
    labelsRef.current.forEach(l => { l.map = null; });
    labelsRef.current = [];

    locations.forEach(loc => {
      const color = getMarkerColor(loc);
      const border = getMarkerBorder(loc);
      const important = isImportant(loc);
      const isConnectFrom = connectFromId === loc.id;

      const pin = new g.maps.marker.PinElement({
        background: isConnectFrom ? "#3b82f6" : color,
        borderColor: isConnectFrom ? "#2563eb" : border,
        glyphColor: "#ffffff",
        scale: important || isConnectFrom ? 1.3 : 1,
      });

      const marker = new g.maps.marker.AdvancedMarkerElement({
        position: { lat: loc.latitude, lng: loc.longitude },
        map,
        content: pin.element,
        title: loc.name,
        zIndex: isConnectFrom ? 30 : important ? 20 : 10,
      });

      if (onMarkerClickForConnect) {
        marker.addListener("click", () => onMarkerClickForConnect(loc));
      }

      markersRef.current.push(marker);

      // Label
      const label = document.createElement("div");
      label.style.cssText = `
        position:absolute;transform:translateX(-50%);pointer-events:none;
        font-size:${important ? "11px" : "10px"};font-weight:${important ? "700" : "600"};
        color:#ffffff;
        text-shadow:0 1px 3px rgba(0,0,0,0.9),0 0 8px rgba(0,0,0,0.7);
        white-space:nowrap;letter-spacing:0.02em;
        filter:drop-shadow(0 1px 2px rgba(0,0,0,0.8));
      `;
      label.textContent = loc.name;

      const labelMarker = new g.maps.marker.AdvancedMarkerElement({
        position: { lat: loc.latitude, lng: loc.longitude + 0.00008 },
        map,
        content: label,
        zIndex: important ? 25 : 15,
      });
      labelsRef.current.push(labelMarker);
    });

    // Fit bounds
    if (locations.length > 0) {
      const bounds = new g.maps.LatLngBounds();
      locations.slice(0, 50).forEach(l => bounds.extend({ lat: l.latitude, lng: l.longitude }));
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, 50);
        g.maps.event.addListenerOnce(map, "idle", () => {
          const zoom = map.getZoom() || 17;
          if (zoom > 18) map.setZoom(18);
          if (zoom < 14) map.setZoom(14);
        });
      }
    }
  }, [mapLoaded, locations, connectFromId, onMarkerClickForConnect]);

  // Render route polylines
  useEffect(() => {
    if (!mapLoaded || !mapInstance.current) return;
    const g = (window as unknown as { google: typeof google }).google;
    const map = mapInstance.current;

    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    routeLines.forEach(route => {
      if (route.path.length < 2) return;
      const polyline = new g.maps.Polyline({
        path: route.path,
        geodesic: true,
        strokeColor: mode === "delete-route" ? "#f97316" : "#ef4444",
        strokeOpacity: 0.85,
        strokeWeight: mode === "delete-route" ? 6 : 4,
        map,
      });

      if (onRouteClickForDelete) {
        polyline.addListener("click", () => {
          onRouteClickForDelete({ id: route.id, from_node_id: 0, to_node_id: 0 });
        });
      }

      polylinesRef.current.push(polyline);
    });
  }, [mapLoaded, routeLines, mode, onRouteClickForDelete]);

  // Pin preview
  useEffect(() => {
    if (!mapLoaded || !mapInstance.current) return;
    const g = (window as unknown as { google: typeof google }).google;
    const map = mapInstance.current;

    if (previewMarkerRef.current) { previewMarkerRef.current.map = null; previewMarkerRef.current = null; }

    if (pinPreview) {
      const pin = new g.maps.marker.PinElement({
        background: "#f59e0b",
        borderColor: "#d97706",
        glyphColor: "#ffffff",
        scale: 1.4,
      });
      const marker = new g.maps.marker.AdvancedMarkerElement({
        position: { lat: pinPreview.lat, lng: pinPreview.lng },
        map,
        content: pin.element,
        zIndex: 50,
      });
      previewMarkerRef.current = marker;
      map.panTo({ lat: pinPreview.lat, lng: pinPreview.lng });
    }
  }, [mapLoaded, pinPreview]);

  // Connect preview line
  useEffect(() => {
    if (!mapLoaded || !mapInstance.current) return;
    const g = (window as unknown as { google: typeof google }).google;
    const map = mapInstance.current;

    if (previewLineRef.current) { previewLineRef.current.setMap(null); previewLineRef.current = null; }

    if (connectPreview) {
      const polyline = new g.maps.Polyline({
        path: [
          { lat: connectPreview.from.latitude, lng: connectPreview.from.longitude },
          { lat: connectPreview.to.latitude, lng: connectPreview.to.longitude },
        ],
        geodesic: true,
        strokeColor: "#3b82f6",
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map,
      });
      previewLineRef.current = polyline;

      const bounds = new g.maps.LatLngBounds();
      bounds.extend({ lat: connectPreview.from.latitude, lng: connectPreview.from.longitude });
      bounds.extend({ lat: connectPreview.to.latitude, lng: connectPreview.to.longitude });
      map.fitBounds(bounds, 60);
    }
  }, [mapLoaded, connectPreview]);

  if (!isConfigured) {
    return (
      <div className={`w-full ${heightClass} bg-zinc-50 border border-zinc-200 rounded-2xl flex items-center justify-center`}>
        <div className="text-center p-6">
          <MapPin className="w-10 h-10 text-zinc-400 mx-auto" />
          <div className="mt-3 text-sm font-semibold text-zinc-600">Google Maps API key not configured</div>
          <div className="text-xs text-zinc-500 mt-1">Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local</div>
        </div>
      </div>
    );
  }

  if (loaderError) {
    return (
      <div className={`w-full ${heightClass} bg-zinc-50 border border-zinc-200 rounded-2xl flex items-center justify-center p-6`}>
        <div className="text-center">
          <div className="text-sm font-semibold text-zinc-600">Map failed to load</div>
          <div className="text-xs text-zinc-500 mt-1">{loaderError}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div ref={mapRef} className={`w-full ${heightClass} rounded-2xl overflow-hidden`} />
      {/* Zoom controls */}
      <div className="absolute right-3 bottom-20 sm:bottom-4 flex flex-col bg-white rounded-xl shadow-lg border border-zinc-200 overflow-hidden">
        <button onClick={() => mapInstance.current?.setZoom((mapInstance.current?.getZoom() || 17) + 1)}
          className="w-9 h-9 flex items-center justify-center hover:bg-zinc-50 border-b border-zinc-100" aria-label="Zoom in">
          <Plus className="w-4 h-4 text-zinc-600" />
        </button>
        <button onClick={() => mapInstance.current?.setZoom((mapInstance.current?.getZoom() || 17) - 1)}
          className="w-9 h-9 flex items-center justify-center hover:bg-zinc-50" aria-label="Zoom out">
          <Minus className="w-4 h-4 text-zinc-600" />
        </button>
      </div>
      {/* Mode indicator */}
      <div className={`absolute top-3 left-3 backdrop-blur rounded-lg px-3 py-1.5 text-xs font-medium border ${
        mode === "add-pin" ? "bg-amber-50 text-amber-800 border-amber-200" :
        mode === "connect" ? "bg-blue-50 text-blue-800 border-blue-200" :
        mode === "delete-route" ? "bg-orange-50 text-orange-800 border-orange-200" :
        "bg-white text-zinc-600 border-zinc-200"
      }`}>
        {mode === "view" && "View mode"}
        {mode === "add-pin" && "Click map to place pin"}
        {mode === "connect" && "Click markers to connect"}
        {mode === "delete-route" && "Click route to delete"}
      </div>
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80 rounded-2xl">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-zinc-200 border-t-indigo-600 rounded-full mx-auto animate-spin" />
            <div className="mt-3 text-sm text-zinc-600">Loading map...</div>
          </div>
        </div>
      )}
    </div>
  );
}
