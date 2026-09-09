"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { MapPin, LogOut, LayoutDashboard, Navigation, Menu, X, Search, Bot, Clock, Building2, Bell, User as UserIcon } from "lucide-react";
import { useState } from "react";
import BackendStatus from "./BackendStatus";

const navLinks = [
  { href: "/map", label: "Map" },
  { href: "/navigation", label: "Navigation" },
  { href: "/locations", label: "Locations" },
  { href: "/directory", label: "Campus Directory", icon: Building2 },
  { href: "/ai", label: "AI Assistant", icon: Bot },
  { href: "/history", label: "History", icon: Clock },
];

export default function Navbar(){
  const {user, logout} = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const isActive = (href:string)=> pathname===href || pathname.startsWith(href+"/");

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/70 border-b border-zinc-200/80">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6">
        <div className="flex h-[68px] items-center justify-between gap-4">
          {/* Logo - MUIT Branding */}
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-600/20">
              <MapPin className="w-5 h-5 text-white" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-bold text-[18px] tracking-tight text-zinc-900">CampusNav</span>
              <span className="text-[10px] font-semibold tracking-[0.14em] text-indigo-600 uppercase">MUIT Lucknow • Smart Campus</span>
            </span>
          </Link>

          {/* Desktop nav - premium pill */}
          <div className="hidden lg:flex items-center gap-1 bg-zinc-100 p-1 rounded-full">
            {navLinks.map(l=>{
              const active = isActive(l.href);
              return (
                <Link key={l.href} href={l.href} className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all flex items-center gap-1.5 ${active ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"}`}>
                  {l.label}
                </Link>
              )
            })}
            {user?.role==="ADMIN" && (
              <Link href="/admin" className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium ${isActive("/admin") ? "bg-zinc-900 text-white shadow" : "text-zinc-600 hover:text-zinc-900"}`}>Admin</Link>
            )}
          </div>

          {/* Center - Global Search (desktop) */}
          <div className="hidden md:flex flex-1 max-w-md mx-4">
            <div className="relative w-full group">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-indigo-600 transition-colors" />
              <input
                placeholder="Search buildings, rooms, labs…"
                className="w-full pl-9 pr-9 py-2 bg-zinc-50 border border-zinc-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 focus:bg-white placeholder:text-zinc-500 transition-all"
                onKeyDown={(e)=>{ if(e.key==="Enter"){ const v=(e.target as HTMLInputElement).value.trim(); if(v) window.location.href=`/locations?q=${encodeURIComponent(v)}`; }}}
                aria-label="Global search"
              />
              <button className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white border border-zinc-200 flex items-center justify-center hover:bg-zinc-50" aria-label="Voice search">
                <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              </button>
            </div>
          </div>

          {/* Right */}
          <div className="flex items-center gap-1">
            <div className="hidden lg:flex items-center mr-1"><BackendStatus/></div>
            <button onClick={()=>setShowSearch(!showSearch)} className="md:hidden p-2.5 rounded-full hover:bg-zinc-100 text-zinc-600" aria-label="Search"><Search className="w-5 h-5"/></button>
            <button className="hidden sm:inline-flex relative p-2.5 rounded-full hover:bg-zinc-100 text-zinc-600" aria-label="Notifications">
              <Bell className="w-5 h-5"/>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-indigo-600 rounded-full border border-white"/>
            </button>
            {user ? (
              <>
                <Link href="/dashboard" className="hidden sm:inline-flex items-center gap-2 text-sm font-medium bg-zinc-900 text-white pl-2 pr-3 py-1.5 rounded-full hover:bg-zinc-800 transition-colors">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-xs font-semibold">{user.name.split(" ")[0][0]}</span>
                  <span className="hidden xl:inline">{user.name.split(" ")[0]}</span>
                  <span className="hidden xl:inline text-[10px] bg-white/20 px-1.5 py-0.5 rounded-full">{user.role}</span>
                </Link>
                <Link href="/profile" className="hidden sm:inline-flex w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 items-center justify-center text-xs font-semibold text-indigo-700 hover:bg-indigo-100" aria-label="Profile"><UserIcon className="w-4 h-4"/></Link>
                <button onClick={logout} className="hidden sm:inline-flex p-2.5 rounded-full hover:bg-zinc-100 text-zinc-600" aria-label="Logout"><LogOut className="w-4 h-4"/></button>
              </>
            ): (
              <>
                <Link href="/login" className="hidden sm:inline-flex text-sm font-medium px-4 py-2 rounded-full hover:bg-zinc-100 text-zinc-700">Login</Link>
                <Link href="/register" className="hidden sm:inline-flex text-sm font-semibold bg-indigo-600 text-white px-5 py-2 rounded-full hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition-colors">Get Started</Link>
              </>
            )}
            <button onClick={()=>setOpen(!open)} className="lg:hidden p-2.5 rounded-full hover:bg-zinc-100 border border-zinc-200 ml-1" aria-label="Menu" aria-expanded={open}>
              {open ? <X className="w-5 h-5"/> : <Menu className="w-5 h-5"/>}
            </button>
          </div>
        </div>
        {/* Mobile search */}
        {showSearch && (
          <div className="md:hidden pb-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"/>
              <input autoFocus placeholder="Search buildings, rooms, labs…" className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" onKeyDown={(e)=>{ if(e.key==="Enter"){ const v=(e.target as HTMLInputElement).value.trim(); if(v){ setShowSearch(false); window.location.href=`/locations?q=${encodeURIComponent(v)}`; }} }} />
            </div>
          </div>
        )}
        {/* Mobile */}
        {open && (
          <div className="lg:hidden border-t border-zinc-200 py-3 space-y-1 bg-white">
            {navLinks.map(l=>(
              <Link key={l.href} href={l.href} onClick={()=>setOpen(false)} className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium ${isActive(l.href)?"bg-zinc-900 text-white":"text-zinc-700 hover:bg-zinc-50"}`}>{l.label}</Link>
            ))}
            {user?.role==="ADMIN" && <>
              <Link href="/admin" onClick={()=>setOpen(false)} className={`flex px-3 py-2.5 rounded-xl text-sm font-medium ${isActive("/admin")?"bg-zinc-900 text-white":"text-zinc-700 hover:bg-zinc-50"}`}>Admin Overview</Link>
              <Link href="/admin/campus-builder" onClick={()=>setOpen(false)} className="flex px-3 py-2.5 rounded-xl text-sm font-medium text-indigo-700 bg-indigo-50">Campus Builder</Link>
            </>}
            <div className="pt-3 mt-3 border-t border-zinc-200 flex gap-2 px-1">
              {user ? (
                <>
                  <Link href="/dashboard" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-medium bg-zinc-900 text-white px-4 py-3 rounded-full">Dashboard</Link>
                  <button onClick={()=>{logout(); setOpen(false)}} className="px-4 py-3 rounded-full border text-sm font-medium">Logout</button>
                </>
              ): (
                <>
                  <Link href="/login" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-medium border px-4 py-3 rounded-full">Login</Link>
                  <Link href="/register" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-semibold bg-indigo-600 text-white px-4 py-3 rounded-full">Get Started</Link>
                </>
              )}
            </div>
            <div className="px-1 pt-2"><BackendStatus/></div>
          </div>
        )}
      </div>
    </nav>
  )
}
