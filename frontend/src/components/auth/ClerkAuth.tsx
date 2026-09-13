"use client";
import { SignIn, SignUp } from "@clerk/nextjs";
import { MapPin, Navigation } from "lucide-react";
import type { ReactNode } from "react";

const clerkAppearance = {
  elements: {
    card: "shadow-[0_8px_30px_rgba(0,0,0,0.08)] rounded-[6px]",
    headerTitle: "text-zinc-900 tracking-tight",
    headerSubtitle: "text-zinc-500",
    formButtonPrimary: "bg-[#6475e8] hover:bg-[#5766d8]",
    footerActionLink: "text-[#6475e8]",
    formFieldLabel: "text-zinc-700",
    dividerLine: "bg-zinc-200",
    dividerText: "text-zinc-400",
  },
  variables: {
    colorPrimary: "#6475e8",
    colorNeutral: "#3f3f46",
    fontFamily: "inherit",
  },
};

export function ClerkSignInCard({ fallbackRedirectUrl = "/dashboard" }: { fallbackRedirectUrl?: string }) {
  return (
    <SignIn
      appearance={clerkAppearance}
      routing="hash"
      signUpUrl="/register"
      fallbackRedirectUrl={fallbackRedirectUrl}
    />
  );
}

export function ClerkSignUpCard() {
  return (
    <SignUp
      appearance={clerkAppearance}
      routing="hash"
      signInUrl="/login"
      fallbackRedirectUrl="/dashboard"
    />
  );
}

export function ClerkAuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-screen overflow-x-hidden flex flex-col items-center justify-center px-4 py-10"
      style={{
        backgroundColor: "#ececec",
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.035'/%3E%3C/svg%3E"), radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.06) 100%)`,
      }}
    >
      <div className="w-[440px] max-w-[calc(100vw-32px)] mb-4 text-center">
        <div className="mx-auto w-11 h-11 rounded-lg bg-[#6475e8] flex items-center justify-center mb-3">
          <MapPin className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-[20px] font-bold text-zinc-900 tracking-tight flex items-center justify-center gap-1.5">
          CampusNav AI <Navigation className="w-4 h-4 text-[#6475e8] opacity-60" />
        </h1>
        <p className="text-[12.5px] text-zinc-500 mt-0.5">Campus Navigation &amp; Location Assistance — sign in with your MUIT account</p>
      </div>
      {children}
      <footer className="mt-6 text-center text-xs text-zinc-500">
        <p>© 2026 CampusNav AI · Secured by Clerk + Google Maps API</p>
      </footer>
    </div>
  );
}