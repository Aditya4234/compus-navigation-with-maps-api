"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { buildingsAPI, floorsAPI, roomsAPI, indoorAPI } from "@/lib/api";
import Link from "next/link";
import { Building2, Layers, MapPin, Navigation } from "lucide-react";

export default function BuildingPage(){
  const params=useParams(); const id=Number((params as any).id);
  const [building,setBuilding]=useState<any>(null);
  const [floors,setFloors]=useState<any[]>([]);
  const [rooms,setRooms]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    buildingsAPI.get(id).then(r=>setBuilding(r.data)).catch(()=>{});
    floorsAPI.list(id).then(r=>setFloors(r.data||[])).catch(()=>{});
    roomsAPI.list({building_id:id}).then(r=>setRooms(r.data||[])).catch(()=>{});
    setLoading(false);
  },[id]);
  if(loading) return <div className="max-w-[1600px] mx-auto p-6"><div className="h-64 bg-zinc-50 border rounded-3xl animate-pulse"/></div>;
  if(!building) return <div className="max-w-[1600px] mx-auto p-6 text-center py-10">Building not found.</div>;
  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
      <div className="bg-gradient-to-br from-indigo-600 to-violet-600 rounded-3xl p-6 sm:p-8 text-white">
        <div className="text-xs font-semibold opacity-80 tracking-widest uppercase">MUIT Lucknow • {building.code}</div>
        <h1 className="text-2xl sm:text-3xl font-bold mt-1">{building.name}</h1>
        <p className="text-sm opacity-90 mt-2 max-w-2xl">{building.description} — DEMO DATA — VERIFY WITH MUIT ADMINISTRATION</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/map?building=${building.id}`} className="bg-white text-indigo-700 px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"><MapPin className="w-4 h-4"/> Open in Map</Link>
          <Link href={`/navigation?to=${building.id}`} className="bg-white/20 backdrop-blur text-white border border-white/30 px-4 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1.5"><Navigation className="w-4 h-4"/> Directions</Link>
        </div>
      </div>
      <div className="mt-6 grid lg:grid-cols-[1fr_380px] gap-6">
        <div className="space-y-4">
          <div className="bg-white border border-zinc-200 rounded-3xl p-6">
            <h2 className="font-semibold flex items-center gap-2"><Building2 className="w-5 h-5"/> Building Details</h2>
            <div className="mt-3 grid sm:grid-cols-2 gap-3 text-sm">
              <div className="bg-zinc-50 border rounded-2xl p-3"><div className="text-xs text-zinc-500">Address</div><div className="font-medium">Maharishi University of Information Technology, Lucknow, UP 226013</div></div>
              <div className="bg-zinc-50 border rounded-2xl p-3"><div className="text-xs text-zinc-500">Floors</div><div className="font-medium">{building.floors} floors • {floors.length} configured</div></div>
              <div className="bg-zinc-50 border rounded-2xl p-3"><div className="text-xs text-zinc-500">Coordinates</div><div className="font-mono text-xs">{building.latitude?.toFixed(5)}, {building.longitude?.toFixed(5)}</div></div>
              <div className="bg-zinc-50 border rounded-2xl p-3"><div className="text-xs text-zinc-500">Accessibility</div><div className="font-medium">Elevator • Ramp • Accessible entrance</div></div>
            </div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-3xl p-6">
            <h3 className="font-semibold flex items-center gap-2"><Layers className="w-5 h-5"/> Floors</h3>
            <div className="mt-3 grid sm:grid-cols-2 gap-2">
              {floors.map((f:any)=>(
                <Link key={f.id} href={`/buildings/${building.id}/floor/${f.id}`} className="border border-zinc-200 rounded-2xl p-4 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors">
                  <div className="font-semibold">{f.floor_name}</div>
                  <div className="text-xs text-zinc-600">Floor {f.floor_number} • {f.width}×{f.height}</div>
                  <div className="text-xs text-indigo-600 mt-1">Open floor →</div>
                </Link>
              ))}
              {floors.length===0 && <div className="text-sm text-zinc-600 border border-dashed rounded-2xl p-6 text-center">No floors configured yet — Admin can add via Campus Builder.</div>}
            </div>
          </div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-3xl p-6 h-fit">
          <h3 className="font-semibold">Rooms ({rooms.length})</h3>
          <div className="mt-3 space-y-2 max-h-[420px] overflow-y-auto">
            {rooms.map((r:any)=>(
              <Link key={r.id} href={`/locations/${r.id}`} className="block border border-zinc-200 rounded-2xl p-3 hover:bg-zinc-50">
                <div className="font-medium text-sm">{r.room_number} — {r.name || "Room"}</div>
                <div className="text-xs text-zinc-600">{r.room_type} • Floor {r.floor}</div>
              </Link>
            ))}
            {rooms.length===0 && <div className="text-xs text-zinc-500 text-center py-6">No rooms yet.</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
