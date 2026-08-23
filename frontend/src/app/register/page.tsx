"use client";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";
export default function Register(){
  const {register}=useAuth();
  const router=useRouter();
  const [form,setForm]=useState({name:"",email:"",password:"",role:"STUDENT"});
  const [err,setErr]=useState("");
  const [loading,setLoading]=useState(false);
  const submit=async(e:any)=>{
    e.preventDefault(); setErr(""); setLoading(true);
    try{ await register(form); router.push("/dashboard"); }catch(e:any){ setErr(e.response?.data?.detail || "Registration failed");}
    finally{setLoading(false);}
  };
  return (
    <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded-xl border shadow">
      <h1 className="text-2xl font-bold">Create account</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input placeholder="Full name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="w-full border rounded-lg px-3 py-2" required/>
        <input placeholder="Email" type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="w-full border rounded-lg px-3 py-2" required/>
        <input placeholder="Password" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="w-full border rounded-lg px-3 py-2" required/>
        <select value={form.role} onChange={e=>setForm({...form,role:e.target.value})} className="w-full border rounded-lg px-3 py-2">
          <option value="STUDENT">Student</option>
          <option value="FACULTY">Faculty</option>
          <option value="VISITOR">Visitor</option>
          <option value="ADMIN">Admin</option>
        </select>
        {err && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{err}</div>}
        <button disabled={loading} className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700">{loading?"Creating...":"Register"}</button>
      </form>
      <div className="mt-4 text-sm text-center">Already have account? <Link href="/login" className="text-indigo-600">Login</Link></div>
    </div>
  )
}
