"use client";
import { useEffect, useRef, useState } from "react";
import { categoryColors } from "@/lib/utils";
import { MUIT_CENTER, toDemoPercent } from "@/lib/campus";
import { MapPin, Navigation, Plus, Minus } from "lucide-react";

type Location = { id:number; name:string; latitude:number; longitude:number; category:string; description?:string; building_id?:number|null; floor?:string|null };
type Props = {
  locations: Location[];
  selectedId?: number | null;
  onSelect?: (loc: Location)=>void;
  center?: {lat:number,lng:number};
  onMapClick?: (lat:number,lng:number)=>void;
  userLocation?: {lat:number,lng:number}|null;
  routePath?: {lat:number,lng:number}[];
  heightClass?: string;
  showControls?: boolean;
};

const DEFAULT_CENTER = MUIT_CENTER;
const DEFAULT_ZOOM = 16;

let googleMapsOptionsSet = false;

export default function CampusMap({locations, selectedId, onSelect, center, onMapClick, userLocation, routePath, heightClass="h-[420px] md:h-[520px]", showControls=true}: Props){
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const routeLineRef = useRef<google.maps.Polyline | null>(null);
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [loaderError, setLoaderError] = useState<string|null>(null);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  const isConfigured = !!apiKey && apiKey !== "demo_key" && !apiKey.includes("your_google") && !apiKey.includes("YOUR_") && apiKey.length > 10;

  const selected = locations.find(l=>l.id===selectedId) || null;
  const effectiveCenter = center || DEFAULT_CENTER;

  // Load Google Maps JS API using new functional API: setOptions + importLibrary
  useEffect(()=>{
    if(!isConfigured) return;
    let cancelled=false;
    const load = async ()=>{
      setLoaderError(null);
      try{
        const { setOptions, importLibrary } = await import("@googlemaps/js-api-loader");
        if(!googleMapsOptionsSet){
          setOptions({
            key: apiKey as string,
            v: "weekly",
            libraries: ["marker"],
          });
          googleMapsOptionsSet = true;
        }
        const { Map } = await importLibrary("maps") as unknown as { Map: typeof google.maps.Map };
        if(cancelled) return;
        if(!mapRef.current) return;
        const map = new Map(mapRef.current, {
          center: effectiveCenter,
          zoom: DEFAULT_ZOOM,
          mapId: "campusnav-muit",
          disableDefaultUI:true,
          zoomControl:false,
          streetViewControl:false,
          mapTypeControl:false,
          fullscreenControl:false,
        });
        mapInstance.current = map;
        if(onMapClick){
          map.addListener("click", (e: google.maps.MapMouseEvent)=>{ if(e.latLng) onMapClick(e.latLng.lat(), e.latLng.lng()); });
        }
        setMapLoaded(true);
      }catch(e: unknown){
        const msg = e instanceof Error ? e.message : "Failed to load Google Maps";
        // Do not expose key
        setLoaderError(msg);
      }
    };
    load();
    return ()=>{ cancelled=true; }
  },[apiKey, isConfigured, effectiveCenter.lat, effectiveCenter.lng, onMapClick]);

  // Re-center when center prop changes (after map loaded)
  useEffect(()=>{
    if(mapInstance.current && center && mapLoaded){
      mapInstance.current.panTo(center);
    }
  },[center?.lat, center?.lng, mapLoaded]);

  // Markers / user / route
  useEffect(()=>{
    if(!mapLoaded || !mapInstance.current) return;
    markersRef.current.forEach(m=>m.setMap(null));
    markersRef.current=[];
    if(routeLineRef.current){ routeLineRef.current.setMap(null); routeLineRef.current=null; }
    if(userMarkerRef.current){ userMarkerRef.current.setMap(null); userMarkerRef.current=null; }

    const g = (window as unknown as { google: typeof google }).google;
    locations.forEach(loc=>{
      const marker = new g.maps.Marker({
        position:{lat:loc.latitude,lng:loc.longitude},
        map: mapInstance.current,
        title: loc.name,
      });
      marker.addListener("click", ()=>onSelect?.(loc));
      markersRef.current.push(marker);
    });
    if(userLocation){
      userMarkerRef.current = new g.maps.Marker({
        position:userLocation,
        map: mapInstance.current!,
        icon:{ path:g.maps.SymbolPath.CIRCLE, scale:8, fillColor:"#4f46e5", fillOpacity:1, strokeColor:"#fff", strokeWeight:2} as unknown as google.maps.Icon,
        title: "Your location",
      });
    }
    if(routePath && routePath.length>1){
      routeLineRef.current = new g.maps.Polyline({ path: routePath, geodesic:true, strokeColor:"#4f46e5", strokeOpacity:0.95, strokeWeight:5, map: mapInstance.current! });
      const bounds = new g.maps.LatLngBounds();
      routePath.forEach(p=> bounds.extend(p));
      mapInstance.current!.fitBounds(bounds, 40);
    } else if(locations.length>0 && !center){
      const b = new g.maps.LatLngBounds();
      locations.slice(0,30).forEach(l=> b.extend({lat:l.latitude,lng:l.longitude}));
      if(!b.isEmpty()) mapInstance.current!.fitBounds(b, 48);
      g.maps.event.addListenerOnce(mapInstance.current!, "idle", ()=>{
        if((mapInstance.current!.getZoom()||0) > 17) mapInstance.current!.setZoom(17);
        if((mapInstance.current!.getZoom()||0) < 14) mapInstance.current!.setZoom(14);
      });
    }
  },[mapLoaded, locations, userLocation, routePath, onSelect, center]);

  if(!isConfigured){
    if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") console.debug("[CampusMap] Maps API key not configured");
    return (
      <div className={`w-full ${heightClass} bg-[#eef2f7] border border-zinc-200 rounded-2xl overflow-hidden relative shadow-sm flex flex-col`} role="region" aria-label="Campus map">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[#f8fafc]" />
          <div className="absolute left-0 right-0 top-[38%] h-[14px] bg-white border-y border-zinc-200" />
          <div className="absolute left-[42%] top-0 bottom-0 w-[14px] bg-white border-x border-zinc-200" />
          <div className="absolute left-[6%] top-[10%] w-[28%] h-[22%] bg-[#e2e8f0] rounded-lg border border-zinc-200" />
          <div className="absolute right-[10%] top-[12%] w-[26%] h-[18%] bg-[#e2e8f0] rounded-lg border border-zinc-200" />
        </div>
        <div className="relative z-10 flex-1 m-3 bg-white rounded-xl border border-zinc-200 overflow-hidden flex flex-col">
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="text-center max-w-sm">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center mx-auto shadow"><MapPin className="w-5 h-5"/></div>
              <div className="mt-3 text-sm font-semibold text-zinc-900">Interactive campus map is temporarily unavailable.</div>
              <div className="text-xs text-zinc-600 mt-1">Explore locations and directory while the map loads.</div>
              <div className="mt-4 flex justify-center gap-2">
                <a href="/locations" className="text-xs font-semibold bg-indigo-600 text-white px-4 py-2 rounded-full hover:bg-indigo-700">Explore Locations</a>
                <a href="/directory" className="text-xs font-medium border px-4 py-2 rounded-full hover:bg-zinc-50">Open Directory</a>
              </div>
              <div className="mt-3 text-xs text-zinc-400 text-left bg-zinc-50 rounded-xl p-3 border">
                {["Main Gate","Central Library","BCA Department","Computer Lab","Cafeteria"].map(n=><div key={n} className="flex gap-1.5 py-0.5"><span>📍</span>{n}</div>)}
              </div>
            </div>
          </div>
        </div>
        <div className="absolute inset-0 pointer-events-none">
          {locations.slice(0,6).map(l=>{
            const {x,y}=toDemoPercent(l.latitude,l.longitude);
            return <span key={l.id} style={{left:`${x}%`,top:`${y}%`}} className={`absolute w-2 h-2 rounded-full border border-white shadow -translate-x-1/2 -translate-y-1/2 ${categoryColors[l.category]||"bg-zinc-500"}`}/>;
          })}
        </div>
      </div>
    );
  }

  if(loaderError){
    if (typeof window !== "undefined") console.debug("[CampusMap] load error", loaderError);
    return (
      <div className={`w-full ${heightClass} bg-white border border-zinc-200 rounded-2xl overflow-hidden flex items-center justify-center p-6 shadow-sm`} role="alert">
        <div className="text-center max-w-md">
          <div className="text-sm font-semibold text-zinc-900">Campus map is temporarily unavailable.</div>
          <div className="text-sm text-zinc-600 mt-1">Search campus locations or use the directory while the map loads.</div>
        </div>
      </div>
    );
  }

  if(!mapLoaded){
    return (
      <div className={`w-full ${heightClass} bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col shadow-sm`}>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-zinc-200 border-t-zinc-900 rounded-full mx-auto animate-spin-composited" style={{willChange:"transform"}}/>
            <div className="mt-3 text-sm font-medium text-zinc-700">Loading Campus Map...</div>
            <div className="text-xs text-zinc-600">Centering on {MUIT_CENTER.lat.toFixed(4)}, {MUIT_CENTER.lng.toFixed(4)} — MUIT Lucknow</div>
          </div>
        </div>
        {showControls && (
          <div className="p-3 border-t border-zinc-100 flex gap-2">
            <div className="flex-1 h-9 bg-zinc-50 rounded-xl border border-zinc-200 animate-pulse"/>
            <div className="w-10 h-9 bg-zinc-50 rounded-xl border border-zinc-200 animate-pulse"/>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <div ref={mapRef} className={`w-full ${heightClass} rounded-2xl border border-zinc-200 shadow-sm overflow-hidden`} />
      {showControls && (
        <>
          <div className="absolute right-3 bottom-20 sm:bottom-3 flex flex-col bg-white rounded-xl shadow-md border border-zinc-200 overflow-hidden">
            <button onClick={()=>mapInstance.current?.setZoom((mapInstance.current?.getZoom()||16)+1)} className="w-9 h-9 flex items-center justify-center hover:bg-zinc-50 border-b border-zinc-100" aria-label="Zoom in"><Plus className="w-4 h-4"/></button>
            <button onClick={()=>mapInstance.current?.setZoom((mapInstance.current?.getZoom()||16)-1)} className="w-9 h-9 flex items-center justify-center hover:bg-zinc-50" aria-label="Zoom out"><Minus className="w-4 h-4"/></button>
          </div>
          {selected && (
            <div className="absolute bottom-14 sm:bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[300px] bg-white rounded-2xl shadow-lg border border-zinc-200 p-3">
              <div className="flex gap-3">
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${categoryColors[selected.category]||"bg-zinc-500"} text-white`}><MapPin className="w-4 h-4"/></span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight truncate">{selected.name}</div>
                  <div className="text-xs text-zinc-500 truncate">{selected.category}{selected.floor?` · ${selected.floor}`:""} — MUIT Lucknow</div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={()=>selected && onSelect?.(selected)} className="text-xs font-medium border rounded-full px-3 py-2 hover:bg-zinc-50">View Details</button>
                <button onClick={()=>selected && onSelect?.(selected)} className="text-xs font-semibold bg-indigo-600 text-white rounded-full px-3 py-2 hover:bg-indigo-700 flex items-center justify-center gap-1"><Navigation className="w-3 h-3"/> Directions</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
