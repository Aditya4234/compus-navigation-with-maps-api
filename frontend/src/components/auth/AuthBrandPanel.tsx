"use client";
import { MapPin, Layers, Search, Navigation, Check } from "lucide-react";
import Link from "next/link";

export default function AuthBrandPanel() {
  return (
    <div className="relative hidden lg:flex flex-col justify-between w-[52%] bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 text-white overflow-hidden">
      {/* Subtle campus map/grid pattern */}
      <div className="absolute inset-0 opacity-10">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="white" strokeWidth="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          {/* Abstract map routes */}
          <path d="M 60 200 Q 180 120 260 200 T 420 220" stroke="white" strokeWidth="1.2" fill="none" strokeDasharray="6 6" opacity="0.35"/>
          <path d="M 80 360 Q 200 300 280 360 T 440 380" stroke="white" strokeWidth="1" fill="none" strokeDasharray="4 4" opacity="0.25"/>
        </svg>
      </div>
      {/* Gradient overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/5" />

      {/* Top logo */}
      <div className="relative z-10 p-8 lg:p-10">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-lg">
            <MapPin className="w-5 h-5 text-indigo-600" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-bold text-[16px] tracking-tight">CampusNav</span>
            <span className="text-[10px] font-semibold tracking-[0.14em] text-white/70 uppercase">MUIT Lucknow • Smart Campus</span>
          </span>
        </Link>
      </div>

      {/* Center content */}
      <div className="relative z-10 px-8 lg:px-10 xl:px-12 pb-8">
        <h1 className="text-[36px] xl:text-[42px] font-bold tracking-tight leading-[0.95]">
          Navigate<br/>MUIT Smarter.
        </h1>
        <p className="mt-4 text-sm leading-6 text-white/80 max-w-md">
          Find classrooms, laboratories, departments, facilities, and campus buildings with intelligent indoor and outdoor navigation.
        </p>

        <div className="mt-8 space-y-3">
          {[
            "Indoor Floor Navigation",
            "Google Maps Navigation",
            "Smart Campus Search",
          ].map((item) => (
            <div key={item} className="flex items-center gap-2.5 text-sm">
              <span className="w-6 h-6 rounded-full bg-white/15 backdrop-blur flex items-center justify-center border border-white/20">
                <Check className="w-3.5 h-3.5 text-white" />
              </span>
              <span className="font-medium text-white/95">{item}</span>
            </div>
          ))}
        </div>

        {/* Abstract map route illustration: Entrance → Building → Floor → Room */}
        <div className="mt-10 bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium">
            {[
              { label: "Entrance", icon: MapPin },
              { label: "Building", icon: Layers },
              { label: "Floor", icon: Layers },
              { label: "Room", icon: Search },
            ].map((step, i) => (
              <div key={step.label} className="flex items-center gap-2">
                <div className="flex flex-col items-center gap-1">
                  <span className="w-8 h-8 rounded-xl bg-white text-indigo-600 flex items-center justify-center shadow-sm">
                    <step.icon className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] text-white/80">{step.label}</span>
                </div>
                {i < 3 && <span className="w-6 h-px bg-white/30 hidden sm:block" />}
                {i < 3 && <span className="text-white/40 hidden sm:block">→</span>}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-white/60">
            <Navigation className="w-3.5 h-3.5" />
            <span>Main Gate → Block B → Floor 2 → Room B-204</span>
          </div>
        </div>

        <div className="mt-8 flex items-center gap-2 text-xs text-white/60">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Live campus • MUIT Sitapur Road, Lucknow
        </div>
      </div>

      {/* Bottom subtle */}
      <div className="relative z-10 px-8 lg:px-10 pb-6">
        <div className="text-xs text-white/50">© 2026 CampusNav • Maharishi University of Information Technology</div>
      </div>
    </div>
  );
}
