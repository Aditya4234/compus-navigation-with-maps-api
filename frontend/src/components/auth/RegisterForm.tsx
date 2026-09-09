"use client";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Check, X } from "lucide-react";

function getErrorMessage(err: any): string {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") {
    if (detail.toLowerCase().includes("already") || detail.toLowerCase().includes("exists")) return detail;
    if (detail.toLowerCase().includes("university")) return detail;
    return detail;
  }
  if (err?.friendly) return err.friendly;
  if (err?.message === "Network Error") return "Unable to connect to CampusNav services. Please try again.";
  if (!err?.response) return "Unable to connect to CampusNav services. Please try again.";
  return "Registration failed. Please try again.";
}

type Strength = "weak" | "fair" | "strong" | null;

function getPasswordStrength(pw: string): { strength: Strength; label: string; color: string; checks: { label: string; passed: boolean }[] } {
  const checks = [
    { label: "At least 8 characters", passed: pw.length >= 8 },
    { label: "One uppercase letter", passed: /[A-Z]/.test(pw) },
    { label: "One number", passed: /[0-9]/.test(pw) },
  ];
  const passed = checks.filter((c) => c.passed).length;
  if (!pw) return { strength: null, label: "", color: "", checks };
  if (passed === 3) return { strength: "strong", label: "Strong", color: "bg-emerald-500", checks };
  if (passed === 2) return { strength: "fair", label: "Fair", color: "bg-amber-500", checks };
  return { strength: "weak", label: "Weak", color: "bg-red-500", checks };
}

const ROLES = [
  { value: "STUDENT", label: "Student" },
  { value: "FACULTY", label: "Faculty" },
  { value: "STAFF", label: "Staff" },
] as const;

