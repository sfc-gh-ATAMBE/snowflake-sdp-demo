import type { Metadata } from "next";
import "./globals.css";
import { ClientProviders } from "./providers";

export const metadata: Metadata = {
  title: "SDP - {{COMPANY_SHORT}}",
  description: "AI-powered financial planning and decision fabric",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}
