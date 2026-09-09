"use client";
import { useEffect, useState } from "react";
import { locationsAPI, navigationAPI, indoorAPI } from "@/lib/api";
import CampusMap from "@/components/map/CampusMap";
import FloorMap from "@/components/indoor/FloorMap";
import { Navigation, Footprints, Car, Bike, Bus, Loader2, ArrowRight } from "lucide-react";

const modes = [
  { v:"WALK", label:"Walking", icon: Footprints },
  { v:"DRIVE", label:"Driving", icon: Car },
  { v:"BICYCLE", label:"Bicycling", icon: Bike },
  { v:"TRANSIT", label:"Transit", icon: Bus },
];

export default function NavigationPage(){
  const [locations,setLocations]=useState<any[]>([]);
  const [origin,setOrigin]=useState<any|null>(null);
  const [dest,setDest]=useState<any|null>(null);
  const [travelMode,setTravelMode]=useState("WALK");
  const [result,setResult]=useState<any|null>(null);
  const [indoorResult,setIndoorResult]=useState<any|null>(null);
  const [routePref,setRoutePref]=useState<"fastest"|"shortest"|"accessible">("fastest");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [originQuery,setOriginQuery]=useState("");
  const [destQuery,setDestQuery]=useState("");
  const [userLoc,setUserLoc]=useState<{lat:number,lng:number}|null>(null);

  useEffect(()=>{ locationsAPI.list().then(r=>setLocations(r.data)); },[]);
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const toId=params.get("to");
    const fromId=params.get("from");
    if(toId && locations.length) { const loc=locations.find(l=>String(l.id)===toId); if(loc) setDest(loc); }
    if(fromId && locations.length) { const loc=locations.find(l=>String(l.id)===fromId); if(loc) setOrigin(loc); }
  },[locations]);

  const filteredOrigin = originQuery ? locations.filter(l=> l.name.toLowerCase().includes(originQuery.toLowerCase())) : [];
  const filteredDest = destQuery ? locations.filter(l=> l.name.toLowerCase().includes(destQuery.toLowerCase())) : [];

  const useMyLocation=()=>{
    navigator.geolocation.getCurrentPosition(pos=>{
      const loc={lat:pos.coords.latitude,lng:pos.coords.longitude};
      setUserLoc(loc);
      setOrigin({name:"My Location", latitude: loc.lat, longitude: loc.lng});
      setOriginQuery("My Location");
      setError("");
    }, ()=> setError("Location access is disabled. You can still select a starting location manually."));
  };

  const handleNavigate=async()=>{
    if(!origin || !dest) { setError("Please select both origin and destination."); return; }
    setLoading(true); setError(""); setIndoorResult(null);
    try{
      const payload={
        origin:{latitude: origin.latitude, longitude: origin.longitude},
        destination:{latitude: dest.latitude, longitude: dest.longitude},
        travel_mode:travelMode,
        origin_name: origin.name,
        destination_name: dest.name,
      };
      const res=await navigationAPI.route(payload);
      setResult(res.data);
      // Also try indoor multifloor if both have room-like names or building_id
      // For MVP: try indoor via text search (A-101, B-204 pattern)
      try{
        const ind = await indoorAPI.multifloor({origin_text: origin.name, destination_text: dest.name, accessible: routePref==="accessible", algorithm:"astar"});
        if(ind.data?.success) setIndoorResult(ind.data);
      }catch{}
    }catch(e:any){ setError(e.response?.data?.detail || "We couldn't calculate a route right now. Please try again."); }
    finally{setLoading(false);}
  };

  const routePath = result ? [{lat:origin.latitude, lng:origin.longitude},{lat:dest.latitude,lng:dest.longitude}] : undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
      <h1 className="text-xl font-bold tracking-tight text-zinc-900">Navigation</h1>
      <p className="text-sm text-zinc-600">Walking is default for campus — driving, bicycling and transit where supported.</p>
      <div className="mt-4 grid lg:grid-cols-[380px_1fr] gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm space-y-4 h-fit">
          <div>
            <label htmlFor="nav-from" className="text-sm font-medium text-zinc-900">From</label>
            <div className="relative mt-1.5">
              <input id="nav-from" aria-label="Origin" value={ origin ? origin.name : originQuery} onChange={e=>{setOrigin(null); setOriginQuery(e.target.value);}} placeholder="Search origin..." className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-zinc-600"/>
              {filteredOrigin.length>0 && !origin && (
                <div className="absolute z-10 bg-white border border-zinc-200 rounded-xl w-full max-h-48 overflow-y-auto shadow-lg mt-1">
                  {filteredOrigin.slice(0,6).map(l=>(
                    <button key={l.id} onClick={()=>{setOrigin(l); setOriginQuery(l.name);}} className="w-full text-left px-3 py-2.5 hover:bg-zinc-50 text-sm flex justify-between"><span>{l.name}</span><span className="text-xs text-zinc-600">{l.category}</span></button>
                  ))}
                </div>
              )}
            </div>
            <button onClick={useMyLocation} className="mt-2 text-xs font-medium bg-white border border-zinc-200 px-3 py-1.5 rounded-full hover:bg-zinc-50">Use my location</button>
          </div>
          <div>
            <label htmlFor="nav-to" className="text-sm font-medium text-zinc-900">To</label>
            <div className="relative mt-1.5">
              <input id="nav-to" aria-label="Destination" value={dest ? dest.name : destQuery} onChange={e=>{setDest(null); setDestQuery(e.target.value);}} placeholder="Search destination..." className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-zinc-600"/>
              {filteredDest.length>0 && !dest && (
                <div className="absolute z-10 bg-white border border-zinc-200 rounded-xl w-full max-h-48 overflow-y-auto shadow-lg mt-1">
                  {filteredDest.slice(0,6).map(l=>(
                    <button key={l.id} onClick={()=>{setDest(l); setDestQuery(l.name);}} className="w-full text-left px-3 py-2.5 hover:bg-zinc-50 text-sm flex justify-between"><span>{l.name}</span><span className="text-xs text-zinc-600">{l.category}</span></button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-zinc-900">Travel Mode (Outdoor)</label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {modes.map(m=>{
                const active = travelMode===m.v;
                return (
                  <button key={m.v} onClick={()=>setTravelMode(m.v)} className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${active?"bg-zinc-900 text-white border-zinc-900":"bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-700"}`}>
                    <m.icon className="w-4 h-4"/>{m.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-zinc-900">Indoor Preference</label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {["fastest","shortest","accessible"].map(p=>(
                <button key={p} onClick={()=>setRoutePref(p as any)} className={`px-3 py-2 rounded-xl border text-xs font-medium capitalize ${routePref===p?"bg-indigo-600 text-white border-indigo-600":"bg-white border-zinc-200 hover:bg-zinc-50"}`}>{p}</button>
              ))}
            </div>
            <div className="text-xs text-zinc-600 mt-1">Accessible avoids stairs, uses elevator/ramp.</div>
          </div>
          {error && <div className="text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">{error}</div>}
          <button onClick={handleNavigate} disabled={loading} className="w-full inline-flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-full font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 shadow-sm">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin"/> Calculating...</> : <>Get Directions <ArrowRight className="w-4 h-4"/></>}
          </button>
          {result && (
            <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 space-y-3">
              <div className="text-xs font-bold text-zinc-600 mb-1">Outdoor Route (Google Maps layer)</div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-white border border-zinc-200 rounded-xl p-3"><div className="text-xs text-zinc-600">Distance</div><div className="font-bold text-zinc-900">{result.distance_text}</div></div>
                <div className="bg-white border border-zinc-200 rounded-xl p-3"><div className="text-xs text-zinc-600">Duration</div><div className="font-bold text-zinc-900">{result.duration_text}</div></div>
                <div className="bg-white border border-zinc-200 rounded-xl p-3"><div className="text-xs text-zinc-600">Mode</div><div className="font-bold text-zinc-900 capitalize">{result.travel_mode.toLowerCase()}</div></div>
              </div>
              <div className="text-xs font-medium text-zinc-600">{result.origin} → {result.destination}</div>
              {result.steps?.length>0 && (
                <div className="pt-2 border-t border-zinc-200">
                  <div className="text-sm font-semibold text-zinc-900">Outdoor steps</div>
                  <ol className="list-decimal list-inside text-sm text-zinc-600 space-y-1 mt-2 leading-6">
                    {result.steps.map((s:any,i:number)=><li key={i}>{s.instruction} — <span className="font-medium">{s.distance_text}</span> ({s.duration_text})</li>)}
                  </ol>
                </div>
              )}
            </div>
          )}
          {indoorResult && (
            <div className="bg-white border border-indigo-200 rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="text-xs font-bold text-indigo-700">Indoor + Multi-floor Route (A* via Campus Graph)</div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-2"><div className="text-xs text-zinc-600">Distance</div><div className="font-bold text-zinc-900">{indoorResult.distance_text}</div></div>
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-2"><div className="text-xs text-zinc-600">Duration</div><div className="font-bold text-zinc-900">{indoorResult.duration_text}</div></div>
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-2"><div className="text-xs text-zinc-600">Floors</div><div className="font-bold text-zinc-900">{indoorResult.floor_changes}</div></div>
              </div>
              <div className="text-xs text-zinc-600">Steps: {indoorResult.steps.length} · {indoorResult.stairs_used ? "Stairs" : ""} {indoorResult.elevator_used ? "Elevator" : ""} {indoorResult.is_multibuilding ? "· Multi-building via outdoor" : ""} · Preference: {routePref}</div>
              <ol className="list-decimal list-inside text-sm text-zinc-700 space-y-1 leading-6">
                {indoorResult.steps.map((s:any,i:number)=><li key={i}>{s.instruction} — <span className="font-medium">{s.distance_text}</span> ({s.edge_type}{s.floor_change? " · floor change":""})</li>)}
              </ol>
              <div className="text-xs text-zinc-600">Algorithm: A* (Dijkstra fallback) — nodes: {indoorResult.path_node_ids.join(" → ")}</div>
            </div>
          )}
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-2 shadow-sm">
          <CampusMap locations={locations} userLocation={userLoc} routePath={routePath} center={origin?{lat:origin.latitude,lng:origin.longitude}:undefined} heightClass="h-[520px] lg:h-[640px]" />
        </div>
      </div>
    </div>
  )
}
