"use client";
import { useEffect, useState } from "react";
import { adminAPI, locationsAPI, buildingsAPI, departmentsAPI } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import CampusMap from "@/components/map/CampusMap";

export default function AdminPage(){
  const {user}=useAuth();
  const [stats,setStats]=useState<any>(null);
  const [activeTab,setActiveTab]=useState<"overview"|"locations"|"buildings"|"departments">("overview");
  const [locations,setLocations]=useState<any[]>([]);
  const [buildings,setBuildings]=useState<any[]>([]);
  const [departments,setDepartments]=useState<any[]>([]);
  const [form,setForm]=useState<any>({name:"",category:"BUILDING",description:"",latitude:28.614,longitude:77.209,is_active:true});
  const [mapClick,setMapClick]=useState<{lat:number,lng:number}|null>(null);

  const load=()=>{
    adminAPI.stats().then(r=>setStats(r.data)).catch(()=>{});
    locationsAPI.list({limit:100}).then(r=>setLocations(r.data)).catch(()=>{});
    buildingsAPI.list().then(r=>setBuildings(r.data)).catch(()=>{});
    departmentsAPI.list().then(r=>setDepartments(r.data)).catch(()=>{});
  };
  useEffect(()=>{ if(user?.role==="ADMIN") load();},[user]);

  if(!user) return <div className="p-8">Please login</div>;
  if(user.role!=="ADMIN") return <div className="p-8 text-red-600">Admin access required</div>;

  const createLocation=async(e:any)=>{
    e.preventDefault();
    try{
      const payload={...form, latitude: Number(form.latitude), longitude: Number(form.longitude)};
      await locationsAPI.create(payload);
      setForm({name:"",category:"BUILDING",description:"",latitude:28.614,longitude:77.209,is_active:true});
      load();
    }catch(e:any){ alert(e.response?.data?.detail || "Failed");}
  };
  const deleteLocation=async(id:number)=>{ if(!confirm("Delete?")) return; await locationsAPI.delete(id); load(); };

  return (
    <div className="max-w-7xl mx-auto p-4">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      <div className="mt-4 flex gap-2">
        {["overview","locations","buildings","departments"].map(t=>(
          <button key={t} onClick={()=>setActiveTab(t as any)} className={`px-3 py-1.5 rounded-lg text-sm capitalize border ${activeTab===t?"bg-indigo-600 text-white":"bg-white"}`}>{t}</button>
        ))}
      </div>

      {activeTab==="overview" && stats && (
        <div className="mt-6 grid md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border"><div className="text-sm text-gray-500">Users</div><div className="text-2xl font-bold">{stats.users}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-sm text-gray-500">Buildings</div><div className="text-2xl font-bold">{stats.buildings}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-sm text-gray-500">Locations</div><div className="text-2xl font-bold">{stats.locations}</div></div>
          <div className="bg-white p-4 rounded-xl border"><div className="text-sm text-gray-500">Navigations</div><div className="text-2xl font-bold">{stats.navigation_history}</div></div>
        </div>
      )}

      {activeTab==="locations" && (
        <div className="mt-6 grid lg:grid-cols-2 gap-6">
          <div className="bg-white p-4 rounded-xl border">
            <h3 className="font-semibold">Add Location (click map to set coordinates)</h3>
            <form onSubmit={createLocation} className="mt-3 space-y-3">
              <input placeholder="Location Name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="w-full border rounded-lg px-3 py-2 text-sm" required/>
              <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="w-full border rounded-lg px-3 py-2 text-sm">
                <option>BUILDING</option><option>DEPARTMENT</option><option>LABORATORY</option><option>LIBRARY</option><option>HOSTEL</option><option>FOOD</option><option>PARKING</option><option>MEDICAL</option><option>SPORTS</option><option>ADMINISTRATION</option><option>EXAMINATION</option><option>OTHER</option>
              </select>
              <textarea placeholder="Description" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="w-full border rounded-lg px-3 py-2 text-sm"/>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="any" placeholder="Latitude" value={form.latitude} onChange={e=>setForm({...form,latitude:e.target.value})} className="border rounded-lg px-3 py-2 text-sm" required/>
                <input type="number" step="any" placeholder="Longitude" value={form.longitude} onChange={e=>setForm({...form,longitude:e.target.value})} className="border rounded-lg px-3 py-2 text-sm" required/>
              </div>
              {mapClick && <div className="text-xs text-indigo-600">Map clicked: {mapClick.lat.toFixed(5)}, {mapClick.lng.toFixed(5)} — auto-filled</div>}
              <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-lg text-sm">Add Location</button>
            </form>
            <div className="mt-4 max-h-[300px] overflow-y-auto space-y-2">
              {locations.map(l=>(
                <div key={l.id} className="flex justify-between items-center p-2 border rounded text-sm">
                  <span>{l.name} <span className="text-xs text-gray-400">{l.category}</span></span>
                  <button onClick={()=>deleteLocation(l.id)} className="text-xs text-red-600">Delete</button>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white p-2 rounded-xl border">
            <div className="text-xs text-gray-500 mb-2">Click map to pick coordinates for new location</div>
            <CampusMap locations={locations} onMapClick={(lat,lng)=>{ setMapClick({lat,lng}); setForm((f:any)=>({...f, latitude:lat, longitude:lng})); }} />
          </div>
        </div>
      )}

      {activeTab==="buildings" && (
        <div className="mt-6 bg-white p-4 rounded-xl border">
          <h3 className="font-semibold">Buildings ({buildings.length})</h3>
          <div className="mt-3 space-y-2">
            {buildings.map((b:any)=>(
              <div key={b.id} className="p-2 border rounded flex justify-between text-sm"><span>{b.name} ({b.code}) — {b.floors} floors</span><span className="text-xs text-gray-400">{b.latitude.toFixed(3)},{b.longitude.toFixed(3)}</span></div>
            ))}
          </div>
        </div>
      )}
      {activeTab==="departments" && (
        <div className="mt-6 bg-white p-4 rounded-xl border">
          <h3 className="font-semibold">Departments ({departments.length})</h3>
          <div className="mt-3 space-y-2">
            {departments.map((d:any)=>(
              <div key={d.id} className="p-2 border rounded text-sm">{d.name} ({d.code}) — {d.email}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
