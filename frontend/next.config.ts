import type { NextConfig } from "next";
// Backend origin reached server-side (safe to keep localhost even when the
// app is served to phones on the LAN). Override via BACKEND_API_URL if needed.
const backendUrl = (process.env.BACKEND_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Performance: optimize package imports (tree-shake lucide/axios)
  experimental: {
    optimizePackageImports: ["lucide-react", "axios"],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-site" },
          // CSP: allow self + google maps + clerk + api
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://maps.googleapis.com https://maps.gstatic.com https://*.clerk.accounts.dev https://*.clerk.dev",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.clerk.accounts.dev",
              "img-src 'self' data: https://maps.gstatic.com https://maps.googleapis.com https://img.clerk.com https://*.clerk.accounts.dev https://*.clerk.dev",
              "connect-src 'self' http://localhost:8000 http://localhost:8001 https://maps.googleapis.com https://routes.googleapis.com https://fonts.googleapis.com https://*.clerk.accounts.dev wss://*.clerk.accounts.dev https://*.clerk.dev",
              "font-src 'self' https://fonts.gstatic.com data: https://*.clerk.accounts.dev",
              "frame-src 'self' https://www.google.com https://*.clerk.accounts.dev https://accounts.clerk.com",
            ].join("; "),
          },
          // HSTS (only effective over HTTPS, but good practice)
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};
export default nextConfig;
