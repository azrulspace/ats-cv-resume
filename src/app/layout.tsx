import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
// Geist is bundled with the app (not fetched from Google Fonts), so builds work offline.
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { TooltipProvider } from '@/components/ui/tooltip';
import { THEME_INIT_SCRIPT } from '@/lib/theme';
import { LOCALE_INIT_SCRIPT } from '@/lib/i18n/config';
import './globals.css';

const geistSans = GeistSans;
const geistMono = GeistMono;

export const metadata: Metadata = {
  title: 'Ordalincv — Build a CV that moves you forward',
  description: 'Create a structured, professional CV from a blank page or import the PDF or Word CV you already have, then edit every detail and export it.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the theme script sets the class and color-scheme before React loads.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* The layout is static, so the page language (lang) is set from the URL or cookie before paint. */}
        <script dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }} />
      </head>
      <body className="h-full bg-background text-foreground antialiased">
        <TooltipProvider>
          <Suspense>
            {children}
          </Suspense>
        </TooltipProvider>
      </body>
    </html>
  );
}
