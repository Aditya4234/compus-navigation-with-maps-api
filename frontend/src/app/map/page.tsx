"use client";
import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { locationsAPI, buildingsAPI, floorsAPI, indoorAPI, roomsAPI } from "@/lib/api";
import dynamic from "next/dynamic";
const CampusMap = dynamic(()=> import("@/components/map/CampusMap"), { ssr:false, loading: ()=> <div className="w-full h-[520px] bg-zinc-50 border border-zinc-200 rounded-3xl animate-pulse"/> });
const FloorMap = dynamic(()=> import("@/components/indoor/FloorMap"), { ssr:false, loading: ()=> <div className="w-full h-[520px] bg-zinc-50 border border-zinc-200 rounded-3xl animate-pulse"/> });
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import VerticalFloorSelector from "@/components/indoor/VerticalFloorSelector";
import { Search, MapPin, Navigation, Crosshair, Mic, Clock, Heart, GraduationCap, FlaskConical, BookOpen, Home as HomeIcon, Utensils, Car, Cross, Building2, Trophy, Shield, Sparkles, ChevronRight, Share2, Bookmark, X } from "lucide-react";
import { MUIT_CENTER } from "@/lib/campus";

type Category = { id:string; label:string; icon:any };

const categories: Category[] = [
  { id:"All", label:"All", icon: Sparkles },
  { id:"BUILDING", label:"Academic", icon: GraduationCap },
  { id:"DEPARTMENT", label:"Departments", icon: Building2 },
  { id:"LABORATORY", label:"Laboratories", icon: FlaskConical },
  { id:"LIBRARY", label:"Library", icon: BookOpen },
  { id:"HOSTEL", label:"Hostels", icon: HomeIcon },
  { id:"FOOD", label:"Food", icon: Utensils },
  { id:"PARKING", label:"Parking", icon: Car },
  { id:"MEDICAL", label:"Medical", icon: Cross },
  { id:"ADMINISTRATION", label:"Administration", icon: Shield },
  { id:"SPORTS", label:"Sports", icon: Trophy },
  { id:"OTHER", label:"Other", icon: MapPin },
];

