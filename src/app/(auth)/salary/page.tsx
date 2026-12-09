import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import AppNav from '@/components/layout/AppNav';
import SalaryInsights from '@/components/salary/SalaryInsights';
import { getI18n } from '@/lib/i18n/server';
import { suggestFamily } from '@/lib/salary/estimate';
import type { Profile } from '@/types/resume';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.salary.title };
}

/**
 * Salary insights without AI (v1.3.5): estimates from curated official benchmarks, computed in
 * the browser. The role is suggested from the most recently edited resume's professional title.
 */
export default async function SalaryPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: profile }, { data: latest }, { t }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase
      .from('resumes')
      .select('title, resume_sections(section_type, resume_entries(content))')
      .eq('resume_sections.section_type', 'personal_info')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    getI18n(),
  ]);

  const sections = (latest?.resume_sections ?? []) as { resume_entries: { content: unknown }[] }[];
  const content = sections[0]?.resume_entries?.[0]?.content as { professional_title?: unknown } | undefined;
  const professionalTitle = typeof content?.professional_title === 'string' ? content.professional_title : '';
  const initialFamily = suggestFamily(professionalTitle) ?? suggestFamily(latest?.title ?? '');

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav profile={profile as Profile | null} />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t.salary.title}</h1>
        <p className="mt-1 mb-6 max-w-2xl text-sm text-muted-foreground">{t.salary.intro}</p>
        <SalaryInsights initialFamily={initialFamily} suggested={initialFamily !== null} />
      </main>
    </div>
  );
}
