"use client";
import { useEffect, useState } from "react";
import { locationsAPI } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { Search, MapPin, Navigation } from "lucide-react";

type Loc = {
  id: number; name: string; category: string; description?: string;
  latitude: number; longitude: number; floor?: string;
  building_id?: number | null; verification_status?: string;
  opening_hours?: string; phone?: string;
};

export default function LocationsPage(){
  const { requireLogin } = useAuth();
  const [locations,setLocations]=useState<Loc[]>([]);
  const [q,setQ]=useState("");
  const [category,setCategory]=useState("All");
  const [floor,setFloor]=useState("");
  const [loading,setLoading]=useState(true);

  const doSearch=async(term:string, cat:string, flr:string)=>{
    setLoading(true);
    try{
      if(!term && cat==="All" && !flr){
        const r=await locationsAPI.list({limit:100});
        setLocations(r.data);
      } else {
        const params: Record<string, string> = {};
        if(cat!=="All") params.category = cat;
        if(flr) params.floor = flr;
        const res=await locationsAPI.search(term || "_", params);
        setLocations(res.data);
      }
    } finally { setLoading(false); }
  };

  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const qParam=params.get("q");
    if(qParam){ setQ(qParam); doSearch(qParam, "All", ""); }
    else { locationsAPI.list({limit:100}).then(r=>setLocations(r.data)).finally(()=>setLoading(false)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const search=()=>{ requireLogin(()=>doSearch(q, category, floor)); };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Campus Locations</h1>
      <p className="text-sm text-zinc-600">Browse and search campus-specific facilities.</p>
      <div className="mt-4 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <label htmlFor="loc-search" className="sr-only">Search locations</label>
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" aria-hidden="true"/>
          <input id="loc-search" aria-label="Search locations" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==="Enter"&&search()} placeholder="Search by name, room number, building, floor..." className="w-full pl-9 pr-3 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm text-zinc-900 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
        </div>
        <label htmlFor="loc-category" className="sr-only">Category filter</label>
        <select id="loc-category" aria-label="Category filter" value={category} onChange={e=>setCategory(e.target.value)} className="bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900">
          <option value="All">All categories</option>
          <option value="BUILDING">Building</option>
          <option value="DEPARTMENT">Department</option>
          <option value="LABORATORY">Laboratory</option>
          <option value="LIBRARY">Library</option>
          <option value="CLASSROOM">Classroom</option>
          <option value="FOOD">Food</option>
          <option value="HOSTEL">Hostel</option>
          <option value="MEDICAL">Medical</option>
          <option value="PARKING">Parking</option>
          <option value="ADMINISTRATION">Administration</option>
          <option value="SPORTS">Sports</option>
          <option value="OTHER">Other</option>
        </select>
        <label htmlFor="loc-floor" className="sr-only">Floor filter</label>
        <input id="loc-floor" aria-label="Floor filter" value={floor} onChange={e=>setFloor(e.target.value)} placeholder="Floor" className="bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900 w-24 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
        <button onClick={search} className="bg-zinc-900 text-white px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-zinc-800">Search</button>
      </div>
      {loading ? (
        <div className="mt-6 grid md:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map(i=>(
            <div key={i} className="bg-white border border-zinc-200 rounded-2xl p-4 animate-pulse"><div className="h-4 bg-zinc-200 rounded w-3/4"/><div className="mt-2 h-3 bg-zinc-100 rounded w-1/2"/><div className="mt-3 h-3 bg-zinc-100 rounded w-full"/></div>
          ))}
        </div>
      ) : locations.length===0 ? (
        <div className="mt-6 bg-white border border-dashed border-zinc-200 rounded-2xl p-10 text-center">
          <div className="text-sm font-medium text-zinc-900">No campus location matched your search.</div>
          <div className="text-sm text-zinc-600">Try a different keyword or category.</div>
        </div>
      ) : (
        <div className="mt-6 grid md:grid-cols-3 gap-4">
          {locations.map(l=>(
            <Link key={l.id} href={`/locations/${l.id}`} className="bg-white p-5 rounded-2xl border border-zinc-200 hover:shadow-sm hover:border-zinc-300 transition-all group">
              <div className="flex gap-3">
                <span className="w-9 h-9 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0 group-hover:bg-indigo-50 group-hover:border-indigo-200 transition-colors"><MapPin className="w-4 h-4 text-zinc-600 group-hover:text-indigo-600 transition-colors"/></span>
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-zinc-900 truncate">{l.name}</div>
                  <div className="text-xs font-medium text-indigo-600">{l.category}</div>
                </div>
              </div>
              {l.description && <div className="text-sm text-zinc-600 mt-3 line-clamp-2 leading-6">{l.description}</div>}
              <div className="flex items-center justify-between mt-3">
                <div className="text-xs text-zinc-600 font-mono">{l.floor ? `${l.floor} · `: ""}{l.latitude.toFixed(4)}, {l.longitude.toFixed(4)}</div>
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.location.href = '/map'; }}
                  className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Navigation className="w-3 h-3" /> Navigate
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
