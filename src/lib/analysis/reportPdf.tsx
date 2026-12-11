'use client';

import React from 'react';
import { Document, Page, Text, View, StyleSheet, pdf, Font } from '@react-pdf/renderer';
import { CATEGORY_IDS, MIN_COVERAGE, WEIGHTS, scoreBand, type ScoreBand } from './rubric';
import type { AnalysisReport } from './schema';
import { formatDate, interpolate } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { SECTION_TITLES } from '@/lib/i18n/document';

/**
 * The analysis report as a print-friendly PDF, built in the browser from the saved report only
 * (no AI call, no other user's data). Labels are in the report's language. Uses the standard
 * Helvetica font (Western European characters, which covers Indonesian); characters outside it
 * are replaced so nothing renders as a blank box.
 */
export type ReportPdfText = Dictionary['analysis'] & {
  /** v1.4.1 sections (summary, length, experience, career level); left out when absent. */
  improve?: Dictionary['improve'];
  levels?: Dictionary['salary']['seniorities'];
  summaryFormula?: Dictionary['guidance']['summary']['formula'];
};

export interface ReportPdfData {
  language: Locale;
  createdAt: string;
  sourceLabel: string;
  overallScore: number | null;
  coverage: number;
  rubricVersion: string;
  model: string;
  report: AnalysisReport;
}

Font.registerHyphenationCallback(word => [word]);

const REPLACEMENTS: [RegExp, string][] = [[/→/g, '->'], [/←/g, '<-'], [/≥/g, '>='], [/≤/g, '<='], [/✓|✔/g, 'v'], [/[‐-‒]/g, '-'], [/ /g, ' ']];
// Printable ASCII, Latin-1, and the extra WinAnsi characters (dashes, quotes, bullet, ellipsis, euro, trademark).
const UNSUPPORTED = /[^\t\n\x20-\x7E¡-ÿ–—‘’‚“”„†‡•…‰€™]/g;

export function pdfSafe(s: string): string {
  let out = s;
  for (const [re, to] of REPLACEMENTS) out = out.replace(re, to);
  return out.replace(UNSUPPORTED, '?');
}

const styles = StyleSheet.create({
  page: { padding: 48, fontFamily: 'Helvetica', fontSize: 10, lineHeight: 1.4, color: '#111111' },
  title: { fontFamily: 'Helvetica-Bold', fontSize: 18, marginBottom: 4 },
  meta: { fontSize: 9, color: '#555555', marginBottom: 2 },
  h2: { fontFamily: 'Helvetica-Bold', fontSize: 12, marginTop: 16, marginBottom: 6, borderBottomWidth: 0.5, borderBottomColor: '#999999', paddingBottom: 2 },
  h3: { fontFamily: 'Helvetica-Bold', fontSize: 10.5, marginTop: 10, marginBottom: 3 },
  label: { fontFamily: 'Helvetica-Bold', fontSize: 9, marginTop: 4 },
  small: { fontSize: 8.5, color: '#555555' },
  bullet: { flexDirection: 'row', marginBottom: 1.5 },
  bulletDot: { width: 10 },
  bulletText: { flex: 1 },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2, borderBottomWidth: 0.25, borderBottomColor: '#dddddd' },
  overall: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 12, marginBottom: 4 },
  overallNumber: { fontFamily: 'Helvetica-Bold', fontSize: 30, marginRight: 8 },
  footer: { position: 'absolute', bottom: 24, left: 48, right: 48, fontSize: 7.5, color: '#777777', textAlign: 'center' },
});

type PdfStyle = import('@react-pdf/renderer').TextProps['style'];
const T = ({ children, style }: { children: string; style?: PdfStyle }) => <Text style={style}>{pdfSafe(children)}</Text>;

function Bullets({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((item, i) => (
        <View key={i} style={styles.bullet} wrap={false}>
          <Text style={styles.bulletDot}>•</Text>
          <T style={styles.bulletText}>{item}</T>
        </View>
      ))}
    </View>
  );
}

