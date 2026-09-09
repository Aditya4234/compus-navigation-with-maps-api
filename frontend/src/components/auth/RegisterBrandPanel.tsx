"use client";
import { MapPin, GraduationCap, Check, Building2, Layers, Search } from "lucide-react";
import Link from "next/link";

export default function RegisterBrandPanel() {
  return (
    <div className="relative hidden lg:flex flex-col justify-between w-[52%] bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 text-white overflow-hidden">
      {/* Subtle campus map/grid pattern - sophisticated abstract map */}
      <div className="absolute inset-0 opacity-10">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid-register" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="white" strokeWidth="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid-register)" />
          {/* Abstract campus routes - campus-inspired */}
          <path d="M 40 180 Q 160 100 240 180 T 400 200" stroke="white" strokeWidth="1.2" fill="none" strokeDasharray="6 6" opacity="0.35"/>
          <path d="M 70 340 Q 190 280 270 340 T 430 360" stroke="white" strokeWidth="1" fill="none" strokeDasharray="4 4" opacity="0.25"/>
          <circle cx="240" cy="180" r="3" fill="white" opacity="0.6"/>
          <circle cx="400" cy="200" r="3" fill="white" opacity="0.6"/>
        </svg>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/5" />

      {/* Top logo */}
      <div className="relative z-10 p-8 lg:p-10">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-lg">
            <MapPin className="w-5 h-5 text-indigo-600" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-bold text-[16px] tracking-tight">CampusNav</span>
            <span className="text-[10px] font-semibold tracking-[0.14em] text-white/70 uppercase">Smart Campus Navigation</span>
          </span>
        </Link>
      </div>

      {/* Center content */}
      <div className="relative z-10 px-8 lg:px-10 xl:px-12 pb-8">
        <h1 className="text-[36px] xl:text-[42px] font-bold tracking-tight leading-[0.95]">
          Your Campus.<br/>Your Way.
        </h1>
        <p className="mt-4 text-sm leading-6 text-white/80 max-w-md">
          Create your CampusNav account and discover classrooms, departments, laboratories, facilities and buildings across MUIT Lucknow.
        </p>

        <div className="mt-8 space-y-3">
          {[
            "Indoor Floor Navigation",
            "Outdoor Google Maps",
            "Smart Campus Search",
            "Building & Room Directory",
          ].map((item) => (
            <div key={item} className="flex items-center gap-2.5 text-sm">
              <span className="w-6 h-6 rounded-full bg-white/15 backdrop-blur flex items-center justify-center border border-white/20">
                <Check className="w-3.5 h-3.5 text-white" />
              </span>
              <span className="font-medium text-white/95">{item}</span>
            </div>
          ))}
        </div>

        {/* Subtle campus/map route visualization: Main Gate → Engineering Block → Floor 2 → Room 204 */}
        <div className="mt-10 bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium">
            {[
              { label: "Main Gate", sub: "Entrance", icon: MapPin },
              { label: "Engineering", sub: "Block", icon: Building2 },
              { label: "Floor 2", sub: "Level", icon: Layers },
              { label: "Room 204", sub: "Lab", icon: GraduationCap },
            ].map((step, i) => (
              <div key={step.label} className="flex items-center gap-2">
                <div className="flex flex-col items-center gap-1">
                  <span className="w-8 h-8 rounded-xl bg-white text-indigo-600 flex items-center justify-center shadow-sm">
                    <step.icon className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-semibold text-white">{step.label}</span>
                  <span className="text-[10px] text-white/60">{step.sub}</span>
                </div>
                {i < 3 && (
                  <div className="hidden sm:flex flex-col items-center gap-1 pb-4">
                    <span className="w-6 h-px bg-white/30" />
                    <span className="text-white/40 text-[10px]">→</span>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-white/60">
            <Search className="w-3.5 h-3.5" />
            <span>Navigate MUIT smarter — indoor + outdoor</span>
          </div>
        </div>

        <div className="mt-8 flex items-center gap-2 text-xs text-white/60">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Live campus • MUIT Sitapur Road, Lucknow
        </div>
      </div>

      <div className="relative z-10 px-8 lg:px-10 pb-6">
        <div className="text-xs text-white/50">© 2026 CampusNav • Maharishi University of Information Technology</div>
      </div>
    </div>
  );
}
