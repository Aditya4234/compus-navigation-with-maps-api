"use client";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PasswordInput from "./PasswordInput";
import { Loader2 } from "lucide-react";
import { authService } from "@/services/authService";

function getErrorMessage(err: any): string {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") {
    if (detail.toLowerCase().includes("incorrect") || detail.toLowerCase().includes("invalid")) {
      return "Invalid email or password. Please try again.";
    }
    return detail;
  }
  if (err?.friendly) return err.friendly;
  if (err?.message === "Network Error") return "Unable to connect to CampusNav services. Please try again.";
  if (!err?.response) return "Unable to connect to CampusNav services. Please try again.";
  return "Invalid email or password. Please try again.";
}

export default function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const remembered = localStorage.getItem("campusnav_remember");
      if (remembered) { setEmail(remembered); setRemember(true); }
    } catch {}
  }, []);

  const validate = () => {
    const next: typeof errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) next.email = "Please enter your university email.";
    else if (!emailRegex.test(email.trim())) next.email = "Please enter a valid university email.";
    if (!password) next.password = "Please enter your password.";
    else if (password.length < 8) next.password = "Password must be at least 8 characters.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError("");
    if (!validate()) return;
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      if (remember) {
        try { localStorage.setItem("campusnav_remember", email); } catch {}
      }
      // After login open AI chat (template page) — location search happens there
      if (user?.role === "ADMIN") router.push("/admin");
      else router.push("/ai");
    } catch (err: any) {
      setApiError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[440px]">
      <div className="bg-white border border-zinc-200 rounded-[24px] shadow-sm p-6 sm:p-8">
        <div className="text-center sm:text-left">
          <h1 className="text-[24px] font-bold tracking-tight text-zinc-900">Welcome back</h1>
          <p className="text-sm text-zinc-600 mt-1">Sign in to continue to CampusNav</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-zinc-900 mb-1.5">
              University Email <span className="text-red-600">*</span>
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((p) => ({ ...p, email: undefined })); }}
              placeholder="you@muit.ac.in"
              autoComplete="email"
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              className={`w-full px-3.5 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent placeholder:text-zinc-500 transition-all ${
                errors.email ? "border-red-300 focus:ring-red-500/20 bg-red-50/30" : "border-zinc-200 focus:ring-indigo-500/20 focus:border-indigo-300"
              }`}
            />
            {errors.email && <p id="email-error" className="mt-1.5 text-xs text-red-600">{errors.email}</p>}
          </div>

          <PasswordInput
            id="password"
            value={password}
            onChange={(v) => { setPassword(v); if (errors.password) setErrors((p) => ({ ...p, password: undefined })); if (apiError) setApiError(""); }}
            placeholder="Enter your password"
            label="Password"
            error={errors.password}
            required
          />

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="w-4 h-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500" />
              Remember me
            </label>
            <Link href="/forgot-password" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
              Forgot password?
            </Link>
          </div>

          {apiError && (
            <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
              {apiError}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 h-[50px] bg-indigo-600 text-white rounded-full text-sm font-semibold hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-600">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Create account
          </Link>
        </div>
      </div>

      <div className="mt-4 text-center text-xs text-zinc-500 px-4">
        By signing in, you agree to CampusNav Terms and Privacy Policy.
      </div>
    </div>
  );
}
