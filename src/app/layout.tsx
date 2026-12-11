import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mini Live Watchlist",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Browser extensions can add attributes to <html> before React hydrates.
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
