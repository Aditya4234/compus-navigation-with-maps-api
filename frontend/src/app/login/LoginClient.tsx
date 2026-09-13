"use client";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { CLERK_ENABLED } from "@/lib/clerk";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ClerkAuthShell, ClerkSignInCard } from "@/components/auth/ClerkAuth";
import { Eye, EyeOff, Loader2, MapPin, Navigation } from "lucide-react";

export default function LoginClient() {
  const { login } = useAuth();
  const router = useRouter();
  const [universityId, setUniversityId] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ universityId?: string; password?: string }>({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);

  if (CLERK_ENABLED) {
    return <ClerkAuthShell><ClerkSignInCard /></ClerkAuthShell>;
  }

  const validate = () => {
    const n: typeof errors = {};
    if (!universityId.trim()) n.universityId = "Please enter your University ID.";
    if (!password) n.password = "Please enter your password.";
    else if (password.length < 6) n.password = "Password must be at least 6 characters.";
    setErrors(n);
    return Object.keys(n).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError("");
    if (!validate()) return;
    setLoading(true);
    try {
      const user = await login(universityId.trim(), password);
      if (user?.role === "ADMIN") router.push("/admin");
      else router.push("/dashboard");
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || "Invalid university ID or password.";
      setApiError(typeof msg === "string" ? msg : "Invalid university ID or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen overflow-x-hidden flex flex-col items-center justify-center px-4 py-10 relative"
      style={{
        backgroundColor: "#ececec",
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.035'/%3E%3C/svg%3E"), radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.06) 100%)`,
      }}
    >
      {/* Card */}
      <div className="w-[390px] max-w-[calc(100vw-32px)] bg-white rounded-[6px] shadow-[0_8px_30px_rgba(0,0,0,0.08)] px-[40px] py-[38px] max-[480px]:px-[22px] max-[480px]:py-[28px]">
        {/* Logo / Branding */}
        <div className="text-center mb-6">
          <div className="mx-auto w-11 h-11 rounded-lg bg-[#6475e8] flex items-center justify-center mb-3">
            <MapPin className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-[20px] font-bold text-zinc-900 tracking-tight flex items-center justify-center gap-1.5">
            CampusNav AI <Navigation className="w-4 h-4 text-[#6475e8] opacity-60" />
          </h1>
          <p className="text-[12.5px] text-zinc-500 mt-0.5">Campus Navigation &amp; Location Assistance</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="uid" className="block text-[13px] font-medium text-zinc-700 mb-1.5">University ID / Form No.</label>
            <input
              id="uid"
              value={universityId}
              onChange={(e) => { setUniversityId(e.target.value); if (errors.universityId) setErrors(p => ({ ...p, universityId: undefined })); }}
              placeholder="Please Enter Your University ID..."
              autoComplete="username"
              className={`w-full h-[46px] px-3.5 rounded-[5px] border bg-white text-[14px] placeholder:text-zinc-400 focus:outline-none focus:border-[#6475e8] focus:ring-2 focus:ring-[#6475e8]/15 transition ${errors.universityId ? "border-red-300" : "border-[#d5d9e2]"}`}
              aria-invalid={!!errors.universityId}
            />
            {errors.universityId && <p className="mt-1 text-xs text-red-600">{errors.universityId}</p>}
          </div>

          <div>
            <label htmlFor="pwd" className="block text-[13px] font-medium text-zinc-700 mb-1.5">Password</label>
            <div className="relative">
              <input
                id="pwd"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors(p => ({ ...p, password: undefined })); if (apiError) setApiError(""); }}
                placeholder="Password"
                autoComplete="current-password"
                className={`w-full h-[46px] px-3.5 pr-10 rounded-[5px] border bg-white text-[14px] placeholder:text-zinc-400 focus:outline-none focus:border-[#6475e8] focus:ring-2 focus:ring-[#6475e8]/15 transition ${errors.password ? "border-red-300" : "border-[#d5d9e2]"}`}
                aria-invalid={!!errors.password}
              />
              <button type="button" onClick={() => setShow(v => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
          </div>

          <div className="flex items-center justify-between pt-1">
            <Link href="/forgot-password" className="text-[13px] text-[#6475e8] hover:underline">Forgot Password?</Link>
            <span className="text-[11px] text-zinc-400 hidden sm:inline">Need help accessing your account?</span>
          </div>

          {apiError && <div role="alert" className="text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-[5px] px-3 py-2">{apiError}</div>}

          <button type="submit" disabled={loading} className="w-full h-[44px] rounded-[5px] bg-[#6475e8] hover:bg-[#5766d8] active:scale-[0.99] text-white text-[15px] font-medium transition disabled:opacity-60 flex items-center justify-center gap-2">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Logging in...</> : "Login"}
          </button>

          <div className="border-t border-zinc-200 pt-4 mt-2 text-center space-y-1">
            <p className="text-[11.5px] text-zinc-500">Note: Use your university credentials to access CampusNav AI.</p>
            <p className="text-[11.5px] text-zinc-400">CampusNav AI helps students, faculty and visitors navigate the campus easily.</p>
          </div>
        </form>
      </div>

      <footer className="mt-6 text-center text-xs text-zinc-500">
        <p>© 2026 CampusNav AI</p>
        <p className="text-[11px]">Campus Navigation System</p>
      </footer>
    </div>
  );
}
