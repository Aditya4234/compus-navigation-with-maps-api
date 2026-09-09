"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Navigation, Building2, Bot, User } from "lucide-react";

const items=[
  { href:"/map", label:"Map", icon: MapPin },
  { href:"/navigation", label:"Navigate", icon: Navigation },
  { href:"/locations", label:"Locations", icon: Building2 },
  { href:"/ai", label:"AI", icon: Bot },
  { href:"/profile", label:"Profile", icon: User },
];

export default function MobileBottomNav(){
  const path=usePathname();
  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xl border-t border-zinc-200 z-40">
      <div className="grid grid-cols-5 gap-1 px-2 py-2">
        {items.map(it=>{
          const active=path===it.href || path.startsWith(it.href+"/");
          return (
            <Link key={it.href} href={it.href} className={`flex flex-col items-center gap-1 py-2 rounded-2xl text-[11px] font-medium transition-colors ${active?"bg-zinc-900 text-white":"text-zinc-600 hover:bg-zinc-50"}`}>
              <it.icon className="w-5 h-5"/>
              {it.label}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