function ReportDocument({ data, t }: { data: ReportPdfData; t: ReportPdfText }) {
  const r = t.report;
  const { report } = data;
  const band = (s: number) => t.bands[scoreBand(s)];
  return (
    <Document title={pdfSafe(`${t.title} - ${data.sourceLabel}`)} language={data.language}>
      <Page size="A4" style={styles.page}>
        <T style={styles.title}>{`${t.title}: ${data.sourceLabel}`}</T>
        <T style={styles.meta}>{interpolate(r.analyzed, { date: formatDate(data.language, data.createdAt, { day: 'numeric', month: 'long', year: 'numeric' }) })}</T>
        <T style={styles.meta}>{`${r.rubric}: ${data.rubricVersion} · ${r.model}: ${data.model} · ${r.language}: ${t.languages[data.language]}`}</T>

        <View style={styles.overall}>
          <T style={styles.overallNumber}>{data.overallScore === null ? '–' : String(data.overallScore)}</T>
          <T>{data.overallScore === null ? t.notScored : `${r.outOf} · ${band(data.overallScore)}`}</T>
        </View>
        <T>{data.overallScore === null ? interpolate(r.coverageNoScore, { min: MIN_COVERAGE }) : interpolate(r.coverageText, { coverage: data.coverage })}</T>
        <T style={[styles.small, { marginTop: 4 }]}>{t.disclaimer}</T>

        {report.overview ? (<><T style={styles.h2}>{r.overview}</T><T>{report.overview}</T></>) : null}

        <T style={styles.h2}>{r.categories}</T>
        {CATEGORY_IDS.map(id => {
          const c = report.categories.find(x => x.id === id);
          const score = c?.assessable ? c.score : null;
          return (
            <View key={id} style={styles.scoreRow} wrap={false}>
              <T>{`${t.categories[id]} (${interpolate(r.weight, { weight: WEIGHTS[id] })})`}</T>
              <T>{score === null || score === undefined ? r.notAssessable : `${score} · ${band(score)}`}</T>
            </View>
          );
        })}

        {(report.limitations.length > 0 || report.checks.length > 0) && (
          <>
            <T style={styles.h2}>{r.limitations}</T>
            <Bullets items={[...report.limitations, ...report.checks.map(c => r.checks[c])]} />
          </>
        )}

        {report.strengths.length > 0 && (<><T style={styles.h2}>{r.allStrengths}</T><Bullets items={report.strengths} /></>)}
        {report.weaknesses.length > 0 && (<><T style={styles.h2}>{r.weaknesses}</T><Bullets items={report.weaknesses} /></>)}

        {report.categories.map(c => (
          <View key={c.id}>
            <T style={styles.h3}>{`${t.categories[c.id]}: ${c.assessable && c.score !== null ? `${c.score} · ${band(c.score)}` : r.notAssessable}`}</T>
            {c.rationale ? <T>{c.rationale}</T> : null}
            {!c.assessable && <T style={styles.small}>{c.limitations || r.notAssessableNote}</T>}
            {c.evidence.length > 0 && (<><T style={styles.label}>{r.evidence}</T><Bullets items={c.evidence} /></>)}
            {c.strengths.length > 0 && (<><T style={styles.label}>{r.strengths}</T><Bullets items={c.strengths} /></>)}
            {c.issues.length > 0 && (<><T style={styles.label}>{r.issues}</T><Bullets items={c.issues} /></>)}
            {c.recommendations.length > 0 && (<><T style={styles.label}>{r.recommendations}</T><Bullets items={c.recommendations} /></>)}
            {c.assessable && c.limitations ? <T style={styles.small}>{c.limitations}</T> : null}
          </View>
        ))}

        {report.rewrites.length > 0 && (
          <>
            <T style={styles.h2}>{r.rewrites}</T>
            <T style={styles.small}>{r.rewritesNote}</T>
            {report.rewrites.map((w, i) => (
              <View key={i} style={{ marginTop: 6 }} wrap={false}>
                <T style={styles.label}>{r.original}</T>
                <T>{w.original}</T>
                <T style={styles.label}>{r.suggestion}</T>
                <T>{w.suggestion}</T>
                {w.note ? <T style={styles.small}>{w.note}</T> : null}
              </View>
            ))}
          </>
        )}

        {report.actionPlan.length > 0 && (
          <>
            <T style={styles.h2}>{r.fixFirst}</T>
            {/* Where each change goes and what to write instead, as on the report page. */}
            {report.actionPlan.map((p, i) => (
              <View key={i} wrap={false} style={{ marginBottom: 6 }}>
                <T>{`${i + 1}. ${t.priority[p.priority]} · ${p.section ? interpolate(r.inSection, { section: SECTION_TITLES[data.language][p.section] }) : t.categories[p.category]}: ${p.action}`}</T>
                {p.quote && <T style={styles.small}>{`${r.find}: “${p.quote}”`}</T>}
                {p.suggestion && <T style={styles.small}>{`${r.changeTo}: ${p.suggestion}`}</T>}
              </View>
            ))}
          </>
        )}

        {t.improve && <WritingPdf report={report} t={t} />}

        {report.careerPositioning && (
          <>
            <T style={styles.h2}>{r.career.title}</T>
            <T style={styles.small}>{r.career.guidance}</T>
            <T style={styles.label}>{r.career.currentScope}</T>
            <T>{report.careerPositioning.currentScope}</T>
            {report.careerPositioning.evidence.length > 0 && (<><T style={styles.label}>{r.career.basedOn}</T><Bullets items={report.careerPositioning.evidence} /></>)}
            {report.careerPositioning.nextRoles.length > 0 && (
              <>
                <T style={styles.label}>{r.career.nextRoles}</T>
                {report.careerPositioning.nextRoles.map((role, i) => (
                  <View key={i} style={{ marginTop: 4 }} wrap={false}>
                    <T style={styles.h3}>{role.title}</T>
                    <T>{role.rationale}</T>
                    {role.gaps.length > 0 && (<><T style={styles.label}>{r.career.gaps}</T><Bullets items={role.gaps} /></>)}
                  </View>
                ))}
              </>
            )}
            {report.careerPositioning.missingContext.length > 0 && (<><T style={styles.label}>{r.career.missingContext}</T><Bullets items={report.careerPositioning.missingContext} /></>)}
          </>
        )}

        {report.marketPositioning && report.marketPositioning.length > 0 && (
          <>
            <T style={styles.h2}>{r.market.title}</T>
            <Bullets items={report.marketPositioning.map(m => (m.reason ? `${m.action} ${interpolate(r.market.why, { reason: m.reason })}` : m.action))} />
          </>
        )}

        <T style={styles.h2}>{r.scoreDefinitions}</T>
        {(Object.keys(t.bands) as ScoreBand[]).map(b => (
          <T key={b}>{`${t.bandRanges[b]}: ${t.bands[b]}`}</T>
        ))}

        <Text style={styles.footer} fixed render={({ pageNumber, totalPages }) => pdfSafe(`Ordalincv · ${data.rubricVersion} · ${pageNumber}/${totalPages}`)} />
      </Page>
    </Document>
  );
}

