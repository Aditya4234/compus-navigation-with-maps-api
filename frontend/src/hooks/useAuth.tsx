"use client";
import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { useAuth as useClerkAuth, useUser } from "@clerk/nextjs";
import { authAPI } from "@/lib/api";
import { CLERK_ENABLED } from "@/lib/clerk";
import LoginModal from "@/components/auth/LoginModal";

type User = { id:number; name:string; email:string; role:string; department_id?:number|null; student_id?:string|null; avatar_url?:string|null };

type AuthContextType = {
  user: User | null;
  token: string | null;
  login: (username:string,password:string)=>Promise<User>;
  register: (data:any)=>Promise<void>;
  logout: ()=>void;
  loading: boolean;
  /** Gate an action behind login. If authenticated, runs `afterLogin` immediately and returns true.
   *  If not, opens the login popup (no page navigation) and runs it after a successful login. */
  requireLogin: (afterLogin?: ()=>void)=>boolean;
};

const AuthContext = createContext<AuthContextType>(null!);

const readToken = () => (typeof window !== "undefined" ? localStorage.getItem("token") : null);

// --------------------------------------------------------------------------- //
// Login gate: opens a popup for logged-out actions, never navigates the user away.
// --------------------------------------------------------------------------- //
function useLoginGate(user: User | null, loading: boolean) {
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const fired = useRef(false);

  const fireNow = (cb: (() => void) | null) => {
    pending.current = null;
    fired.current = true;
    if (cb) cb();
  };

  const requireLogin = (afterLogin?: () => void): boolean => {
    if (user) { afterLogin?.(); return true; }
    pending.current = afterLogin ?? null;
    fired.current = false;
    if (!loading) setOpen(true);
    return false;
  };

  const close = () => {
    fired.current = true;
    pending.current = null;
    setOpen(false);
  };

  // Auth still restoring (e.g. Clerk session): wait, then open/handle once resolved.
  useEffect(() => {
    if (!pending.current || open) return;
    if (user) fireNow(pending.current);
    else if (!loading) { fired.current = true; setOpen(true); }
  }, [user, loading, open]);

  // Login succeeded while the popup is open -> close it and run the pending action.
  useEffect(() => {
    if (user && open && !fired.current) {
      fireNow(pending.current);
      setOpen(false);
    }
  }, [user, open]);

  return { open, requireLogin, close };
}

// --------------------------------------------------------------------------- //
// Legacy provider: local password auth (JWT) — used when Clerk is NOT configured.
// --------------------------------------------------------------------------- //
function LegacyProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User|null>(null);
  const [token, setToken] = useState<string|null>(null);
  const [loading, setLoading] = useState(true);
  const gate = useLoginGate(user, loading);

  useEffect(()=>{
    const t = localStorage.getItem("token");
    if(t){
      setToken(t);
      authAPI.me().then(r=>setUser(r.data)).catch((err:any)=>{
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
    if(res.status !== 200 || !res.data?.access_token){
      const msg = res.data?.detail || res.data?.message || "Invalid credentials";
      throw new Error(typeof msg === "string" ? msg : "Invalid university ID or password.");
    }
    localStorage.setItem("token", res.data.access_token);
    setToken(res.data.access_token);
    setUser(res.data.user);
    return res.data.user as User;
  };
  const register = async (data:any)=>{
    const res = await authAPI.register(data);
    if(res.status !== 200 || !res.data?.access_token){
      const msg = res.data?.detail || res.data?.message || "Registration failed";
      throw new Error(typeof msg === "string" ? msg : "Registration failed");
    }
    localStorage.setItem("token", res.data.access_token);
    setToken(res.data.access_token);
    setUser(res.data.user);
  };
  const logout = ()=>{
    localStorage.removeItem("token");
    setUser(null); setToken(null);
  };
  return (
    <AuthContext.Provider value={{user,token,login,register,logout,loading, requireLogin: gate.requireLogin}}>
      {children}
      {gate.open && <LoginModal onClose={gate.close} onLegacyLogin={(email, pwd)=>login(email, pwd)} />}
    </AuthContext.Provider>
  );
}

// --------------------------------------------------------------------------- //
// Clerk provider: sign-in/up + sessions handled by Clerk. The verified session
// token is bridged to the backend (POST /auth/clerk/session) which resolves the
// campus User (role, student_id) owned by users.clerk_user_id.
// --------------------------------------------------------------------------- //
function ClerkProviderInner({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const [user, setUser] = useState<User|null>(null);
  const [loading, setLoading] = useState(true);
  const gate = useLoginGate(user, loading);

  useEffect(()=>{
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function sync(){
      if (!isLoaded) return;
      if (!isSignedIn){ 
        if (!cancelled){ setUser(null); setLoading(false); }
        return;
      }
      try {
        const t = await getToken();
        if (!cancelled && t){
          localStorage.setItem("token", t);
          const res = await authAPI.clerkSession(t);
          if (!cancelled) setUser(res.data?.user ?? null);
        }
      } catch (err:any) {
        console.warn("[clerk] session->campus sync failed", err?.message||err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (isLoaded){
      sync();
      if (isSignedIn) timer = setInterval(sync, 30_000); // keep token fresh
    }
    return ()=>{ cancelled = true; if (timer) clearInterval(timer); };
  }, [isLoaded, isSignedIn, clerkUser?.id]);

  const login = async (): Promise<User> => { throw new Error("Use Clerk to sign in"); };
  const register = async (): Promise<void> => { throw new Error("Use Clerk to sign up"); };
  const logout = ()=>{
    localStorage.removeItem("token");
    setUser(null);
    signOut({ redirectUrl: "/login" }).catch(()=>{});
  };

  const value: AuthContextType = { user, token: readToken(), login, register, logout, loading, requireLogin: gate.requireLogin };
  return (
    <AuthContext.Provider value={value}>
      {children}
      {gate.open && <LoginModal onClose={gate.close} />}
    </AuthContext.Provider>
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Must mirror the layout.tsx choice: when Clerk keys are present wrap with
  // ClerkProvider and bridge through Clerk; otherwise use local password auth.
  return CLERK_ENABLED
    ? <ClerkProviderInner>{children}</ClerkProviderInner>
    : <LegacyProvider>{children}</LegacyProvider>;
}

export const useAuth = ()=> useContext(AuthContext);