"use client";
import { useEffect } from "react";

export default function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => console.log("[PWA] SW registered", reg.scope))
        .catch((err) => console.log("[PWA] SW failed", err));
    }
  }, []);
  return null;
}
