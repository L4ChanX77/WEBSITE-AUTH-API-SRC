import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "XANOUAR KEYAUTH SQL — License Control",
  description: "A secure, project-aware license management and authentication control panel.",
  applicationName: "XANOUAR KEYAUTH SQL",
  icons: { icon: "/xanouar-dragon.webp", shortcut: "/xanouar-dragon.webp" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#12080b",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" dir="ltr"><body>{children}</body></html>;
}
