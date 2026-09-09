"use client";
import { useEffect, useState } from "react";
import { adminAPI, locationsAPI, buildingsAPI, departmentsAPI } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import CampusMap from "@/components/map/CampusMap";
import { MUIT_CENTER } from "@/lib/campus";
import { Card, Skeleton, EmptyState } from "@/components/ui";
import { Users, Building2, MapPin, Route, BarChart3, Trash2 } from "lucide-react";

export default function AdminPage(){
  const {user}=useAuth();
  const [stats,setStats]=useState<any>(null);
  const [analytics,setAnalytics]=useState<any>(null);
  const [activeTab,setActiveTab]=useState<"overview"|"locations"|"buildings"|"departments">("overview");
  const [locations,setLocations]=useState<any[]>([]);
  const [buildings,setBuildings]=useState<any[]>([]);
  const [departments,setDepartments]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [form,setForm]=useState<any>({name:"",category:"BUILDING",description:"",latitude:MUIT_CENTER.lat, longitude:MUIT_CENTER.lng,is_active:true});
  const [mapClick,setMapClick]=useState<{lat:number,lng:number}|null>(null);

  const load=async()=>{
    setLoading(true);
    try{
      const [s,a,l,b,d] = await Promise.all([
        adminAPI.stats().catch(()=>({data:null})),
        adminAPI.analytics().catch(()=>({data:null})),
        locationsAPI.list({limit:100}).catch(()=>({data:[]})),
        buildingsAPI.list().catch(()=>({data:[]})),
        departmentsAPI.list().catch(()=>({data:[]})),
      ]);
      if(s.data) setStats(s.data);
      if(a.data) setAnalytics(a.data);
      setLocations(l.data||[]); setBuildings(b.data||[]); setDepartments(d.data||[]);
    } finally { setLoading(false); }
  };
  useEffect(()=>{ if(user?.role==="ADMIN") load();},[user]);

  if(!user) return <div className="max-w-7xl mx-auto p-6"><Card className="p-10 text-center text-sm">Please login as admin.</Card></div>;
  if(user.role!=="ADMIN") return <div className="max-w-7xl mx-auto p-6"><Card className="p-10 text-center text-sm text-red-600">Admin access required.</Card></div>;

  const createLocation=async(e:any)=>{
    e.preventDefault();
    try{
      const payload={...form, latitude: Number(form.latitude), longitude: Number(form.longitude)};
      if(payload.latitude < -90 || payload.latitude > 90 || payload.longitude < -180 || payload.longitude > 180){ alert("Invalid coordinates"); return; }
      await locationsAPI.create(payload);
      setForm({name:"",category:"BUILDING",description:"",latitude:MUIT_CENTER.lat, longitude:MUIT_CENTER.lng,is_active:true});
      load();
    }catch(e:any){ alert(e.response?.data?.detail || "Failed to create"); }
  };
  const deleteLocation=async(id:number)=>{ if(!confirm("Delete location?")) return; await locationsAPI.delete(id); load(); };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-zinc-600">MUIT Lucknow campus management overview</p>
        </div>
        <div className="flex gap-1.5 bg-zinc-100 p-1 rounded-full">
          {["overview","locations","buildings","departments"].map(t=>(
            <button key={t} onClick={()=>setActiveTab(t as any)} className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${activeTab===t?"bg-zinc-900 text-white shadow":"text-zinc-600 hover:text-zinc-900"}`}>{t}</button>
          ))}
        </div>
      </div>

      {activeTab==="overview" && (
        <div className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {loading ? [1,2,3,4].map(i=><Skeleton key={i} className="h-24 w-full rounded-2xl"/> ) : (
              <>
                <Card className="p-4 flex gap-3"><span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Users className="w-5 h-5"/></span><div><div className="text-xs text-zinc-600">Total Users</div><div className="text-2xl font-bold">{stats?.users ?? "-"}</div></div></Card>
                <Card className="p-4 flex gap-3"><span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><Building2 className="w-5 h-5"/></span><div><div className="text-xs text-zinc-600">Buildings</div><div className="text-2xl font-bold">{stats?.buildings ?? "-"}</div></div></Card>
                <Card className="p-4 flex gap-3"><span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center"><MapPin className="w-5 h-5"/></span><div><div className="text-xs text-zinc-600">Locations</div><div className="text-2xl font-bold">{stats?.locations ?? "-"}</div></div></Card>
                <Card className="p-4 flex gap-3"><span className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center"><Route className="w-5 h-5"/></span><div><div className="text-xs text-zinc-600">Navigations</div><div className="text-2xl font-bold">{stats?.navigation_history ?? "-"}</div></div></Card>
              </>
            )}
          </div>
          <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-4">
            <Card className="p-5">
              <div className="font-semibold flex gap-2 items-center"><BarChart3 className="w-4 h-4"/> Popular Destinations</div>
              {analytics?.popular_destinations?.length ? (
                <div className="mt-4 space-y-2">
                  {analytics.popular_destinations.map((p:any)=>(
                    <div key={p.name} className="flex justify-between items-center p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-sm"><span className="font-medium truncate">{p.name||"Unknown"}</span><span className="text-xs bg-white px-2 py-1 rounded-full border">{p.count} trips</span></div>
                  ))}
                </div>
              ) : <div className="mt-4 text-sm text-zinc-600 bg-zinc-50 border border-dashed rounded-xl p-6 text-center">No analytics data available.</div>}
            </Card>
            <Card className="p-5">
              <div className="font-semibold">Recent Navigation</div>
              {analytics?.recent_navigations?.length ? (
                <div className="mt-4 space-y-2 max-h-[240px] overflow-auto">
                  {analytics.recent_navigations.slice(0,5).map((r:any)=>(
                    <div key={r.id} className="text-sm p-2.5 rounded-xl border border-zinc-200"><div className="font-medium truncate">{r.origin_name||"Origin"} → {r.destination_name||"Destination"}</div><div className="text-xs text-zinc-600">{r.travel_mode} • {new Date(r.created_at).toLocaleString()}</div></div>
                  ))}
                </div>
              ) : <div className="mt-4 text-sm text-zinc-600 bg-zinc-50 border border-dashed rounded-xl p-6 text-center">No recent trips.</div>}
            </Card>
          </div>
        </div>
      )}

      {activeTab==="locations" && (
        <div className="mt-6 grid lg:grid-cols-[380px_1fr] gap-4">
          <Card className="p-4 h-fit">
            <h3 className="font-semibold text-sm">Add Location — pick on map</h3>
            <p className="text-xs text-zinc-600">Click map to set latitude/longitude automatically.</p>
            <form onSubmit={createLocation} className="mt-4 space-y-3">
              <input placeholder="Location Name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" required/>
              <label htmlFor="admin-cat" className="sr-only">Category</label>
              <select id="admin-cat" aria-label="Location category" value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm text-zinc-900">
                <option>BUILDING</option><option>DEPARTMENT</option><option>LABORATORY</option><option>LIBRARY</option><option>HOSTEL</option><option>FOOD</option><option>PARKING</option><option>MEDICAL</option><option>SPORTS</option><option>ADMINISTRATION</option><option>EXAMINATION</option><option>OTHER</option>
              </select>
              <textarea placeholder="Description" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm min-h-20"/>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="any" value={form.latitude} onChange={e=>setForm({...form,latitude:e.target.value})} className="bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm" required/>
                <input type="number" step="any" value={form.longitude} onChange={e=>setForm({...form,longitude:e.target.value})} className="bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm" required/>
              </div>
              {mapClick && <div className="text-xs text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-xl p-2">Selected: {mapClick.lat.toFixed(5)}, {mapClick.lng.toFixed(5)}</div>}
              <button type="submit" className="w-full bg-indigo-600 text-white py-2.5 rounded-full text-sm font-semibold hover:bg-indigo-700">Add Location</button>
            </form>
            <div className="mt-4 max-h-[280px] overflow-auto space-y-2">
              {locations.map(l=>(
                <div key={l.id} className="flex justify-between items-center p-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm">
                  <span className="truncate"><span className="font-medium">{l.name}</span> <span className="text-xs text-zinc-600">{l.category}</span></span>
                  <button onClick={()=>deleteLocation(l.id)} className="p-1.5 hover:bg-white rounded-lg text-red-600"><Trash2 className="w-4 h-4"/></button>
                </div>
              ))}
              {locations.length===0 && <div className="text-xs text-zinc-600 text-center py-4">No locations yet.</div>}
            </div>
          </Card>
          <Card className="p-2">
            <div className="text-xs font-medium text-zinc-600 px-2 py-1">Click map to pick coordinates</div>
            <CampusMap locations={locations} center={MUIT_CENTER} onMapClick={(lat,lng)=>{ setMapClick({lat,lng}); setForm((f:any)=>({...f, latitude:lat, longitude:lng})); }} heightClass="h-[560px]" />
          </Card>
        </div>
      )}

      {activeTab==="buildings" && (
        <Card className="mt-6 p-4">
          <h3 className="font-semibold">Buildings ({buildings.length})</h3>
          <div className="mt-3 grid sm:grid-cols-2 gap-2">
            {buildings.map((b:any)=>(
              <div key={b.id} className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 flex justify-between text-sm"><span className="font-medium">{b.name} <span className="text-xs text-zinc-600">({b.code})</span></span><span className="text-xs font-mono text-zinc-600">{b.latitude.toFixed(4)},{b.longitude.toFixed(4)}</span></div>
            ))}
          </div>
        </Card>
      )}
      {activeTab==="departments" && (
        <Card className="mt-6 p-4">
          <h3 className="font-semibold">Departments ({departments.length})</h3>
          <div className="mt-3 space-y-2">
            {departments.map((d:any)=>(
              <div key={d.id} className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 text-sm"><span className="font-medium">{d.name}</span> <span className="text-xs text-zinc-600">({d.code})</span> — <span className="text-zinc-600">{d.email||"no email"}</span></div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
