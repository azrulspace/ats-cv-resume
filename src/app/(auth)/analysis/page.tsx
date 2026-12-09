import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import AppNav from '@/components/layout/AppNav';
import AnalysisHome from '@/components/analysis/AnalysisHome';
import { getI18n } from '@/lib/i18n/server';
import { aiPolicy } from '@/lib/ai/config';
import { quotaStatus } from '@/lib/ai/usage';
import { listAnalyses } from '@/lib/analysis/service';
import type { Profile } from '@/types/resume';

export default async function AnalysisPage({ searchParams }: { searchParams: Promise<{ resume?: string }> }) {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const policy = aiPolicy();
  const [{ data: profile }, { data: resumes }, reports, quota, { locale, t }, { resume: preselect }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('resumes').select('id, title, updated_at').order('updated_at', { ascending: false }).limit(100),
    listAnalyses(supabase),
    policy.enabled ? quotaStatus(supabase, user.id, 'analysis') : Promise.resolve(null),
    getI18n(),
    searchParams,
  ]);

  // Available only where AI may run, the quota ledger exists and the reports table exists.
  const setUp = reports !== null && (quota?.setUp ?? false);
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav profile={profile as Profile | null} />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t.analysis.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t.analysis.intro}</p>
        <AnalysisHome
          userId={user.id}
          resumes={(resumes ?? []).map(r => ({ id: r.id, title: r.title }))}
          reports={reports ?? []}
          availability={!policy.enabled ? 'unavailable' : !setUp ? 'not_set_up' : 'ready'}
          testMode={policy.testMode}
          quota={setUp && quota ? { remaining: quota.remaining, resetsAt: quota.resetsAt } : null}
          defaultLanguage={locale}
          preselectResumeId={preselect && /^[0-9a-f-]{36}$/i.test(preselect) ? preselect : null}
        />
      </main>
    </div>
  );
}
