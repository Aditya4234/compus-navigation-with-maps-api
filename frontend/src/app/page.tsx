"use client";
import { useState, useCallback } from "react";
import { Mic, Play, Layers, Building2, Smartphone, Plus, Minus, LocateFixed, Headphones, Search as SearchIcon } from "lucide-react";
import Link from "next/link";

export default function Home(){
  const [floor, setFloor] = useState("2");
  const [zoom, setZoom] = useState(1);
  const [search, setSearch] = useState("Room 204 (Advanced Systems Lab)");
  const [mobileMode, setMobileMode] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);

  const selectFloor = useCallback((k:string)=>{
    setFloor(k);
    const map:Record<string,string>={
      "2":"Room 204 (Advanced Systems Lab)",
      "1":"Lecture Hall 104 (Data Structures)",
      "3":"Central Library (Seminar Hall A)",
      "G":"Main Reception & Registrar Desk",
      "B":"Basement Parking & Robotics Workshop",
      "4":"Auditorium & Rooftop Cafe"
    };
    setSearch(map[k]||k);
  },[]);

  const zoomMap=(f:number)=> setZoom(z=>Math.min(Math.max(z*f,0.7),2.5));
  const recenter=()=> setZoom(1.35);
  const [activeChip, setActiveChip] = useState("Labs");
  const highlight=(spot:string)=>{
    if(spot==="rishab") setZoom(1.6);
    else if(spot==="library") setZoom(1.5);
    else if(spot==="school") setZoom(1.4);
    else if(spot==="consulting") setZoom(1.3);
    else recenter();
  };

  return (
    <>
    <style>{`
      @keyframes pulseRing{0%{transform:scale(0.95);opacity:0.85}50%{transform:scale(1.6);opacity:0}100%{transform:scale(0.95);opacity:0}}
      .pulse-beacon{animation:pulseRing 2.2s cubic-bezier(0.24,0,0.38,1) infinite}
      @keyframes dashOffset{to{stroke-dashoffset:-32}}
      .animated-route-flow{stroke-dasharray:6,6;animation:dashOffset 1.4s linear infinite}
      .styled-scrollbar::-webkit-scrollbar{width:4px;height:4px}
      .styled-scrollbar::-webkit-scrollbar-thumb{background:rgba(148,163,184,.45);border-radius:12px}
      .tooltip-trigger{position:relative}
      .tooltip-trigger::after{content:attr(data-tip);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:#1e293b;color:#fff;font-size:11px;font-weight:600;padding:4px 8px;border-radius:8px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity 0.15s;z-index:50}
      .tooltip-trigger:hover::after,.tooltip-trigger:focus::after{opacity:1}
    `}</style>
    <div className={`relative ${mobileMode?"h-[calc(100dvh-56px)]":"h-[calc(100dvh-64px)] lg:h-[calc(100vh-64px)]"} w-full overflow-hidden flex flex-col md:flex-row bg-slate-900 -mx-0 isolate`}>
      {/* Map Background */}
      <div className="absolute inset-0 z-0 bg-[#eaedf0] overflow-hidden select-none">
        <svg className="w-full h-full object-cover min-w-[1400px] min-h-[900px] transition-transform duration-700 ease-out origin-center" style={{transform:`scale(${zoom})`}} viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="routeGradient" x1="0%" x2="100%" y1="100%" y2="0%"><stop offset="0%" stopColor="#10B981"/><stop offset="45%" stopColor="#4F46E5"/><stop offset="100%" stopColor="#EA4335"/></linearGradient>
            <filter id="buildingShadow" width="130%" height="130%" x="-15%" y="-15%"><feDropShadow dx="3" dy="8" floodColor="#0B1528" floodOpacity="0.12" stdDeviation="6"/></filter>
            <filter id="pinShadow" width="120%" height="120%" x="-10%" y="-10%"><feDropShadow dx="0" dy="4" floodColor="#000" floodOpacity="0.25" stdDeviation="3"/></filter>
          </defs>
          <rect width="1600" height="1000" fill="#F1F5F9"/>
          {/* Roads */}
          <path d="M -50,60 C 200,65 500,55 800,20 L 1650,5" fill="none" stroke="#CBD5E1" strokeWidth="48"/><path d="M -50,60 C 200,65 500,55 800,20 L 1650,5" fill="none" stroke="#FFFFFF" strokeWidth="36"/>
          <path d="M -50,960 L 550,980 L 1650,960" fill="none" stroke="#CBD5E1" strokeWidth="36"/><path d="M -50,960 L 550,980 L 1650,960" fill="none" stroke="#FFFFFF" strokeWidth="26"/>
          <path d="M 60,-20 L 150,420 L 80,1020" fill="none" stroke="#CBD5E1" strokeWidth="30"/><path d="M 60,-20 L 150,420 L 80,1020" fill="none" stroke="#FFFFFF" strokeWidth="20"/>
          {/* Green areas */}
          <path d="M 260,250 C 320,180 500,160 850,150 C 1300,140 1450,220 1520,380 C 1550,580 1480,850 1200,890 C 850,910 520,870 320,780 C 220,700 220,400 260,250 Z" fill="#DCFCE7" opacity="0.85" stroke="#BBF7D0" strokeWidth="2"/>
          <circle cx="980" cy="480" r="160" fill="#BBF7D0" opacity="0.7"/>
          <rect x="1230" y="580" width="220" height="150" rx="35" fill="#C6F6D5" stroke="#9AE6B4" strokeWidth="2"/>
          <text x="1340" y="660" fill="#047857" fontFamily="Inter, system-ui, sans-serif" fontSize="12" fontWeight="700" textAnchor="middle">MUIT ATHLETICS FIELD</text>
          {/* Walkways */}
          <g fill="none" stroke="#E2E8F0" strokeLinecap="round" strokeWidth="14"><path d="M 420,950 L 460,780 L 510,540 L 570,390 L 720,290"/><path d="M 510,540 L 840,480 L 1180,470 L 1400,520"/><path d="M 460,780 L 320,760 L 250,710 L 250,600"/><path d="M 840,480 L 1050,680 L 1260,710"/></g>
          <g fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeWidth="8"><path d="M 420,950 L 460,780 L 510,540 L 570,390 L 720,290"/><path d="M 510,540 L 840,480 L 1180,470 L 1400,520"/><path d="M 460,780 L 320,760 L 250,710 L 250,600"/><path d="M 840,480 L 1050,680 L 1260,710"/></g>
          {/* Buildings */}
          <g filter="url(#buildingShadow)"><rect x="140" y="580" width="160" height="120" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2"/><text x="160" y="615" fontSize="13" fontWeight="700" fontFamily="Inter, system-ui, sans-serif" fill="#0F172A">Central Library</text><text x="160" y="645" fontSize="10" fontFamily="Inter, system-ui, sans-serif" fill="#64748B">3-Storey · 120,000+ Titles</text></g>
          <g filter="url(#buildingShadow)"><polygon points="750,470 940,450 970,550 780,570" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2"/><text x="815" y="495" fontSize="13" fontWeight="700" fontFamily="Inter, system-ui, sans-serif" fill="#1E293B">Maharishi Vidya Mandir</text></g>
          <g filter="url(#buildingShadow)"><rect x="900" y="340" width="180" height="64" rx="14" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2"/><text x="955" y="367" fontSize="13" fontWeight="800" fontFamily="Inter, system-ui, sans-serif" fill="#92400E">Rishab&apos;s Spot</text></g>
          <g filter="url(#buildingShadow)"><rect x="1150" y="730" width="220" height="110" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2"/><text x="1170" y="759" fontSize="12" fontWeight="700" fontFamily="Inter, system-ui, sans-serif" fill="#1E40AF">AADYA R. CONSULTING</text></g>
          {/* Main Building - Academic Wing B */}
          <g filter="url(#buildingShadow)"><polygon points="520,130 1140,90 1200,320 1020,340 1000,270 660,290 640,360 480,340" fill="#FFFFFF" stroke="#64748B" strokeWidth="3.5"/>
            {/* Lab highlight */}
            <rect x="830" y="145" width="150" height="80" rx="8" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="2.5"/>
            {/* Room label pill - positioned above pin area, no overlap */}
            <rect x="838" y="152" width="134" height="28" rx="14" fill="#1E40AF"/>
            <text x="905" y="170" textAnchor="middle" fontSize="10" fontWeight="800" fontFamily="Inter, system-ui, sans-serif" fill="#FFFFFF">ROOM 204 · CS LAB</text>
          </g>
          {/* Route path */}
          <path d="M 420,950 L 460,780 L 510,540 L 570,390 L 640,360 L 760,250 L 787,225" fill="none" stroke="url(#routeGradient)" strokeWidth="8" strokeLinecap="round"/>
          <path className="animated-route-flow" d="M 420,950 L 460,780 L 510,540 L 570,390 L 640,360 L 760,250 L 787,225 L 830,225 L 900,240" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round"/>
          {/* Destination pin - positioned below label to avoid overlap */}
          <g transform="translate(900,275)">
            <circle className="pulse-beacon" cx="0" cy="0" r="30" fill="#EA4335" opacity="0.4"/>
            <g transform="translate(-16,-42)">
              <path d="M16 0C7.16 0 0 7.16 0 16C0 25.6 12.8 39.2 15.5 42C15.9 42.4 16.6 42.4 17 42C19.7 39.2 32 25.6 32 16C32 7.16 24.84 0 16 0Z" fill="#EA4335" filter="url(#pinShadow)"/>
              <circle cx="16" cy="16" r="7" fill="#FFFFFF"/>
              <circle cx="16" cy="16" r="3.5" fill="#4F46E5"/>
            </g>
          </g>
        </svg>
        <div className="hidden sm:flex absolute bottom-2 right-2 md:bottom-3 md:right-4 z-10 items-center gap-2 bg-white/90 backdrop-blur px-3.5 py-1.5 rounded-full text-[11px] shadow-sm border">
          <span className="w-2 h-2 rounded-full bg-emerald-500"/>
          <span className="font-semibold">MUIT Campus Spatial Mesh</span>
          <span className="text-slate-400">|</span>
          <span>Wi-Fi RTT Active (±0.8m)</span>
        </div>
      </div>

      {/* TopBar */}
      <header className="absolute top-0 left-0 right-0 z-30 p-2 sm:p-3 md:p-4 flex justify-end md:justify-between pointer-events-none gap-2">
        <Link href="/" className="hidden md:flex pointer-events-auto bg-slate-900/95 backdrop-blur-sm text-white px-4 py-2 rounded-2xl items-center gap-2 shadow-xl border border-slate-700/60 hover:bg-slate-800 transition-colors cursor-pointer shrink-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-500 to-red-500 flex items-center justify-center font-extrabold text-xs">U</div>
          <div>
            <div className="font-bold text-sm">UniNav<span className="text-red-500">.MUIT</span> <span className="text-[10px] bg-indigo-500/30 px-1.5 rounded">v3.4</span></div>
            <p className="text-[10px] text-slate-400">Maharishi Univ. of Information Tech.</p>
          </div>
        </Link>
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 bg-white/95 p-1 rounded-2xl shadow border text-[11px] sm:text-xs font-medium shrink-0">
          <button onClick={()=>setMobileMode(false)} className={`px-2 sm:px-3 py-1.5 rounded-xl flex items-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${!mobileMode?"bg-slate-900 text-white":"text-slate-600 hover:bg-slate-100"}`}>
            <Building2 className="w-4 h-4"/><span className="hidden sm:inline">Explorer View</span><span className="sm:hidden">Explorer</span>
          </button>
          <button onClick={()=>setMobileMode(true)} className={`px-2 sm:px-3 py-1.5 rounded-xl flex items-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${mobileMode?"bg-slate-900 text-white":"text-slate-600 hover:bg-slate-100"}`}>
            <Smartphone className="w-4 h-4"/><span className="hidden sm:inline">Phone Mode</span><span className="sm:hidden">Phone</span>
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <main className={`relative z-20 flex flex-col pointer-events-auto transition-all duration-300 ${mobileMode?"w-full md:max-w-[390px] h-[58dvh] sm:h-[65vh] md:h-[92vh] md:my-auto md:ml-6 mt-auto":"w-full md:w-[480px] h-[58dvh] sm:h-[65vh] md:h-full mt-auto md:mt-0"}`}>
        <div className="w-full h-full bg-white shadow-2xl flex flex-col overflow-hidden md:rounded-r-3xl rounded-t-3xl md:border-r">
          {/* Search Header */}
          <div className="p-3.5 md:p-4 border-b space-y-3">
            <div className="flex items-center bg-slate-50 rounded-2xl border px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-indigo-200 focus-within:border-indigo-300 transition-all">
              <SearchIcon className="w-4 h-4 text-slate-400 mr-2.5 shrink-0"/>
              <input value={search} onChange={e=>setSearch(e.target.value)} className="w-full bg-transparent text-sm font-semibold focus:outline-none placeholder:text-slate-400" placeholder="Search hall..."/>
              <button onClick={()=>setVoiceActive(!voiceActive)} className="tooltip-trigger" data-tip="Voice Search" aria-label="Voice Search">
                <Mic className={`w-4 h-4 ml-2 shrink-0 transition-colors ${voiceActive?"text-indigo-600":"text-slate-400 hover:text-indigo-600"}`}/>
              </button>
            </div>
            {voiceActive && <div className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 flex items-center gap-2">
              <Headphones className="w-4 h-4"/>
              <span className="font-medium">Listening...</span>
              <button onClick={()=>setVoiceActive(false)} className="ml-auto text-indigo-600 hover:text-indigo-800 text-[10px] font-bold">STOP</button>
            </div>}
            <div className="flex gap-1.5 overflow-x-auto text-xs font-medium pb-1" style={{scrollbarWidth:'none'}}>
              {["Labs","Classrooms","Cabins","MUIT"].map(c=>{
                const active=activeChip===c;
                return <button key={c} onClick={()=>setActiveChip(c)} className={`shrink-0 px-3 py-1.5 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active?"bg-slate-900 text-white":"bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{c}</button>;
              })}
            </div>
          </div>

          {/* Floor Selector - Single consolidated control */}
          <div className="px-4 py-3 bg-slate-50 border-b flex justify-between items-center">
            <span className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5"><Layers className="w-4 h-4 text-indigo-600"/>Floor</span>
            <div className="flex gap-1 font-mono font-bold text-xs">
              {["B","G","1","2","3","4"].map(f=>{
                const active=floor===f;
                return (
                  <button key={f} onClick={()=>selectFloor(f)} aria-label={`Floor ${f}`} className={`tooltip-trigger w-8 h-8 rounded-xl flex items-center justify-center text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${active?"bg-indigo-600 text-white shadow-md shadow-indigo-600/20 border-2 border-indigo-400":"bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 hover:border-slate-300"}`} data-tip={`Floor ${f}`}>{f}</button>
                );
              })}
            </div>
          </div>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto styled-scrollbar divide-y">
            {/* Room Image Header */}
            <div className="h-52 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 relative overflow-hidden">
              {/* Local SVG illustration instead of broken external image */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 480 208" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
                <rect width="480" height="208" fill="url(#bg-grad)"/>
                <defs><linearGradient id="bg-grad" x1="0" y1="0" x2="480" y2="208" gradientUnits="userSpaceOnUse"><stop stopColor="#1e293b"/><stop offset="0.5" stopColor="#312e81"/><stop offset="1" stopColor="#1e293b"/></linearGradient></defs>
                {/* Floor lines */}
                <line x1="0" y1="60" x2="480" y2="60" stroke="#ffffff10" strokeWidth="1"/>
                <line x1="0" y1="120" x2="480" y2="120" stroke="#ffffff10" strokeWidth="1"/>
                <line x1="0" y1="180" x2="480" y2="180" stroke="#ffffff10" strokeWidth="1"/>
                <line x1="160" y1="0" x2="160" y2="208" stroke="#ffffff10" strokeWidth="1"/>
                <line x1="320" y1="0" x2="320" y2="208" stroke="#ffffff10" strokeWidth="1"/>
                {/* Room shapes */}
                <rect x="180" y="75" width="120" height="70" rx="8" fill="#ffffff15" stroke="#818cf8" strokeWidth="1.5"/>
                <rect x="60" y="130" width="80" height="55" rx="6" fill="#ffffff10" stroke="#818cf880" strokeWidth="1"/>
                <rect x="340" y="70" width="100" height="65" rx="8" fill="#ffffff10" stroke="#818cf880" strokeWidth="1"/>
                {/* Door indicator */}
                <rect x="220" y="145" width="40" height="4" rx="2" fill="#10b981"/>
                {/* Route arrow */}
                <path d="M80,160 L240,160 L240,110" stroke="#4f46e5" strokeWidth="2.5" strokeDasharray="6 4" fill="none"/>
                <circle cx="240" cy="108" r="4" fill="#ea4335"/>
              </svg>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"/>
              <div className="absolute bottom-3 left-4 right-4 text-white z-10">
                <span className="inline-block bg-red-500 text-[10px] px-2 py-0.5 rounded font-bold mb-1">Academic Wing B</span>
                <h1 className="text-lg sm:text-xl font-extrabold leading-tight">Room 204 (Advanced Systems Lab)</h1>
              </div>
            </div>

            {/* Room Details */}
            <div className="p-4 space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-400 font-bold text-[10px] uppercase tracking-wide">Capacity</div>
                  <div className="font-bold text-slate-800">60 Desks</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-400 font-bold text-[10px] uppercase tracking-wide">AV & Tech</div>
                  <div className="font-bold text-slate-800">4K Dual Proj</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-400 font-bold text-[10px] uppercase tracking-wide">Distance</div>
                  <div className="font-bold text-red-500">3 min walk</div>
                </div>
              </div>

              {/* Navigation Card */}
              <div className="rounded-2xl p-4 bg-slate-900 text-white text-xs">
                <div className="flex justify-between mb-3 items-center">
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"/>
                    Indoor Navigation Active
                  </span>
                  <span className="bg-white/10 px-2 py-0.5 rounded text-[10px]">Gate G1 → Rm 204</span>
                </div>
                <div className="border-l-2 border-indigo-500/50 pl-3 space-y-2 ml-2">
                  <p>Enter via <b>Main Entrance (Gate G1)</b></p>
                  <p>Take <b className="text-indigo-300">Elevator B to Floor 2</b></p>
                  <p>Turn Left past <b>Faculty Cabin 201</b> → Room 204</p>
                </div>
                <Link href="/navigation" className="w-full mt-3 py-2.5 bg-indigo-600 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-indigo-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 text-white">
                  <Play className="w-4 h-4"/> Start Voice-Guided Indoor Nav
                </Link>
              </div>

              {/* Nearby Landmarks */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold uppercase text-slate-500">
                  <span>Nearby Campus Landmarks</span>
                </div>
                <button onClick={()=>highlight("rishab")} className="w-full text-left p-3 rounded-xl border border-amber-200 bg-amber-50/40 flex justify-between cursor-pointer hover:bg-amber-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
                  <span className="font-bold text-xs text-slate-800">Rishab&apos;s Spot</span>
                  <span className="text-xs font-mono text-slate-500">120m</span>
                </button>
                <button onClick={()=>highlight("school")} className="w-full text-left p-3 rounded-xl border border-slate-200 bg-white flex justify-between cursor-pointer hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300">
                  <span className="font-bold text-xs text-slate-800 truncate">Maharishi University of Information Technology Lucknow</span>
                  <span className="text-xs font-mono text-slate-500 shrink-0 ml-2">250m</span>
                </button>
                <button onClick={()=>highlight("library")} className="w-full text-left p-3 rounded-xl border border-slate-200 bg-white flex justify-between cursor-pointer hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300">
                  <span className="font-bold text-xs text-slate-800">Central Library</span>
                  <span className="text-xs font-mono text-slate-500">240m</span>
                </button>
                <button onClick={()=>highlight("consulting")} className="w-full text-left p-3 rounded-xl border border-slate-200 bg-white flex justify-between cursor-pointer hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300">
                  <span className="font-bold text-xs text-slate-800">Aadya R. Consulting / IT Wing</span>
                  <span className="text-xs font-mono text-slate-500">310m</span>
                </button>
              </div>
            </div>
          </div>

          {/* Footer */}
          <footer className="p-3 bg-slate-50 border-t flex justify-between items-center text-xs">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <span className="w-2 h-2 bg-emerald-500 rounded-full"/>
              MUIT Wi-Fi Connected
            </span>
            <Link href="/ai" className="text-indigo-600 font-semibold hover:text-indigo-800 transition-colors">Helpdesk →</Link>
          </footer>
        </div>
      </main>

      {/* Map Controls - Redesigned to match design system */}
      <div className="absolute top-20 md:top-24 right-4 z-10 md:z-20 flex flex-col gap-2 items-end">
        {/* Map action buttons */}
        <div className="bg-white rounded-2xl p-1.5 flex flex-col gap-1 shadow-lg border border-slate-200">
          <button onClick={()=>zoomMap(1.2)} className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" aria-label="Zoom in">
            <Plus className="w-4 h-4"/>
          </button>
          <div className="h-px bg-slate-200 mx-2"/>
          <button onClick={()=>zoomMap(0.83)} className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" aria-label="Zoom out">
            <Minus className="w-4 h-4"/>
          </button>
        </div>
        {/* My Location button - compact icon with tooltip */}
        <button onClick={recenter} className="bg-white rounded-2xl p-2.5 shadow-lg border border-slate-200 text-red-500 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" aria-label="Recenter map to my location">
          <LocateFixed className="w-5 h-5"/>
        </button>
      </div>
    </div>
    </>
  );
}
