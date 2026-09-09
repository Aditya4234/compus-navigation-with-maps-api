"use client";
import { useState } from "react";
import { Sparkles, Send, Loader2, MapPin, Navigation } from "lucide-react";
import Link from "next/link";
import { aiAPI, locationsAPI } from "@/lib/api";

export default function HomeAIWidget(){
  const [q,setQ]=useState(""); const [loading,setLoading]=useState(false);
  const [res,setRes]=useState<any>(null); const [loc,setLoc]=useState<any>(null);
  const submit=async()=>{
    const text=q.trim(); if(!text||loading) return;
    setLoading(true); setRes(null); setLoc(null);
    try{
      const ai=await aiAPI.chat({query:text}).then(r=>r.data).catch(()=>null);
      if(ai?.response){ setRes(ai); const card=ai.location||ai.building||ai.room; if(card?.latitude) setLoc(card); else if(card?.name){ const s=await locationsAPI.search(card.name).then(r=>r.data?.[0]).catch(()=>null); if(s) setLoc(s);} }
      else { const s=await locationsAPI.search(text).then(r=>r.data?.[0]).catch(()=>null); if(s){ setRes({response:`${s.name} — ${s.description||""}`}); setLoc(s);} else setRes({response:`Nahi mila "${text}". Try: Library, DBMS Lab, Cafeteria`});}
    } finally{ setLoading(false);}
  };
  const prompts=["Where is the library?","Find the nearest computer lab.","How do I reach the BCA department?","What is near the main gate?","Show me the route to the cafeteria."];
  return (
    <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm">
      <div className="flex items-center justify-between"><div className="flex items-center gap-2"><span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center"><Sparkles className="w-4 h-4"/></span><div><div className="font-semibold text-sm">Ask Campus AI</div><div className="text-xs text-zinc-500">Home se hi location pucho</div></div></div><button onClick={()=>{setRes(null);setLoc(null);setQ("");}} className="text-xs border px-3 py-1 rounded-full hover:bg-zinc-50" aria-label="Clear chat">Clear</button></div>
      <div className="mt-3 flex flex-wrap gap-1.5">{prompts.map(p=><button key={p} onClick={()=>setQ(p)} className="text-xs bg-zinc-50 border px-2.5 py-1 rounded-full hover:bg-zinc-100 text-zinc-700">{p}</button>)}</div>
      <div className="mt-4 flex gap-2"><input aria-label="Ask campus AI" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==="Enter"&&submit()} placeholder="Where is the library?" className="flex-1 border border-zinc-200 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"/><button aria-label="Send" onClick={submit} disabled={!q.trim()||loading} className="w-10 h-10 rounded-full bg-zinc-900 text-white flex items-center justify-center disabled:opacity-40 hover:bg-zinc-800">{loading?<Loader2 className="w-4 h-4 animate-spin"/>:<Send className="w-4 h-4"/>}</button></div>
      {loading && <div className="mt-3 h-12 bg-zinc-50 rounded-xl animate-pulse border"/>}
      {res && <div className="mt-4 bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-sm leading-6" role="status"><div className="whitespace-pre-wrap">{res.response}</div>{loc && <div className="mt-2 flex gap-2"><Link href={`/locations/${loc.id}`} className="text-xs border bg-white px-3 py-1.5 rounded-full hover:bg-zinc-50">View Details</Link><Link href={`/navigation?to=${loc.id}`} className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-full flex gap-1 items-center hover:bg-indigo-700"><Navigation className="w-3 h-3"/> Directions</Link></div>}</div>}
      {!res && !loading && <div className="mt-3 text-xs text-zinc-400">Try one of the prompts above.</div>}
      <div className="mt-3 text-xs"><Link href="/ai" className="text-indigo-600 font-medium hover:text-indigo-700">Open full AI →</Link></div>
    </div>
  )
}
