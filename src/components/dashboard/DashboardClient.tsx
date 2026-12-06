'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { createResumeAction, duplicateResumeAction, deleteResumeAction, renameResumeAction } from '@/app/(auth)/dashboard/actions';
import { downloadPdf } from '@/lib/export/pdfExport';
import { calculateCompletion } from '@/lib/resumeHelpers';
import { scoreTone } from '@/components/resume/builder/AtsScore';
import DocumentThumbnail from '@/components/resume/preview/DocumentThumbnail';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import NewResumeDialog from './NewResumeDialog';
import { AlertCircle, Copy, Download, FileText, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Resume } from '@/types/resume';

type SortKey = 'edited' | 'name' | 'created';
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'edited', label: 'Last edited' },
  { value: 'name', label: 'Name' },
  { value: 'created', label: 'Created' },
];
const DOT = { success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' } as const;

interface DashboardClientProps {
  initialResumes: Resume[];
  firstName: string | null;
}

export default function DashboardClient({ initialResumes, firstName }: DashboardClientProps) {
  const router = useRouter();
  const [resumes, setResumes] = useState(initialResumes);
  const [syncedFrom, setSyncedFrom] = useState(initialResumes);
  // New data from the server (after router.refresh) replaces the local list.
  if (initialResumes !== syncedFrom) {
    setSyncedFrom(initialResumes);
    setResumes(initialResumes);
  }
  // The list may come from the client's cache (browser back button, returning from the editor):
  // ask the server for the current one.
  useEffect(() => { router.refresh(); }, [router]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('edited');
  const [creating, setCreating] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Resume | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renamingTitle, setRenamingTitle] = useState('');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? resumes.filter(r => r.title.toLowerCase().includes(q)) : resumes.slice();
    return list.sort((a, b) =>
      sort === 'name' ? a.title.localeCompare(b.title)
      : sort === 'created' ? b.created_at.localeCompare(a.created_at)
      : b.updated_at.localeCompare(a.updated_at));
  }, [resumes, query, sort]);

  const handleCreate = async () => {
    setCreating(true);
    setCreateError(null);
    const result = await createResumeAction();
    if ('id' in result) {
      router.push(`/resume/${result.id}/edit`);
    } else {
      setCreateError(result.error);
      setCreating(false);
      setNewOpen(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const result = await deleteResumeAction(deleteTarget.id);
    if ('ok' in result) setResumes(prev => prev.filter(r => r.id !== deleteTarget.id));
    setDeleteTarget(null);
  };

  const handleDuplicate = async (resumeId: string) => {
    const result = await duplicateResumeAction(resumeId);
    if ('id' in result) router.push(`/resume/${result.id}/edit`);
  };

  const handleRename = async () => {
    if (!renameId || !renamingTitle.trim()) return;
    const result = await renameResumeAction(renameId, renamingTitle.trim());
    if ('ok' in result) setResumes(prev => prev.map(r => (r.id === renameId ? { ...r, title: renamingTitle.trim() } : r)));
    setRenameId(null);
  };

  return (
    <>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          {firstName && <p className="mb-1 text-sm text-muted-foreground">Welcome back, {firstName}</p>}
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-[-0.02em]">
            Your resumes
            <span className="rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground" aria-label={`${resumes.length} resumes`}>
              {resumes.length}
            </span>
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {resumes.length > 0 && (
            <>
              <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-tertiary" aria-hidden />
                <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search resumes" aria-label="Search resumes" className="pl-8" />
              </div>
              <Select value={sort} onValueChange={v => setSort(v as SortKey)} items={SORT_OPTIONS}>
                <SelectTrigger className="w-36" aria-label="Sort by">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </>
          )}
          <Button onClick={() => setNewOpen(true)} disabled={creating} className="gap-1.5">
            <Plus className="size-4" /> New resume
          </Button>
        </div>
      </div>

      {createError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          <AlertCircle className="size-4 shrink-0" />
          <span>Failed to create resume: {createError}</span>
        </div>
      )}

      {resumes.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-20 text-center">
          <span className="mb-4 flex size-12 items-center justify-center rounded-xl border border-border bg-card">
            <FileText className="size-5 text-muted-foreground" aria-hidden />
          </span>
          <h2 className="text-lg font-semibold">No resumes yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">Start from a blank page or import the resume you already have.</p>
          <Button onClick={() => setNewOpen(true)} className="mt-6 gap-1.5">
            <Plus className="size-4" /> Create your first resume
          </Button>
        </div>
      ) : visible.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">No resumes match “{query}”.</p>
      ) : (
        <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          <li>
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              disabled={creating}
              className="group flex h-full min-h-72 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-edge-strong bg-card px-4 text-center text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60"
            >
              <span className="flex size-10 items-center justify-center rounded-full border border-edge-strong bg-surface-subtle transition-colors group-hover:border-foreground/40">
                <Plus className="size-4" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-medium text-foreground">New resume</span>
                <span className="mt-0.5 block text-xs text-text-tertiary">Start blank or import a file</span>
              </span>
            </button>
          </li>
          {visible.map(resume => (
            <ResumeCard
              key={resume.id}
              resume={resume}
              onRename={() => { setRenameId(resume.id); setRenamingTitle(resume.title); }}
              onDuplicate={() => handleDuplicate(resume.id)}
              onDelete={() => setDeleteTarget(resume)}
            />
          ))}
        </ul>
      )}

      <NewResumeDialog open={newOpen} onOpenChange={setNewOpen} onCreateFromScratch={handleCreate} creating={creating} />

      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete “{deleteTarget?.title}”?</DialogTitle>
            <DialogDescription>The resume and all its content will be permanently deleted. This can’t be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete resume</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!renameId} onOpenChange={() => setRenameId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename resume</DialogTitle>
          </DialogHeader>
          <Input
            value={renamingTitle}
            onChange={e => setRenamingTitle(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRename()}
            placeholder="Resume title"
            aria-label="Resume title"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameId(null)}>Cancel</Button>
            <Button onClick={handleRename}>Rename</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ResumeCard({ resume, onRename, onDuplicate, onDelete }: {
  resume: Resume; onRename: () => void; onDuplicate: () => void; onDelete: () => void;
}) {
  const score = calculateCompletion(resume);
  const href = `/resume/${resume.id}/edit`;
  return (
    <li
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-[border-color,transform] duration-150',
        'hover:-translate-y-0.5 hover:border-edge-strong motion-reduce:transition-none motion-reduce:hover:translate-y-0',
      )}
      data-testid="resume-card"
    >
      <div className="relative border-b border-border bg-preview-canvas p-4">
        <div className="shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_4px_12px_-4px_rgba(0,0,0,0.15)]">
          <DocumentThumbnail resume={resume} />
        </div>
      </div>
      <div className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          {/* The title is the card's link; it stretches over the whole card. */}
          <Link href={href} className="block truncate text-sm font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring/50">
            {resume.title}
          </Link>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            Edited <time dateTime={resume.updated_at} suppressHydrationWarning>{formatDistanceToNow(new Date(resume.updated_at), { addSuffix: true })}</time>
          </p>
          {/* Neutral chip with a status dot: readable on both themes, and never covers the paper. */}
          <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-medium tabular-nums text-foreground" aria-label={`ATS score ${score}%`}>
              <span className={cn('size-1.5 rounded-full', DOT[scoreTone(score)])} aria-hidden />
              ATS {score}%
            </span>
            <span>{resume.page_size === 'A4' ? 'A4' : 'US Letter'}</span>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="relative -mr-1 shrink-0" aria-label={`More actions for ${resume.title}`} />}>
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={onRename}><Pencil className="size-4" /> Rename</DropdownMenuItem>
            <DropdownMenuItem onClick={onDuplicate}><Copy className="size-4" /> Duplicate</DropdownMenuItem>
            <DropdownMenuItem onClick={() => downloadPdf(resume)}><Download className="size-4" /> Download PDF</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onDelete}><Trash2 className="size-4" /> Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}
