import type { Metadata } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  preload: false,
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Ring Zero | Security community",
    template: "%s | Ring Zero",
  },
  description: "An open cybersecurity community for practitioners, teams, and CTF competitors.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${jetbrainsMono.variable} dark app-theme h-full antialiased`}
    >
      <body suppressHydrationWarning>
        {children}
        <Toaster theme="dark" position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
