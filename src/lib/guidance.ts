/**
 * Writing guidance shown beside Professional Summary and Work Experience (Phase 4).
 * Read-only: nothing here is ever inserted into a resume. Examples are for beginners
 * and fresh graduates and are clearly marked as examples (decision D3: drafted by the
 * agent, approved by the owner before release).
 */

export interface FormulaPart { key: string; label: string; hint: string }
export interface ExampleSegment { text: string; part?: string }
export interface GuideExample { title: string; detailed: ExampleSegment[]; concise: string }
export interface Guide {
  id: 'summary' | 'experience';
  title: string;
  intro: string;
  formula: FormulaPart[];
  tips: string[];
  examples: GuideExample[];
}

export const SUMMARY_GUIDE: Guide = {
  id: 'summary',
  title: 'How to write a Professional Summary',
  intro: 'Two to four sentences at the top of your resume that tell a recruiter who you are and what you bring. Build it from these five parts:',
  formula: [
    { key: 'identity', label: 'Professional Identity', hint: 'Who you are: your degree, field or target role.' },
    { key: 'scope', label: 'Years / Scope of Experience', hint: 'How much experience you have: internships, projects, part-time work, organisations.' },
    { key: 'expertise', label: 'Core Expertise', hint: 'Two to four skills or tools that match the job you want.' },
    { key: 'impact', label: 'Business / User Impact', hint: 'One real result your work had for a company, users or your campus.' },
    { key: 'leadership', label: 'Leadership', hint: 'A time you led, coordinated or mentored people.' },
  ],
  tips: [
    'Write about your own real experience. Only use numbers you can back up; if you have none, describe the result in words.',
    'Fresh graduate? Internships, final projects, campus organisations and volunteering all count as experience.',
    'Match the skills to the job ad, using the same words the ad uses.',
    'Skip “I” and “my”, and avoid empty words like “hard-working” or “passionate” without proof.',
  ],
  examples: [
    {
      title: 'Fresh graduate, IT',
      detailed: [
        { text: 'Computer Science graduate', part: 'identity' },
        { text: ' with ' },
        { text: 'one year of internship and campus project experience', part: 'scope' },
        { text: ' in ' },
        { text: 'building web applications with React, Node.js and PostgreSQL', part: 'expertise' },
        { text: '. ' },
        { text: 'Built a student attendance app now used by three faculties, cutting paperwork for lecturers', part: 'impact' },
        { text: '. ' },
        { text: 'Led a five-person team at the university hackathon and mentored first-year students in programming', part: 'leadership' },
        { text: '.' },
      ],
      concise: 'Computer Science graduate with one year of internship experience in React and Node.js. Built a campus attendance app used by three faculties and led a five-person hackathon team.',
    },
    {
      title: 'Fresh graduate, business',
      detailed: [
        { text: 'Management graduate', part: 'identity' },
        { text: ' with ' },
        { text: 'a six-month marketing internship at a retail start-up', part: 'scope' },
        { text: ', skilled in ' },
        { text: 'social media content, Canva and Google Analytics', part: 'expertise' },
        { text: '. ' },
        { text: 'Helped the company reach more customers by planning a weekly content calendar', part: 'impact' },
        { text: '. ' },
        { text: 'Headed the events division of the student business club, coordinating twelve volunteers', part: 'leadership' },
        { text: '.' },
      ],
      concise: 'Management graduate with a six-month marketing internship, skilled in social media content and Google Analytics. Planned a weekly content calendar for a start-up and led a twelve-person student events team.',
    },
  ],
};

export const EXPERIENCE_GUIDE: Guide = {
  id: 'experience',
  title: 'How to write Work Experience bullets',
  intro: 'Each bullet should show what you achieved, not only your duties. Use the PRAQ formula:',
  formula: [
    { key: 'P', label: 'P – Problem', hint: 'The situation or problem that needed solving.' },
    { key: 'R', label: 'R – Role / Responsibility', hint: 'Your position and what you were responsible for.' },
    { key: 'A', label: 'A – Action', hint: 'What you did, starting with a strong verb (built, organised, created).' },
    { key: 'Q', label: 'Q – Qualitative Result', hint: 'What changed because of your work. Add a number only if you can back it up.' },
  ],
  tips: [
    'Start every bullet with an action verb, in the past tense for past roles.',
    'One bullet, one achievement. Keep each to one or two lines, three to five bullets per role.',
    'Internships, part-time jobs, campus organisations and freelance work count, especially for fresh graduates.',
    'Never invent results or numbers. A clear result in words is better than a number you can’t explain in an interview.',
    'The detailed version shows all four parts; on a resume, the concise version is usually enough.',
  ],
  examples: [
    {
      title: 'Customer service intern',
      detailed: [
        { text: 'Customer questions on the website often went unanswered for days', part: 'P' },
        { text: '; ' },
        { text: 'as the customer service intern in charge of the online inbox', part: 'R' },
        { text: ', ' },
        { text: 'created a library of 30 ready-to-use replies and a tracking sheet in Google Sheets', part: 'A' },
        { text: ', ' },
        { text: 'so the team answered most messages on the same day and received fewer complaints', part: 'Q' },
        { text: '.' },
      ],
      concise: 'Created 30 ready-to-use replies and a tracking sheet for the online inbox, helping the team answer most customer messages on the same day.',
    },
    {
      title: 'Software engineering intern',
      detailed: [
        { text: 'The operations team spent hours each week preparing the stock report by hand', part: 'P' },
        { text: '; ' },
        { text: 'as a software engineering intern on the internal tools team', part: 'R' },
        { text: ', ' },
        { text: 'wrote a Python script that pulls the data from the database and builds the report automatically', part: 'A' },
        { text: ', ' },
        { text: 'so the team now receives it every Monday without manual work', part: 'Q' },
        { text: '.' },
      ],
      concise: 'Automated the weekly stock report with a Python script, removing hours of manual work for the operations team.',
    },
    {
      title: 'Student organisation',
      detailed: [
        { text: 'Club events were poorly attended because announcements went out late', part: 'P' },
        { text: '; ' },
        { text: 'as publicity coordinator of the student association', part: 'R' },
        { text: ', ' },
        { text: 'set up a monthly content calendar and shared Canva templates', part: 'A' },
        { text: ', ' },
        { text: 'so announcements went out on time and more students attended our events', part: 'Q' },
        { text: '.' },
      ],
      concise: 'Set up a monthly content calendar and Canva templates as publicity coordinator, getting announcements out on time and raising event attendance.',
    },
  ],
};
