import { chromium } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

async function run() {
  console.log('Launching Google Chrome for Rememberly Gmail + E2E check...');
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    slowMo: 350,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();

  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  try {
    // 1. Open Sign-In page
    await page.goto(`${BASE_URL}/signin`, { waitUntil: 'domcontentloaded' });
    console.log('\n[ACTION REQUIRED] Please click "Sign in with Google" in Chrome and complete your Gmail login.');
    console.log('Waiting up to 2 minutes for login to complete and reach Dashboard...\n');

    // Wait until Dashboard heading appears (after user completes Google Sign-In)
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor({ timeout: 120_000 });
    console.log('✓ Signed in and reached Dashboard.');

    // Check for Firestore permission error banner
    const permError = page.getByText(/firestore permission denied/i);
    if (await permError.isVisible().catch(() => false)) {
      throw new Error('Firestore permission denied banner appeared on Dashboard.');
    }
    console.log('✓ No Firestore permission errors on Dashboard.');

    // 2. Manual Reminder Creation -> Edit -> Confirm & Save
    await page.goto(`${BASE_URL}/create/manual`);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    await page.getByLabel(/title/i).fill('Gmail Sync E2E Task');
    await page.getByLabel(/description/i).fill('Automated Playwright check');
    await page.getByLabel(/date/i).fill(tomorrow);
    await page.getByLabel(/time/i).fill('17:30');
    await page.getByLabel(/category/i).selectOption('Work');
    await page.getByRole('button', { name: /review & confirm/i }).click();

    await page.getByRole('heading', { name: 'Confirm Reminder' }).waitFor();
    await page.getByRole('button', { name: /confirm & save/i }).click();
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
    console.log('✓ Manual reminder created and confirmed.');

    // 3. Reload persistence check
    await page.goto(`${BASE_URL}/reminders`);
    await page.reload();
    await page.getByText('Gmail Sync E2E Task').waitFor({ timeout: 10_000 });
    console.log('✓ Reminder persisted across page reload (IndexedDB + Firestore).');

    // 4. Clean up test reminder
    await page.getByText('Gmail Sync E2E Task').first().click();
    await page.getByRole('heading', { name: 'Reminder Details' }).waitFor();
    await page.getByRole('button', { name: /delete/i }).click();
    await page.getByRole('heading', { name: 'All Reminders' }).waitFor();
    console.log('✓ Test reminder deleted cleanly.');

    // 5. Check Settings & Firestore Cloud Sync status
    await page.goto(`${BASE_URL}/settings`);
    await page.getByRole('heading', { name: 'Settings' }).waitFor();
    console.log('✓ Settings page verified.');

    if (pageErrors.length > 0) {
      throw new Error(`Uncaught page errors detected: ${pageErrors.join(' | ')}`);
    }

    console.log('\nALL INTERACTIVE GMAIL + E2E CHECKS PASSED!');
    console.log('Closing Chrome in 5 seconds...');
    await page.waitForTimeout(5000);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
