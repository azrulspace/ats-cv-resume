import type { Metadata } from 'next';
import { Suspense } from 'react';
// Geist is bundled with the app (not fetched from Google Fonts), so builds work offline.
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { TooltipProvider } from '@/components/ui/tooltip';
import './globals.css';

const geistSans = GeistSans;
const geistMono = GeistMono;

export const metadata: Metadata = {
  title: 'ResumeATS — Build ATS-Ready Resumes',
  description: 'Create professional, ATS-friendly resumes that get noticed by recruiters.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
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
