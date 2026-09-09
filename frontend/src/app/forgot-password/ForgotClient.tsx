"use client";
import { useState } from "react";
import { authAPI } from "@/lib/api";
import Link from "next/link";

export default function ForgotClient(){
  const [email,setEmail]=useState(""); const [token,setToken]=useState(""); const [np,setNp]=useState(""); const [msg,setMsg]=useState(""); const [step,setStep]=useState(1);
  const submitEmail=async(e:any)=>{e.preventDefault(); try{const r=await authAPI.forgot(email); setToken(r.data.reset_token||""); setMsg(r.data.reset_token?`Reset token (demo): ${r.data.reset_token}`:"If email exists, token sent"); if(r.data.reset_token) setStep(2);}catch(e:any){setMsg(e.response?.data?.detail||"Error")}};
  const submitReset=async(e:any)=>{e.preventDefault(); try{await authAPI.reset(token,np); setMsg("Password reset successful! Go to login"); setStep(3);}catch(e:any){setMsg(e.response?.data?.detail||"Error")}};
  return <div className="w-full max-w-[440px] bg-white border rounded-[24px] p-8">
    <h1 className="text-xl font-bold">Forgot password</h1>
    {step===1 && <form onSubmit={submitEmail} className="mt-4 space-y-3"><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@muit.in" className="w-full border rounded-xl px-3 py-3 text-sm"/><button className="w-full bg-indigo-600 text-white rounded-full h-11 font-semibold">Get reset token</button></form>}
    {step===2 && <form onSubmit={submitReset} className="mt-4 space-y-3"><input value={token} onChange={e=>setToken(e.target.value)} placeholder="Reset token" className="w-full border rounded-xl px-3 py-3 text-sm"/><input type="password" value={np} onChange={e=>setNp(e.target.value)} placeholder="New password (8+ chars)" className="w-full border rounded-xl px-3 py-3 text-sm"/><button className="w-full bg-indigo-600 text-white rounded-full h-11 font-semibold">Reset password</button></form>}
    {msg && <p className="mt-3 text-sm bg-zinc-50 border rounded-xl p-3 break-all">{msg}</p>}
    <Link href="/login" className="mt-4 inline-block text-sm text-indigo-600 font-medium">Back to login</Link>
  </div>
}
