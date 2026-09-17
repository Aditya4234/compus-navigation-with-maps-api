"use client";
import { useEffect, useRef, useState } from "react";
import { MUIT_CENTER } from "@/lib/campus";
import { MapPin, Plus, Minus, Crosshair } from "lucide-react";

type Location = {
  id: number; name: string; latitude: number; longitude: number;
  category: string; verification_status?: string;
};

type Props = {
  locations: Location[];
  /** Current device GPS fix (blue dot + accuracy circle). */
  position: { lat: number; lng: number; accuracy: number | null } | null;
  /** Marker for the just-submitted capture. */
  submitted?: { lat: number; lng: number; name: string } | null;
  heightClass?: string;
};

let googleMapsOptionsSet = false;

export default function CaptureMap({ locations, position, submitted, heightClass = "h-[320px]" }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const shapesRef = useRef<{ setMap: (m: google.maps.Map | null) => void }[]>([]);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [loaderError, setLoaderError] = useState<string | null>(null);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  const isConfigured = !!apiKey && apiKey !== "demo_key" && !apiKey.includes("your_google") && !apiKey.includes("YOUR_") && apiKey.length > 10;

  useEffect(() => {
    if (!isConfigured) return;
    let cancelled = false;
    const load = async () => {
      try {
        const { setOptions, importLibrary } = await import("@googlemaps/js-api-loader");
        if (!googleMapsOptionsSet) {
          setOptions({ key: apiKey as string, v: "weekly", libraries: ["marker"] });
          googleMapsOptionsSet = true;
        }
        const { Map } = await importLibrary("maps") as unknown as { Map: typeof google.maps.Map };
        if (cancelled || !mapRef.current) return;
        mapInstance.current = new Map(mapRef.current, {
          center: position ?? MUIT_CENTER,
          zoom: 17,
          mapId: "campusnav-capture",
          disableDefaultUI: true,
          zoomControl: false,
          gestureHandling: "greedy",
        });
        setMapLoaded(true);
      } catch (e: unknown) {
        setLoaderError(e instanceof Error ? e.message : "Failed to load Google Maps");
      }
    };
    load();
    return () => { cancelled = true; };
  }, [apiKey, isConfigured]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mapLoaded || !mapInstance.current) return;
    const g = (window as unknown as { google: typeof google }).google;
    const map = mapInstance.current;
    markersRef.current.forEach((m) => { m.map = null; });
    markersRef.current = [];
    shapesRef.current.forEach((s) => s.setMap(null));
    shapesRef.current = [];

    // Existing campus locations (small amber pins; FIELD_CAPTURED in blue).
    locations.slice(0, 200).forEach((loc) => {
      const pending = loc.verification_status === "FIELD_CAPTURED";
      const pin = new g.maps.marker.PinElement({
        background: pending ? "#3b82f6" : "#f59e0b",
        borderColor: pending ? "#1d4ed8" : "#b45309",
        glyphColor: "#ffffff",
        scale: 0.8,
      });
      markersRef.current.push(
        new g.maps.marker.AdvancedMarkerElement({
          position: { lat: loc.latitude, lng: loc.longitude },
          map,
          content: pin.element,
          title: loc.name,
        })
      );
    });

    // Device position: blue dot + accuracy circle (the circle is the raw
    // reported accuracy radius, for orientation only).
    if (position) {
      const dot = document.createElement("div");
      dot.style.cssText =
        "width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)";
      markersRef.current.push(
        new g.maps.marker.AdvancedMarkerElement({ position, map, content: dot, title: "Your position", zIndex: 50 })
      );
      if (position.accuracy != null && Number.isFinite(position.accuracy)) {
        const circle = new g.maps.Circle({
          center: position,
          radius: Math.max(position.accuracy, 1),
          map,
          fillColor: "#2563eb",
          fillOpacity: 0.12,
          strokeColor: "#2563eb",
          strokeOpacity: 0.4,
          strokeWeight: 1,
        });
        shapesRef.current.push(circle);
      }
      map.panTo(position);
    }

    // Just-submitted capture marker.
    if (submitted) {
      const pin = new g.maps.marker.PinElement({
        background: "#16a34a",
        borderColor: "#15803d",
        glyphColor: "#ffffff",
        scale: 1.2,
      });
      markersRef.current.push(
        new g.maps.marker.AdvancedMarkerElement({
          position: submitted,
          map,
          content: pin.element,
          title: submitted.name,
          zIndex: 60,
        })
      );
      map.panTo(submitted);
    }
  }, [mapLoaded, locations, position, submitted]);

  if (!isConfigured) {
    return (
      <div className={`w-full ${heightClass} bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex items-center justify-center p-6`}>
        <div className="text-center">
          <MapPin className="w-8 h-8 text-zinc-700 mx-auto" />
          <div className="mt-2 text-sm font-semibold text-zinc-400">Map preview unavailable</div>
          <div className="text-xs text-zinc-600 mt-1">Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY — GPS capture still works without it.</div>
        </div>
      </div>
    );
  }
  if (loaderError) {
    return (
      <div className={`w-full ${heightClass} bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex items-center justify-center p-6`}>
        <div className="text-center text-sm text-zinc-400">Map failed to load: {loaderError}</div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div ref={mapRef} className={`w-full ${heightClass} rounded-2xl overflow-hidden`} />
      <div className="absolute right-3 bottom-3 flex flex-col bg-zinc-900/90 backdrop-blur rounded-xl shadow-lg border border-zinc-700 overflow-hidden">
        <button onClick={() => mapInstance.current?.setZoom((mapInstance.current?.getZoom() || 17) + 1)}
          className="w-9 h-9 flex items-center justify-center hover:bg-zinc-800 text-zinc-400 hover:text-white" aria-label="Zoom in">
          <Plus className="w-4 h-4" />
        </button>
        <button onClick={() => position && mapInstance.current?.panTo(position)}
          className="w-9 h-9 flex items-center justify-center hover:bg-zinc-800 text-zinc-400 hover:text-white border-y border-zinc-700" aria-label="Center on my position">
          <Crosshair className="w-4 h-4" />
        </button>
        <button onClick={() => mapInstance.current?.setZoom((mapInstance.current?.getZoom() || 17) - 1)}
          className="w-9 h-9 flex items-center justify-center hover:bg-zinc-800 text-zinc-400 hover:text-white" aria-label="Zoom out">
          <Minus className="w-4 h-4" />
        </button>
      </div>
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/80 rounded-2xl">
          <div className="w-8 h-8 border-2 border-zinc-700 border-t-amber-500 rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}
