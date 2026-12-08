import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const metadata: Metadata = {
  title: "LeadPilot AI: website assistant that turns questions into qualified leads",
  description:
    "Open-source AI website assistant: RAG answers with citations, LLM tool calling for lead capture, lead scoring and n8n automation. Built with Next.js and TypeScript.",
  openGraph: {
    title: "LeadPilot AI",
    description: "AI website assistant with RAG, tool calling and n8n lead automation.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
