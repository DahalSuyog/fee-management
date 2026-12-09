import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "School Fee Management",
  description: "Manage students, fees, invoices and payments",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
