"use client";
import { useEffect, useState } from "react";
import { locationsAPI } from "@/lib/api";
import { useParams } from "next/navigation";
import Link from "next/link";
import CampusMap from "@/components/map/CampusMap";
import { MapPin, Navigation, Clock, Phone } from "lucide-react";

export default function LocationDetail(){
  const {id}=useParams();
  const [loc,setLoc]=useState<any|null>(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{ if(id) locationsAPI.get(Number(id)).then(r=>setLoc(r.data)).finally(()=>setLoading(false)); },[id]);
  if(loading) return <div className="max-w-4xl mx-auto p-4 sm:p-6"><div className="bg-white border border-zinc-200 rounded-2xl p-6 animate-pulse"><div className="h-6 bg-zinc-200 rounded w-1/3"/><div className="mt-3 h-4 bg-zinc-100 rounded w-1/2"/></div></div>;
  if(!loc) return <div className="max-w-4xl mx-auto p-6"><div className="bg-white border border-dashed border-zinc-200 rounded-2xl p-10 text-center text-sm text-zinc-600">Campus location not found.</div></div>;
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
      <Link href="/locations" className="text-sm font-medium text-zinc-600 hover:text-zinc-900">← Back to locations</Link>
      <div className="mt-4 grid lg:grid-cols-[1.2fr_0.9fr] gap-4">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 shadow-sm">
          <div className="flex gap-3">
            <span className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0"><MapPin className="w-5 h-5"/></span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-900">{loc.name}</h1>
              <div className="inline-flex mt-1 text-xs font-semibold bg-zinc-900 text-white px-2.5 py-1 rounded-full">{loc.category}</div>
              {loc.floor && <div className="text-xs text-zinc-500 mt-1">{loc.floor}{loc.building_id?` · Building #${loc.building_id}`:""}</div>}
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-zinc-600">{loc.description}</p>
          <div className="mt-5 grid sm:grid-cols-2 gap-3 text-sm">
            {loc.opening_hours && <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 flex gap-2"><Clock className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5"/><div><div className="font-medium text-zinc-900">Opening Hours</div><div className="text-zinc-600">{loc.opening_hours}</div></div></div>}
            {loc.phone && <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 flex gap-2"><Phone className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5"/><div><div className="font-medium text-zinc-900">Contact</div><div className="text-zinc-600">{loc.phone}</div></div></div>}
            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 sm:col-span-2"><div className="font-medium text-zinc-900">Coordinates</div><div className="text-zinc-600 font-mono text-xs">{loc.latitude}, {loc.longitude}</div></div>
          </div>
          <div className="mt-5 flex gap-2">
            <Link href={`/navigation?to=${loc.id}`} className="inline-flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-indigo-700"><Navigation className="w-4 h-4"/> Get Directions</Link>
            <Link href="/map" className="inline-flex items-center gap-2 bg-white border border-zinc-200 px-5 py-2.5 rounded-full text-sm font-medium hover:bg-zinc-50">View on Map</Link>
          </div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-2xl p-2 shadow-sm">
          <CampusMap locations={[loc]} selectedId={loc.id} heightClass="h-[380px] lg:h-[420px]" />
        </div>
      </div>
    </div>
  )
}
