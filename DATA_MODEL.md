# ATS Resume Builder — Data Model

## PostgreSQL Schema (Supabase)

### Table: profiles
Extends Supabase `auth.users`. Created automatically via trigger on first sign-in.

```sql
CREATE TABLE public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Table: resumes
One user can have many resumes.

```sql
CREATE TABLE public.resumes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL DEFAULT 'Untitled Resume',
  template_id TEXT NOT NULL DEFAULT 'harvard',
  page_size   TEXT NOT NULL DEFAULT 'A4',  -- 'A4' | 'US_LETTER'
  font        TEXT NOT NULL DEFAULT 'calibri', -- see ResumeFont type
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_resumes_user_id ON public.resumes(user_id);
```

### Table: resume_sections
Ordered sections within a resume. Each resume has 1–N sections.

```sql
CREATE TABLE public.resume_sections (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resume_id    UUID NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,
  section_type TEXT NOT NULL,  -- see SectionType enum below
  title        TEXT NOT NULL,
  position     INTEGER NOT NULL DEFAULT 0,
  is_visible   BOOLEAN NOT NULL DEFAULT TRUE,
  is_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_resume_sections_resume_id ON public.resume_sections(resume_id);
CREATE INDEX idx_resume_sections_position ON public.resume_sections(resume_id, position);
```

### Table: resume_entries
Individual entries within a section. Content is stored as JSONB with a typed schema per section_type.

```sql
CREATE TABLE public.resume_entries (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES public.resume_sections(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL,
  content    JSONB NOT NULL DEFAULT '{}',
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_resume_entries_section_id ON public.resume_entries(section_id);
CREATE INDEX idx_resume_entries_position ON public.resume_entries(section_id, position);
CREATE INDEX idx_resume_entries_content ON public.resume_entries USING gin(content);
```

---

## Row Level Security Policies

```sql
-- Profiles: users can only read/update their own profile
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Resumes: users can only CRUD their own resumes
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own resumes" ON public.resumes
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own resumes" ON public.resumes
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own resumes" ON public.resumes
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own resumes" ON public.resumes
  FOR DELETE USING (auth.uid() = user_id);

-- Resume sections: access via resume ownership
ALTER TABLE public.resume_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own sections" ON public.resume_sections
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.resumes
      WHERE resumes.id = resume_sections.resume_id
      AND resumes.user_id = auth.uid()
    )
  );

-- Resume entries: access via section -> resume ownership
ALTER TABLE public.resume_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can CRUD own entries" ON public.resume_entries
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.resume_sections rs
      JOIN public.resumes r ON r.id = rs.resume_id
      WHERE rs.id = resume_entries.section_id
      AND r.user_id = auth.uid()
    )
  );
```

---

## Auto-create Profile Trigger

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

---

## Section Type Enum

```typescript
type SectionType =
  | 'personal_info'
  | 'summary'
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'certifications'
  | 'awards'
  | 'volunteer'
  | 'leadership'
  | 'publications'
  | 'languages'
  | 'references'
  | 'custom';
```

---

## JSONB Content Schemas per Entry Type

### experience
```json
{
  "job_title": "Senior Engineer",
  "company": "Acme Corp",
  "employment_type": "Full-time",
  "location": "New York, NY",
  "start_month": "January",
  "start_year": "2022",
  "end_month": "December",
  "end_year": "2024",
  "is_current": false,
  "bullets": ["Achieved X by doing Y", "Led team of 5 engineers"]
}
```

### education
```json
{
  "institution": "MIT",
  "degree": "Bachelor of Science",
  "field": "Computer Science",
  "location": "Cambridge, MA",
  "start_year": "2016",
  "end_year": "2020",
  "gpa": "3.8",
  "achievements": ["Dean's List", "Summa Cum Laude"],
  "details": "Thesis on distributed systems"
}
```

### projects
```json
{
  "name": "Open Source Project",
  "client": "Personal",
  "role": "Lead Developer",
  "start_month": "March",
  "start_year": "2023",
  "end_month": null,
  "end_year": null,
  "is_current": true,
  "description": "Built a...",
  "contributions": ["Designed architecture", "Wrote 10k LOC"],
  "technologies": ["React", "TypeScript", "Node.js"],
  "url": "https://github.com/user/project"
}
```

### skills
```json
{
  "categories": [
    {
      "id": "cat-1",
      "name": "Programming Languages",
      "skills": ["TypeScript", "Python", "Go"],
      "position": 0
    }
  ]
}
```

### certifications
```json
{
  "name": "AWS Solutions Architect",
  "issuer": "Amazon Web Services",
  "issue_month": "June",
  "issue_year": "2023",
  "expiry_month": "June",
  "expiry_year": "2026",
  "credential_id": "ABC123",
  "url": "https://aws.amazon.com/verify/ABC123"
}
```

### languages
```json
{
  "language": "Spanish",
  "proficiency": "Full Professional Proficiency"
}
```

### custom
```json
{
  "heading": "Entry Title",
  "subheading": "Optional subtitle",
  "date_range": "2020 – Present",
  "description": "Description of this entry"
}
```

---

## Completion Score Logic

```
Score = (filled_required_fields / total_required_fields) * 100

Required fields per section:
- personal_info: full_name, email, phone (3 points)
- summary: summary_text (1 point)
- experience: job_title + company + dates per entry (2+ points)
- education: institution + degree per entry (2+ points)
- skills: at least 1 category with 1 skill (1 point)

Optional sections do not reduce score when empty.
```
