import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import AppNav from '@/components/layout/AppNav';
import AnalysisReportView from '@/components/analysis/AnalysisReportView';
import { getAnalysis, listAnalyses, reportFreshness } from '@/lib/analysis/service';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Profile } from '@/types/resume';

/** A saved report. Reads the database only: no AI call and no quota use. */
export default async function AnalysisReportPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect('/analysis');

  const [record, { data: profile }] = await Promise.all([
    getAnalysis(supabase, id),
    supabase.from('profiles').select('*').eq('id', user.id).single(),
  ]);
  // RLS: another user's report is "not found".
  if (!record) redirect('/analysis');
  const dict = getDictionary(record.language);
  // Whether the linked resume changed since this report, and the resume's other reports (history).
  const [freshness, history] = await Promise.all([
    reportFreshness(supabase, record),
    record.resumeId ? listAnalyses(supabase, { resumeId: record.resumeId, limit: 20 }) : Promise.resolve(null),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav profile={profile as Profile | null} />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-8">
        {/* PDF labels follow the report's language, which can differ from the app language. */}
        <AnalysisReportView
          record={record}
          pdfText={{ ...dict.analysis, improve: dict.improve, levels: dict.salary.seniorities, summaryFormula: dict.guidance.summary.formula }}
          freshness={freshness}
          history={history ?? []}
        />
      </main>
    </div>
  );
}
