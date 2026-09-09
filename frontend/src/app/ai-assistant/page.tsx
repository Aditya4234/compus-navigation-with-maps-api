"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function AIAssistantRedirect(){
  const r=useRouter();
  useEffect(()=>{ r.replace("/ai"); },[r]);
  return <div className="max-w-[1600px] mx-auto p-6 text-sm text-zinc-600">Redirecting to AI Assistant…</div>;
}
