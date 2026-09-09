import type { Metadata, Viewport } from "next";
import LoginClient from "./LoginClient";

export const metadata: Metadata = {
  title: "Login | CampusNav",
  description: "Campus navigation for MUIT Lucknow — Sign in to CampusNav",
};

export const viewport: Viewport = {
  themeColor: "#4F46E5",
};

export default function LoginPage() {
  return <LoginClient />;
}
