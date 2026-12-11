'use client';

import { useFormText } from './useFormText';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import EntryList from '../builder/EntryList';
import { PlusIcon } from 'lucide-react';
import type { ResumeSection, ResumeEntry, ReferenceContent } from '@/types/resume';

const EMPTY: ReferenceContent = { full_name: '', position: '', organization: '', email: '', phone: '', relationship: '' };

export default function ReferencesForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'references', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as ReferenceContent).full_name || fm.references.newItem}>
        {entry => <ReferenceEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.references.add}
      </Button>
    </div>
  );
}

function ReferenceEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm } = useFormText();
  const content = entry.content as ReferenceContent;
  const update = (field: keyof ReferenceContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.references.fullName}</Label>
          <Input value={content.full_name} onChange={e => update('full_name', e.target.value)} placeholder={fm.references.fullNamePh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.references.position}</Label>
          <Input value={content.position} onChange={e => update('position', e.target.value)} placeholder={fm.references.positionPh} className="mt-1.5" />
        </div>
      </div>
      <div>
        <Label>{fm.organization}</Label>
        <Input value={content.organization} onChange={e => update('organization', e.target.value)} placeholder={fm.orgPh} className="mt-1.5" />
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.references.email}</Label>
          <Input type="email" value={content.email} onChange={e => update('email', e.target.value)} placeholder={fm.references.emailPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.references.phone}</Label>
          <Input value={content.phone} onChange={e => update('phone', e.target.value)} placeholder={fm.references.phonePh} className="mt-1.5" />
        </div>
      </div>
      <div>
        <Label>{fm.references.relationship}</Label>
        <Input value={content.relationship} onChange={e => update('relationship', e.target.value)} placeholder={fm.references.relationshipPh} className="mt-1.5" />
      </div>
    </div>
  );
}
