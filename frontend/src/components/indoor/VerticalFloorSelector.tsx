"use client";
export default function VerticalFloorSelector({ floors, selectedId, onSelect }: { floors:any[], selectedId:number|null, onSelect:(id:number)=>void }){
  const idx = floors.findIndex((f:any)=>f.id===selectedId);
  return (
    <div className="flex flex-col items-center gap-1 bg-white border border-zinc-200 rounded-2xl p-1.5 shadow-lg">
      <button onClick={()=> idx>0 && onSelect(floors[idx-1].id)} disabled={idx<=0} className="w-8 h-6 rounded-lg flex items-center justify-center text-xs hover:bg-zinc-50 disabled:opacity-30">▲</button>
      {floors.map((f:any)=>{
        const active=f.id===selectedId;
        const label = f.floor_number===0 ? "G" : String(f.floor_number);
        return (
          <button key={f.id} onClick={()=>onSelect(f.id)} className={`w-8 h-8 rounded-xl text-sm font-bold transition-all ${active?"bg-zinc-900 text-white shadow":"bg-zinc-50 border border-zinc-200 text-zinc-700 hover:bg-white"}`}>
            {label}
          </button>
        )
      })}
      <button onClick={()=> idx>=0 && idx<floors.length-1 && onSelect(floors[idx+1].id)} disabled={idx<0||idx>=floors.length-1} className="w-8 h-6 rounded-lg flex items-center justify-center text-xs hover:bg-zinc-50 disabled:opacity-30">▼</button>
    </div>
  )
}
