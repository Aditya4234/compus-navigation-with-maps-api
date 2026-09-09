"use client";
import { useEffect, useState } from "react";
import { peopleAPI, buildingsAPI } from "@/lib/api";
import { Search, MapPin, Mail, Phone, GraduationCap } from "lucide-react";
import Link from "next/link";

export default function FacultyPage(){
  const [faculty,setFaculty]=useState<any[]>([]);
  const [buildings,setBuildings]=useState<any[]>([]);
  const [q,setQ]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    Promise.all([peopleAPI.list({}).then(r=>r.data).catch(()=>[]), buildingsAPI.list().then(r=>r.data).catch(()=>[])])
      .then(([p,b])=>{
        setFaculty((p||[]).filter((x:any)=> x.person_type==="FACULTY"));
        setBuildings(b||[]);
      }).finally(()=>setLoading(false));
  },[]);
  const filtered=faculty.filter(f=> !q || f.name.toLowerCase().includes(q.toLowerCase()) || f.designation?.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
      <h1 className="text-2xl font-bold tracking-tight">Faculty Directory</h1>
      <p className="text-sm text-zinc-600">Find professor offices — MUIT Lucknow. Locations are admin-verified; private offices require permission.</p>
      <div className="mt-4 relative max-w-xl">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"/>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search Professor Rahul, HOD CSE, Dr. Sharma…" className="w-full pl-9 pr-3 py-2.5 bg-white border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
      </div>
      {loading ? <div className="mt-6 grid md:grid-cols-2 lg:grid-cols-3 gap-4">{[1,2,3].map(i=><div key={i} className="h-36 bg-zinc-50 border rounded-2xl animate-pulse"/>)}</div> : (
        <div className="mt-6 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(f=>{
            const b=buildings.find((x:any)=>x.id===f.building_id);
            return (
              <div key={f.id} className="bg-white border border-zinc-200 rounded-2xl p-5 hover:shadow-md transition-all">
                <div className="flex gap-3">
                  <span className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold">{f.name.split(" ").map((s:string)=>s[0]).slice(0,2).join("")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm flex items-center gap-1">{f.name} {!f.is_public && <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full">Private</span>}</div>
                    <div className="text-xs text-zinc-600">{f.designation || "Faculty"} • {f.employee_id || "EMP-TBD"}</div>
                    <div className="text-xs text-zinc-500 truncate">{b?.name || "Location pending verification"} {f.room_id? `• Room ${f.seat_label||""}`:""}</div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  {f.email && <span className="inline-flex items-center gap-1 bg-zinc-50 border px-2 py-1 rounded-full"><Mail className="w-3 h-3"/>{f.email}</span>}
                  {f.phone && <span className="inline-flex items-center gap-1 bg-zinc-50 border px-2 py-1 rounded-full"><Phone className="w-3 h-3"/>{f.phone}</span>}
                </div>
                <div className="mt-3 flex gap-2">
                  <Link href={`/map?building=${f.building_id || ""}`} className="text-xs bg-zinc-900 text-white px-3 py-1.5 rounded-full inline-flex items-center gap-1"><MapPin className="w-3 h-3"/> View on Map</Link>
                  <Link href={`/navigation?to=${f.room_id || f.building_id}`} className="text-xs bg-white border px-3 py-1.5 rounded-full">Directions</Link>
                </div>
                {!f.is_public && <div className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2">Private office — contact via {f.email || "department"}</div>}
              </div>
            )
          })}
        </div>
      )}
      {!loading && filtered.length===0 && <div className="mt-6 bg-white border border-dashed rounded-2xl p-8 text-center text-zinc-600">No faculty found for “{q}”.</div>}
    </div>
  )
}
