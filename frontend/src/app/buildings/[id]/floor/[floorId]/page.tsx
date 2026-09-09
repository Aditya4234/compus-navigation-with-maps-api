"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { floorsAPI, indoorAPI, roomsAPI } from "@/lib/api";
import dynamic from "next/dynamic";
const FloorMap = dynamic(()=>import("@/components/indoor/FloorMap"), {ssr:false});
import VerticalFloorSelector from "@/components/indoor/VerticalFloorSelector";
import Link from "next/link";

export default function FloorPage(){
  const params=useParams(); const floorId=Number((params as any).floorId);
  const buildingId=Number((params as any).id);
  const [floor,setFloor]=useState<any>(null);
  const [floors,setFloors]=useState<any[]>([]);
  const [rooms,setRooms]=useState<any[]>([]);
  const [nodes,setNodes]=useState<any[]>([]);
  const [edges,setEdges]=useState<any[]>([]);
  useEffect(()=>{
    floorsAPI.get(floorId).then(r=>setFloor(r.data)).catch(()=>{});
    if(buildingId) floorsAPI.list(buildingId).then(r=>setFloors(r.data||[])).catch(()=>{});
    roomsAPI.list({building_id: buildingId}).then(r=>setRooms(r.data||[])).catch(()=>{});
    indoorAPI.graph({floor_id: floorId}).then(r=>{ setNodes(r.data.nodes||[]); setEdges(r.data.edges||[]); }).catch(()=>{});
  },[floorId, buildingId]);
  if(!floor) return <div className="max-w-[1600px] mx-auto p-6">Loading floor…</div>;
  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
      <Link href={`/buildings/${buildingId}`} className="text-sm text-indigo-600 hover:underline">← Back to Building</Link>
      <h1 className="text-2xl font-bold mt-2">{floor.floor_name} — Floor {floor.floor_number}</h1>
      <p className="text-sm text-zinc-600">Indoor map • {floor.width}×{floor.height} • Rooms, corridors, elevators</p>
      <div className="mt-4 relative">
        <FloorMap floor={floor} rooms={rooms.filter((r:any)=> r.floor_id===floor.id)} nodes={nodes} edges={edges} heightClass="h-[640px]" />
        {floors.length>0 && <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex"><VerticalFloorSelector floors={floors} selectedId={floorId} onSelect={(id)=> window.location.href=`/buildings/${buildingId}/floor/${id}`} /></div>}
      </div>
    </div>
  )
}
