import type { Metadata } from "next";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { AuthProvider } from "@/hooks/useAuth";
import RegisterSW from "@/components/pwa/RegisterSW";
import ConditionalChrome from "@/components/ui/ConditionalChrome";

export const metadata: Metadata = {
  title: "CampusNav — Smart Campus Navigation | MUIT Lucknow",
  description: "Intelligent indoor + outdoor campus navigation for MUIT Lucknow — Google Maps + custom indoor graph, A* routing, AI assistant",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CampusNav",
  },
  openGraph: {
    title: "CampusNav — MUIT Lucknow",
    description: "Indoor + outdoor navigation with floor maps, A* routing and AI guidance",
    type: "website",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192x192.png", sizes: "192x192" }],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://maps.googleapis.com" crossOrigin="" />
        <link rel="preconnect" href="https://maps.gstatic.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://maps.googleapis.com" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen bg-[#fcfcfc] flex flex-col antialiased pb-[72px] lg:pb-0">
        <RegisterSW />
        {clerkPublishableKey ? (
          <ClerkProvider publishableKey={clerkPublishableKey}>
            <AuthProvider>
              <ConditionalChrome>{children}</ConditionalChrome>
            </AuthProvider>
          </ClerkProvider>
        ) : (
          <AuthProvider>
            <ConditionalChrome>{children}</ConditionalChrome>
          </AuthProvider>
        )}
      </body>
    </html>
  );
}
