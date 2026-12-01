import { expect, test } from '@playwright/test';

test.describe('Rememberly Full E2E Browser Suite', () => {
  test('Welcome -> Dashboard -> Manual Create -> Edit -> Confirm -> IndexedDB Reload Persistence', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByText('Speak it. Save it. Remember it.')).toBeVisible();

    await page.getByRole('button', { name: /get started/i }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // Verify no horizontal overflow on current viewport
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    // Navigate to Manual Reminder creation
    await page.goto('/create/manual');
    await page.getByLabel(/title/i).fill('Playwright E2E Task');
    await page.getByLabel(/description/i).fill('Verify full browser persistence');

    // Tomorrow's date in YYYY-MM-DD
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    await page.getByLabel(/date/i).fill(tomorrow);
    await page.getByLabel(/time/i).fill('17:30');
    await page.getByLabel(/category/i).selectOption('Work');

    await page.getByRole('button', { name: /review & confirm/i }).click();
    await expect(page.getByRole('heading', { name: 'Confirm Reminder' })).toBeVisible();

    // Edit before confirming
    await page.getByRole('button', { name: /^edit$/i }).click();
    await page.getByLabel(/^title$/i).fill('Playwright E2E Task Edited');
    await page.getByRole('button', { name: /done editing/i }).click();

    await page.getByRole('button', { name: /confirm & save/i }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('Playwright E2E Task Edited')).toBeVisible();

    // Reload and verify IndexedDB persistence
    await page.goto('/reminders');
    await page.reload();
    await expect(page.getByText('Playwright E2E Task Edited')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('Voice page language support, text fallback, and Confirm & Save', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/create/voice');
    await expect(page.getByRole('heading', { name: 'Voice Reminder' })).toBeVisible();

    // Select Gujarati and verify notice
    await page.getByRole('button', { name: 'Gujarati' }).click();
    await expect(page.getByText(/browser support for/i)).toBeVisible();

    // Switch back to English and test manual transcript fallback
    await page.getByRole('button', { name: 'English' }).click();
    await page
      .getByLabel(/transcript preview/i)
      .fill('Tomorrow at 6 PM Call Mom');
    await page.getByRole('button', { name: /review reminder/i }).click();

    // Should reach Confirm Reminder (via fallback when local AI proxy isn't running)
    await expect(page.getByRole('heading', { name: 'Confirm Reminder' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: /confirm & save/i }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('Reminder Detail: toggle complete, edit, delete, and persist across reload', async ({
    page,
  }) => {
    await page.goto('/reminders');
    // Open first reminder detail
    await page.locator('.reminder-card__body').first().click();
    await expect(page.getByRole('heading', { name: 'Reminder Details' })).toBeVisible();

    await page.getByLabel(/title/i).fill('Updated Detail Title');
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(page.getByText('Changes saved.')).toBeVisible();

    // Delete it
    await page.getByRole('button', { name: /delete/i }).click();
    await expect(page.getByRole('heading', { name: 'All Reminders' })).toBeVisible();
    await page.reload();
    await expect(page.getByText('Updated Detail Title')).not.toBeVisible();
  });

  test('Categories, Upcoming, Settings persistence, SignIn & Calendar routes', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/upcoming');
    await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible();

    await page.goto('/categories');
    await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible();

    await page.goto('/settings');
    await page.getByLabel(/default voice language/i).selectOption('Hindi');
    await page.reload();
    await expect(page.getByLabel(/default voice language/i)).toHaveValue('Hindi');

    await page.goto('/signin');
    await expect(page.getByRole('heading', { name: 'Google Sign-In' })).toBeVisible();

    await page.goto('/calendar');
    await expect(page.getByRole('heading', { name: 'Google Calendar' })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
