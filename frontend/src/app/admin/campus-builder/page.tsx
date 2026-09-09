"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { campusesAPI, buildingsAPI, floorsAPI, zonesAPI, nodesAPI, edgesAPI, roomsAPI } from "@/lib/api";
const FloorMap = dynamic(()=> import("@/components/indoor/FloorMap"), { ssr:false, loading: ()=> <div className="w-full h-[380px] bg-zinc-50 border rounded-2xl animate-pulse"/> });
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui";
import { Building2, Layers, MapPin, Plus, Trash2, Save, Link2 } from "lucide-react";

export default function CampusBuilderPage(){
  const {user}=useAuth();
  const [campuses,setCampuses]=useState<any[]>([]);
  const [buildings,setBuildings]=useState<any[]>([]);
  const [floors,setFloors]=useState<any[]>([]);
  const [rooms,setRooms]=useState<any[]>([]);
  const [nodes,setNodes]=useState<any[]>([]);
  const [edges,setEdges]=useState<any[]>([]);
  const [zones,setZones]=useState<any[]>([]);

  const [selCampus,setSelCampus]=useState<number|null>(null);
  const [selBuilding,setSelBuilding]=useState<number|null>(null);
  const [selFloor,setSelFloor]=useState<number|null>(null);
  const [selectedNode,setSelectedNode]=useState<any|null>(null);

  // creation forms
  const [newNode,setNewNode]=useState<any>({node_type:"CORRIDOR_INTERSECTION", name:"", x:500,y:300, is_accessible:true});
  const [newEdge,setNewEdge]=useState<any>({from_node_id:"", to_node_id:"", distance:15, edge_type:"CORRIDOR", accessible:true, floor_change:false});
  const [newRoom,setNewRoom]=useState<any>({room_number:"", name:"", room_type:"CLASSROOM", x:100,y:100,width:120,height:80});
  const [newFloor,setNewFloor]=useState<any>({floor_number:0, floor_name:"Ground Floor", width:1000,height:600});
  const [msg,setMsg]=useState("");

  const loadInitial=async()=>{
    const [c,b]=await Promise.all([campusesAPI.list().then(r=>r.data).catch(()=>[]), buildingsAPI.list().then(r=>r.data).catch(()=>[])]);
    setCampuses(c||[]); setBuildings(b||[]);
    if(c?.length) setSelCampus(c[0].id);
  };
  useEffect(()=>{ if(user?.role==="ADMIN") loadInitial();},[user]);

  const loadFloors=async(bid:number)=>{
    const f=await floorsAPI.list(bid).then(r=>r.data).catch(()=>[]);
    setFloors(f||[]);
    if(f?.length) setSelFloor(f[0].id);
    else setSelFloor(null);
    const rms=await roomsAPI.list({building_id:bid}).then(r=>r.data).catch(()=>[]);
    setRooms(rms||[]);
  };
  useEffect(()=>{ if(selBuilding) loadFloors(selBuilding);},[selBuilding]);

  const loadFloorData=async(floorId:number)=>{
    const [nds, eds, zns]=await Promise.all([
      nodesAPI.list({floor_id: floorId}).then(r=>r.data).catch(()=>[]),
      edgesAPI.list({floor_id: floorId}).then(r=>r.data).catch(()=>[]),
      zonesAPI.list(floorId).then(r=>r.data).catch(()=>[]),
    ]);
    // edges have no floor_id filter in backend for all? but we fetch all then filter by nodes on floor? Instead fetch graph indoor
    // Use indoor graph endpoint
    try{
      const g=await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/indoor/graph?floor_id=${floorId}`).then(r=>r.json()).catch(()=>null);
      if(g && g.nodes){
        setNodes(g.nodes||nds||[]);
        setEdges(g.edges||eds||[]);
      } else {
        setNodes(nds||[]); setEdges(eds||[]);
      }
    }catch{
      setNodes(nds||[]); setEdges(eds||[]);
    }
    setZones(zns||[]);
  };
  useEffect(()=>{ if(selFloor) loadFloorData(selFloor); else {setNodes([]); setEdges([]);}},[selFloor]);

  if(!user) return <div className="max-w-7xl mx-auto p-6"><Card className="p-10 text-center">Please login as admin.</Card></div>;
  if(user.role!=="ADMIN") return <div className="max-w-7xl mx-auto p-6"><Card className="p-10 text-center text-red-600">Admin access required.</Card></div>;

  const handleMapClick=async(x:number,y:number)=>{
    // quick add node at clicked position
    setNewNode({...newNode, x,y});
    setMsg(`Clicked at ${x},${y} — adjust type/name then Add Node`);
  };
  const handleNodeClick=(n:any)=>{
    setSelectedNode(n);
    setNewNode({node_type:n.node_type, name:n.name||"", x:n.x, y:n.y, is_accessible:n.is_accessible});
  };
  const handleNodeDrag=async(id:number,x:number,y:number)=>{
    setNodes(prev=>prev.map(n=> n.id===id ? {...n, x,y}: n));
    // debounced save? update on drag end via mouse up will persist? We'll persist on next save button, but optimistic
  };
  const saveDragged=async()=>{
    // persist all node positions (simple: update each dragged)
    for(const n of nodes){
      try{ await nodesAPI.update(n.id, {x:n.x, y:n.y});}catch{}
    }
    setMsg("Node positions saved.");
    if(selFloor) loadFloorData(selFloor);
  };

  const addNode=async()=>{
    if(!selBuilding || !selFloor){ setMsg("Select building and floor first"); return; }
    const payload={ building_id: selBuilding, floor_id: selFloor, room_id: newNode.room_id || null, x: Number(newNode.x), y: Number(newNode.y), node_type: newNode.node_type, name: newNode.name || `${newNode.node_type} ${nodes.length+1}`, is_accessible: newNode.is_accessible, description: newNode.description };
    try{
      await nodesAPI.create(payload);
      setMsg(`Node '${payload.name}' added`);
      setNewNode({node_type:"CORRIDOR_INTERSECTION", name:"", x:500,y:300, is_accessible:true});
      if(selFloor) loadFloorData(selFloor);
    }catch(e:any){ setMsg(e.response?.data?.detail || "Failed to create node"); }
  };
  const addEdge=async()=>{
    if(!newEdge.from_node_id || !newEdge.to_node_id){ setMsg("Select both from and to nodes"); return; }
    // auto distance from coords if not set?
    let dist = Number(newEdge.distance);
    if(!dist){
      const a=nodes.find(n=>n.id==Number(newEdge.from_node_id));
      const b=nodes.find(n=>n.id==Number(newEdge.to_node_id));
      if(a&&b) dist = Math.hypot(a.x-b.x, a.y-b.y);
      else dist=10;
    }
    try{
      await edgesAPI.create({from_node_id:Number(newEdge.from_node_id), to_node_id:Number(newEdge.to_node_id), distance:dist, accessible:newEdge.accessible, floor_change:newEdge.floor_change, edge_type:newEdge.edge_type, estimated_time: dist/1.4 });
      setMsg("Edge created (bidirectional)");
      setNewEdge({from_node_id:"", to_node_id:"", distance:15, edge_type:"CORRIDOR", accessible:true, floor_change:false});
      if(selFloor) loadFloorData(selFloor);
    }catch(e:any){ setMsg(e.response?.data?.detail || "Edge failed"); }
  };
  const addRoom=async()=>{
    if(!selBuilding){ setMsg("Select building"); return; }
    const floorNum = floors.find(f=>f.id===selFloor)?.floor_number ?? 1;
    try{
      await roomsAPI.create({building_id: selBuilding, room_number: newRoom.room_number, name: newRoom.name, floor: floorNum+1, room_type:newRoom.room_type, description:newRoom.description, capacity: newRoom.capacity, x: Number(newRoom.x), y:Number(newRoom.y), width:Number(newRoom.width), height:Number(newRoom.height), floor_id: selFloor});
      setMsg(`Room ${newRoom.room_number} added`);
      setNewRoom({room_number:"", name:"", room_type:"CLASSROOM", x:100,y:100,width:120,height:80});
      if(selBuilding) loadFloors(selBuilding);
      // need to reload rooms after?
      const rms=await roomsAPI.list({building_id:selBuilding}).then(r=>r.data).catch(()=>[]);
      setRooms(rms||[]);
    }catch(e:any){ setMsg(e.response?.data?.detail || "Room failed"); }
  };
  const createFloor=async()=>{
    if(!selBuilding){ setMsg("Select building"); return;}
    try{
      await floorsAPI.create({building_id: selBuilding, floor_number: Number(newFloor.floor_number), floor_name: newFloor.floor_name, width: Number(newFloor.width), height:Number(newFloor.height), description:newFloor.description});
      setMsg(`Floor ${newFloor.floor_name} created`);
      loadFloors(selBuilding);
    }catch(e:any){ setMsg(e.response?.data?.detail || "Floor creation failed");}
  };
  const deleteNode=async(id:number)=>{
    if(!confirm("Delete node and its edges?")) return;
    await nodesAPI.delete(id);
    if(selFloor) loadFloorData(selFloor);
  };

  const floor = floors.find(f=>f.id===selFloor);
  const building = buildings.find(b=>b.id===selBuilding);

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex gap-2 items-center"><Building2 className="w-6 h-6"/> Campus Builder</h1>
          <p className="text-sm text-zinc-600">Select Campus → Building → Floor → Load Floor Plan → Add locations → Connect nodes → Save</p>
        </div>
        <div className="text-xs text-zinc-600 bg-amber-50 border border-amber-200 rounded-full px-3 py-1">Admin only · MUIT Lucknow</div>
      </div>

      {/* Workflow selectors */}
      <div className="mt-4 grid lg:grid-cols-4 gap-3">
        <Card className="p-3">
          <label htmlFor="cb-campus" className="text-xs font-semibold text-zinc-700">1. Campus</label>
          <select id="cb-campus" aria-label="Select campus" value={selCampus||""} onChange={e=>setSelCampus(Number(e.target.value))} className="mt-1 w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900">
            <option value="">Select campus</option>
            {campuses.map((c:any)=><option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
          </select>
          <div className="text-xs text-zinc-600 mt-1">{campuses.length} campus</div>
        </Card>
        <Card className="p-3">
          <label htmlFor="cb-building" className="text-xs font-semibold text-zinc-700">2. Building</label>
          <select id="cb-building" aria-label="Select building" value={selBuilding||""} onChange={e=>setSelBuilding(Number(e.target.value))} className="mt-1 w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900">
            <option value="">Select building</option>
            {buildings.map((b:any)=><option key={b.id} value={b.id}>{b.name} ({b.code}) · {b.floors} floors</option>)}
          </select>
          <div className="text-xs text-zinc-600 mt-1">{building? `${building.name} @ ${building.latitude.toFixed(4)},${building.longitude.toFixed(4)}` : "Pick a building"}</div>
        </Card>
        <Card className="p-3">
          <label htmlFor="cb-floor" className="text-xs font-semibold text-zinc-700">3. Floor</label>
          <select id="cb-floor" aria-label="Select floor" value={selFloor||""} onChange={e=>setSelFloor(Number(e.target.value))} className="mt-1 w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900">
            <option value="">Select floor</option>
            {floors.map((f:any)=><option key={f.id} value={f.id}>{f.floor_name} (#{f.floor_number}) · {f.width}×{f.height}</option>)}
          </select>
          <div className="mt-2 flex gap-2">
            <input placeholder="Floor name" value={newFloor.floor_name} onChange={e=>setNewFloor({...newFloor, floor_name:e.target.value})} className="flex-1 bg-white border border-zinc-200 rounded-lg px-2 py-1 text-xs"/>
            <input type="number" value={newFloor.floor_number} onChange={e=>setNewFloor({...newFloor, floor_number:e.target.value})} className="w-16 bg-white border rounded-lg px-2 py-1 text-xs" placeholder="#"/>
            <button onClick={createFloor} className="text-xs bg-zinc-900 text-white px-3 py-1 rounded-full flex gap-1 items-center"><Plus className="w-3 h-3"/> Add</button>
          </div>
        </Card>
        <Card className="p-3">
          <div className="text-xs font-semibold text-zinc-700">4. Floor Plan</div>
          <div className="text-xs text-zinc-600">Upload image/PDF floor plan or use SVG/JSON canvas below. Coordinates are indoor x/y on {floor?`${floor.width}×${floor.height}`:"1000×600"} canvas.</div>
          {floor && (
            <div className="mt-2 space-y-2">
              <label htmlFor="floor-plan-upload" className="text-xs font-medium text-zinc-700">Upload Floor Plan (image/PDF)</label>
              <input id="floor-plan-upload" aria-label="Upload floor plan" type="file" accept="image/*,.pdf,.svg" onChange={async(e)=>{
                const f=e.target.files?.[0]; if(!f||!floor) return;
                const reader=new FileReader();
                reader.onload=async()=>{
                  const data=reader.result as string;
                  try{
                    await floorsAPI.update(floor.id, {map_asset: f.name, svg_data: data});
                    setMsg(`Floor plan ${f.name} saved (${Math.round(data.length/1024)}KB)`);
                    if(selBuilding) loadFloors(selBuilding);
                  }catch(err:any){ setMsg(err.response?.data?.detail||"Upload failed"); }
                };
                reader.readAsDataURL(f);
              }} className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded-lg px-2 py-1.5 file:mr-2 file:bg-zinc-900 file:text-white file:rounded-full file:px-2 file:py-1 file:text-xs" />
              {floor.map_asset && <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">Current: {floor.map_asset} {floor.svg_data? `· ${Math.round(floor.svg_data.length/1024)}KB`:""}</div>}
              {floor.svg_data && floor.svg_data.startsWith("data:image") && <img src={floor.svg_data} alt="Floor plan preview" className="w-full h-24 object-cover rounded-lg border mt-1"/>}
            </div>
          )}
          {msg && <div className="mt-2 text-xs bg-indigo-50 border border-indigo-200 rounded-lg px-2 py-1 text-indigo-800">{msg}</div>}
        </Card>
      </div>

      <div className="mt-4 grid xl:grid-cols-[1fr_380px] gap-4">
        <div className="space-y-3">
          <FloorMap floor={floor? {id:floor.id, floor_name:floor.floor_name, width:floor.width, height:floor.height, svg_data:floor.svg_data}: null} rooms={rooms.filter((r:any)=> floor? r.floor_id===floor.id : true)} zones={zones} nodes={nodes} edges={edges} selectedNodeId={selectedNode?.id} onNodeClick={handleNodeClick} onNodeDrag={handleNodeDrag} onMapClick={handleMapClick} editable heightClass="h-[560px]" />
          <div className="flex gap-2">
            <button onClick={saveDragged} className="text-xs bg-indigo-600 text-white px-4 py-2 rounded-full flex gap-1 items-center hover:bg-indigo-700"><Save className="w-3 h-3"/> Save node positions</button>
            <span className="text-xs text-zinc-600 py-2">Drag markers to reposition · Click empty canvas to set coordinates for new node</span>
          </div>
          {/* Node list */}
          <Card className="p-3">
            <div className="text-sm font-semibold flex gap-2 items-center"><MapPin className="w-4 h-4"/> Nodes ({nodes.length})</div>
            <div className="mt-2 max-h-56 overflow-auto space-y-1">
              {nodes.map((n:any)=>(
                <div key={n.id} className={`flex justify-between items-center px-2 py-1.5 rounded-lg border text-xs ${selectedNode?.id===n.id? "bg-indigo-50 border-indigo-200":"bg-zinc-50 border-zinc-200"}`}>
                  <span><span className="font-mono font-bold">{n.id}</span> {n.name} · {n.node_type} · ({Math.round(n.x)},{Math.round(n.y)}) · {n.is_accessible? "♿":"stairs"}</span>
                  <div className="flex gap-1">
                    <button onClick={()=>handleNodeClick(n)} className="px-2 py-1 bg-white border rounded-full">Edit</button>
                    <button onClick={()=>deleteNode(n.id)} className="p-1 text-red-600 hover:bg-white rounded-lg"><Trash2 className="w-3 h-3"/></button>
                  </div>
                </div>
              ))}
              {nodes.length===0 && <div className="text-xs text-zinc-600 text-center py-4">No nodes on this floor yet.</div>}
            </div>
          </Card>
        </div>

        <div className="space-y-3">
          <Card className="p-4">
            <div className="text-sm font-semibold flex gap-2 items-center"><Plus className="w-4 h-4"/> Add Node</div>
            <div className="mt-2 space-y-2">
              <label htmlFor="cb-node-type" className="sr-only">Node type</label>
              <select id="cb-node-type" aria-label="Node type" value={newNode.node_type} onChange={e=>setNewNode({...newNode, node_type:e.target.value})} className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-sm text-zinc-900">
                <option value="ROOM_ENTRANCE">Room Entrance</option><option value="CORRIDOR_INTERSECTION">Corridor Intersection</option><option value="CORRIDOR">Corridor</option><option value="STAIRS">Stairs</option><option value="ELEVATOR">Elevator</option><option value="ENTRANCE">Building Entrance</option><option value="TOILET">Toilet</option><option value="FACILITY">Facility</option><option value="PARKING">Parking</option>
              </select>
              <label htmlFor="cb-node-name" className="sr-only">Node name</label>
              <input id="cb-node-name" aria-label="Node name" placeholder="Node name (e.g. B-204 Entrance)" value={newNode.name} onChange={e=>setNewNode({...newNode, name:e.target.value})} className="w-full bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-600"/>
              <div className="grid grid-cols-2 gap-2">
                <label className="sr-only" htmlFor="cb-node-x">X coordinate</label>
                <input id="cb-node-x" aria-label="X coordinate" type="number" placeholder="x" value={newNode.x} onChange={e=>setNewNode({...newNode, x:e.target.value})} className="bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900"/>
                <label className="sr-only" htmlFor="cb-node-y">Y coordinate</label>
                <input id="cb-node-y" aria-label="Y coordinate" type="number" placeholder="y" value={newNode.y} onChange={e=>setNewNode({...newNode, y:e.target.value})} className="bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900"/>
              </div>
              <label className="flex gap-2 items-center text-xs text-zinc-700"><input type="checkbox" checked={newNode.is_accessible} onChange={e=>setNewNode({...newNode, is_accessible:e.target.checked})}/> Accessible (elevator/ramp, not stairs)</label>
              <button onClick={addNode} className="w-full bg-zinc-900 text-white py-2 rounded-full text-sm font-semibold">Add Node at (x,y)</button>
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-sm font-semibold flex gap-2 items-center"><Link2 className="w-4 h-4"/> Connect Nodes (Edge)</div>
            <div className="mt-2 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="sr-only" htmlFor="cb-edge-from">From node</label>
                <select id="cb-edge-from" aria-label="From node" value={newEdge.from_node_id} onChange={e=>setNewEdge({...newEdge, from_node_id:e.target.value})} className="bg-zinc-50 border rounded-xl px-2 py-2 text-xs text-zinc-900">
                  <option value="">From</option>{nodes.map((n:any)=><option key={n.id} value={n.id}>{n.id}:{n.name}</option>)}
                </select>
                <label className="sr-only" htmlFor="cb-edge-to">To node</label>
                <select id="cb-edge-to" aria-label="To node" value={newEdge.to_node_id} onChange={e=>setNewEdge({...newEdge, to_node_id:e.target.value})} className="bg-zinc-50 border rounded-xl px-2 py-2 text-xs text-zinc-900">
                  <option value="">To</option>{nodes.map((n:any)=><option key={n.id} value={n.id}>{n.id}:{n.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="sr-only" htmlFor="cb-edge-dist">Distance</label>
                <input id="cb-edge-dist" aria-label="Distance in meters" type="number" placeholder="Distance (m)" value={newEdge.distance} onChange={e=>setNewEdge({...newEdge, distance:e.target.value})} className="bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900"/>
                <label className="sr-only" htmlFor="cb-edge-type">Edge type</label>
                <select id="cb-edge-type" aria-label="Edge type" value={newEdge.edge_type} onChange={e=>setNewEdge({...newEdge, edge_type:e.target.value})} className="bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900">
                  <option>WALKING</option><option>CORRIDOR</option><option>STAIRS</option><option>ELEVATOR</option><option>OUTDOOR</option><option>RAMP</option>
                </select>
              </div>
              <label className="flex gap-2 items-center text-xs text-zinc-700"><input type="checkbox" checked={newEdge.accessible} onChange={e=>setNewEdge({...newEdge, accessible:e.target.checked})}/> Accessible</label>
              <label className="flex gap-2 items-center text-xs text-zinc-700"><input type="checkbox" checked={newEdge.floor_change} onChange={e=>setNewEdge({...newEdge, floor_change:e.target.checked})}/> Floor change (stairs/elevator)</label>
              <button onClick={addEdge} className="w-full bg-indigo-600 text-white py-2 rounded-full text-sm font-semibold">Create Edge (both directions)</button>
              <div className="text-xs text-zinc-600">Each edge stores: distance, accessible, floor_change, estimated_time (auto dist/1.4). Use A* next.</div>
            </div>
            <div className="mt-3 max-h-40 overflow-auto space-y-1">
              {edges.slice(0,20).map((ed:any)=>(
                <div key={ed.id} className="text-xs flex justify-between bg-zinc-50 border rounded-lg px-2 py-1"><span>{ed.from_node_id} ↔ {ed.to_node_id} · {ed.distance}m · {ed.edge_type}{ed.floor_change? " · floor":""}</span><button onClick={async()=>{await edgesAPI.delete(ed.id); if(selFloor) loadFloorData(selFloor);}} className="text-red-600">×</button></div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-sm font-semibold flex gap-2 items-center"><Layers className="w-4 h-4"/> Add Room (with indoor x/y)</div>
            <div className="mt-2 space-y-2">
              <label className="sr-only" htmlFor="cb-room-number">Room number</label>
              <input id="cb-room-number" aria-label="Room number" placeholder="Room number (e.g. B-204)" value={newRoom.room_number} onChange={e=>setNewRoom({...newRoom, room_number:e.target.value})} className="w-full bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-600"/>
              <label className="sr-only" htmlFor="cb-room-name">Room name</label>
              <input id="cb-room-name" aria-label="Room name" placeholder="Name (e.g. DBMS Lab)" value={newRoom.name} onChange={e=>setNewRoom({...newRoom, name:e.target.value})} className="w-full bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-600"/>
              <label className="sr-only" htmlFor="cb-room-type">Room type</label>
              <select id="cb-room-type" aria-label="Room type" value={newRoom.room_type} onChange={e=>setNewRoom({...newRoom, room_type:e.target.value})} className="w-full bg-zinc-50 border rounded-xl px-3 py-2 text-sm text-zinc-900">
                <option>CLASSROOM</option><option>LABORATORY</option><option>OFFICE</option><option>SEMINAR_HALL</option><option>EXAMINATION_HALL</option><option>OTHER</option>
              </select>
              <div className="grid grid-cols-4 gap-1">
                <label className="sr-only" htmlFor="cb-room-x">X</label>
                <input id="cb-room-x" aria-label="X coordinate" type="number" value={newRoom.x} onChange={e=>setNewRoom({...newRoom, x:e.target.value})} placeholder="x" className="bg-zinc-50 border rounded-xl px-2 py-2 text-xs text-zinc-900"/>
                <label className="sr-only" htmlFor="cb-room-y">Y</label>
                <input id="cb-room-y" aria-label="Y coordinate" type="number" value={newRoom.y} onChange={e=>setNewRoom({...newRoom, y:e.target.value})} placeholder="y" className="bg-zinc-50 border rounded-xl px-2 py-2 text-xs text-zinc-900"/>
                <label className="sr-only" htmlFor="cb-room-w">Width</label>
                <input id="cb-room-w" aria-label="Width" type="number" value={newRoom.width} onChange={e=>setNewRoom({...newRoom, width:e.target.value})} placeholder="w" className="bg-zinc-50 border rounded-xl px-2 py-2 text-xs text-zinc-900"/>
                <label className="sr-only" htmlFor="cb-room-h">Height</label>
                <input id="cb-room-h" aria-label="Height" type="number" value={newRoom.height} onChange={e=>setNewRoom({...newRoom, height:e.target.value})} placeholder="h" className="bg-zinc-50 border rounded-xl px-2 py-2 text-xs text-zinc-900"/>
              </div>
              <button onClick={addRoom} className="w-full bg-white border border-zinc-900 text-zinc-900 py-2 rounded-full text-sm font-semibold">Add Room to Floor</button>
              <div className="text-xs text-zinc-600">Room supports x,y,width,height, room_number, name, type (as per spec).</div>
            </div>
          </Card>

          <Card className="p-4 bg-zinc-900 text-white">
            <div className="text-sm font-semibold">Quick test route</div>
            <div className="text-xs text-zinc-300">Try A-101 → B-204 accessible vs fastest</div>
            <button onClick={async()=>{
              if(nodes.length<2){ setMsg("Need 2+ nodes to test"); return;}
              const a=nodes.find((n:any)=>n.name.includes("A-101")) || nodes[0];
              const b=nodes.find((n:any)=>n.name.includes("B-204")) || nodes[nodes.length-1];
              try{
                const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/indoor/multifloor-route`,{method:"POST",headers:{"Content-Type":"application/json"},body: JSON.stringify({origin_node_id:a.id,destination_node_id:b.id})}).then(r=>r.json());
                setMsg(JSON.stringify(r).slice(0,200));
              }catch(e:any){ setMsg("route failed");}
            }} className="mt-2 w-full bg-indigo-600 text-white py-2 rounded-full text-xs font-semibold">Test Multifloor Route</button>
          </Card>
        </div>
      </div>
    </div>
  )
}
