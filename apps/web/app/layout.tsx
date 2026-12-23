import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DineFlow AI — The Intelligent Operating System for Restaurants",
  description:
    "AI-powered restaurant operations platform with multimodal menu digitization, LangGraph workflows, MCP tooling, and real-time operational analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
