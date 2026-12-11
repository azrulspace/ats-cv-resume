import { redirect } from 'next/navigation';

/**
 * The standalone Salary page was removed in 1.4.1: salary now appears as the Career Level & Salary
 * Snapshot inside each analysis report. Old links and bookmarks land on the Analysis page.
 */
export default function SalaryPage() {
  redirect('/analysis');
}
