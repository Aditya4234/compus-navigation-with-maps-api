import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/ui/Navbar";
import { AuthProvider } from "@/hooks/useAuth";
import Link from "next/link";
import { MapPin } from "lucide-react";

export const metadata: Metadata = {
  title: "CampusNav — Smart Campus Navigation",
  description: "Find buildings, classrooms, labs and navigate campus with Google Maps",
};

function Footer(){
  return (
    <footer className="bg-zinc-900 text-zinc-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] gap-8">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-white flex items-center justify-center"><MapPin className="w-5 h-5 text-zinc-900"/></span>
              <span className="font-bold text-white">CampusNav</span>
            </div>
            <p className="mt-3 text-sm text-zinc-400 max-w-sm leading-6">Smart navigation for modern campuses. Find buildings, labs and get real Google Maps directions.</p>
          </div>
          <div>
            <div className="text-sm font-semibold text-white">Explore</div>
            <div className="mt-3 grid gap-2 text-sm text-zinc-400">
              <Link href="/map" className="hover:text-white">Map</Link>
              <Link href="/navigation" className="hover:text-white">Navigation</Link>
              <Link href="/locations" className="hover:text-white">Locations</Link>
              <Link href="/dashboard" className="hover:text-white">Dashboard</Link>
            </div>
          </div>
          <div>
            <div className="text-sm font-semibold text-white">Legal</div>
            <div className="mt-3 grid gap-2 text-sm text-zinc-400">
              <span>Privacy</span><span>Terms</span><span>Contact</span>
            </div>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row gap-2 justify-between text-xs text-zinc-500">
          <span>© 2026 CampusNav. All rights reserved.</span>
          <span>Sample coordinates for demo only — not a real university map.</span>
        </div>
      </div>
    </footer>
  )
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#fcfcfc] flex flex-col antialiased">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
