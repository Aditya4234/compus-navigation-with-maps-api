"use client";
import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import MobileBottomNav from "./MobileBottomNav";
import Link from "next/link";
import { MapPin } from "lucide-react";

const AUTH_ROUTES = ["/login","/register","/forgot-password","/reset-password"];

function Footer(){
  return (
    <footer className="bg-white border-t border-zinc-200">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4">
        <div className="flex flex-col sm:flex-row justify-between gap-2 text-xs text-zinc-500">
          <span>© 2026 CampusNav</span>
          <span className="flex gap-4"><Link href="#" className="hover:text-zinc-900">Privacy</Link><Link href="#" className="hover:text-zinc-900">Terms</Link><Link href="#" className="hover:text-zinc-900">Contact</Link></span>
        </div>
      </div>
    </footer>
  )
}
function AuthFooter(){
  return (
    <footer className="bg-[#fcfcfc] border-t border-zinc-200 py-4">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row justify-between gap-2 text-xs text-zinc-500">
        <span>© 2026 CampusNav</span>
        <span className="flex gap-4"><span>Privacy</span><span>Terms</span><span>Contact</span></span>
      </div>
    </footer>
  )
}
function AuthHeader(){
  return (
    <header className="sticky top-0 z-50 bg-white border-b border-zinc-200">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-[56px] flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center"><MapPin className="w-4 h-4 text-white"/></span>
          <span className="font-bold text-sm">CampusNav</span>
        </Link>
        <Link href="/" className="text-sm font-medium text-zinc-700 hover:text-zinc-900 border px-4 py-2 rounded-full">Back to Home</Link>
      </div>
    </header>
  )
}
export default function ConditionalChrome({children}:{children:React.ReactNode}){
  const pathname = usePathname();
  const isAuth = AUTH_ROUTES.some(p=> pathname===p || pathname.startsWith(p+"/"));
  if(isAuth) return <><AuthHeader/><main className="flex-1">{children}</main><AuthFooter/></>;
  return <><Navbar/><main className="flex-1" id="main-content">{children}</main><Footer/><MobileBottomNav/></>;
}
