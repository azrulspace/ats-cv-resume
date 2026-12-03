import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { FileText, ArrowRight, Zap, Download, Eye, Shield, CheckCircle2 } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
              <FileText className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="text-sm">ResumeATS</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/login" />}>Sign in</Button>
            <Button size="sm" nativeButton={false} render={<Link href="/login" />}>Get Started Free</Button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <main>
        <section className="max-w-5xl mx-auto px-4 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary text-xs font-semibold px-3 py-1.5 rounded-full mb-6 border border-primary/20">
            <Zap className="w-3 h-3" />
            <span>ATS-Optimized • Harvard Style • Free to Use</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-5 leading-tight tracking-tight">
            Build resumes that<br />
            <span className="text-primary">actually get interviews</span>
          </h1>
          <p className="text-muted-foreground text-lg sm:text-xl mb-8 max-w-2xl mx-auto leading-relaxed">
            Create professional, Harvard-style resumes with live ATS scoring, real-time preview, and one-click PDF export — all in your browser.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
            <Button size="lg" className="gap-2 px-6" nativeButton={false} render={<Link href="/login" />}>
              Start Building Free
              <ArrowRight className="w-4 h-4" />
            </Button>
            <p className="text-xs text-muted-foreground">No account required · Google sign in · Takes 2 minutes</p>
          </div>
        </section>

        {/* Resume preview mockup */}
        <section className="max-w-5xl mx-auto px-4 pb-16">
          <div className="relative rounded-2xl border border-border bg-muted/30 p-6 overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background/60 pointer-events-none z-10" />
            <div className="flex gap-4 items-start">
              {/* Sidebar mock */}
              <div className="w-40 shrink-0 space-y-1 hidden sm:block">
                {['Personal Info', 'Summary', 'Experience', 'Education', 'Projects', 'Skills'].map((s, i) => (
                  <div key={s} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${i === 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{s}</div>
                ))}
              </div>
              {/* Editor mock */}
              <div className="flex-1 space-y-3 min-w-0">
                <div className="h-6 bg-muted rounded w-32" />
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-8 bg-muted rounded" />
                  <div className="h-8 bg-muted rounded" />
                </div>
                <div className="h-8 bg-muted rounded" />
                <div className="h-8 bg-muted rounded w-3/4" />
                <div className="rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-2.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-green-700 dark:text-green-400">Resume Score</span>
                    <span className="text-sm font-bold text-green-600 dark:text-green-400">87%</span>
                  </div>
                  <div className="h-1.5 bg-green-200 dark:bg-green-800 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full w-[87%]" />
                  </div>
                  <p className="text-xs text-green-600 dark:text-green-400 mt-1 font-medium">All ATS checks passed!</p>
                </div>
              </div>
              {/* Preview mock */}
              <div className="w-48 shrink-0 hidden lg:block">
                <div className="bg-white rounded-lg shadow-md p-3 text-[6px] leading-tight font-mono text-gray-800 border border-gray-100">
                  <div className="text-center mb-1.5">
                    <div className="text-[9px] font-bold">JANE SMITH</div>
                    <div className="text-gray-500">Senior Software Engineer</div>
                    <div className="text-gray-400">jane@email.com • LinkedIn</div>
                  </div>
                  <div className="border-t border-gray-800 mb-1" />
                  <div className="font-bold uppercase tracking-wide border-b border-gray-800 mb-0.5">Experience</div>
                  <div className="flex justify-between font-semibold">
                    <span>Lead Engineer</span><span className="text-gray-500">2021–Now</span>
                  </div>
                  <div className="text-gray-500 mb-0.5">Acme Corp, SF</div>
                  <div>• Led team of 8 engineers</div>
                  <div>• Reduced latency 40%</div>
                  <div className="mt-1 font-bold uppercase tracking-wide border-b border-gray-800 mb-0.5">Skills</div>
                  <div><b>Languages:</b> TypeScript, Go</div>
                  <div><b>Tools:</b> React, Next.js</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="max-w-5xl mx-auto px-4 pb-16">
          <h2 className="text-2xl font-bold text-center mb-10">Everything you need to land the job</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Shield,
                title: 'Live ATS Score',
                desc: 'Get instant feedback as you type. Know exactly what ATS systems see before you apply.',
                color: 'text-green-600',
              },
              {
                icon: Eye,
                title: 'Live Preview',
                desc: 'See your resume update in real time with accurate page layout and font rendering.',
                color: 'text-blue-600',
              },
              {
                icon: Download,
                title: 'PDF & Word Export',
                desc: 'Download pixel-perfect PDF or editable DOCX with one click. No watermarks.',
                color: 'text-purple-600',
              },
              {
                icon: FileText,
                title: 'Harvard-Style Format',
                desc: 'Single-column layout trusted by top employers, optimized for both humans and ATS.',
                color: 'text-orange-600',
              },
              {
                icon: Zap,
                title: 'Autosave',
                desc: 'Your work is saved automatically. Resume from any device, never lose progress.',
                color: 'text-yellow-600',
              },
              {
                icon: CheckCircle2,
                title: '14 Section Types',
                desc: 'Experience, education, skills, projects, certifications, languages, and more.',
                color: 'text-teal-600',
              },
            ].map(f => (
              <div key={f.title} className="bg-card border border-border rounded-xl p-5 hover:shadow-sm transition-shadow">
                <f.icon className={`w-5 h-5 mb-3 ${f.color}`} />
                <h3 className="font-semibold text-sm mb-1.5">{f.title}</h3>
                <p className="text-muted-foreground text-xs leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-5xl mx-auto px-4 pb-20">
          <div className="bg-primary rounded-2xl px-8 py-12 text-center text-primary-foreground">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">Ready to build your resume?</h2>
            <p className="text-primary-foreground/80 mb-6 text-sm">Join thousands of job seekers building ATS-ready resumes.</p>
            <Button
              variant="secondary"
              size="lg"
              className="gap-2 font-semibold"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 h-12 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">© 2026 ResumeATS</span>
          <span className="text-xs text-muted-foreground">Built for job seekers everywhere</span>
        </div>
      </footer>
    </div>
  );
}
