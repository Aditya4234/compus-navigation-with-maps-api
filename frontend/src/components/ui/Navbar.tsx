"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { MapPin, LogOut, Menu, X, Search, Bot, Clock, Building2, Bell, User as UserIcon, CheckCircle2, Info, AlertTriangle, X as XIcon } from "lucide-react";
import { useState, useEffect, useRef } from "react";

type Notification = { id: number; type: "success" | "info" | "warning"; title: string; message: string; time: string; read: boolean };

const defaultNotifications: Notification[] = [
  { id: 1, type: "success", title: "Welcome back!", message: "You have successfully logged in to CampusNav.", time: "Just now", read: false },
  { id: 2, type: "info", title: "Campus Update", message: "Block C renovation complete. New labs available on Floor 3.", time: "2h ago", read: false },
  { id: 3, type: "warning", title: "Route Alert", message: "Main entrance hallway closed for maintenance until 5 PM.", time: "4h ago", read: true },
];

const navLinks = [
  { href: "/map", label: "Map" },
  { href: "/navigation", label: "Navigation" },
  { href: "/locations", label: "Locations" },
  { href: "/directory", label: "Campus Directory", icon: Building2 },
  { href: "/ai", label: "AI Assistant", icon: Bot },
  { href: "/history", label: "History", icon: Clock },
];

