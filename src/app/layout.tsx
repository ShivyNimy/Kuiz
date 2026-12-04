import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kuiz — AI Quiz Studio & Adaptive Assessment Engine",
  description:
    "Generate any type of quiz on any topic or study notes with unlimited questions, live batch streaming, timed exams, flashcards, and an interactive AI Tutor.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-canvas text-ink selection:bg-brand/20 selection:text-brand">
        {children}
      </body>
    </html>
  );
}