/** v1.4.1: Professional Summary, length, work experience and career level, as on the report page. */
function WritingPdf({ report, t }: { report: AnalysisReport; t: ReportPdfText }) {
  const u = t.improve!;
  const formula = t.summaryFormula ?? [];
  const months = (n: number | null | undefined) => {
    if (!n) return '';
    const y = Math.floor(n / 12), m = n % 12;
    return [y ? interpolate(y === 1 ? u.duration.years.one : u.duration.years.other, { count: y }) : '', m ? interpolate(m === 1 ? u.duration.months.one : u.duration.months.other, { count: m }) : ''].filter(Boolean).join(' ');
  };
  const { summary, experience, length, careerLevel } = report;
  return (
    <>
      {summary && (
        <>
          <T style={styles.h2}>{u.summary.title}</T>
          {summary.text ? <T>{summary.text}</T> : <T style={styles.small}>{summary.found ? u.summary.notLocated : u.summary.notFound}</T>}
          {summary.current && <T style={styles.small}>{`${interpolate(u.summary.stats, { words: summary.current.words, sentences: summary.current.sentences, characters: summary.current.characters })} · ${u.summary.lengthStatus[summary.current.status]}`}</T>}
          {summary.criteria.map(c => (
            <View key={c.key} wrap={false} style={{ marginTop: 4 }}>
              <T style={styles.label}>{`${formula.find(f => f.key === c.key)?.label ?? c.key}: ${u.summary.statuses[c.status]}`}</T>
              {c.explanation ? <T>{c.explanation}</T> : null}
              {c.recommendation ? <T style={styles.small}>{`${u.summary.recommendation}: ${c.recommendation}`}</T> : null}
            </View>
          ))}
          {summary.suggestion && (
            <View wrap={false} style={{ marginTop: 6 }}>
              <T style={styles.label}>{u.summary.suggested}</T>
              <T>{summary.suggestion}</T>
              <T style={styles.small}>{u.summary.suggestionNote}</T>
            </View>
          )}
        </>
      )}
      {(length || experience) && <T style={styles.h2}>{u.experience.title}</T>}
      {length && (
        <T>{`${u.length.title}: ${length.pageCount ? interpolate(length.pageCount === 1 ? u.length.pages.one : u.length.pages.other, { count: length.pageCount }) + ' · ' : ''}${u.length.status[length.status]}`}</T>
      )}
      {experience && (
        <>
          {experience.totalMonths ? <T style={styles.small}>{interpolate(u.experience.total, { duration: months(experience.totalMonths) })}</T> : null}
          {experience.reductionIdeas.length > 0 && (<><T style={styles.label}>{u.length.reduce}</T><Bullets items={experience.reductionIdeas} /></>)}
          {experience.entries.map((e, i) => (
            <View key={i} style={{ marginTop: 6 }}>
              <T style={styles.h3}>{`${e.title}${e.organization ? ` · ${e.organization}` : ''} (${u.experience.types[e.type]} · ${u.experience.relevance[e.relevance]} · ${u.experience.actions[e.action]})`}</T>
              {e.reason ? <T>{e.reason}</T> : null}
              {e.consolidation ? <T style={styles.small}>{`${u.experience.whyConsolidate}: ${e.consolidation}`}</T> : null}
              {(e.recommended ?? []).map((b, j) => (
                <View key={j} wrap={false} style={{ marginTop: 3 }}>
                  <T>{`${j + 1}. ${b.text}`}</T>
                  <T style={styles.small}>{(['P', 'R', 'A', 'Q'] as const).map(k => `${k}: ${b.praq[k] || u.experience.praqUnknown}`).join(' · ')}</T>
                </View>
              ))}
              {/* 1.4.1 reports: one rewrite per original bullet. */}
              {e.bullets.filter(b => b.suggestion).map((b, j) => (
                <View key={`old-${j}`} wrap={false} style={{ marginTop: 3 }}>
                  <T style={styles.small}>{`${r(b.original)}`}</T>
                  <T>{`${u.experience.suggestion}: ${b.suggestion}`}</T>
                </View>
              ))}
            </View>
          ))}
          {experience.plan.length > 0 && (<><T style={styles.label}>{u.experience.plan}</T><Bullets items={experience.plan.map(p => `${t.priority[p.priority]}: ${p.action}`)} /></>)}
        </>
      )}
      {report.skills && report.skills.categories.length > 0 && (
        <>
          <T style={styles.h2}>{u.skills.title}</T>
          {report.skills.categories.map((c, i) => (
            <View key={i} wrap={false} style={{ marginTop: 3 }}>
              <T style={styles.label}>{c.name}</T>
              {c.listed.length + c.evidenced.length > 0 && <T>{[...c.listed, ...c.evidenced].join(', ')}</T>}
              {c.suggested.length > 0 && <T style={styles.small}>{`${u.skills.suggested}: ${c.suggested.join(', ')}`}</T>}
            </View>
          ))}
        </>
      )}
      {careerLevel && t.levels && (
        <>
          <T style={styles.h2}>{u.level.title}</T>
          <T>{`${u.level.estimate}: ${t.levels[careerLevel.level]} · ${interpolate(u.level.confidence, { level: t.confidence[careerLevel.confidence] })}`}</T>
          <T>{careerLevel.reasoning}</T>
          {careerLevel.evidence.length > 0 && (<><T style={styles.label}>{u.level.evidence}</T><Bullets items={careerLevel.evidence} /></>)}
          {careerLevel.nextLevel && <T style={styles.label}>{`${u.level.next}: ${t.levels[careerLevel.nextLevel]}`}</T>}
          {careerLevel.gaps.length > 0 && <Bullets items={careerLevel.gaps} />}
          <T style={styles.small}>{u.level.disclaimer}</T>
        </>
      )}
    </>
  );
}
const r = (s: string) => `“${s}”`;

export async function downloadReportPdf(data: ReportPdfData, t: ReportPdfText): Promise<void> {
  const blob = await pdf(<ReportDocument data={data} t={t} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${pdfSafe(data.sourceLabel || 'resume').replace(/[^a-z0-9\-_]/gi, '_').slice(0, 60)}-analysis.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** For tests: the PDF bytes. */
export async function reportPdfBlob(data: ReportPdfData, t: ReportPdfText): Promise<Blob> {
  return pdf(<ReportDocument data={data} t={t} />).toBlob();
}
