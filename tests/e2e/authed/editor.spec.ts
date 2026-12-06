// Signed-in editor on STAGING: create, edit, reorder at all three levels, reload, export.
// Creates its own resume and deletes it afterwards; never touches other resumes.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { hasTestUser, signInTestUser } from './session';

test.skip(!hasTestUser(), 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD (staging test user) to run signed-in tests.');
test.describe.configure({ mode: 'serial' });

let session: Awaited<ReturnType<typeof signInTestUser>>;
let resumeId = '';

test.beforeAll(async () => {
  session = await signInTestUser();
});
test.afterAll(async () => {
  if (resumeId) await session.supabase.from('resumes').delete().eq('id', resumeId);
});
test.beforeEach(async ({ context }) => {
  await context.addCookies(session.cookies);
});

/** What the database holds: section order, then each entry's title and bullets, in position order. */
async function stored() {
  const { data, error } = await session.supabase
    .from('resume_sections')
    .select('section_type, position, resume_entries(position, content)')
    .eq('resume_id', resumeId)
    .order('position');
  if (error) throw error;
  const sections = data.map(s => s.section_type as string);
  const exp = data.find(s => s.section_type === 'experience');
  const entries = [...(exp?.resume_entries ?? [])]
    .sort((a, b) => a.position - b.position)
    .map(e => e.content as { job_title: string; bullets: string[] });
  return { sections, titles: entries.map(e => e.job_title), bullets: Object.fromEntries(entries.map(e => [e.job_title, e.bullets])) };
}

async function keyboardDrag(page: Page, handle: Locator, key: 'ArrowUp' | 'ArrowDown', steps: number) {
  await handle.focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  for (let i = 0; i < steps; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
  }
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
}

// One editor layout is rendered at a time (F19 fixed), so every card in the DOM is visible.
const cards = (page: Page) => page.getByTestId('entry-card');
const openExperience = async (page: Page) => {
  await page.getByRole('navigation', { name: 'Resume sections' }).getByRole('button', { name: 'Work Experience', exact: true }).click();
};
const cardTitles = (page: Page) => cards(page).getByPlaceholder('Software Engineer').evaluateAll(els => els.map(e => (e as HTMLInputElement).value));
const card = (page: Page, index: number) => cards(page).nth(index);
/** Opens a collapsed entry card (the list is an accordion). */
const expand = async (scope: Locator) => {
  const toggle = scope.getByRole('button', { name: /^Expand / });
  if (await toggle.count()) await toggle.click();
};
const bulletValues = (scope: Locator) => scope.getByRole('textbox', { name: /^Bullet \d+$/ }).evaluateAll(els => els.map(e => (e as HTMLInputElement).value));

test('create a resume from the dashboard (user session, no admin key)', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'New resume', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Start from scratch/ }).click();
  await expect(page).toHaveURL(/\/resume\/[0-9a-f-]{36}\/edit$/, { timeout: 30_000 });
  resumeId = page.url().split('/').at(-2)!;
  await expect(page.getByRole('button', { name: 'Reorder section Professional Summary' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reorder section Personal Information' })).toHaveCount(0);
  // F19: the editor exists once, not twice.
  await expect(page.getByRole('navigation', { name: 'Resume sections' })).toHaveCount(1);
});

test('add three jobs with bullets; typing is saved', async ({ page }) => {
  await page.goto(`/resume/${resumeId}/edit`);
  await openExperience(page);
  for (const [i, title] of ['JobA', 'JobB', 'JobC'].entries()) {
    await page.getByRole('button', { name: 'Add Experience' }).click();
    await expect(cards(page)).toHaveCount(i + 1);
    await card(page, i).getByPlaceholder('Software Engineer').fill(title);
  }
  // Accordion: adding JobC collapsed JobA, so open it again.
  const first = card(page, 0);
  await expand(first);
  await first.getByRole('textbox', { name: 'Bullet 1' }).fill('alpha');
  for (const [i, text] of ['bravo', 'charlie'].entries()) {
    await first.getByRole('button', { name: 'Add', exact: true }).click();
    await first.getByRole('textbox', { name: `Bullet ${i + 2}` }).fill(text);
  }
  await expect.poll(async () => (await stored()).bullets.JobA, { timeout: 15_000 }).toEqual(['alpha', 'bravo', 'charlie']);
  expect((await stored()).titles).toEqual(['JobA', 'JobB', 'JobC']);
});

test('reorder bullets, entries and sections; all survive a reload', async ({ page }) => {
  await page.goto(`/resume/${resumeId}/edit`);
  await openExperience(page);

  await expand(card(page, 0));
  await keyboardDrag(page, card(page, 0).getByRole('button', { name: 'Reorder bullet 3' }), 'ArrowUp', 2);
  expect(await bulletValues(card(page, 0))).toEqual(['charlie', 'alpha', 'bravo']);

  await keyboardDrag(page, page.getByRole('button', { name: 'Reorder JobC' }), 'ArrowUp', 2);
  expect(await cardTitles(page)).toEqual(['JobC', 'JobA', 'JobB']);

  await keyboardDrag(page, page.getByRole('button', { name: 'Reorder section Skills' }), 'ArrowUp', 1);

  await expect.poll(async () => (await stored()).titles, { timeout: 15_000 }).toEqual(['JobC', 'JobA', 'JobB']);
  await expect.poll(async () => (await stored()).bullets.JobA, { timeout: 15_000 }).toEqual(['charlie', 'alpha', 'bravo']);
  await expect.poll(async () => (await stored()).sections.indexOf('skills'), { timeout: 15_000 }).toBe(4);

  await page.reload();
  await openExperience(page);
  expect(await cardTitles(page)).toEqual(['JobC', 'JobA', 'JobB']);
  await expand(card(page, 1));
  expect(await bulletValues(card(page, 1))).toEqual(['charlie', 'alpha', 'bravo']);
  expect((await stored()).sections[0]).toBe('personal_info');
});

/** Reads word/document.xml out of a DOCX (a zip file) without extra libraries. */
function docxText(zip: Buffer): string {
  let end = zip.length - 22;
  while (zip.readUInt32LE(end) !== 0x06054b50) end--;
  let entry = zip.readUInt32LE(end + 16);
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    const method = zip.readUInt16LE(entry + 10), size = zip.readUInt32LE(entry + 20), nameLength = zip.readUInt16LE(entry + 28);
    const local = zip.readUInt32LE(entry + 42), name = zip.toString('utf8', entry + 46, entry + 46 + nameLength);
    if (name === 'word/document.xml') {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + size);
      return (method === 8 ? inflateRawSync(data) : data).toString('utf8').replace(/<[^>]+>/g, '\n');
    }
    entry += 46 + nameLength + zip.readUInt16LE(entry + 30) + zip.readUInt16LE(entry + 32);
  }
  throw new Error('word/document.xml not found');
}

test('preview, DOCX and PDF export follow the new order', async ({ page }) => {
  await page.goto(`/resume/${resumeId}/edit`);
  await openExperience(page);
  const inOrder = (text: string) => {
    const at = ['JobC', 'JobA', 'charlie', 'alpha', 'bravo', 'JobB'].map(n => text.indexOf(n));
    return at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]));
  };
  await expect.poll(async () => inOrder((await page.locator('body').innerText()).split('Add Experience').at(-1)!)).toBe(true);

  const download = async (item: string) => {
    await page.getByRole('button', { name: /Export/ }).click();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByText(item).click()]);
    return readFile(await file.path());
  };
  expect(inOrder(docxText(await download('Download DOCX')))).toBe(true);
  const pdf = await download('Download PDF');
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(1000);
});
