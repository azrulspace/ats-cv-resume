'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { createResumeAction, duplicateResumeAction, deleteResumeAction, renameResumeAction } from '@/app/(auth)/dashboard/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import NewResumeDialog from './NewResumeDialog';
import { Plus, MoreHorizontal, Pencil, Copy, Trash2, ExternalLink, Clock, AlertCircle } from 'lucide-react';

interface ResumeItem {
  id: string;
  title: string;
  page_size: string;
  created_at: string;
  updated_at: string;
}

interface DashboardClientProps {
  initialResumes: ResumeItem[];
  userId: string;
}

function RelativeTime({ date }: { date: string }) {
  // Server and browser clocks can differ by a few seconds, so the text may differ on hydration.
  return (
    <span className="text-xs text-muted-foreground flex items-center gap-1">
      <Clock className="w-3 h-3" />
      <time dateTime={date} suppressHydrationWarning>
        {formatDistanceToNow(new Date(date), { addSuffix: true })}
      </time>
    </span>
  );
}

export default function DashboardClient({ initialResumes }: DashboardClientProps) {
  const router = useRouter();
  const [resumes, setResumes] = useState(initialResumes);
  const [creating, setCreating] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renamingTitle, setRenamingTitle] = useState('');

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
    if (!deleteId) return;
    const result = await deleteResumeAction(deleteId);
    if ('ok' in result) {
      setResumes(prev => prev.filter(r => r.id !== deleteId));
    }
    setDeleteId(null);
  };

  const handleDuplicate = async (resumeId: string) => {
    const result = await duplicateResumeAction(resumeId);
    if ('id' in result) {
      router.push(`/resume/${result.id}/edit`);
    }
  };

  const handleRename = async () => {
    if (!renameId || !renamingTitle.trim()) return;
    const result = await renameResumeAction(renameId, renamingTitle.trim());
    if ('ok' in result) {
      setResumes(prev => prev.map(r => r.id === renameId ? { ...r, title: renamingTitle.trim() } : r));
    }
    setRenameId(null);
  };

  return (
    <>
      {createError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Failed to create resume: {createError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Create new card */}
        <button
          onClick={() => setNewOpen(true)}
          disabled={creating}
          className="group h-48 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-muted/30 transition-all flex flex-col items-center justify-center gap-3 text-muted-foreground hover:text-foreground disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {creating ? (
            <div className="w-8 h-8 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <div className="w-12 h-12 rounded-full bg-muted group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                <Plus className="w-6 h-6" />
              </div>
              <span className="text-sm font-medium">Create New Resume</span>
            </>
          )}
        </button>

        {/* Resume cards */}
        {resumes.map(resume => (
          <Card key={resume.id} className="group h-48 hover:shadow-md transition-shadow cursor-pointer relative overflow-hidden">
            <CardContent className="p-0 h-full flex flex-col">
              {/* Preview area */}
              <div
                className="flex-1 bg-muted/20 flex items-center justify-center cursor-pointer"
                onClick={() => router.push(`/resume/${resume.id}/edit`)}
              >
                {/* Thumbnail of a paper page: white in every app theme, like the preview. */}
                <div aria-hidden className="resume-paper w-20 h-28 rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_2px_6px_rgba(0,0,0,0.12)] flex flex-col items-start justify-start p-2 gap-1">
                  <div className="w-full h-1.5 bg-[#171717]/30 rounded-sm" />
                  <div className="w-3/4 h-1 bg-[#171717]/15 rounded-sm" />
                  <div className="w-full h-px bg-[#171717]/25 mt-1" />
                  <div className="w-full h-1 bg-[#171717]/15 rounded-sm" />
                  <div className="w-5/6 h-1 bg-[#171717]/15 rounded-sm" />
                  <div className="w-4/6 h-1 bg-[#171717]/15 rounded-sm" />
                  <div className="w-full h-px bg-[#171717]/25 mt-1" />
                  <div className="w-full h-1 bg-[#171717]/15 rounded-sm" />
                  <div className="w-3/4 h-1 bg-[#171717]/15 rounded-sm" />
                </div>
              </div>

              {/* Info area */}
              <div className="px-3 py-2.5 border-t border-border flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{resume.title}</p>
                  <div className="mt-0.5">
                    <RelativeTime date={resume.updated_at} />
                  </div>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        onClick={e => e.stopPropagation()}
                      />
                    }
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => router.push(`/resume/${resume.id}/edit`)}>
                      <ExternalLink className="w-4 h-4 mr-2" /> Open
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => { setRenameId(resume.id); setRenamingTitle(resume.title); }}>
                      <Pencil className="w-4 h-4 mr-2" /> Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleDuplicate(resume.id)}>
                      <Copy className="w-4 h-4 mr-2" /> Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => setDeleteId(resume.id)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <NewResumeDialog open={newOpen} onOpenChange={setNewOpen} onCreateFromScratch={handleCreate} creating={creating} />

      {/* Delete dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Resume</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete your resume and all its content.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete Resume</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename dialog */}
      <Dialog open={!!renameId} onOpenChange={() => setRenameId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Resume</DialogTitle>
          </DialogHeader>
          <Input
            value={renamingTitle}
            onChange={e => setRenamingTitle(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRename()}
            placeholder="Resume title"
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
