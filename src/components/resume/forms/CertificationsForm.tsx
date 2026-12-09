'use client';

import { useFormText } from './useFormText';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryList from '../builder/EntryList';
import { PlusIcon } from 'lucide-react';
import { YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, CertificationContent } from '@/types/resume';

const EMPTY: CertificationContent = {
  name: '', issuer: '', issue_month: '', issue_year: '',
  expiry_month: '', expiry_year: '', credential_id: '', url: '',
};

export default function CertificationsForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'certifications', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as CertificationContent).name || fm.certifications.newItem}>
        {entry => <CertEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.certifications.add}
      </Button>
    </div>
  );
}

function DatePicker({ label, content, update, monthField, yearField }: {
  label: string;
  content: CertificationContent;
  update: (field: keyof CertificationContent, value: string) => void;
  monthField: keyof CertificationContent;
  yearField: keyof CertificationContent;
}) {
  const { fm, monthItems } = useFormText();
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-2 mt-1.5">
        <Select value={content[monthField] as string} onValueChange={v => update(monthField, v ?? '')}>
          <SelectTrigger className="flex-1"><SelectValue placeholder={fm.month} /></SelectTrigger>
          <SelectContent>{monthItems.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={content[yearField] as string} onValueChange={v => update(yearField, v ?? '')}>
          <SelectTrigger className="w-20"><SelectValue placeholder={fm.year} /></SelectTrigger>
          <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
  );
}

function CertEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm } = useFormText();
  const content = entry.content as CertificationContent;
  const update = (field: keyof CertificationContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div>
        <Label>{fm.certifications.name}</Label>
        <Input value={content.name} onChange={e => update('name', e.target.value)} placeholder={fm.certifications.namePh} className="mt-1.5" />
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.certifications.issuer}</Label>
          <Input value={content.issuer} onChange={e => update('issuer', e.target.value)} placeholder={fm.certifications.issuerPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.certifications.credential}</Label>
          <Input value={content.credential_id} onChange={e => update('credential_id', e.target.value)} placeholder={fm.certifications.credentialPh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <DatePicker label={fm.certifications.issueDate} content={content} update={update} monthField="issue_month" yearField="issue_year" />
        <DatePicker label={fm.certifications.expiryDate} content={content} update={update} monthField="expiry_month" yearField="expiry_year" />
      </div>
      <div>
        <Label>{fm.certifications.url}</Label>
        <Input value={content.url} onChange={e => update('url', e.target.value)} placeholder={fm.urlPh} className="mt-1.5" />
      </div>
    </div>
  );
}
