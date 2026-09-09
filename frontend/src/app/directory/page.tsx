"use client";
import { useEffect, useState, useMemo } from "react";
import { locationsAPI, buildingsAPI } from "@/lib/api";
import Link from "next/link";
import { Search, MapPin, Building2, Users, Filter, Star } from "lucide-react";

export default function DirectoryPage(){
  const [locations,setLocations]=useState<any[]>([]);
  const [buildings,setBuildings]=useState<any[]>([]);
  const [q,setQ]=useState("");
  const [building,setBuilding]=useState("All");
  const [category,setCategory]=useState("All");
  const [sort,setSort]=useState<"alphabetical"|"nearest"|"popular">("alphabetical");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    Promise.all([locationsAPI.list().then(r=>r.data), buildingsAPI.list().then(r=>r.data).catch(()=>[])])
      .then(([l,b])=>{ setLocations(l||[]); setBuildings(b||[]); })
      .finally(()=>setLoading(false));
  },[]);
  const filtered=useMemo(()=>{
    let res=[...locations];
    if(q) res=res.filter(l=> l.name.toLowerCase().includes(q.toLowerCase()) || l.room_number?.toLowerCase().includes(q.toLowerCase()) || l.description?.toLowerCase().includes(q.toLowerCase()));
    if(building!=="All") res=res.filter(l=> String(l.building_id)===building);
    if(category!=="All") res=res.filter(l=> l.category===category);
    if(sort==="alphabetical") res.sort((a,b)=> a.name.localeCompare(b.name));
    return res;
  },[locations,q,building,category,sort]);
  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Campus Directory</h1>
          <p className="text-sm text-zinc-600">Search any building, floor or room — MUIT Lucknow</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-600 bg-zinc-50 border border-zinc-200 px-3 py-1.5 rounded-full">
          <Building2 className="w-4 h-4"/> {buildings.length} Buildings • {locations.length} Locations
        </div>
      </div>
      <div className="mt-6 bg-white border border-zinc-200 rounded-3xl p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"/>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search Room B-204, DBMS Lab, CS Department…" className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-zinc-500"/>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            <select value={building} onChange={e=>setBuilding(e.target.value)} className="bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm">
              <option value="All">All Buildings</option>
              {buildings.map((b:any)=><option key={b.id} value={String(b.id)}>{b.name}</option>)}
            </select>
            <select value={category} onChange={e=>setCategory(e.target.value)} className="bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm">
              <option value="All">All Categories</option>
              <option value="LABORATORY">Laboratory</option>
              <option value="LIBRARY">Library</option>
              <option value="DEPARTMENT">Department</option>
              <option value="CLASSROOM">Classroom</option>
            </select>
            <select value={sort} onChange={e=>setSort(e.target.value as any)} className="bg-white border border-zinc-200 rounded-xl px-3 py-2.5 text-sm">
              <option value="alphabetical">Alphabetical</option>
              <option value="nearest">Nearest</option>
              <option value="popular">Popular</option>
            </select>
          </div>
        </div>
      </div>
      {loading ? <div className="mt-6 grid md:grid-cols-2 lg:grid-cols-3 gap-4">{[1,2,3,4,5,6].map(i=><div key={i} className="h-32 bg-zinc-50 border rounded-2xl animate-pulse"/>)}</div> : (
        <div className="mt-6 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(l=>(
            <Link key={l.id} href={`/locations/${l.id}`} className="bg-white border border-zinc-200 rounded-2xl p-4 hover:shadow-md hover:border-zinc-300 transition-all group">
              <div className="flex gap-3">
                <span className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white transition-colors"><MapPin className="w-5 h-5"/></span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{l.name}</div>
                  <div className="text-xs text-zinc-600 truncate">{buildings.find((b:any)=>b.id===l.building_id)?.name || "Outdoor"} {l.floor?`• ${l.floor}`:""} • {l.category}</div>
                </div>
                <Star className="w-4 h-4 text-zinc-300 group-hover:text-amber-500"/>
              </div>
              <div className="text-sm text-zinc-600 mt-3 line-clamp-2 leading-6">{l.description || "MUIT facility"}</div>
              <div className="mt-3 flex gap-2">
                <span className="text-xs bg-zinc-900 text-white px-3 py-1 rounded-full">View</span>
                <span className="text-xs bg-white border border-zinc-200 px-3 py-1 rounded-full">Directions</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      {!loading && filtered.length===0 && <div className="mt-6 bg-white border border-dashed rounded-2xl p-10 text-center text-zinc-600">No result for “{q}” — try B-204, Library, or Block B.</div>}
    </div>
  )
}
