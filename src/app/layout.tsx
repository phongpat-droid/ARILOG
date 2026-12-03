import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/contexts/I18nContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { SwRegister } from "@/components/pwa/SwRegister";

export const metadata: Metadata = {
  title: "ARILOG: WOD & PR Scanner",
  description:
    "Personal Functional Fitness, Hybrid Racing & Weightlifting Pocket Log with AI Whiteboard Scanner.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ARILOG",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1215",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-[#e2ecef] text-slate-900 antialiased selection:bg-[#009e96] selection:text-white">
        <I18nProvider>
          <AuthProvider>
            <SwRegister />
            {children}
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
