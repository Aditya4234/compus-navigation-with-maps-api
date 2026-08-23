"use client";
import { useState, useRef, useEffect } from "react";
import { Bot, Send, MapPin, Navigation, Sparkles, Search } from "lucide-react";
import { locationsAPI, navigationAPI } from "@/lib/api";
import Link from "next/link";
import { Card, Input, Button, EmptyState } from "@/components/ui";

type Msg = { role:"user"|"assistant", text:string, card?: any };

const suggested = ["Where is the library?", "Find nearest cafeteria", "How do I reach Lab 3?", "Where is my next class?", "How far is examination hall?"];

export default function AIPage(){
  const [messages,setMessages]=useState<Msg[]>([{role:"assistant", text:"Hi! I'm your CampusNav AI assistant. Ask me about any campus location — e.g. 'Where is the DBMS Lab?'"}]);
  const [input,setInput]=useState("");
  const [loading,setLoading]=useState(false);
  const endRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{ endRef.current?.scrollIntoView({behavior:"smooth"}); },[messages]);

  const handle = async (q?:string)=>{
    const text = (q || input).trim();
    if(!text) return;
    setMessages(m=>[...m, {role:"user", text}]);
    setInput(""); setLoading(true);
    try{
      // simple intent: search campus location
      const searchRes = await locationsAPI.search(text.split(" ").slice(-2).join(" ") || text).catch(()=>null);
      let loc = null;
      if(searchRes && searchRes.data.length>0){
        // pick best match
        loc = searchRes.data[0];
        // also try exact keyword search for library/cafeteria etc.
        const kw = text.toLowerCase();
        const exact = searchRes.data.find((l:any)=> kw.includes(l.name.toLowerCase().split(" ")[0]) || l.category.toLowerCase().includes(kw.split(" ").pop()||""));
        if(exact) loc = exact;
      } else {
        // fallback list search
        const all = await locationsAPI.list().then(r=>r.data).catch(()=>[]);
        const lower = text.toLowerCase();
        loc = all.find((l:any)=> lower.includes(l.name.toLowerCase()) || l.name.toLowerCase().includes(lower.split(" ").pop()||"")) || all.find((l:any)=> lower.includes(l.category.toLowerCase()));
      }
      if(loc){
        // if asks directions
        const wantsDirections = /how.*reach|directions|route|how far|navigate/i.test(text);
        let distanceText="";
        if(wantsDirections){
          // try get demo distance from Main Gate if no origin
          try{
            const mainGate = (await locationsAPI.search("Main Gate").then(r=>r.data[0]).catch(()=>null)) || {latitude:26.93033, longitude:80.92789};
            const route = await navigationAPI.route({origin:{latitude:mainGate.latitude||26.93033, longitude:mainGate.longitude||80.92789}, destination:{latitude:loc.latitude, longitude:loc.longitude}, travel_mode:"WALK", origin_name:"Main Gate", destination_name:loc.name}).then(r=>r.data).catch(()=>null);
            if(route) distanceText = `${route.distance_text} · ${route.duration_text} walk`;
          }catch{}
        }
        setMessages(m=>[...m, {role:"assistant", text: `${loc.name} is located in ${loc.floor || "campus"}${loc.building_id?` (Building #${loc.building_id})`:""} — ${loc.description || "Campus facility at MUIT Lucknow."}${distanceText?` \nDistance: ${distanceText}`:""}`, card: loc}]);
      } else {
        setMessages(m=>[...m, {role:"assistant", text:"I couldn't find that campus location. Try 'Central Library', 'DBMS Laboratory', or 'Cafeteria'."}]);
      }
    }catch(e){ setMessages(m=>[...m, {role:"assistant", text:"Something went wrong. Please try again."}]); }
    finally{ setLoading(false); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
      <div className="grid lg:grid-cols-[240px_1fr] gap-4 h-[calc(100vh-120px)]">
        <Card className="hidden lg:block p-4 overflow-auto">
          <div className="font-semibold text-sm">Recent</div>
          <div className="mt-3 space-y-2 text-xs text-zinc-500">
            <div className="p-2 rounded-lg bg-zinc-50 border">No conversations yet</div>
            <div className="pt-3 font-medium text-zinc-700">Try asking</div>
            {suggested.map(s=>(
              <button key={s} onClick={()=>handle(s)} className="w-full text-left p-2 rounded-lg hover:bg-zinc-50 border text-zinc-700">{s}</button>
            ))}
          </div>
        </Card>
        <Card className="flex flex-col overflow-hidden">
          <div className="p-4 border-b border-zinc-200 flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center"><Bot className="w-4 h-4"/></span>
            <div><div className="font-semibold text-sm">AI Campus Assistant</div><div className="text-xs text-zinc-500">MUIT Lucknow • Smart search</div></div>
          </div>
          <div className="flex-1 overflow-auto p-4 space-y-4 bg-zinc-50/50">
            {messages.map((m,i)=>(
              <div key={i} className={`flex ${m.role==="user"?"justify-end":"justify-start"}`}>
                <div className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-6 ${m.role==="user"?"bg-zinc-900 text-white":"bg-white border border-zinc-200"}`}>
                  <div className="whitespace-pre-wrap">{m.text}</div>
                  {m.card && (
                    <div className="mt-3 bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                      <div className="font-semibold text-sm flex gap-2"><MapPin className="w-4 h-4 text-zinc-500"/>{m.card.name}</div>
                      <div className="text-xs text-zinc-500">{m.card.category}{m.card.floor?` • ${m.card.floor}`:""}</div>
                      <div className="mt-2 flex gap-2">
                        <Link href={`/locations/${m.card.id}`} className="text-xs font-medium border bg-white px-3 py-1.5 rounded-full">View Details</Link>
                        <Link href={`/navigation?to=${m.card.id}`} className="text-xs font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-full flex gap-1 items-center"><Navigation className="w-3 h-3"/> Get Directions</Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && <div className="text-xs text-zinc-500 flex gap-2 items-center"><span className="w-2 h-2 bg-indigo-600 rounded-full animate-pulse"/> AI is searching campus...</div>}
            <div ref={endRef}/>
          </div>
          <div className="p-3 border-t border-zinc-200 flex gap-2">
            <Input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handle()} placeholder="Ask: Where is the DBMS Lab?" className="flex-1" />
            <Button onClick={()=>handle()} disabled={loading || !input.trim()}><Send className="w-4 h-4"/></Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
