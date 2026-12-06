/**
 * Writing guidance shown in the Writing tips sheet beside Professional Summary and Work Experience.
 * Read-only: nothing here is ever inserted into a resume. Examples are fictional and clearly
 * marked as examples (decision D3: drafted by the agent, approved by the owner before release).
 */

export interface FormulaPart { key: string; label: string; hint: string }
export interface ExampleSegment { text: string; part?: string }
export interface GuideExample { title: string; detailed: ExampleSegment[]; concise: string }
export interface Guide {
  id: 'summary' | 'experience';
  /** Sheet title and one-line subtitle. */
  title: string;
  intro: string;
  /** The formula, shown as numbered steps; each step's color and number also mark it in the examples. */
  formula: FormulaPart[];
  dos: string[];
  donts: string[];
  /** Shown under the examples. */
  exampleNote?: string;
  examples: GuideExample[];
}

export const SUMMARY_GUIDE: Guide = {
  id: 'summary',
  title: 'Writing a strong summary',
  intro: 'Two to four sentences that tell a recruiter who you are and what you bring.',
  formula: [
    { key: 'identity', label: 'Professional Identity', hint: 'Who you are: your degree, field or target role.' },
    { key: 'scope', label: 'Years / Scope of Experience', hint: 'How much experience you have: jobs, internships, projects, organisations.' },
    { key: 'expertise', label: 'Core Expertise', hint: 'Two to four skills or tools that match the job you want.' },
    { key: 'impact', label: 'Business / User Impact', hint: 'One real result your work had for a company, users or your campus.' },
    { key: 'leadership', label: 'Leadership', hint: 'A time you led, coordinated or mentored people.' },
  ],
  dos: [
    'Use numbers you can back up; with none, describe the result in words.',
    'Match your skills to the job ad, using the same words it uses.',
    'Starting out? Internships, final projects, organisations and volunteering count.',
  ],
  donts: [
    'Write “I” or “my”.',
    'Use empty words like “hard-working” or “passionate” without proof.',
    'Invent experience, numbers or titles.',
  ],
  examples: [
    {
      title: 'Fresh graduate · IT',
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
      title: 'Fresh graduate · Business',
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
    {
      title: 'Mid level',
      detailed: [
        { text: 'Product designer', part: 'identity' },
        { text: ' with ' },
        { text: 'five years in B2B software', part: 'scope' },
        { text: ', specialising in ' },
        { text: 'user research, interaction design and Figma design systems', part: 'expertise' },
        { text: '. ' },
        { text: 'Redesigned an invoicing flow that cut related support tickets by a quarter', part: 'impact' },
        { text: '. ' },
        { text: 'Mentors two junior designers and runs the weekly design critique', part: 'leadership' },
        { text: '.' },
      ],
      concise: 'Product designer with five years in B2B software, specialising in research and design systems. Redesigned an invoicing flow that cut support tickets by a quarter; mentors two junior designers.',
    },
    {
      title: 'Senior',
      detailed: [
        { text: 'Engineering manager', part: 'identity' },
        { text: ' with ' },
        { text: 'ten years in fintech, the last four leading platform teams', part: 'scope' },
        { text: ', focused on ' },
        { text: 'reliability, cloud cost and hiring', part: 'expertise' },
        { text: '. ' },
        { text: 'Led a move to managed infrastructure that halved incident volume', part: 'impact' },
        { text: '. ' },
        { text: 'Grew the team from four to twelve engineers and set up its mentoring programme', part: 'leadership' },
        { text: '.' },
      ],
      concise: 'Engineering manager with ten years in fintech, focused on reliability and cloud cost. Halved incident volume with a move to managed infrastructure and grew the team from four to twelve engineers.',
    },
    {
      title: 'Career switcher',
      detailed: [
        { text: 'Former secondary-school teacher moving into UX research', part: 'identity' },
        { text: ', with ' },
        { text: 'a one-year bootcamp and three freelance research projects', part: 'scope' },
        { text: ', skilled in ' },
        { text: 'interviews, usability testing and synthesis', part: 'expertise' },
        { text: '. ' },
        { text: 'Ran tests for a local clinic’s booking app that led to a simpler sign-up flow', part: 'impact' },
        { text: '. ' },
        { text: 'Coordinated six teachers on a district curriculum project', part: 'leadership' },
        { text: '.' },
      ],
      concise: 'Former teacher moving into UX research, with a bootcamp and three freelance projects in interviews and usability testing. Simplified a clinic’s booking sign-up and coordinated a six-teacher curriculum project.',
    },
  ],
};

export const EXPERIENCE_GUIDE: Guide = {
  id: 'experience',
  title: 'Writing strong experience bullets',
  intro: 'Each bullet shows what you achieved, not only your duties.',
  formula: [
    { key: 'P', label: 'P – Problem', hint: 'The situation or problem that needed solving.' },
    { key: 'R', label: 'R – Role / Responsibility', hint: 'Your position and what you were responsible for.' },
    { key: 'A', label: 'A – Action', hint: 'What you did, starting with a strong verb (built, organised, created).' },
    { key: 'Q', label: 'Q – Qualitative Result', hint: 'What changed because of your work. Add a number only if you can back it up.' },
  ],
  dos: [
    'Start each bullet with an action verb, past tense for past roles.',
    'One achievement per bullet: one or two lines, three to five bullets per role.',
    'Count internships, part-time jobs, organisations and freelance work.',
  ],
  donts: [
    'List duties without saying what changed.',
    'Invent results or numbers you can’t explain in an interview.',
    'Pack several achievements into one bullet.',
  ],
  exampleNote: 'The annotated version shows all four parts; on a resume, the concise version is usually enough.',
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
    {
      title: 'Mid level',
      detailed: [
        { text: 'Merchants abandoned the payout setup because it took four screens', part: 'P' },
        { text: '; ' },
        { text: 'as the product designer for the payments team', part: 'R' },
        { text: ', ' },
        { text: 'merged the steps into one form and tested two versions with eight merchants', part: 'A' },
        { text: ', ' },
        { text: 'so more merchants finished setup and payout questions to support dropped', part: 'Q' },
        { text: '.' },
      ],
      concise: 'Merged a four-screen payout setup into one tested form, so more merchants finished setup and payout questions to support dropped.',
    },
    {
      title: 'Senior',
      detailed: [
        { text: 'Releases often broke production because testing was manual', part: 'P' },
        { text: '; ' },
        { text: 'as engineering lead for a team of eight', part: 'R' },
        { text: ', ' },
        { text: 'introduced automated tests in the deploy pipeline and a weekly release review', part: 'A' },
        { text: ', ' },
        { text: 'so the team shipped every week with far fewer rollbacks', part: 'Q' },
        { text: '.' },
      ],
      concise: 'Introduced automated deploy tests and a weekly release review for a team of eight, enabling weekly releases with far fewer rollbacks.',
    },
    {
      title: 'Career switcher',
      detailed: [
        { text: 'Parents rarely read the school’s printed newsletters', part: 'P' },
        { text: '; ' },
        { text: 'as a teacher who volunteered to run school communications', part: 'R' },
        { text: ', ' },
        { text: 'moved updates to a simple website and a weekly WhatsApp broadcast', part: 'A' },
        { text: ', ' },
        { text: 'so more parents saw announcements and more came to school meetings', part: 'Q' },
        { text: '.' },
      ],
      concise: 'Moved school updates from paper to a website and weekly WhatsApp broadcast, so more parents saw announcements and attended meetings.',
    },
  ],
};
