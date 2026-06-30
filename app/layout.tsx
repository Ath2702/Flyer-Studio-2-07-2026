import type { Metadata } from "next";
import { Noto_Sans_Devanagari } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { APP_BRAND } from "@/lib/brand";
import { ThemeProvider } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});
const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  preload: false,
  display: "swap",
});

export const metadata: Metadata = {
  title: APP_BRAND.name,
  description: APP_BRAND.description,
  icons: {
    icon: APP_BRAND.logoMarkSrc,
    apple: APP_BRAND.logoMarkSrc,
    shortcut: APP_BRAND.logoMarkSrc,
  },
};

function getSupabasePreconnect() {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) return null;
  try {
    const url = new URL(value);
    return {
      origin: url.origin,
      dnsPrefetch: `//${url.host}`,
    };
  } catch {
    return null;
  }
}

const supabasePreconnect = getSupabasePreconnect();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn(geistSans.variable, geistMono.variable, notoDevanagari.variable)} suppressHydrationWarning>
      {supabasePreconnect ? (
        <head>
          <link rel="preconnect" href={supabasePreconnect.origin} crossOrigin="anonymous" />
          <link rel="dns-prefetch" href={supabasePreconnect.dnsPrefetch} />
        </head>
      ) : null}
      <body className="antialiased transition-colors duration-300">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
