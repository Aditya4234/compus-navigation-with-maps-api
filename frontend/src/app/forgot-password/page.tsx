import type { Metadata, Viewport } from "next";
import ForgotClient from "./ForgotClient";

export const metadata: Metadata = {
  title: "Forgot Password | CampusNav",
  description: "Reset your CampusNav password",
};

export const viewport: Viewport = {
  themeColor: "#4F46E5",
};

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-[calc(100vh-68px-56px)] flex items-center justify-center px-4 py-12 bg-[#fcfcfc]">
      <ForgotClient />
    </div>
  );
}
