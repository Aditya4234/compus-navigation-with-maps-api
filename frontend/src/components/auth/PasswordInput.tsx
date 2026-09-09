"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

type Props = {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  required?: boolean;
  autoComplete?: string;
};

export default function PasswordInput({ id="password", value, onChange, placeholder="Enter your password", label="Password", error, required, autoComplete="current-password" }: Props) {
  const [show, setShow] = useState(false);
  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-zinc-900 mb-1.5">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full pr-10 pl-3.5 py-3 bg-white border rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent placeholder:text-zinc-500 transition-all ${
            error ? "border-red-300 focus:ring-red-500/20 bg-red-50/30" : "border-zinc-200 focus:ring-indigo-500/20 focus:border-indigo-300"
          }`}
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-700 hover:bg-zinc-50 transition-colors"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}
