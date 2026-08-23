"use client";
import { useEffect, useState } from "react";
import { locationsAPI, navigationAPI } from "@/lib/api";
import Link from "next/link";
import { MapPin, Navigation, Search, Clock, Bot, Calendar, Bookmark, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { Card, Skeleton } from "@/components/ui";

export default function Dashboard(){
  const {user, loading}=useAuth();
  const router=useRouter();
  const [locations,setLocations]=useState<any[]>([]);
  const [history,setHistory]=useState<any[]>([]);
  const [locLoading,setLocLoading]=useState(true);
  useEffect(()=>{ setLocLoading(true); locationsAPI.list().then(r=>setLocations(r.data)).finally(()=>setLocLoading(false)); if(user) navigationAPI.history().then(r=>setHistory(r.data.slice(0,3))).catch(()=>{});},[user]);
  useEffect(()=>{ if(!loading && !user) router.push("/login"); },[user,loading]);
  if(loading) return <div className="max-w-7xl mx-auto p-6"><div className="space-y-3"><Skeleton className="h-6 w-1/3"/><Skeleton className="h-20 w-full"/></div></div>;
  if(!user) return null;
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{greet}, {user.name} <span className="text-xs font-medium bg-zinc-900 text-white px-2.5 py-1 rounded-full align-middle ml-2">{user.role}</span></h1>
          <p className="text-sm text-zinc-500 mt-1">Smart campus navigation — MUIT Lucknow</p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"/>
          <input placeholder="Where do you want to go?" onKeyDown={e=>{ if(e.key==="Enter") router.push(`/map`); }} className="pl-9 pr-4 py-2.5 bg-white border border-zinc-200 rounded-full text-sm w-full sm:w-72 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
        </div>
      </div>

      <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link href="/map" className="bg-white border border-zinc-200 rounded-2xl p-4 hover:shadow-sm flex gap-3"><span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"><Search className="w-5 h-5"/></span><div><div className="font-semibold text-sm">Find Location</div><div className="text-xs text-zinc-500">Search campus places</div></div></Link>
        <Link href="/navigation" className="bg-white border border-zinc-200 rounded-2xl p-4 hover:shadow-sm flex gap-3"><span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><Navigation className="w-5 h-5"/></span><div><div className="font-semibold text-sm">Get Directions</div><div className="text-xs text-zinc-500">Route & ETA</div></div></Link>
        <Link href="/ai" className="bg-white border border-zinc-200 rounded-2xl p-4 hover:shadow-sm flex gap-3"><span className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0"><Bot className="w-5 h-5"/></span><div><div className="font-semibold text-sm">AI Assistant</div><div className="text-xs text-zinc-500">Ask campus AI</div></div></Link>
        <Link href="/history" className="bg-white border border-zinc-200 rounded-2xl p-4 hover:shadow-sm flex gap-3"><span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><Clock className="w-5 h-5"/></span><div><div className="font-semibold text-sm">History</div><div className="text-xs text-zinc-500">Recent trips</div></div></Link>
      </div>

      <div className="mt-6 grid lg:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between"><h3 className="font-semibold text-sm">Popular Locations</h3><Link href="/locations" className="text-xs text-indigo-600">View all</Link></div>
          <div className="mt-3 space-y-2">
            {locLoading ? <><Skeleton className="h-8 w-full"/><Skeleton className="h-8 w-full"/></> : (locations.filter(l=>l.is_featured).slice(0,4).length?locations.filter(l=>l.is_featured).slice(0,4):locations.slice(0,4)).map((l:any)=>(
              <Link key={l.id} href={`/locations/${l.id}`} className="flex justify-between items-center p-2.5 rounded-xl hover:bg-zinc-50 border border-transparent hover:border-zinc-200"><span className="text-sm font-medium truncate">{l.name}</span><span className="text-xs bg-zinc-100 px-2 py-1 rounded-full shrink-0 ml-2">{l.category}</span></Link>
            ))}
          </div>
        </Card>
        <Card className="p-4">
          <h3 className="font-semibold text-sm flex gap-2 items-center"><Bookmark className="w-4 h-4 text-zinc-400"/> Saved & Recent</h3>
          {history.length===0 ? <div className="mt-3 text-sm text-zinc-500 bg-zinc-50 border border-dashed border-zinc-200 rounded-xl p-6 text-center">No navigation trips yet.</div> : (
            <div className="mt-3 space-y-2">
              {history.map((h:any)=>(
                <div key={h.id} className="text-sm p-2.5 rounded-xl border border-zinc-200 bg-zinc-50"><div className="font-medium truncate">{h.origin_name||"Origin"} → {h.destination_name||"Destination"}</div><div className="text-xs text-zinc-500">{h.distance?`${(h.distance/1000).toFixed(1)} km · `:""}{new Date(h.created_at).toLocaleDateString()}</div></div>
              ))}
            </div>
          )}
        </Card>
        <Card className="p-4">
          <h3 className="font-semibold text-sm flex gap-2 items-center"><Calendar className="w-4 h-4 text-zinc-400"/> Upcoming</h3>
          <div className="mt-3 space-y-3">
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100">
              <div className="text-xs font-semibold text-indigo-700">Next Class</div>
              <div className="text-sm font-medium">DBMS Lab — B-204, Block B</div>
              <div className="text-xs text-zinc-600">Today 10:00 AM • <Link href="/timetable" className="text-indigo-600">Timetable</Link></div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
              <div className="text-xs font-semibold text-amber-700">Next Exam</div>
              <div className="text-sm font-medium">Examination Hall — E-101</div>
              <div className="text-xs text-zinc-600">Sep 10, 09:00 AM • <Link href="/exams" className="text-amber-700">Exams</Link></div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-4 p-4 flex gap-3 items-center">
        <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center"><Sparkles className="w-5 h-5"/></span>
        <div className="flex-1"><div className="font-semibold text-sm">Try AI: “Where is the DBMS Lab?”</div><div className="text-xs text-zinc-500">Get instant campus answers with directions.</div></div>
        <Link href="/ai" className="text-sm font-semibold bg-zinc-900 text-white px-4 py-2 rounded-full">Ask AI</Link>
      </Card>
    </div>
  )
}
