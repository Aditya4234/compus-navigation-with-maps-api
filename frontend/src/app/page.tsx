"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Search, Navigation, Clock, Building2, MapPin, Crosshair, Layers, GraduationCap, FlaskConical, BookOpen, Utensils, CarFront, HeartPulse, Trophy, Shield, ArrowRight, Sparkles } from "lucide-react";
import CampusMap from "@/components/map/CampusMap";
import HomeAIWidget from "@/components/ai/HomeAIWidget";
import { locationsAPI } from "@/lib/api";

const quickActions = [
  { icon: Search, title: "Find a Location", desc: "Search buildings, rooms and facilities.", href: "/map", accent: "bg-indigo-50 text-indigo-600" },
  { icon: Navigation, title: "Get Directions", desc: "Find the best route between campus locations.", href: "/navigation", accent: "bg-emerald-50 text-emerald-600" },
  { icon: Layers, title: "Nearby Places", desc: "Discover facilities around you.", href: "/map", accent: "bg-amber-50 text-amber-600" },
  { icon: Crosshair, title: "Use My Location", desc: "Start navigation from your current position.", href: "/navigation", accent: "bg-blue-50 text-blue-600" },
];

const features = [
  { icon: Search, title: "Smart Search", desc: "Find buildings, rooms, departments and facilities instantly with partial and category filtering." },
  { icon: Navigation, title: "Real Navigation", desc: "Get walking directions, distance, ETA and route instructions powered by Google Routes API." },
  { icon: Building2, title: "Campus Database", desc: "Campus-specific buildings, rooms, departments and location data — not just generic Maps." },
];

const popular = [
  { name: "Central Library", cat: "LIBRARY", sub: "Academic Block · Ground Floor", icon: BookOpen },
  { name: "Computer Science Dept.", cat: "DEPARTMENT", sub: "Block A · Floor 2", icon: GraduationCap },
  { name: "DBMS Laboratory", cat: "LABORATORY", sub: "Block B · Floor 2", icon: FlaskConical },
  { name: "Examination Hall", cat: "EXAMINATION", sub: "Examination Block", icon: Building2 },
  { name: "Central Cafeteria", cat: "FOOD", sub: "Near Main Gate", icon: Utensils },
  { name: "Administration Block", cat: "ADMINISTRATION", sub: "Main Block · Floor 1", icon: Shield },
];

const categories = [
  { label: "Academic", icon: GraduationCap }, { label: "Departments", icon: Building2 }, { label: "Laboratories", icon: FlaskConical },
  { label: "Library", icon: BookOpen }, { label: "Hostels", icon: Building2 }, { label: "Food", icon: Utensils },
  { label: "Parking", icon: CarFront }, { label: "Medical", icon: HeartPulse }, { label: "Sports", icon: Trophy },
  { label: "Administration", icon: Shield }, { label: "Examination", icon: Clock },
];