function haversine(lat1:number, lon1:number, lat2:number, lon2:number){
  const R=6371000; const toRad=(d:number)=>d*Math.PI/180;
  const dLat=toRad(lat2-lat1); const dLon=toRad(lon2-lon1);
  const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
function formatDist(m:number){ return m<1000 ? `${Math.round(m)} m` : `${(m/1000).toFixed(1)} km`; }
function formatEta(m:number){ const min=Math.max(1,Math.round(m/80)); return `${min} min`; }

export default function MapPage(){
  const searchParams = useSearchParams();
  const {user, requireLogin}=useAuth();
  const greeting = ()=>{
    const h=new Date().getHours();
    if(h<12) return "Good Morning";
    if(h<18) return "Good Afternoon";
    return "Good Evening";
  };
  const [locations,setLocations]=useState<any[]>([]);
  const [filtered,setFiltered]=useState<any[]>([]);
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("All");
  const [selected,setSelected]=useState<any|null>(null);
  const [userLoc,setUserLoc]=useState<{lat:number,lng:number}|null>(null);
  const [locError,setLocError]=useState("");
  const [loading,setLoading]=useState(true);
  const [backendError,setBackendError]=useState<string|null>(null);
  const [favorites,setFavorites]=useState<Record<number,boolean>>({});

  // Indoor
  const [buildings,setBuildings]=useState<any[]>([]);
  const [selBuilding,setSelBuilding]=useState<number|null>(null);
  const [floors,setFloors]=useState<any[]>([]);
  const [selFloor,setSelFloor]=useState<number|null>(null);
  const [indoorNodes,setIndoorNodes]=useState<any[]>([]);
  const [indoorEdges,setIndoorEdges]=useState<any[]>([]);
  const [indoorRooms,setIndoorRooms]=useState<any[]>([]);
  const [mode,setMode]=useState<"outdoor"|"indoor">("outdoor");
  const [showVoice,setShowVoice]=useState(false);

  const loadData=async()=>{
    setLoading(true); setBackendError(null);
    try{
      const [locRes, bRes]=await Promise.all([locationsAPI.list(), buildingsAPI.list().catch(()=>({data:[]}))]);
      setLocations(locRes.data||[]); setFiltered(locRes.data||[]);
      setBuildings(bRes.data||[]);
      try{
        const fav=JSON.parse(localStorage.getItem("campusnav_fav")||"{}");
        setFavorites(fav);
      }catch{}
    }catch(e:any){
      setBackendError(e?.friendly || "CampusNav backend is currently unavailable. Please start the FastAPI server at http://localhost:8000");
    }finally{ setLoading(false); }
  };
  useEffect(()=>{ loadData(); },[]);

  // Filter
  useEffect(()=>{
    let res=[...locations];
    if(query){
      const q=query.toLowerCase();
      res=res.filter(l=> l.name.toLowerCase().includes(q) || (l.description&&l.description.toLowerCase().includes(q)) || l.category.toLowerCase().includes(q));
    }
    if(category!=="All") res=res.filter(l=> l.category===category || (category==="BUILDING" && l.category==="BUILDING"));
    setFiltered(res);
  },[query,category,locations]);

  const handleSelect=(loc:any)=>{
    setSelected(loc);
    if(loc?.building_id){ setSelBuilding(loc.building_id); setMode("indoor"); }
  };

  // Auto-select location from URL param ?location=ID
  useEffect(()=>{
    const locId = searchParams.get("location");
    if(locId && locations.length > 0){
      const loc = locations.find((l:any)=> String(l.id) === locId);
      if(loc) handleSelect(loc);
    }
  },[searchParams, locations]);

  const toggleFav=(id:number)=>{
    const next={...favorites, [id]: !favorites[id]};
    if(!next[id]) delete (next as any)[id];
    setFavorites(next);
    localStorage.setItem("campusnav_fav", JSON.stringify(next));
  };
  const useMyLocation=()=>{
    if(!navigator.geolocation){ setLocError("Geolocation not supported"); return; }
    navigator.geolocation.getCurrentPosition(pos=>{
      setUserLoc({lat:pos.coords.latitude,lng:pos.coords.longitude});
      setLocError("");
    }, ()=> setLocError("Location access denied. Enable permission or pick manually."));
  };

  useEffect(()=>{
    if(!selBuilding){ setFloors([]); setSelFloor(null); return; }
    floorsAPI.list(selBuilding).then(r=>{ setFloors(r.data||[]); if(r.data?.length) setSelFloor(r.data[0].id); }).catch(()=>{});
    roomsAPI.list({building_id: selBuilding}).then(r=>setIndoorRooms(r.data||[])).catch(()=>{});
  },[selBuilding]);
  useEffect(()=>{
    if(!selFloor) { setIndoorNodes([]); setIndoorEdges([]); return;}
    indoorAPI.graph({floor_id: selFloor}).then(r=>{ setIndoorNodes(r.data.nodes||[]); setIndoorEdges(r.data.edges||[]); }).catch(()=>{});
  },[selFloor]);

  const recent = useMemo(()=>{
    const base = userLoc || MUIT_CENTER;
    return [...filtered].sort((a,b)=> haversine(base.lat,base.lng,a.latitude,a.longitude)-haversine(base.lat,base.lng,b.latitude,b.longitude)).slice(0,5).map(l=>{
      const d=haversine(base.lat,base.lng,l.latitude,l.longitude);
      return {...l, _dist:formatDist(d), _eta:formatEta(d), _building: buildings.find((b:any)=>b.id===l.building_id)?.name?.replace(" Block"," Block") || (l.building_id?`Block ${String.fromCharCode(64+l.building_id)}`:"MUIT Campus"), _floor: l.floor || (l.building_id? `Floor ${floors.find((f:any)=>f.building_id===l.building_id)?.floor_name || "G"}`: "Outdoor") };
    });
  },[filtered, userLoc, buildings, floors]);

  const selectedDist = selected ? formatDist(haversine((userLoc||MUIT_CENTER).lat,(userLoc||MUIT_CENTER).lng, selected.latitude, selected.longitude)) : "";
  const selectedEta = selected ? formatEta(haversine((userLoc||MUIT_CENTER).lat,(userLoc||MUIT_CENTER).lng, selected.latitude, selected.longitude)) : "";

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#fafaf9]">
      {/* Top filter bar - premium */}
      <div className="sticky top-[68px] z-30 bg-white/80 backdrop-blur-xl border-b border-zinc-200/60">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <button onClick={()=>setMode("outdoor")} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${mode==="outdoor"?"bg-zinc-900 text-white shadow":"bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}>Outdoor</button>
            <button onClick={()=>setMode("indoor")} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${mode==="indoor"?"bg-indigo-600 text-white shadow-md shadow-indigo-600/20":"bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}>Indoor</button>
          </div>
          <div className="h-6 w-px bg-zinc-200 hidden sm:block"/>
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
            <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-full p-1">
              <span className="text-xs font-medium text-zinc-600 px-2 hidden sm:inline">Building</span>
              <select value={selBuilding||""} onChange={e=>{ const v=e.target.value?Number(e.target.value):null; setSelBuilding(v); if(v) setMode("indoor"); }} className="bg-white border border-zinc-200 rounded-full px-3 py-1 text-sm font-medium focus:outline-none">
                <option value="">All Buildings</option>
                {buildings.map((b:any)=><option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-full p-1">
              <span className="text-xs font-medium text-zinc-600 px-2 hidden sm:inline">Floor</span>
              <select value={selFloor||""} onChange={e=>setSelFloor(Number(e.target.value))} disabled={!selBuilding} className="bg-white border border-zinc-200 rounded-full px-3 py-1 text-sm font-medium focus:outline-none disabled:opacity-50">
                <option value="">Select floor</option>
                {floors.map((f:any)=><option key={f.id} value={f.id}>{f.floor_name}</option>)}
              </select>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-full p-1">
              <span className="text-xs font-medium text-zinc-600 px-2">Category</span>
              <select value={category} onChange={e=>setCategory(e.target.value)} className="bg-white border border-zinc-200 rounded-full px-3 py-1 text-sm">
                <option value="All">All</option>
                {categories.slice(1).map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <button onClick={()=> requireLogin(()=>{})} className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 px-3 py-1.5 rounded-full hover:bg-zinc-50">
              <Search className="w-4 h-4"/> Search this area
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4 lg:py-6">
        <div className="grid lg:grid-cols-[360px_1fr_380px] gap-4 lg:gap-6">
          {/* LEFT - Campus Explorer */}
          <div className="bg-white border border-zinc-200 rounded-3xl shadow-sm overflow-hidden flex flex-col max-h-[calc(100vh-140px)] lg:sticky lg:top-[124px]">
            <div className="p-6 pb-4">
              <h2 className="text-[22px] font-bold tracking-tight text-zinc-900 leading-tight">{greeting()}, {user?.name?.split(" ")[0] || "Aditya"} 👋</h2>
              <p className="text-sm text-zinc-600 mt-1">Explore MUIT campus, find locations and get directions.</p>
              <div className="relative mt-4">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"/>
                <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search buildings, rooms, labs..." className="w-full pl-10 pr-10 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 focus:bg-white placeholder:text-zinc-500"/>
                <button onClick={()=>setShowVoice(!showVoice)} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-zinc-200 flex items-center justify-center hover:bg-zinc-50 shadow-sm" aria-label="Voice search">
                  <Mic className={`w-4 h-4 ${showVoice?"text-indigo-600":"text-zinc-600"}`}/>
                </button>
              </div>
              {showVoice && <div className="mt-2 text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl p-3">Voice search is listening… (MVP mock)</div>}

              <div className="mt-4 grid grid-cols-3 gap-2">
                <button onClick={useMyLocation} className="flex flex-col items-center gap-1.5 bg-zinc-900 text-white rounded-2xl py-3 text-xs font-medium hover:bg-zinc-800 transition-colors">
                  <Crosshair className="w-5 h-5"/> My Location
                </button>
                <Link href="/navigation" className="flex flex-col items-center gap-1.5 bg-white border border-zinc-200 rounded-2xl py-3 text-xs font-medium hover:bg-zinc-50">
                  <Navigation className="w-5 h-5 text-indigo-600"/> Directions
                </Link>
                <button onClick={()=>{ if(!userLoc) useMyLocation(); setCategory("FOOD"); }} className="flex flex-col items-center gap-1.5 bg-white border border-zinc-200 rounded-2xl py-3 text-xs font-medium hover:bg-zinc-50">
                  <MapPin className="w-5 h-5 text-emerald-600"/> Nearby
                </button>
              </div>
              {locError && <div className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded-xl">{locError}</div>}
            </div>

            <div className="px-3 pb-2">
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none px-3 pb-2">
                {categories.map(c=>{
                  const active=category===c.id;
                  return <button key={c.id} onClick={()=>setCategory(c.id)} className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${active?"bg-zinc-900 text-white border-zinc-900 shadow":"bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50"}`}>
                    <c.icon className="w-3.5 h-3.5"/>{c.label}
                  </button>
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-2">
              {backendError ? (
                <div className="m-3 bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
                  <div className="text-sm font-semibold text-red-800">Backend Offline</div>
                  <div className="text-xs text-red-700 mt-1">{backendError}</div>
                  <button onClick={loadData} className="mt-3 text-xs font-medium bg-white border border-red-200 px-4 py-1.5 rounded-full">Retry</button>
                </div>
              ) : loading ? (
                <div className="space-y-2 p-3">
                  {[1,2,3].map(i=><div key={i} className="h-20 bg-zinc-50 border border-zinc-200 rounded-2xl animate-pulse"/>)}
                </div>
              ) : (
                recent.map(loc=>(
                  <button key={loc.id} onClick={()=>handleSelect(loc)} className={`w-full text-left p-3 rounded-2xl border flex gap-3 transition-all ${selected?.id===loc.id?"bg-indigo-50 border-indigo-200 shadow-sm":"bg-white border-zinc-200 hover:border-zinc-300 hover:shadow-sm"}`}>
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${selected?.id===loc.id?"bg-indigo-600 text-white":"bg-zinc-50 border border-zinc-200 text-zinc-600"}`}>
                      {categories.find(c=>c.id===loc.category)?.icon ? (()=>{ const I=categories.find(c=>c.id===loc.category)!.icon; return <I className="w-5 h-5"/>})() : <MapPin className="w-5 h-5"/>}
                    </span>
                    <span className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-zinc-900 truncate flex items-center gap-1">{loc.name} {favorites[loc.id] && <Heart className="w-3 h-3 fill-red-500 text-red-500"/>}</div>
                      <div className="text-xs text-zinc-600 truncate">{loc._building} • {loc._floor}</div>
                      <div className="text-xs text-zinc-500 mt-0.5 flex items-center gap-2"><span>{loc._dist}</span><span>•</span><span>{loc._eta} walk</span></div>
                    </span>
                    <span className="flex flex-col items-center gap-1 shrink-0">
                      <span onClick={(e)=>{e.stopPropagation(); toggleFav(loc.id);}} className={`w-7 h-7 rounded-full border flex items-center justify-center ${favorites[loc.id]?"bg-red-50 border-red-200 text-red-600":"bg-white border-zinc-200 text-zinc-400 hover:text-zinc-600"}`}><Heart className={`w-3.5 h-3.5 ${favorites[loc.id]?"fill-red-500":""}`}/></span>
                      <ChevronRight className="w-4 h-4 text-zinc-400"/>
                    </span>
                  </button>
                ))
              )}
              {!loading && !backendError && filtered.length===0 && <div className="text-sm text-zinc-600 text-center py-8 border border-dashed rounded-2xl">No campus location found.</div>}
            </div>
          </div>

          {/* CENTER - Map */}
          <div className="lg:col-span-1 flex flex-col gap-4 min-h-[520px]">
            <div className="bg-white border border-zinc-200 rounded-3xl shadow-sm overflow-hidden flex flex-col flex-1">
              {mode==="outdoor" ? (
                <>
                  <CampusMap locations={filtered} selectedId={selected?.id} onSelect={handleSelect} userLocation={userLoc} heightClass="h-[560px] lg:h-[680px]" />
                  <div className="px-4 py-2 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-600">
                    <span>Outdoor • Google Maps • Roads & entrances</span>
                    <span className="hidden sm:inline">Drag • Zoom • Search this area</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="relative">
                    <FloorMap floor={floors.find((f:any)=>f.id===selFloor) || null} rooms={indoorRooms} nodes={indoorNodes} edges={indoorEdges} heightClass="h-[560px] lg:h-[680px]" />
                    {floors.length>0 && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex">
                        <VerticalFloorSelector floors={floors} selectedId={selFloor} onSelect={setSelFloor} />
                      </div>
                    )}
                  </div>
                  <div className="px-4 py-2 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-600">
                    <span>Indoor • {buildings.find((b:any)=>b.id===selBuilding)?.name || "Select building"} • {floors.find((f:any)=>f.id===selFloor)?.floor_name || "Floor"}</span>
                    <span>Rooms • Corridors • Elevators • G/1/2/3 selector →</span>
                  </div>
                </>
              )}
            </div>
            {/* Map controls hint - premium */}
            <div className="hidden lg:flex items-center justify-between text-xs text-zinc-500 px-1">
              <span>Tip: Select a building → Floor → Indoor map</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 bg-emerald-500 rounded-full"/> Live • MUIT Lucknow</span>
            </div>
          </div>

          {/* RIGHT - Details */}
          <div className="bg-white border border-zinc-200 rounded-3xl shadow-sm overflow-hidden flex flex-col max-h-[calc(100vh-140px)] lg:sticky lg:top-[124px]">
            {!selected ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 rounded-3xl bg-zinc-50 border border-zinc-200 flex items-center justify-center"><MapPin className="w-8 h-8 text-zinc-400"/></div>
                <div className="mt-4 font-semibold text-zinc-900">Select a location</div>
                <div className="text-sm text-zinc-600 mt-1 max-w-xs">Choose any building, lab or room from the explorer or map to see details, floor plans and get directions.</div>
                <Link href="/navigation" className="mt-4 inline-flex items-center gap-2 bg-zinc-900 text-white px-4 py-2 rounded-full text-sm font-medium">Start Navigation <Navigation className="w-4 h-4"/></Link>
              </div>
            ) : (
              <div className="flex flex-col h-full">
                <div className="relative h-40 bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 flex items-end p-4">
                  <button onClick={()=>setSelected(null)} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white hover:bg-white/30"><X className="w-4 h-4"/></button>
                  <div className="text-white">
                    <div className="text-xs font-medium opacity-80">{selected.category} • {buildings.find((b:any)=>b.id===selected.building_id)?.code || "MUIT"}</div>
                    <div className="text-xl font-bold leading-tight">{selected.name}</div>
                    <div className="text-sm opacity-90 flex items-center gap-1.5 mt-1"><MapPin className="w-3.5 h-3.5"/>{buildings.find((b:any)=>b.id===selected.building_id)?.name || "MUIT Campus"} • {selected.floor || floors.find((f:any)=>f.id===selFloor)?.floor_name || "Outdoor"} • {selectedDist} • {selectedEta}</div>
                  </div>
                </div>
                <div className="p-4 flex-1 overflow-y-auto space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <Link href={`/navigation?to=${selected.id}`} className="flex flex-col items-center gap-1 bg-zinc-900 text-white rounded-2xl py-3 text-xs font-semibold hover:bg-zinc-800"><Navigation className="w-5 h-5"/>Directions</Link>
                    <button onClick={()=>toggleFav(selected.id)} className={`flex flex-col items-center gap-1 rounded-2xl py-3 text-xs font-semibold border ${favorites[selected.id]?"bg-red-50 border-red-200 text-red-700":"bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50"}`}><Bookmark className={`w-5 h-5 ${favorites[selected.id]?"fill-red-600":""}`}/>{favorites[selected.id]?"Saved":"Save"}</button>
                    <button onClick={()=>{ if(navigator.share) navigator.share({title:selected.name, text:selected.description}); else navigator.clipboard.writeText(window.location.href); }} className="flex flex-col items-center gap-1 bg-white border border-zinc-200 rounded-2xl py-3 text-xs font-semibold hover:bg-zinc-50"><Share2 className="w-5 h-5"/>Share</button>
                  </div>

                  <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4">
                    <div className="text-xs font-semibold text-zinc-700 uppercase tracking-wide">About</div>
                    <div className="text-sm text-zinc-700 leading-6 mt-2">{selected.description || "No description available. This location is part of MUIT Lucknow smart campus."}</div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <span className="bg-white border border-zinc-200 rounded-xl px-3 py-2"><span className="text-zinc-500">Building</span><br/><span className="font-semibold">{buildings.find((b:any)=>b.id===selected.building_id)?.name || "—"}</span></span>
                      <span className="bg-white border border-zinc-200 rounded-xl px-3 py-2"><span className="text-zinc-500">Floor</span><br/><span className="font-semibold">{selected.floor || "Outdoor"}</span></span>
                    </div>
                    <div className="text-xs text-zinc-500 mt-3 font-mono">{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)} • MUIT Lucknow, Sitapur Road</div>
                  </div>

                  {/* Facilities mock */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                    <div className="text-xs font-semibold text-zinc-700 uppercase tracking-wide">Facilities</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {["Wi-Fi","AC","Projector","Computers"].map(f=> <span key={f} className="text-xs bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-full">{f}</span>)}
                    </div>
                  </div>

                  {/* Route timeline premium */}
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                    <div className="text-xs font-semibold text-zinc-700 uppercase tracking-wide flex items-center gap-2"><Clock className="w-4 h-4"/> Route Preview</div>
                    <div className="mt-3 relative pl-6 border-l-2 border-zinc-100 space-y-3">
                      {["Your Location","Main Gate","Block B Entrance","Elevator","Floor 2","Corridor B", selected.name].map((step,i)=>(
                        <div key={i} className="relative">
                          <span className={`absolute -left-[26px] w-3 h-3 rounded-full border-2 ${i===0?"bg-white border-zinc-900": i===6?"bg-indigo-600 border-indigo-600":"bg-white border-zinc-300"}`}/>
                          <div className={`text-sm ${i===6?"font-semibold text-indigo-700":"text-zinc-700"}`}>{step}</div>
                          {i<6 && <div className="text-xs text-zinc-500">{i===0?"0 m": `${(i+1)*120} m • ${i+1} min`}</div>}
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs">
                      <span className="bg-zinc-900 text-white px-2.5 py-1 rounded-full">850 m</span>
                      <span className="bg-zinc-100 border px-2.5 py-1 rounded-full">10 min</span>
                      <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-full">1 floor change</span>
                    </div>
                    <Link href={`/navigation?to=${selected.id}`} className="mt-3 w-full inline-flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-full text-sm font-semibold hover:bg-indigo-700">Start Navigation <ChevronRight className="w-4 h-4"/></Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile bottom sheet for selected */}
        {selected && (
          <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 rounded-t-3xl shadow-2xl p-4 pb-6">
            <div className="w-10 h-1 bg-zinc-200 rounded-full mx-auto mb-3"/>
            <div className="flex gap-3">
              <span className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center"><MapPin className="w-5 h-5"/></span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{selected.name}</div>
                <div className="text-xs text-zinc-600 truncate">{selected.category} • {selectedDist} • {selectedEta}</div>
              </div>
              <button onClick={()=>setSelected(null)} className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center"><X className="w-4 h-4"/></button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href={`/navigation?to=${selected.id}`} className="bg-zinc-900 text-white py-2.5 rounded-full text-sm font-semibold text-center">Directions</Link>
              <Link href={`/locations/${selected.id}`} className="bg-white border border-zinc-200 py-2.5 rounded-full text-sm font-medium text-center">Details</Link>
            </div>
          </div>
        )}
      </div>

      {/* Floating AI */}
      <Link href="/ai" className="fixed bottom-6 right-6 lg:bottom-8 lg:right-8 bg-zinc-900 text-white px-5 py-3 rounded-full shadow-xl shadow-zinc-900/20 flex items-center gap-2 text-sm font-medium hover:bg-zinc-800">
        <Sparkles className="w-4 h-4"/> Ask Campus AI
      </Link>
    </div>
  )
}
