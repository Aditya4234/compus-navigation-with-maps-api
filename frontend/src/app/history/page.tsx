"use client";
import { useEffect, useState } from "react";
import { navigationAPI } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";

export default function HistoryPage(){
  const [history,setHistory]=useState<any[]>([]);
  const {user}=useAuth();
  const load=()=> navigationAPI.history().then(r=>setHistory(r.data)).catch(()=>{});
  useEffect(()=>{ if(user) load(); },[user]);
  const remove=async(id:number)=>{ await navigationAPI.deleteHistory(id); load(); };
  if(!user) return <div className="p-8 text-center">Please login to view history. <a href="/login" className="text-indigo-600">Login</a></div>;
  return (
    <div className="max-w-3xl mx-auto p-4">
      <h1 className="text-2xl font-bold">Navigation History</h1>
      <div className="mt-4 space-y-3">
        {history.map(h=>(
          <div key={h.id} className="bg-white p-4 rounded-xl border flex justify-between">
            <div>
              <div className="font-medium text-sm">{h.origin_name || `${h.origin_latitude.toFixed(4)},${h.origin_longitude.toFixed(4)}`} → {h.destination_name || `${h.destination_latitude.toFixed(4)},${h.destination_longitude.toFixed(4)}`}</div>
              <div className="text-xs text-gray-500">{h.travel_mode} • {h.distance?`${(h.distance/1000).toFixed(1)} km`:""} • {h.duration?`${(h.duration/60).toFixed(0)} min`:""} • {new Date(h.created_at).toLocaleString()}</div>
            </div>
            <button onClick={()=>remove(h.id)} className="text-xs text-red-600">Delete</button>
          </div>
        ))}
        {history.length===0 && <div className="text-sm text-gray-500 bg-white p-4 rounded-xl border text-center">No history yet. Try navigating between two campus locations.</div>}
      </div>
    </div>
  )
}