export default function Home(){
  const [locations, setLocations] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number|null>(null);
  useEffect(()=>{ locationsAPI.list().then(r=>{ setLocations(r.data); if(r.data.length) setSelectedId(r.data.find((l:any)=>l.name.includes("Computer"))?.id || r.data[0].id); }).catch(()=>{}); },[]);

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 pb-10">
        <div className="grid lg:grid-cols-[1.05fr_1.3fr] gap-8 lg:gap-10 items-start">
          <div className="pt-2">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-widest uppercase bg-indigo-50 text-indigo-700 border border-indigo-100 px-3 py-1.5 rounded-full">
              <Sparkles className="w-3.5 h-3.5"/> Smart Campus Navigation
            </div>
            <h1 className="mt-4 text-[36px] sm:text-[48px] font-extrabold leading-[0.95] tracking-tight text-zinc-900">
              Navigate Your Campus
              <span className="block text-indigo-600">Smarter.</span>
            </h1>
            <p className="mt-4 text-[15px] sm:text-[16px] leading-6 text-zinc-600 max-w-[520px]">
              Find buildings, classrooms, laboratories, departments, and campus facilities with interactive Google Maps navigation.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Link href="/map" className="inline-flex items-center justify-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-full font-semibold text-sm hover:bg-indigo-700 shadow-sm transition-colors">
                Explore Campus <ArrowRight className="w-4 h-4"/>
              </Link>
              <Link href="/navigation" className="inline-flex items-center justify-center gap-2 bg-white border border-zinc-200 px-6 py-3 rounded-full font-semibold text-sm hover:bg-zinc-50 text-zinc-900 transition-colors">
                Get Directions
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap gap-3 sm:gap-5 text-sm text-zinc-600">
              <span className="inline-flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-emerald-50 flex items-center justify-center"><span className="w-1.5 h-1.5 rounded-full bg-emerald-600"/></span> Smart Search</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-emerald-50 flex items-center justify-center"><span className="w-1.5 h-1.5 rounded-full bg-emerald-600"/></span> Real-Time Navigation</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-emerald-50 flex items-center justify-center"><span className="w-1.5 h-1.5 rounded-full bg-emerald-600"/></span> Campus Locations</span>
            </div>

            {/* Navigation preview — interactive */}
            <div className="mt-8 hidden lg:block bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
              <div className="text-xs font-semibold tracking-widest uppercase text-zinc-500">Navigation Preview</div>
              <div className="mt-3 grid grid-cols-[1fr_auto_1fr] gap-2 items-end">
                <label className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 block"><span className="text-xs text-zinc-500">From</span><select aria-label="From location" className="w-full bg-transparent text-sm font-semibold focus:outline-none" defaultValue="Main Gate">{locations.slice(0,8).map(l=><option key={l.id}>{l.name}</option>)}<option>Main Gate</option></select></label>
                <button aria-label="Swap locations" onClick={()=>{}} className="w-8 h-8 rounded-full border bg-white flex items-center justify-center hover:bg-zinc-50 mb-2">⇄</button>
                <label className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 block"><span className="text-xs text-zinc-500">To</span><select aria-label="To location" className="w-full bg-transparent text-sm font-semibold focus:outline-none" defaultValue="Central Library">{locations.slice(0,8).map(l=><option key={l.id}>{l.name}</option>)}<option>Central Library</option></select></label>
              </div>
              <div className="mt-3 flex items-center gap-2" role="group" aria-label="Travel mode">
                {["Walking","Driving","Cycling"].map(m=><button key={m} className={`px-3 py-1 rounded-full text-xs font-medium border ${m==="Walking"?"bg-zinc-900 text-white border-zinc-900":"bg-white hover:bg-zinc-50"}`}>{m}</button>)}
                <span className="ml-2 text-sm font-semibold">850 m · 10 min</span>
                <Link href="/navigation" className="ml-auto text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-full hover:bg-indigo-700">Start Navigation →</Link>
              </div>
            </div>
          </div>

          <div className="lg:sticky lg:top-[76px] space-y-4">
            <CampusMap locations={locations} selectedId={selectedId} onSelect={(l)=>setSelectedId(l.id)} heightClass="h-[340px] lg:h-[380px]" />
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>MUIT Lucknow — Sitapur Road, Lucknow 226013</span>
              <Link href="/map" className="font-medium text-zinc-700 hover:text-zinc-900">Open full map →</Link>
            </div>
            <HomeAIWidget />
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {quickActions.map(a=>(
            <Link key={a.title} href={a.href} className="group bg-white border border-zinc-200 rounded-2xl p-4 hover:shadow-md hover:border-zinc-300 transition-all">
              <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${a.accent}`}><a.icon className="w-4.5 h-4.5"/></span>
              <div className="mt-3 font-semibold text-sm text-zinc-900 group-hover:text-indigo-600 transition-colors">{a.title}</div>
              <div className="text-sm text-zinc-500 leading-5">{a.desc}</div>
            </Link>
          ))}
        </div>
      </section>



      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-10">
        <div className="grid md:grid-cols-3 gap-4">
          {features.map(f=>(
            <div key={f.title} className="bg-white border border-zinc-200 rounded-2xl p-5 hover:shadow-sm hover:-translate-y-0.5 transition-all">
              <span className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center"><f.icon className="w-5 h-5"/></span>
              <div className="mt-4 font-semibold text-zinc-900">{f.title}</div>
              <div className="mt-1 text-sm leading-6 text-zinc-600">{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Popular */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900">Popular Campus Locations</h2>
          <Link href="/locations" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">View all →</Link>
        </div>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {popular.map(p=>(
            <div key={p.name} className="bg-white border border-zinc-200 rounded-2xl p-4 flex gap-3 hover:shadow-sm transition-shadow">
              <span className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0"><p.icon className="w-5 h-5 text-zinc-700"/></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-zinc-900 truncate">{p.name}</div>
                <div className="text-xs font-medium text-indigo-600">{p.cat}</div>
                <div className="text-xs text-zinc-500 truncate">{p.sub}</div>
                <div className="mt-3 flex gap-2">
                  <Link href="/map" className="text-xs font-medium border border-zinc-200 rounded-full px-3 py-1.5 hover:bg-zinc-50">View on Map</Link>
                  <Link href="/navigation" className="text-xs font-semibold bg-zinc-900 text-white rounded-full px-3 py-1.5 hover:bg-zinc-800">Directions</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900">Browse by Category</h2>
        <div className="mt-4 flex gap-2 overflow-x-auto scrollbar-none pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {categories.map(c=>(
            <Link key={c.label} href={`/map`} className="shrink-0 bg-white border border-zinc-200 rounded-2xl px-4 py-3 flex items-center gap-2.5 hover:bg-zinc-50 hover:border-zinc-300 transition-colors">
              <span className="w-8 h-8 rounded-full bg-zinc-900 text-white flex items-center justify-center"><c.icon className="w-4 h-4"/></span>
              <span className="text-sm font-medium text-zinc-900 whitespace-nowrap">{c.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <div className="bg-zinc-900 rounded-2xl p-6 sm:p-8 text-white">
          <h2 className="text-xl sm:text-2xl font-bold">How it works</h2>
          <div className="mt-6 grid md:grid-cols-3 gap-6 relative">
            <div className="hidden md:block absolute top-[18px] left-[14%] right-[14%] h-px bg-white/20" />
            {[
              { n:"01", t:"Search", d:"Search for any building, classroom, department or facility." },
              { n:"02", t:"Select", d:"View location details and select your destination." },
              { n:"03", t:"Navigate", d:"Get Google Maps directions with distance and estimated travel time." },
            ].map(s=>(
              <div key={s.n} className="relative">
                <div className="w-9 h-9 rounded-full bg-white text-zinc-900 flex items-center justify-center text-sm font-bold">{s.n}</div>
                <div className="mt-3 font-semibold">{s.t}</div>
                <div className="text-sm text-zinc-400 leading-6">{s.d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-10">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900">Built for modern campuses</h2>
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6 text-sm">
            {[
              { t:"Google Maps Integration", d:"Maps JavaScript, Places and Routes APIs with graceful fallback." },
              { t:"Campus-Specific Data", d:"Custom buildings, rooms, departments stored in PostgreSQL." },
              { t:"Real-Time Route Info", d:"Distance, ETA, travel modes and step-by-step instructions." },
              { t:"Responsive Design", d:"Map-first workspace, bottom sheets on mobile, accessible controls." },
              { t:"Secure Authentication", d:"JWT, bcrypt, RBAC — STUDENT / FACULTY / VISITOR / ADMIN." },
              { t:"Production Ready", d:"Debounced search, loading/empty/error states, optimized rendering." },
            ].map(i=>(
              <div key={i.t} className="flex gap-3">
                <span className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"><Shield className="w-4 h-4"/></span>
                <div><div className="font-semibold text-zinc-900">{i.t}</div><div className="text-zinc-600 leading-6">{i.d}</div></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MUIT Location Embed */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-10 pb-12">
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-6 sm:p-8 pb-4">
            <h2 className="text-xl font-bold tracking-tight text-zinc-900 flex items-center gap-2"><MapPin className="w-5 h-5 text-indigo-600"/> Maharishi University of Information Technology — Lucknow Campus</h2>
            <p className="text-sm text-zinc-500 mt-1">Sitapur Road, P.O. Maharishi Vidya Mandir, Lucknow - 226013, Uttar Pradesh, India • IIM Road, Sitapur Bypass</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <a href="https://www.google.com/maps/place/Maharishi+University+of+Information+Technology+Lucknow+Campus" target="_blank" rel="noopener noreferrer" className="text-xs font-medium bg-zinc-900 text-white px-3 py-1.5 rounded-full hover:bg-zinc-800">Open in Google Maps</a>
              <a href="/map" className="text-xs font-medium border border-zinc-200 px-3 py-1.5 rounded-full hover:bg-zinc-50">Explore Campus Map</a>
              <a href="/navigation" className="text-xs font-medium border border-zinc-200 px-3 py-1.5 rounded-full hover:bg-zinc-50">Get Directions</a>
            </div>
          </div>
          <div className="w-full h-[380px] sm:h-[450px] bg-zinc-100">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3557.1614614537884!2d80.9253561761692!3d26.93009535934199!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x399956f63b4f2327%3A0xb820bdfd92601785!2sMaharishi%20University%20of%20Information%20Technology%20Lucknow%20Campus!5e0!3m2!1sen!2sin!4v1787508871997!5m2!1sen!2sin"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              title="MUIT Lucknow Campus Map"
            />
          </div>
        </div>
      </section>
    </div>
  )
}
