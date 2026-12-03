import type { Metadata } from "next";
import localFont from "next/font/local";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { ThemeBootstrap } from "@/components/theme-bootstrap";
import { SpeedInsights } from "@vercel/speed-insights/next";

const dmMono = localFont({
  src: [
    { path: "../../public/fonts/notebooks-ui/DMMono-Regular.ttf", weight: "400" },
    { path: "../../public/fonts/notebooks-ui/DMMono-Medium.ttf", weight: "500" },
  ],
  variable: "--font-dm-mono",
  display: "swap",
  preload: false,
});
const dmSans = localFont({
  src: "../../public/fonts/notebooks-ui/DMSans-Variable.ttf",
  weight: "100 1000",
  variable: "--font-dm-sans",
  display: "swap",
  preload: false,
});
const manrope = localFont({
  src: "../../public/fonts/notebooks-ui/Manrope-Variable.ttf",
  weight: "200 800",
  variable: "--font-manrope",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "NoteBooks — A calmer place to study",
  description: "Browse a growing library of clear, structured learning resources.",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.png",
    apple: "/favicon.png",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${dmMono.variable} ${dmSans.variable} ${manrope.variable}`}>
        <ThemeBootstrap />
        {children}
        <ServiceWorkerRegistration />
        {process.env.VERCEL === "1" && <SpeedInsights />}
      </body>
    </html>
  );
}
