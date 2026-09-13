"use client";
import RegisterBrandPanel from "@/components/auth/RegisterBrandPanel";
import RegisterForm from "@/components/auth/RegisterForm";
import { MapPin } from "lucide-react";
import { CLERK_ENABLED } from "@/lib/clerk";
import { ClerkAuthShell, ClerkSignUpCard } from "@/components/auth/ClerkAuth";

export default function RegisterClient() {
  if (CLERK_ENABLED) {
    return <ClerkAuthShell><ClerkSignUpCard /></ClerkAuthShell>;
  }

  return (
    <div className="min-h-[calc(100vh-68px-56px)] bg-[#fcfcfc] lg:bg-white flex">
      {/* Left Brand Panel - 52% on desktop */}
      <RegisterBrandPanel />

      {/* Right Register Card - centered */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 lg:py-12 bg-[#fcfcfc]">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-2.5 mb-6">
          <span className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg">
            <MapPin className="w-5 h-5 text-white" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-bold text-[16px] tracking-tight text-zinc-900">CampusNav</span>
            <span className="text-[10px] font-semibold tracking-[0.14em] text-indigo-600 uppercase">MUIT Lucknow • Smart Campus</span>
          </span>
        </div>

        <RegisterForm />

        {/* Mobile campus hint */}
        <div className="lg:hidden mt-6 text-center text-xs text-zinc-500 max-w-[320px]">
          Discover classrooms, labs and buildings across MUIT Lucknow.
        </div>
      </div>
    </div>
  );
}
