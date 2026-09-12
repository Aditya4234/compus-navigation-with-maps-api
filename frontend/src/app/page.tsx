"use client";
import { useState, useRef } from "react";

export default function Home(){
  const [floor, setFloor] = useState("2");
  const [zoom, setZoom] = useState(1);
  const [search, setSearch] = useState("Room 204 (Advanced Systems Lab)");
  const [mobileMode, setMobileMode] = useState(false);

  const selectFloor = (k:string)=>{
    setFloor(k);
    const map:{[key:string]:string}={
      "2":"Room 204 (Advanced Systems Lab)",
      "1":"Lecture Hall 104 (Data Structures)",
      "3":"Central Library (Seminar Hall A)",
      "G":"Main Reception & Registrar Desk",
      "B":"Basement Parking & Robotics Workshop",
      "4":"Auditorium & Rooftop Cafe"
    };
    setSearch(map[k]||k);
  };
  const zoomMap=(f:number)=> setZoom(z=>Math.min(Math.max(z*f,0.7),2.5));
  const recenter=()=> setZoom(1.35);
  const highlight=(spot:string)=>{
    if(spot==="rishab") setZoom(1.6);
    else if(spot==="library") setZoom(1.5);
    else recenter();
  };

  return (
    <>
    <style>{`@keyframes pulseRing{0%{transform:scale(0.95);opacity:0.85}50%{transform:scale(1.6);opacity:0}100%{transform:scale(0.95);opacity:0}}.pulse-beacon{animation:pulseRing 2.2s cubic-bezier(0.24,0,0.38,1) infinite}@keyframes dashOffset{to{stroke-dashoffset:-32}}.animated-route-flow{stroke-dasharray:6,6;animation:dashOffset 1.4s linear infinite}.styled-scrollbar::-webkit-scrollbar{width:4px;height:4px}.styled-scrollbar::-webkit-scrollbar-thumb{background:rgba(148,163,184,.45);border-radius:12px}`}</style>
    <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>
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
          <path d="M -50,60 C 200,65 500,55 800,20 L 1650,5" fill="none" stroke="#CBD5E1" strokeWidth="48"/><path d="M -50,60 C 200,65 500,55 800,20 L 1650,5" fill="none" stroke="#FFFFFF" strokeWidth="36"/>
          <path d="M -50,960 L 550,980 L 1650,960" fill="none" stroke="#CBD5E1" strokeWidth="36"/><path d="M -50,960 L 550,980 L 1650,960" fill="none" stroke="#FFFFFF" strokeWidth="26"/>
          <path d="M 60,-20 L 150,420 L 80,1020" fill="none" stroke="#CBD5E1" strokeWidth="30"/><path d="M 60,-20 L 150,420 L 80,1020" fill="none" stroke="#FFFFFF" strokeWidth="20"/>
          <path d="M 260,250 C 320,180 500,160 850,150 C 1300,140 1450,220 1520,380 C 1550,580 1480,850 1200,890 C 850,910 520,870 320,780 C 220,700 220,400 260,250 Z" fill="#DCFCE7" opacity="0.85" stroke="#BBF7D0" strokeWidth="2"/>
          <circle cx="980" cy="480" r="160" fill="#BBF7D0" opacity="0.7"/>
          <rect x="1230" y="580" width="220" height="150" rx="35" fill="#C6F6D5" stroke="#9AE6B4" strokeWidth="2"/>
          <text x="1340" y="660" fill="#047857" fontFamily="Outfit" fontSize="12" fontWeight="700" textAnchor="middle">MUIT ATHLETICS FIELD</text>
          <g fill="none" stroke="#E2E8F0" strokeLinecap="round" strokeWidth="14"><path d="M 420,950 L 460,780 L 510,540 L 570,390 L 720,290"/><path d="M 510,540 L 840,480 L 1180,470 L 1400,520"/><path d="M 460,780 L 320,760 L 250,710 L 250,600"/><path d="M 840,480 L 1050,680 L 1260,710"/></g>
          <g fill="none" stroke="#FFFFFF" strokeLinecap="round" strokeWidth="8"><path d="M 420,950 L 460,780 L 510,540 L 570,390 L 720,290"/><path d="M 510,540 L 840,480 L 1180,470 L 1400,520"/><path d="M 460,780 L 320,760 L 250,710 L 250,600"/><path d="M 840,480 L 1050,680 L 1260,710"/></g>
          <g filter="url(#buildingShadow)"><rect x="140" y="580" width="160" height="120" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2"/><text x="160" y="615" fontSize="13" fontWeight="700" fill="#0F172A">Central Library</text><text x="160" y="645" fontSize="10" fill="#64748B">3-Storey • 120,000+ Titles</text></g>
          <g filter="url(#buildingShadow)"><polygon points="750,470 940,450 970,550 780,570" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2"/><text x="815" y="495" fontSize="13" fontWeight="700" fill="#1E293B">Maharishi Vidya Mandir</text></g>
          <g filter="url(#buildingShadow)"><rect x="900" y="340" width="180" height="64" rx="14" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2"/><text x="955" y="367" fontSize="13" fontWeight="800" fill="#92400E">Rishab&apos;s Spot</text></g>
          <g filter="url(#buildingShadow)"><rect x="1150" y="730" width="220" height="110" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2"/><text x="1170" y="759" fontSize="12" fontWeight="700" fill="#1E40AF">AADYA R. CONSULTING</text></g>
          <g filter="url(#buildingShadow)"><polygon points="520,130 1140,90 1200,320 1020,340 1000,270 660,290 640,360 480,340" fill="#FFFFFF" stroke="#64748B" strokeWidth="3.5"/><rect x="830" y="130" width="140" height="85" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="2.5"/><text x="900" y="145" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1E40AF">ROOM 204 • CS LAB</text></g>
          <path d="M 420,950 L 460,780 L 510,540 L 570,390 L 640,360 L 760,250 L 787,225" fill="none" stroke="url(#routeGradient)" strokeWidth="8" strokeLinecap="round"/>
          <path className="animated-route-flow" d="M 420,950 L 460,780 L 510,540 L 570,390 L 640,360 L 760,250 L 787,225 L 830,225 L 900,215" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round"/>
          <g transform="translate(900,160)"><circle className="pulse-beacon" cx="0" cy="0" r="34" fill="#EA4335" opacity="0.4"/><g transform="translate(-18,-46)"><path d="M18 0C8.06 0 0 8.06 0 18C0 28.5 14.5 44 17.1 46.7C17.6 47.2 18.4 47.2 18.9 46.7C21.5 44 36 28.5 36 18C36 8.06 27.94 0 18 0Z" fill="#EA4335"/><circle cx="18" cy="18" r="7.5" fill="#FFFFFF"/><circle cx="18" cy="18" r="4" fill="#4F46E5"/></g></g>
        </svg>
        <div className="hidden sm:flex absolute bottom-2 right-2 md:bottom-3 md:right-4 z-10 items-center gap-2 bg-white/90 backdrop-blur px-3.5 py-1.5 rounded-full text-[11px] shadow-sm border"><span className="w-2 h-2 rounded-full bg-emerald-500"/><span className="font-semibold">MUIT Campus Spatial Mesh</span><span className="text-slate-400">|</span><span>Wi-Fi RTT Active (±0.8m)</span></div>
      </div>

      {/* TopBar */}
      <header className="absolute top-0 left-0 right-0 z-30 p-2 sm:p-3 md:p-4 flex justify-end md:justify-between pointer-events-none gap-2">
        <div className="hidden md:flex pointer-events-auto bg-slate-900/95 text-white px-4 py-2 rounded-2xl items-center gap-2 shadow-xl border border-slate-700/60">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-500 to-red-500 flex items-center justify-center font-extrabold text-xs">U</div>
          <div><div className="font-bold text-sm">UniNav<span className="text-red-500">.MUIT</span> <span className="text-[10px] bg-indigo-500/30 px-1.5 rounded">v3.4</span></div><p className="text-[10px] text-slate-400">Maharishi Univ. of Information Tech.</p></div>
        </div>
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 bg-white/95 p-1 rounded-2xl shadow border text-[11px] sm:text-xs font-medium max-w-full">
          <button onClick={()=>setMobileMode(false)} className={`px-2 sm:px-3 py-1.5 rounded-xl flex items-center gap-1 sm:gap-1.5 whitespace-nowrap ${!mobileMode?"bg-slate-900 text-white":"text-slate-600 hover:bg-slate-100"}`}><span className="material-symbols-outlined text-[16px]">domain</span><span className="hidden xs:inline">Explorer View</span><span className="xs:hidden">Explorer</span></button>
          <button onClick={()=>setMobileMode(true)} className={`px-2 sm:px-3 py-1.5 rounded-xl flex items-center gap-1 sm:gap-1.5 whitespace-nowrap ${mobileMode?"bg-slate-900 text-white":"text-slate-600 hover:bg-slate-100"}`}><span className="material-symbols-outlined text-[16px]">smartphone</span><span className="hidden xs:inline">Phone Mode</span><span className="xs:hidden">Phone</span></button>
        </div>
      </header>

      {/* Sidebar */}
      <main className={`relative z-20 flex flex-col pointer-events-auto transition-all duration-300 ${mobileMode?"w-full md:max-w-[390px] h-[58dvh] sm:h-[65vh] md:h-[92vh] md:my-auto md:ml-6 mt-auto":"w-full md:w-[500px] h-[58dvh] sm:h-[65vh] md:h-full mt-auto md:mt-0"}`}>
        <div className="w-full h-full bg-white shadow-2xl flex flex-col overflow-hidden md:rounded-r-3xl rounded-t-3xl md:border-r">
          <div className="p-3.5 md:p-4 border-b space-y-3">
            <div className="flex items-center bg-slate-50 rounded-2xl border px-3.5 py-2">
              <span className="material-symbols-outlined text-slate-400 text-[20px] mr-2">search</span>
              <input value={search} onChange={e=>setSearch(e.target.value)} className="w-full bg-transparent text-sm font-semibold focus:outline-none placeholder:text-slate-400" placeholder="Search hall..."/>
              <span className="material-symbols-outlined text-[18px] text-indigo-600 ml-2">mic</span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto text-xs font-medium" style={{scrollbarWidth:'none'}}>
              <span className="shrink-0 px-3 py-1.5 rounded-full bg-slate-900 text-white">IT & AI Labs</span>
              <span className="shrink-0 px-3 py-1.5 rounded-full bg-slate-100">Classrooms</span>
              <span className="shrink-0 px-3 py-1.5 rounded-full bg-slate-100">Faculty Cabins</span>
              <span className="shrink-0 px-3 py-1.5 rounded-full bg-slate-100">Rishab&apos;s Spot</span>
            </div>
          </div>
          <div className="px-4 py-2.5 bg-slate-50 border-b flex justify-between items-center">
            <span className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1"><span className="material-symbols-outlined text-[18px] text-indigo-600">layers</span>Floor:</span>
            <div className="flex gap-1 font-mono font-bold text-xs">
              {["B","G","1","2","3","4"].map(f=>(
                <button key={f} onClick={()=>selectFloor(f)} className={`px-2.5 py-1 rounded-lg border ${floor===f?"bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-200":"bg-white text-slate-600"}`}>{f}</button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto styled-scrollbar divide-y">
            <div className="h-48 bg-slate-900 relative overflow-hidden">
              <img src="https://lh3.googleusercontent.com/aida-public/AB6AXuASWNskCL1tFzRGEvxYhS-ofgKBVTZ0uHWfmE1S7uRjV0BIBlaW1LRfGocxRsHd-oDIpYf2MTg36qPtU8B4ATnFc1EY1lR29bYTqK5uTuNyJkuO7SS7Vm9gPqzY-rB86r20gaWxNk_TgjatbZRT-VCHYsukk7rQB0aXYGSrA2DClcsvZk_VJaLGbgrNYg_-obYp948kwLcgTn-IlbzwpUT5aJMIPZMrdpxsz7QTmjKkiDvDkjhDTcUr1A" alt="campus" className="w-full h-full object-cover opacity-90"/>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"/>
              <div className="absolute bottom-3 left-4 text-white"><span className="bg-red-500 text-[10px] px-2 py-0.5 rounded font-bold">Academic Wing B</span><h1 className="text-xl font-extrabold">Room 204 (Advanced Systems Lab)</h1></div>
            </div>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border"><div className="text-slate-400 font-bold text-[10px]">Capacity</div><div className="font-bold">60 Desks</div></div>
                <div className="p-2.5 rounded-xl bg-slate-50 border"><div className="text-slate-400 font-bold text-[10px]">AV & Tech</div><div className="font-bold">4K Dual Proj</div></div>
                <div className="p-2.5 rounded-xl bg-slate-50 border"><div className="text-slate-400 font-bold text-[10px]">Distance</div><div className="font-bold text-red-500">3 min walk</div></div>
              </div>
              <div className="rounded-2xl p-4 bg-slate-900 text-white text-xs">
                <div className="flex justify-between mb-3"><span className="text-emerald-400 font-bold">● Indoor Navigation Active</span><span className="bg-white/10 px-2 rounded">Gate G1 ➔ Rm 204</span></div>
                <div className="border-l-2 border-indigo-500/50 pl-3 space-y-2 ml-2">
                  <p>Enter via <b>Main Entrance (Gate G1)</b></p>
                  <p>Take <b className="text-indigo-300">Elevator B to Floor 2</b></p>
                  <p>Turn Left past <b>Faculty Cabin 201</b> → Room 204</p>
                </div>
                <button onClick={recenter} className="w-full mt-3 py-2.5 bg-indigo-600 rounded-xl font-semibold flex items-center justify-center gap-1"><span className="material-symbols-outlined text-[16px]">play_arrow</span>Start Voice-Guided Indoor Nav</button>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold uppercase text-slate-500"><span>Nearby Campus Landmarks</span></div>
                <div onClick={()=>highlight("rishab")} className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 flex justify-between cursor-pointer"><span className="font-bold text-xs">Rishab&apos;s Spot</span><span className="text-xs font-mono">120m</span></div>
                <div onClick={()=>highlight("school")} className="p-3 rounded-xl border flex justify-between cursor-pointer"><span className="font-bold text-xs">Maharishi Vidya Mandir School</span><span className="text-xs font-mono">180m</span></div>
                <div onClick={()=>highlight("library")} className="p-3 rounded-xl border flex justify-between cursor-pointer"><span className="font-bold text-xs">Central Library</span><span className="text-xs font-mono">240m</span></div>
                <div onClick={()=>highlight("consulting")} className="p-3 rounded-xl border flex justify-between cursor-pointer"><span className="font-bold text-xs">Aadya R. Consulting / IT Wing</span><span className="text-xs font-mono">310m</span></div>
              </div>
            </div>
          </div>
          <footer className="p-3 bg-slate-50 border-t flex justify-between text-xs"><span className="font-semibold">● MUIT Wi-Fi Connected</span><a href="#" className="text-indigo-600 font-semibold">Helpdesk →</a></footer>
        </div>
      </main>

      {/* Floating tools - hidden on mobile to avoid overlap, visible on md+ */}
      <div className="hidden md:flex absolute top-20 md:top-6 right-4 z-10 md:z-20 flex-col gap-2">
        <div className="bg-white/95 rounded-2xl p-1.5 flex flex-col gap-1 shadow border text-xs font-mono font-bold">
          {["4","3","2","1","G","B"].map(f=>(
            <button key={f} onClick={()=>selectFloor(f)} className={`w-8 h-8 rounded-xl ${floor===f?"bg-indigo-600 text-white":"hover:bg-slate-100 text-slate-600"}`}>{f}</button>
          ))}
        </div>
        <div className="bg-white/95 rounded-2xl p-1 flex flex-col gap-1 shadow border">
          <button onClick={()=>zoomMap(1.2)} className="p-2 hover:bg-slate-100 rounded-xl"><span className="material-symbols-outlined text-[18px]">add</span></button>
          <button onClick={()=>zoomMap(0.83)} className="p-2 hover:bg-slate-100 rounded-xl"><span className="material-symbols-outlined text-[18px]">remove</span></button>
        </div>
        <button onClick={recenter} className="p-2.5 bg-white rounded-2xl shadow border"><span className="material-symbols-outlined text-[20px] text-red-500">my_location</span></button>
      </div>
    </div>
    </>
  );
}
