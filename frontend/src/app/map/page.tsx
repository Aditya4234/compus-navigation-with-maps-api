"use client";
import { useEffect, useState } from "react";
import { locationsAPI } from "@/lib/api";
import CampusMap from "@/components/map/CampusMap";
import Link from "next/link";
import { Search, MapPin, Navigation, Crosshair, Loader2 } from "lucide-react";

export default function MapPage(){
  const [locations,setLocations]=useState<any[]>([]);
  const [filtered,setFiltered]=useState<any[]>([]);
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("All");
  const [selected,setSelected]=useState<any|null>(null);
  const [userLoc,setUserLoc]=useState<{lat:number,lng:number}|null>(null);
  const [locError,setLocError]=useState("");
  const [loading,setLoading]=useState(true);

  useEffect(()=>{ setLoading(true); locationsAPI.list().then(r=>{setLocations(r.data); setFiltered(r.data);}).finally(()=>setLoading(false)); },[]);

  useEffect(()=>{
    let res=[...locations];
    if(query){
      const q=query.toLowerCase();
      res=res.filter(l=> l.name.toLowerCase().includes(q) || (l.description&&l.description.toLowerCase().includes(q)) || l.category.toLowerCase().includes(q));
    }
    if(category!=="All") res=res.filter(l=>l.category===category);
    setFiltered(res);
  },[query,category,locations]);

  const handleSelect=(loc:any)=> setSelected(loc);
  const useMyLocation=()=>{
    if(!navigator.geolocation){ setLocError("Geolocation not supported"); return; }
    navigator.geolocation.getCurrentPosition(pos=>{
      setUserLoc({lat:pos.coords.latitude,lng:pos.coords.longitude});
      setLocError("");
    }, ()=> setLocError("Location access is disabled. You can still select a starting location manually."));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">Campus Map</h1>
        <span className="text-xs text-zinc-500 hidden sm:block">{filtered.length} locations</span>
      </div>

      <div className="mt-4 grid lg:grid-cols-[380px_1fr] gap-4">
        {/* Sidebar */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 h-fit shadow-sm">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"/>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search library, lab, classroom, block..." className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent placeholder:text-zinc-400"/>
          </div>
          <button onClick={useMyLocation} className="mt-3 w-full inline-flex items-center justify-center gap-2 text-sm font-medium bg-zinc-900 text-white rounded-full px-4 py-2.5 hover:bg-zinc-800 transition-colors">
            <Crosshair className="w-4 h-4"/> My Location
          </button>
          {locError && <div className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-xl">{locError}</div>}
          {userLoc && <div className="mt-3 text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 p-2.5 rounded-xl">Your location: {userLoc.lat.toFixed(4)}, {userLoc.lng.toFixed(4)}</div>}

          <div className="mt-4 flex gap-1.5 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
            {["All","BUILDING","LABORATORY","LIBRARY","FOOD","HOSTEL","PARKING","MEDICAL"].map(c=>(
              <button key={c} onClick={()=>setCategory(c)} className={`shrink-0 text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${category===c?"bg-zinc-900 text-white border-zinc-900":"bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50"}`}>{c}</button>
            ))}
          </div>

          <div className="mt-4 space-y-2 max-h-[360px] overflow-y-auto pr-1">
            {loading ? (
              <div className="space-y-2">
                {[1,2,3].map(i=>(
                  <div key={i} className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 animate-pulse">
                    <div className="h-3 bg-zinc-200 rounded w-3/4"/><div className="mt-2 h-2 bg-zinc-200 rounded w-1/2"/>
                  </div>
                ))}
              </div>
            ) : filtered.map(loc=>(
              <button key={loc.id} onClick={()=>handleSelect(loc)} className={`w-full text-left p-3 rounded-xl border transition-colors ${selected?.id===loc.id?"bg-indigo-50 border-indigo-200":"bg-white border-zinc-200 hover:bg-zinc-50"}`}>
                <div className="font-medium text-sm flex items-center gap-2 text-zinc-900"><MapPin className="w-4 h-4 text-zinc-400 shrink-0"/>{loc.name}</div>
                <div className="text-xs text-zinc-500 mt-0.5">{loc.category} {loc.floor?`· ${loc.floor}`:""}</div>
                <div className="text-xs text-zinc-400 truncate mt-0.5">{loc.description}</div>
              </button>
            ))}
            {!loading && filtered.length===0 && <div className="text-sm text-zinc-500 text-center py-8 border border-dashed border-zinc-200 rounded-xl bg-zinc-50">No campus location matched your search.</div>}
          </div>

          {selected && (
            <div className="mt-4 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
              <div className="font-semibold text-sm text-zinc-900">{selected.name}</div>
              <div className="text-xs text-zinc-500">{selected.category}{selected.floor?` · ${selected.floor}`:""}</div>
              <div className="text-sm mt-2 leading-6 text-zinc-600 line-clamp-3">{selected.description}</div>
              <div className="text-xs text-zinc-400 mt-2 font-mono">{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href={`/locations/${selected.id}`} className="text-xs font-medium bg-white border border-zinc-200 px-3 py-2 rounded-full text-center hover:bg-zinc-50">View Details</Link>
                <Link href={`/navigation?to=${selected.id}`} className="text-xs font-semibold bg-indigo-600 text-white px-3 py-2 rounded-full flex items-center justify-center gap-1 hover:bg-indigo-700"><Navigation className="w-3 h-3"/> Directions</Link>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-2 shadow-sm">
          <CampusMap locations={filtered} selectedId={selected?.id} onSelect={handleSelect} userLocation={userLoc} heightClass="h-[520px] lg:h-[680px]" />
        </div>
      </div>
    </div>
  )
}