export default function Navbar(){
  const {user, logout, requireLogin} = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [notifDismissed, setNotifDismissed] = useState<Record<number,boolean>>({});
  const notifRef = useRef<HTMLDivElement>(null);
  const isActive = (href:string)=> pathname===href || pathname.startsWith(href+"/");

  const notifications = user ? defaultNotifications.filter(n=>!notifDismissed[n.id]) : [];

  useEffect(()=>{
    function handleClickOutside(e:MouseEvent){
      if(notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotif(false);
    }
    if(showNotif) document.addEventListener("mousedown", handleClickOutside);
    return ()=> document.removeEventListener("mousedown", handleClickOutside);
  },[showNotif]);

  const unreadCount = notifications.filter(n=>!n.read).length;

  const markAllRead = ()=>{
    // All notifications start as read after dismissing
  };

  const dismissNotif = (id:number)=>{
    setNotifDismissed(prev=>({...prev, [id]:true}));
  };

  const runGlobalSearch=(value:string)=>{
    router.push(`/locations?q=${encodeURIComponent(value)}`);
  };

  const notifIcon = (type:string)=>{
    if(type==="success") return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0"/>;
    if(type==="warning") return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0"/>;
    return <Info className="w-4 h-4 text-indigo-500 shrink-0"/>;
  };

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
          <div className="hidden lg:flex items-center gap-1 bg-zinc-100 p-1 rounded-full shrink-0">
            {navLinks.map(l=>{
              const active = isActive(l.href);
              return (
                <Link key={l.href} href={l.href} className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all flex items-center gap-1.5 ${active ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"}`}>
                  {l.label}
                </Link>
              )
            })}
            {user?.role==="ADMIN" && (
              <>
                <Link href="/admin" className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium ${isActive("/admin") && !isActive("/admin/locations") && !isActive("/admin/campus-builder") ? "bg-zinc-900 text-white shadow" : "text-zinc-600 hover:text-zinc-900"}`}>Admin</Link>
                <Link href="/admin/locations" className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium ${isActive("/admin/locations") ? "bg-zinc-900 text-white shadow" : "text-zinc-600 hover:text-zinc-900"}`}>Locations</Link>
              </>
            )}
          </div>

          {/* Center - Global Search (desktop) */}
          <div className="hidden md:flex w-full max-w-sm mx-4 shrink">
            <div className="relative w-full group">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-indigo-600 transition-colors" />
              <input
                placeholder="Search buildings, rooms, labs…"
                className="w-full pl-9 pr-9 py-2 bg-zinc-50 border border-zinc-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 focus:bg-white placeholder:text-zinc-500 transition-all"
                onKeyDown={(e)=>{ if(e.key==="Enter"){ const v=(e.target as HTMLInputElement).value.trim(); if(v) requireLogin(()=>runGlobalSearch(v)); }}}
                aria-label="Global search"
              />
              <button className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white border border-zinc-200 flex items-center justify-center hover:bg-zinc-50" aria-label="Voice search">
                <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              </button>
            </div>
          </div>

          {/* Right */}
          <div className="flex items-center gap-1 shrink-0">

            <button onClick={()=>setShowSearch(!showSearch)} className="md:hidden p-2.5 rounded-full hover:bg-zinc-100 text-zinc-600" aria-label="Search"><Search className="w-5 h-5"/></button>

            {/* Notification Bell - only for logged-in users */}
            {user && (
              <div className="relative" ref={notifRef}>
                <button onClick={()=>setShowNotif(!showNotif)} className="hidden sm:inline-flex relative p-2.5 rounded-full hover:bg-zinc-100 text-zinc-600 transition-colors" aria-label="Notifications" aria-expanded={showNotif}>
                  <Bell className="w-5 h-5"/>
                  {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-indigo-600 rounded-full border border-white animate-pulse"/>}
                </button>

                {/* Notification Dropdown */}
                {showNotif && (
                  <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden z-50">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
                      <h3 className="font-semibold text-sm text-zinc-900">Notifications</h3>
                      {unreadCount > 0 && (
                        <button onClick={markAllRead} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">Mark all read</button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center">
                          <Bell className="w-8 h-8 text-zinc-300 mx-auto mb-2"/>
                          <p className="text-sm text-zinc-500">No notifications yet</p>
                        </div>
                      ) : (
                        notifications.map(n=>(
                          <div key={n.id} className={`flex gap-3 px-4 py-3 border-b border-zinc-50 hover:bg-zinc-50 transition-colors ${!n.read ? "bg-indigo-50/30" : ""}`}>
                            <div className="mt-0.5">{notifIcon(n.type)}</div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-xs text-zinc-900">{n.title}</span>
                                {!n.read && <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full shrink-0"/>}
                              </div>
                              <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">{n.message}</p>
                              <span className="text-[10px] text-zinc-400 mt-1 block">{n.time}</span>
                            </div>
                            <button onClick={()=>dismissNotif(n.id)} className="shrink-0 p-1 rounded-full hover:bg-zinc-200 text-zinc-400 hover:text-zinc-600 transition-colors" aria-label="Dismiss">
                              <XIcon className="w-3.5 h-3.5"/>
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                    {notifications.length > 0 && (
                      <div className="px-4 py-2.5 border-t border-zinc-100 bg-zinc-50">
                        <button onClick={()=>setShowNotif(false)} className="w-full text-xs font-medium text-indigo-600 hover:text-indigo-800">View all notifications</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {user ? (
              <>
                <Link href="/dashboard" className="hidden sm:inline-flex items-center gap-2 text-sm font-medium bg-zinc-900 text-white pl-2 pr-3 py-1.5 rounded-full hover:bg-zinc-800 transition-colors">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-xs font-semibold">{(user.name || user.email || "U").split(" ")[0][0] ?? "U"}</span>
                  <span className="hidden xl:inline">{(user.name || user.email || "User").split(" ")[0]}</span>
                  <span className="hidden xl:inline text-[10px] bg-white/20 px-1.5 py-0.5 rounded-full">{user.role}</span>
                </Link>
                <Link href="/profile" className="hidden sm:inline-flex w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 items-center justify-center text-xs font-semibold text-indigo-700 hover:bg-indigo-100" aria-label="Profile"><UserIcon className="w-4 h-4"/></Link>
                <button onClick={logout} className="hidden sm:inline-flex p-2.5 rounded-full hover:bg-zinc-100 text-zinc-600" aria-label="Logout"><LogOut className="w-4 h-4"/></button>
              </>
            ): (
              <>
                <Link href="/login" className="hidden sm:inline-flex w-9 h-9 rounded-full bg-zinc-100 border border-zinc-200 items-center justify-center text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 transition-colors" aria-label="Login"><UserIcon className="w-5 h-5"/></Link>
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
              <input autoFocus placeholder="Search buildings, rooms, labs…" className="w-full pl-9 pr-3 py-2.5 bg-zinc-50 border border-zinc-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" onKeyDown={(e)=>{ if(e.key==="Enter"){ const v=(e.target as HTMLInputElement).value.trim(); if(v){ setShowSearch(false); requireLogin(()=>runGlobalSearch(v)); }} }} />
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
              <Link href="/admin/locations" onClick={()=>setOpen(false)} className={`flex px-3 py-2.5 rounded-xl text-sm font-medium ${isActive("/admin/locations")?"bg-zinc-900 text-white":"text-zinc-700 hover:bg-zinc-50"}`}>Manage Locations</Link>
              <Link href="/admin/campus-builder" onClick={()=>setOpen(false)} className="flex px-3 py-2.5 rounded-xl text-sm font-medium text-indigo-700 bg-indigo-50">Campus Builder</Link>
            </>}
            <div className="pt-3 mt-3 border-t border-zinc-200 flex gap-2 px-1">
              {user ? (
                <>
                  <Link href="/dashboard" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-medium bg-zinc-900 text-white px-2 py-3 rounded-full">Dashboard</Link>
                  <Link href="/profile" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-medium bg-indigo-50 text-indigo-700 px-2 py-3 rounded-full">Profile</Link>
                  <button onClick={()=>{logout(); setOpen(false)}} className="px-3 py-3 rounded-full border text-sm font-medium">Logout</button>
                </>
              ): (
                <>
                  <Link href="/login" onClick={()=>setOpen(false)} className="flex-1 text-center text-sm font-medium border px-4 py-3 rounded-full flex items-center justify-center gap-2"><UserIcon className="w-4 h-4"/> Login</Link>
                </>
              )}
            </div>

          </div>
        )}
      </div>
    </nav>
  )
}
