import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "LedgerLens — Invoice review & document Q&A",
  description: "Upload invoices, review flagged fields side by side with the source document, and ask your policy documents questions with page-level citations.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
