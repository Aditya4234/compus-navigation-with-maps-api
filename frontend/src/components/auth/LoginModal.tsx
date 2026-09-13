"use client";
import { useState } from "react";
import { X, Loader2, Eye, EyeOff } from "lucide-react";
import { CLERK_ENABLED } from "@/lib/clerk";
import { ClerkSignInCard } from "./ClerkAuth";

type Props = {
  onClose: () => void;
  onLegacyLogin?: (email: string, password: string) => Promise<unknown>;
};

/**
 * Login popup shown when an unauthenticated user triggers a location search.
 * After a successful login the modal closes without navigating elsewhere; the
 * pending search (if any) runs on the same page.
 */
export default function LoginModal({ onClose, onLegacyLogin }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter your University ID and password.");
      return;
    }
    setBusy(true);
    try {
      await onLegacyLogin?.(email.trim(), password);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message;
      setError(typeof msg === "string" ? msg : "Invalid University ID or password.");
    } finally {
      setBusy(false);
    }
  };

  const currentRedirect = typeof window !== "undefined"
    ? window.location.pathname + window.location.search
    : "/";

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Login required">
      <div className="absolute inset-0 bg-zinc-900/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-[420px] bg-white rounded-2xl shadow-2xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600 hover:bg-zinc-200 transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-5 pr-8">
          <h2 className="text-lg font-bold tracking-tight text-zinc-900">Login required</h2>
          <p className="text-sm text-zinc-600 mt-0.5">Sign in to search and navigate the campus — you&apos;ll stay on this page.</p>
        </div>

        {CLERK_ENABLED ? (
          <ClerkSignInCard fallbackRedirectUrl={currentRedirect} />
        ) : (
          <form onSubmit={submit} noValidate className="space-y-3">
            <div>
              <label htmlFor="gate-uid" className="block text-[13px] font-medium text-zinc-700 mb-1.5">University ID / Email</label>
              <input
                id="gate-uid"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
                placeholder="Your University ID..."
                autoComplete="username"
                className="w-full h-[44px] px-3.5 rounded-xl border bg-white text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#6475e8] focus:ring-2 focus:ring-[#6475e8]/15 border-[#d5d9e2]"
              />
            </div>
            <div>
              <label htmlFor="gate-pwd" className="block text-[13px] font-medium text-zinc-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  id="gate-pwd"
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
                  placeholder="Password"
                  autoComplete="current-password"
                  className="w-full h-[44px] px-3.5 pr-10 rounded-xl border bg-white text-sm placeholder:text-zinc-400 focus:outline-none focus:border-[#6475e8] focus:ring-2 focus:ring-[#6475e8]/15 border-[#d5d9e2]"
                />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600" aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              <div className="mt-2 text-right">
                <a href="/forgot-password" className="text-[13px] text-[#6475e8] hover:underline">Forgot password?</a>
              </div>
            </div>

            {error && <div role="alert" className="text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-[44px] rounded-xl bg-[#6475e8] hover:bg-[#5766d8] active:scale-[0.99] text-white text-[15px] font-medium transition disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in...</> : "Login"}
            </button>
            <p className="text-[11.5px] text-zinc-500 text-center pt-1">New here? <a href="/register" className="font-medium text-[#6475e8] hover:underline">Create an account</a></p>
          </form>
        )}
      </div>
    </div>
  );
}