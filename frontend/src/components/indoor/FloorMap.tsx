"use client";
import { useState, useRef } from "react";

type Room = { id:number; room_number:string; name?:string; x?:number; y?:number; width?:number; height?:number; room_type?:string };
type Node = { id:number; x:number; y:number; node_type:string; name?:string; room_id?:number|null; is_accessible?:boolean };
type Edge = { id:number; from_node_id:number; to_node_id:number; edge_type:string; floor_change?:boolean; accessible?:boolean };
type Props = {
  floor?: { id:number; floor_name?:string; width:number; height:number; svg_data?:string|null } | null;
  rooms?: Room[];
  zones?: any[];
  nodes: Node[];
  edges: Edge[];
  selectedNodeId?: number|null;
  routePath?: number[]; // ordered node ids
  onNodeClick?: (node:Node)=>void;
  onNodeDrag?: (nodeId:number, x:number, y:number)=>void;
  onMapClick?: (x:number, y:number)=>void;
  editable?: boolean;
  heightClass?: string;
};

const nodeColors:Record<string,string> = {
  ROOM_ENTRANCE:"#4f46e5",
  CORRIDOR_INTERSECTION:"#64748b",
  CORRIDOR:"#94a3b8",
  STAIRS:"#f59e0b",
  ELEVATOR:"#10b981",
  ENTRANCE:"#ef4444",
  FACILITY:"#8b5cf6",
  TOILET:"#06b6d4",
  PARKING:"#f97316",
};

