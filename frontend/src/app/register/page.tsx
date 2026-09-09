import type { Metadata, Viewport } from "next";
import RegisterClient from "./RegisterClient";

export const metadata: Metadata = {
  title: "Create Account | CampusNav",
  description: "Join CampusNav and navigate MUIT Lucknow smarter — indoor and outdoor campus navigation",
};

export const viewport: Viewport = {
  themeColor: "#4F46E5",
};

export default function RegisterPage() {
  return <RegisterClient />;
}
