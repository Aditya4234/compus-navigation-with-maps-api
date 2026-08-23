"use client";
import { useEffect, useState } from "react";
import { locationsAPI } from "@/lib/api";
import Link from "next/link";
import { MapPin, Navigation, Search, Clock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";

export default function Dashboard(){
  const {user, loading}=useAuth();
  const router=useRouter();
  const [locations,setLocations]=useState<any[]>([]);
  useEffect(()=>{ locationsAPI.list().then(r=>setLocations(r.data)).catch(()=>{});},[]);
  useEffect(()=>{ if(!loading && !user) router.push("/login"); },[user,loading]);
  if(loading) return <div className="p-8">Loading...</div>;
  if(!user) return null;
  return (
    <div className="max-w-7xl mx-auto p-4">
      <h1 className="text-2xl font-bold">Welcome, {user.name} <span className="text-sm font-normal bg-indigo-100 px-2 py-1 rounded-full">{user.role}</span></h1>
      <div className="mt-6 grid md:grid-cols-4 gap-4">
        <Link href="/map" className="bg-white p-4 rounded-xl border hover:shadow"><Search className="w-6 h-6 text-indigo-600"/><div className="font-medium mt-2">Find Location</div><div className="text-sm text-gray-500">Search campus places</div></Link>
        <Link href="/navigation" className="bg-white p-4 rounded-xl border hover:shadow"><Navigation className="w-6 h-6 text-green-600"/><div className="font-medium mt-2">Get Directions</div><div className="text-sm text-gray-500">Route & ETA</div></Link>
        <Link href="/locations" className="bg-white p-4 rounded-xl border hover:shadow"><MapPin className="w-6 h-6 text-amber-600"/><div className="font-medium mt-2">All Locations</div><div className="text-sm text-gray-500">{locations.length} places</div></Link>
        <Link href="/history" className="bg-white p-4 rounded-xl border hover:shadow"><Clock className="w-6 h-6 text-purple-600"/><div className="font-medium mt-2">History</div><div className="text-sm text-gray-500">Recent routes</div></Link>
      </div>
      <div className="mt-8 grid md:grid-cols-2 gap-6">
        <div className="bg-white p-4 rounded-xl border">
          <h3 className="font-semibold">Popular Locations</h3>
          <div className="mt-3 space-y-2">
            {locations.filter(l=>l.is_featured).slice(0,5).map(l=>(
              <Link key={l.id} href={`/locations/${l.id}`} className="flex justify-between p-2 hover:bg-gray-50 rounded"><span>{l.name}</span><span className="text-xs bg-gray-100 px-2 py-1 rounded">{l.category}</span></Link>
            ))}
            {locations.filter(l=>l.is_featured).length===0 && locations.slice(0,5).map(l=>(
              <Link key={l.id} href={`/locations/${l.id}`} className="flex justify-between p-2 hover:bg-gray-50 rounded"><span>{l.name}</span><span className="text-xs bg-gray-100 px-2 py-1 rounded">{l.category}</span></Link>
            ))}
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border">
          <h3 className="font-semibold">Nearby Facilities</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {locations.slice(0,8).map(l=>(
              <Link key={l.id} href={`/map?select=${l.id}`} className="text-sm bg-indigo-50 px-3 py-1 rounded-full hover:bg-indigo-100">{l.name}</Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
