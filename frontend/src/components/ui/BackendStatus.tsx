"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function BackendStatus(){
  const [status,setStatus]=useState<"loading"|"online"|"offline">("loading");
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let cancelled=false;
    const check=async()=>{
      setStatus("loading");
      try{
        const res=await api.get("/health", { timeout: 3000 });
        if(!cancelled && (res.data?.status==="ok" || res.status===200)) setStatus("online");
        else if(!cancelled) setStatus("offline");
      }catch{
        if(!cancelled) setStatus("offline");
      }
    };
    check();
    const id=setInterval(check, 30000);
    return ()=>{ cancelled=true; clearInterval(id); };
  },[retry]);
  if(status==="online") return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full" aria-live="polite"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden/> System Online</span>;
  if(status==="loading") return <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-zinc-50 text-zinc-600 border px-2.5 py-1 rounded-full">Checking…</span>;
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full" role="status">
      <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden/> Backend Offline
      <button onClick={()=>setRetry(r=>r+1)} className="ml-1 bg-white border px-2 py-0.5 rounded-full hover:bg-amber-100 text-xs font-semibold">Retry</button>
    </span>
  );
}
