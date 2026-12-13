import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HeatSafe India | Outdoor worker safety",
  description: "Practical heat-safety intelligence for outdoor workers and supervisors.",
  applicationName: "HeatSafe India",
  manifest: "/manifest.webmanifest"
};

export const viewport: Viewport = {
  themeColor: "#10251e",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
