import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { BrandingHydrator } from "@/components/BrandingHydrator";
import { Toaster } from "@/components/ui/Toaster";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KhmerOneDigital",
  description: "Enterprise Admin & HR Control Portal",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <BrandingHydrator />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
