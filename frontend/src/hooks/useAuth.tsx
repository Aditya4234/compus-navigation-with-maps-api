"use client";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { authAPI } from "@/lib/api";

type User = { id:number; name:string; email:string; role:string; department_id?:number|null };

type AuthContextType = {
  user: User | null;
  token: string | null;
  login: (username:string,password:string)=>Promise<User>;
  register: (data:any)=>Promise<void>;
  logout: ()=>void;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User|null>(null);
  const [token, setToken] = useState<string|null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(()=>{
    const t = localStorage.getItem("token");
    if(t){
      setToken(t);
      authAPI.me().then(r=>setUser(r.data)).catch((err:any)=>{
        // Network Error when backend down -> keep token but don't crash, just log
        if(err?.message==="Network Error" || err?.code==="ERR_NETWORK"){
          console.warn("Backend unreachable, skipping auth check");
          return;
        }
        localStorage.removeItem("token"); setToken(null);
      }).finally(()=>setLoading(false));
    } else setLoading(false);
  },[]);

  const login = async (username:string,password:string)=>{
    const res = await authAPI.login({username,password});
    localStorage.setItem("token", res.data.access_token);
    setToken(res.data.access_token);
    setUser(res.data.user);
    return res.data.user as User;
  };
  const register = async (data:any)=>{
    const res = await authAPI.register(data);
    localStorage.setItem("token", res.data.access_token);
    setToken(res.data.access_token);
    setUser(res.data.user);
  };
  const logout = ()=>{
    localStorage.removeItem("token");
    setUser(null); setToken(null);
  };
  return <AuthContext.Provider value={{user,token,login,register,logout,loading}}>{children}</AuthContext.Provider>
}

export const useAuth = ()=> useContext(AuthContext);
