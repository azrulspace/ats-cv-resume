import type { Metadata } from 'next';
import LandingPage from '@/components/landing/LandingPage';
import { getDictionary } from '@/lib/i18n/dictionaries';

const t = getDictionary('id').landing;

export const metadata: Metadata = {
  title: t.meta.title,
  description: t.meta.description,
  alternates: { languages: { en: '/', id: '/id' } },
};

// Indonesian landing page (static).
export default function Page() {
  return <LandingPage locale="id" />;
}
