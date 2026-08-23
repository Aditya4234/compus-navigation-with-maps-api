"use client";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";
export default function Login(){
  const {login}=useAuth();
  const router=useRouter();
  const [email,setEmail]=useState("admin@campusnav.edu");
  const [password,setPassword]=useState("admin123");
  const [err,setErr]=useState("");
  const [loading,setLoading]=useState(false);
  const submit=async(e:any)=>{
    e.preventDefault(); setErr(""); setLoading(true);
    try{ await login(email,password); router.push("/dashboard"); }catch(e:any){ setErr(e.response?.data?.detail || "Login failed");}
    finally{setLoading(false);}
  };
  return (
    <div className="max-w-md mx-auto mt-16 p-6 bg-white rounded-xl border shadow">
      <h1 className="text-2xl font-bold">Login to CampusNav</h1>
      <p className="text-sm text-gray-500">Demo: admin@campusnav.edu / admin123 | student@campusnav.edu / student123</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email" className="w-full border rounded-lg px-3 py-2"/>
        <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password" className="w-full border rounded-lg px-3 py-2"/>
        {err && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{err}</div>}
        <button disabled={loading} className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700">{loading?"Signing in...":"Login"}</button>
      </form>
      <div className="mt-4 text-sm text-center">No account? <Link href="/register" className="text-indigo-600">Register</Link></div>
    </div>
  )
}
