import type { Metadata } from 'next';
import LandingPage from '@/components/landing/LandingPage';
import { getDictionary } from '@/lib/i18n/dictionaries';

const t = getDictionary('en').landing;

export const metadata: Metadata = {
  title: t.meta.title,
  description: t.meta.description,
  alternates: { languages: { en: '/', id: '/id' } },
};

// English landing page (static). Visitors who chose Indonesian are sent to /id by src/proxy.ts.
export default function Page() {
  return <LandingPage locale="en" />;
}