export default function FloorMap({ floor, rooms=[], zones=[], nodes, edges, selectedNodeId, routePath, onNodeClick, onNodeDrag, onMapClick, editable, heightClass="h-[420px]" }:Props){
  const svgRef=useRef<SVGSVGElement>(null);
  const [dragging,setDragging]=useState<number|null>(null);
  const W = floor?.width || 1000;
  const H = floor?.height || 600;

  const getCoord=(e: React.MouseEvent)=>{
    if(!svgRef.current) return {x:0,y:0};
    const rect=svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left)/ rect.width) * W;
    const y = ((e.clientY - rect.top)/ rect.height) * H;
    return {x: Math.round(x), y: Math.round(y)};
  };

  const handleMouseMove=(e:React.MouseEvent)=>{
    if(dragging && editable && onNodeDrag){
      const {x,y}=getCoord(e);
      onNodeDrag(dragging,x,y);
    }
  };
  const handleMouseUp=()=> setDragging(null);

  // Build edge lines with positions
  const nodeMap=new Map(nodes.map(n=>[n.id,n]));
  const routeSet = new Set(routePath? routePath.flatMap((id,i)=> i< (routePath.length-1) ? [`${id}-${routePath[i+1]}`, `${routePath[i+1]}-${id}`]:[]) : []);

  return (
    <div className={`w-full ${heightClass} bg-white border border-zinc-200 rounded-2xl overflow-hidden relative flex flex-col`}>
      {floor && <div className="px-3 py-2 border-b border-zinc-100 flex justify-between items-center bg-zinc-50">
        <span className="text-sm font-semibold">{floor.floor_name || `Floor ${floor.id}`}</span>
        <span className="text-xs text-zinc-500">{W}×{H} · {nodes.length} nodes · {edges.length} edges · {rooms.length} rooms</span>
      </div>}
      <div className="flex-1 relative bg-[#f8fafc] overflow-hidden" onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-full cursor-crosshair"
          onClick={(e)=>{
            if(dragging) return;
            if(onMapClick && !editable) return;
            // if clicking empty space in editable, create node
            if(editable && onMapClick){
              const {x,y}=getCoord(e);
              // only if target is svg itself (not node)
              if(e.target===svgRef.current) onMapClick(x,y);
            }
          }}
        >
          {/* Zones */}
          {zones.map((z:any)=> (
            <rect key={`zone-${z.id}`} x={z.x||0} y={z.y||0} width={z.width||400} height={z.height||300} fill="#e0e7ff" stroke="#a5b4fc" strokeDasharray="6 4" rx={8} opacity={0.35}/>
          ))}
          {/* Rooms */}
          {rooms.map(r=> (
            <g key={`room-${r.id}`}>
              <rect x={r.x||100} y={r.y||100} width={r.width||120} height={r.height||80} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.5} rx={6} />
              <text x={(r.x||100)+8} y={(r.y||100)+18} fontSize={11} fontWeight={600} fill="#334155">{r.room_number}</text>
              {r.name && <text x={(r.x||100)+8} y={(r.y||100)+32} fontSize={9} fill="#64748b">{r.name.slice(0,22)}</text>}
              <text x={(r.x||100)+8} y={(r.y||100)+44} fontSize={8} fill="#94a3b8">{r.room_type}</text>
            </g>
          ))}
          {/* Edges */}
          {edges.map(ed=>{
            const a=nodeMap.get(ed.from_node_id); const b=nodeMap.get(ed.to_node_id);
            if(!a||!b) return null;
            const isRoute = routeSet.has(`${ed.from_node_id}-${ed.to_node_id}`);
            return <line key={`edge-${ed.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={isRoute ? "#4f46e5" : ed.floor_change ? "#f59e0b" : "#cbd5e1"} strokeWidth={isRoute? 3: ed.floor_change?2:1.2} strokeDasharray={ed.edge_type==="ELEVATOR"?"8 4": ed.edge_type==="STAIRS"?"3 3":undefined} opacity={isRoute?1:0.8} />
          })}
          {/* Route highlight circles for path order */}
          {routePath && routePath.map((nid,i)=>{
            const n=nodeMap.get(nid);
            if(!n) return null;
            return <circle key={`route-dot-${i}`} cx={n.x} cy={n.y} r={14} fill="none" stroke="#4f46e5" strokeWidth={1} opacity={0.35}/>
          })}
          {/* Nodes */}
          {nodes.map(n=>{
            const isSelected = selectedNodeId===n.id;
            const isRouteNode = routePath?.includes(n.id);
            const color = nodeColors[n.node_type] || "#475569";
            return (
              <g key={`node-${n.id}`} onClick={(e)=>{e.stopPropagation(); onNodeClick?.(n);}} style={{cursor:"pointer"}}
                 onMouseDown={(e)=>{ if(editable){ e.stopPropagation(); setDragging(n.id);}}}
              >
                <circle cx={n.x} cy={n.y} r={isSelected? 12 : isRouteNode?10:7} fill={color} stroke={isSelected?"#111827": isRouteNode?"#4f46e5":"white"} strokeWidth={isSelected?2.5: isRouteNode?2:1.5} opacity={isSelected?1:0.92}/>
                <text x={n.x} y={n.y - 14} textAnchor="middle" fontSize={8} fontWeight={600} fill="#1e293b" stroke="white" strokeWidth={3} paintOrder="stroke">{n.name || n.node_type.slice(0,6)}</text>
                {!n.is_accessible && <text x={n.x} y={n.y+4} textAnchor="middle" fontSize={7} fill="white" fontWeight={700}>×</text>}
              </g>
            )
          })}
        </svg>
        {/* Legend */}
        <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl px-2.5 py-2 text-[10px] leading-tight shadow-sm">
          <div className="font-semibold text-zinc-700 mb-1">Legend</div>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex gap-1 items-center"><span className="w-2.5 h-2.5 rounded-full" style={{background:"#4f46e5"}}/>Room</span>
            <span className="inline-flex gap-1 items-center"><span className="w-2.5 h-2.5 rounded-full" style={{background:"#64748b"}}/>Corridor</span>
            <span className="inline-flex gap-1 items-center"><span className="w-2.5 h-2.5 rounded-full" style={{background:"#f59e0b"}}/>Stairs</span>
            <span className="inline-flex gap-1 items-center"><span className="w-2.5 h-2.5 rounded-full" style={{background:"#10b981"}}/>Elevator</span>
            <span className="inline-flex gap-1 items-center"><span className="w-2.5 h-2.5 rounded-full" style={{background:"#ef4444"}}/>Entrance</span>
          </div>
          {editable && <div className="mt-1 text-zinc-500">Click empty to add node · drag to move · click node to edit</div>}
        </div>
        {nodes.length===0 && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><div className="bg-white border border-dashed rounded-xl px-4 py-3 text-sm text-zinc-500 text-center">No navigation nodes yet.<br/><span className="text-xs">Use admin builder to add nodes.</span></div></div>}
      </div>
    </div>
  )
}
