"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { MapPin, LogOut, LayoutDashboard, Navigation, Menu, X, Search } from "lucide-react";
import { useState } from "react";

const navLinks = [
  { href: "/map", label: "Map" },
  { href: "/navigation", label: "Navigation", icon: Navigation },
  { href: "/locations", label: "Locations" },
];

export default function Navbar(){
  const {user, logout} = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href:string)=> pathname===href || pathname.startsWith(href+"/");

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90 border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex h-[64px] items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
              <MapPin className="w-5 h-5 text-white" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-bold text-[17px] tracking-tight text-zinc-900">CampusNav</span>
              <span className="text-[11px] font-medium tracking-widest text-zinc-500 uppercase">Smart Campus</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map(l=>{
              const active = isActive(l.href);
              return (
                <Link key={l.href} href={l.href} className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"}`}>
                  {l.icon && <l.icon className="w-4 h-4"/>}{l.label}
                </Link>
              )
            })}
            {user?.role==="ADMIN" && (
              <Link href="/admin" className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${isActive("/admin") ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"}`}>Admin</Link>
            )}
          </div>

          {/* Right */}
          <div className="flex items-center gap-2">
            <Link href="/map" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 px-3 py-2">
              <Search className="w-4 h-4"/> <span className="hidden lg:inline">Search</span>
            </Link>
            {user ? (
              <>
                <Link href="/dashboard" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium bg-zinc-900 text-white px-3.5 py-2 rounded-full hover:bg-zinc-800 transition-colors">
                  <LayoutDashboard className="w-4 h-4"/>{user.name.split(" ")[0]}
                </Link>
                <Link href="/history" className={`hidden sm:inline-flex text-sm font-medium px-3 py-2 rounded-lg ${isActive("/history")?"bg-zinc-100 text-zinc-900":"text-zinc-600 hover:bg-zinc-100"}`}>History</Link>
                <Link href="/profile" className={`hidden sm:inline-flex w-8 h-8 rounded-full bg-indigo-50 border border-indigo-100 items-center justify-center text-xs font-semibold text-indigo-700 hover:bg-indigo-100`}>{user.name.charAt(0).toUpperCase()}</Link>
                <button onClick={logout} className="hidden sm:inline-flex p-2 rounded-lg hover:bg-zinc-100 text-zinc-600" aria-label="Logout"><LogOut className="w-4 h-4"/></button>
              </>
            ): (
              <>
                <Link href="/login" className="hidden sm:inline-flex text-sm font-medium px-4 py-2 rounded-lg hover:bg-zinc-100 text-zinc-700">Login</Link>
                <Link href="/register" className="hidden sm:inline-flex text-sm font-semibold bg-indigo-600 text-white px-4 py-2 rounded-full hover:bg-indigo-700 shadow-sm transition-colors">Register</Link>
              </>
            )}
            <button onClick={()=>setOpen(!open)} className="md:hidden p-2 rounded-lg hover:bg-zinc-100 border border-zinc-200" aria-label="Menu">
              {open ? <X className="w-5 h-5"/> : <Menu className="w-5 h-5"/>}
            </button>
          </div>
        </div>

        {/* Mobile */}
        {open && (
          <div className="md:hidden border-t border-zinc-200 py-3 space-y-1">
            {navLinks.map(l=>(
              <Link key={l.href} href={l.href} onClick={()=>setOpen(false)} className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${isActive(l.href)?"bg-zinc-900 text-white":"text-zinc-700 hover:bg-zinc-50"}`}>{l.label}</Link>
            ))}
            {user?.role==="ADMIN" && <Link href="/admin" onClick={()=>setOpen(false)} className="flex px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50">Admin</Link>}
            <div className="pt-3 mt-3 border-t border-zinc-200 flex gap-2">
              {user ? (
                <>
                  <Link href="/dashboard" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-medium bg-zinc-900 text-white px-4 py-2.5 rounded-full">Dashboard</Link>
                  <button onClick={()=>{logout(); setOpen(false)}} className="px-4 py-2.5 rounded-full border text-sm font-medium">Logout</button>
                </>
              ): (
                <>
                  <Link href="/login" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-medium border px-4 py-2.5 rounded-full">Login</Link>
                  <Link href="/register" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-semibold bg-indigo-600 text-white px-4 py-2.5 rounded-full">Register</Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