export default function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "STUDENT" as string });
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; role?: string }>({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);

  const allowedDomain = (process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN || "").trim().replace(/^@/, "");
  const strengthInfo = useMemo(() => getPasswordStrength(form.password), [form.password]);

  const validate = () => {
    const next: typeof errors = {};
    if (!form.name.trim()) next.name = "Please enter your full name.";
    else if (form.name.trim().length < 2) next.name = "Name must be at least 2 characters.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!form.email.trim()) next.email = "Please enter your university email.";
    else if (!emailRegex.test(form.email.trim())) next.email = "Please enter a valid university email.";
    else if (allowedDomain && !form.email.trim().toLowerCase().endsWith(`@${allowedDomain.toLowerCase()}`)) {
      next.email = `Please use your university email address (@${allowedDomain})`;
    }
    if (!form.password) next.password = "Please create a password.";
    else {
      if (form.password.length < 8) next.password = "Password must be at least 8 characters.";
      else if (!/[A-Z]/.test(form.password)) next.password = "Password must include one uppercase letter.";
      else if (!/[0-9]/.test(form.password)) next.password = "Password must include one number.";
    }
    if (!form.role) next.role = "Please select an account type.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError("");
    if (!validate()) return;
    setLoading(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim().toLowerCase(), password: form.password, role: form.role };
      await register(payload);
      // Role-based redirect: preserve existing behavior (dashboard), admin will be handled via role
      router.push("/dashboard");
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
          <h1 className="text-[24px] font-bold tracking-tight text-zinc-900">Create your account</h1>
          <p className="text-sm text-zinc-600 mt-1">Join CampusNav and navigate MUIT smarter.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {/* Full Name */}
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-zinc-900 mb-1.5">
              Full name <span className="text-red-600">*</span>
            </label>
            <input
              id="reg-name"
              value={form.name}
              onChange={(e) => { setForm({ ...form, name: e.target.value }); if (errors.name) setErrors((p) => ({ ...p, name: undefined })); }}
              placeholder="Enter your full name"
              autoComplete="name"
              required
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : undefined}
              className={`w-full px-3.5 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent placeholder:text-zinc-500 transition-all ${
                errors.name ? "border-red-300 focus:ring-red-500/20 bg-red-50/30" : "border-zinc-200 focus:ring-indigo-500/20 focus:border-indigo-300"
              }`}
            />
            {errors.name && <p id="name-error" className="mt-1.5 text-xs text-red-600">{errors.name}</p>}
          </div>

          {/* University Email */}
          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-zinc-900 mb-1.5">
              University email <span className="text-red-600">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              value={form.email}
              onChange={(e) => { setForm({ ...form, email: e.target.value }); if (errors.email) setErrors((p) => ({ ...p, email: undefined })); if (apiError) setApiError(""); }}
              placeholder="you@muit.ac.in"
              autoComplete="email"
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : "email-hint"}
              className={`w-full px-3.5 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent placeholder:text-zinc-500 transition-all ${
                errors.email ? "border-red-300 focus:ring-red-500/20 bg-red-50/30" : "border-zinc-200 focus:ring-indigo-500/20 focus:border-indigo-300"
              }`}
            />
            <p id="email-hint" className="mt-1.5 text-xs text-zinc-500">Use your university email address</p>
            {errors.email && <p id="email-error" className="mt-1 text-xs text-red-600">{errors.email}</p>}
          </div>

          {/* Password */}
          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-zinc-900 mb-1.5">
              Password <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPw ? "text" : "password"}
                value={form.password}
                onChange={(e) => { setForm({ ...form, password: e.target.value }); if (errors.password) setErrors((p) => ({ ...p, password: undefined })); if (apiError) setApiError(""); }}
                placeholder="Create a strong password"
                autoComplete="new-password"
                required
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? "password-error" : "password-strength"}
                className={`w-full pr-10 pl-3.5 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent placeholder:text-zinc-500 transition-all ${
                  errors.password ? "border-red-300 focus:ring-red-500/20 bg-red-50/30" : "border-zinc-200 focus:ring-indigo-500/20 focus:border-indigo-300"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-700 hover:bg-zinc-50 transition-colors"
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Strength indicator */}
            {form.password && (
              <div id="password-strength" className="mt-2">
                <div className="flex gap-1">
                  <div className={`h-1.5 flex-1 rounded-full transition-colors ${strengthInfo.strength === "weak" ? "bg-red-500" : strengthInfo.strength ? "bg-zinc-200" : "bg-zinc-200"}`} />
                  <div className={`h-1.5 flex-1 rounded-full transition-colors ${strengthInfo.strength === "fair" ? "bg-amber-500" : strengthInfo.strength === "strong" ? "bg-emerald-500" : "bg-zinc-200"}`} />
                  <div className={`h-1.5 flex-1 rounded-full transition-colors ${strengthInfo.strength === "strong" ? "bg-emerald-500" : "bg-zinc-200"}`} />
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className={`text-xs font-medium ${strengthInfo.strength === "weak" ? "text-red-600" : strengthInfo.strength === "fair" ? "text-amber-600" : strengthInfo.strength === "strong" ? "text-emerald-600" : "text-zinc-500"}`}>
                    {strengthInfo.label}
                  </span>
                  <span className="text-xs text-zinc-500">{form.password.length}/32</span>
                </div>
              </div>
            )}

            {/* Requirements */}
            <div className="mt-2 space-y-1">
              {strengthInfo.checks.map((c) => (
                <div key={c.label} className={`flex items-center gap-1.5 text-xs ${c.passed ? "text-emerald-600" : "text-zinc-500"}`}>
                  {c.passed ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5 text-zinc-400" />}
                  {c.label}
                </div>
              ))}
            </div>
            {errors.password && <p id="password-error" className="mt-1.5 text-xs text-red-600">{errors.password}</p>}
          </div>

          {/* Role segmented control */}
          <div>
            <label className="block text-sm font-medium text-zinc-900 mb-1.5">
              Account type <span className="text-red-600">*</span>
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 rounded-xl" role="radiogroup" aria-label="Account type">
              {ROLES.map((r) => {
                const active = form.role === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => { setForm({ ...form, role: r.value }); if (errors.role) setErrors((p) => ({ ...p, role: undefined })); }}
                    className={`py-2.5 rounded-lg text-sm font-medium transition-all ${
                      active ? "bg-white text-zinc-900 shadow-sm border border-zinc-200" : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
            {errors.role && <p className="mt-1.5 text-xs text-red-600">{errors.role}</p>}
          </div>

          {apiError && (
            <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
              {apiError}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 h-[50px] bg-indigo-600 text-white rounded-full text-sm font-semibold hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm group"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating account...
              </>
            ) : (
              <>
                Create account <span aria-hidden className="group-hover:translate-x-0.5 transition-transform">→</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-600">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </div>
      </div>

      <div className="mt-4 text-center text-xs text-zinc-500 px-4">
        By creating an account, you agree to CampusNav Terms and Privacy Policy.
      </div>
    </div>
  );
}
