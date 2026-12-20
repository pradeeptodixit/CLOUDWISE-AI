import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CLOUDWISE AI — Created & Engineered by Pradeepto Dixit",
  description:
    "Intelligent Cloud Cost & Architecture Optimisation Platform for ABES Cloud Hackathon 2026 (Problem Statement 2: CloudWise). Think Smarter. Scale Better. Spend Wisely.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-obsidian text-slate-100 min-h-screen">
        {children}
      </body>
    </html>
  );
}
