import type { Metadata } from "next";
import "./globals.css";
import { AppToaster } from "@/components/app-toaster";
import { ClientProviders } from "@/components/client-providers";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "space data - لوحة التحكم",
  description: "لوحة تحكم إدارة الزوار والمحادثات الفورية",
  openGraph: {
    title: "space data - لوحة التحكم",
    description: "لوحة تحكم إدارة الزوار والمحادثات الفورية",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { url, anonKey } = getSupabasePublicConfig();

  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}})()`,
          }}
        />
      </head>
      <body>
        <ClientProviders supabasePublicConfig={{ url, anonKey }}>
          {children}
          <AppToaster />
        </ClientProviders>
      </body>
    </html>
  );
}
