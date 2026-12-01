from datetime import datetime, timedelta
import re
import sys
from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:5173"


def main() -> int:
    print("Launching Google Chrome for Rememberly Python Playwright E2E suite...")
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=False,
            slow_mo=350,
        )
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        page = context.new_page()

        page_errors: list[str] = []
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        try:
            # 1. Welcome -> Get Started -> Dashboard
            page.goto(f"{BASE_URL}/", wait_until="domcontentloaded")
            page.get_by_text("Speak it. Save it. Remember it.").wait_for()
            page.get_by_role("button", name=re.compile(r"get started", re.I)).click()
            page.get_by_role("heading", name="Dashboard").wait_for()
            print("✓ Welcome -> Dashboard passed.")

            # 2. Sign-In page -> bypass Google login via "Continue without signing in"
            page.goto(f"{BASE_URL}/signin", wait_until="domcontentloaded")
            page.get_by_role("heading", name="Google Sign-In").wait_for()
            page.get_by_role("button", name=re.compile(r"continue without signing in", re.I)).click()
            page.get_by_role("heading", name="Dashboard").wait_for()
            print("✓ Sign-In bypass ('Continue without signing in') -> Dashboard passed.")

            # 3. Manual Reminder Creation -> Edit on Confirm -> Confirm & Save
            page.goto(f"{BASE_URL}/create/manual")
            tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
            page.get_by_label(re.compile(r"title", re.I)).fill("Python Playwright Task")
            page.get_by_label(re.compile(r"description", re.I)).fill("Automated Python E2E check")
            page.get_by_label(re.compile(r"date", re.I)).fill(tomorrow)
            page.get_by_label(re.compile(r"time", re.I)).fill("17:30")
            page.get_by_label(re.compile(r"category", re.I)).select_option("Work")
            page.get_by_role("button", name=re.compile(r"review & confirm", re.I)).click()

            page.get_by_role("heading", name="Confirm Reminder").wait_for()
            page.get_by_role("button", name=re.compile(r"^edit$", re.I)).click()
            page.get_by_label(re.compile(r"^title$", re.I)).fill("Python Playwright Task Edited")
            page.get_by_role("button", name=re.compile(r"done editing", re.I)).click()
            page.get_by_role("button", name=re.compile(r"confirm & save", re.I)).click()
            page.get_by_role("heading", name="Dashboard").wait_for()
            print("✓ Manual reminder created, edited on Confirm, and saved.")

            # 4. Reload persistence check (IndexedDB)
            page.goto(f"{BASE_URL}/reminders")
            page.reload()
            page.get_by_text("Python Playwright Task Edited").wait_for(timeout=10_000)
            print("✓ Reminder persisted across reload in IndexedDB.")

            # 5. Reminder Detail: edit, save, toggle complete, delete, verify deleted after reload
            page.get_by_text("Python Playwright Task Edited").first.click()
            page.get_by_role("heading", name="Reminder Details").wait_for()
            page.get_by_label(re.compile(r"title", re.I)).fill("Python Playwright Final")
            page.get_by_role("button", name=re.compile(r"save changes", re.I)).click()
            page.get_by_text("Changes saved.").wait_for()
            page.get_by_role("button", name=re.compile(r"mark complete", re.I)).click()
            page.get_by_role("button", name=re.compile(r"completed", re.I)).wait_for()
            page.get_by_role("button", name=re.compile(r"delete", re.I)).click()
            page.get_by_role("heading", name="All Reminders").wait_for()
            page.reload()
            if page.get_by_text("Python Playwright Final").count() > 0:
                raise RuntimeError("Deleted reminder still appeared after reload.")
            print("✓ Reminder edited, completed, deleted, and verified after reload.")

            # 6. Voice page Gujarati notice & text fallback -> Confirm & Save
            page.goto(f"{BASE_URL}/create/voice")
            page.get_by_role("heading", name="Voice Reminder").wait_for()
            page.get_by_role("button", name="Gujarati").click()
            page.get_by_text(re.compile(r"browser support for", re.I)).wait_for()
            page.get_by_role("button", name="English").click()
            page.get_by_label(re.compile(r"transcript preview", re.I)).fill("Tomorrow at 6 PM Call Mom")
            page.get_by_role("button", name=re.compile(r"review reminder", re.I)).click()
            page.get_by_role("heading", name="Confirm Reminder").wait_for(timeout=15_000)
            page.get_by_role("button", name=re.compile(r"confirm & save", re.I)).click()
            page.get_by_role("heading", name="Dashboard").wait_for()
            print("✓ Voice page language notice, text fallback & Confirm & Save verified.")

            # 7. Secondary routes & Settings localStorage persistence
            for path, heading in [
                ("/upcoming", "Upcoming"),
                ("/categories", "Categories"),
                ("/calendar", "Google Calendar"),
                ("/settings", "Settings"),
            ]:
                page.goto(f"{BASE_URL}{path}")
                page.get_by_role("heading", name=heading).wait_for()

            page.get_by_label(re.compile(r"default voice language", re.I)).select_option("Hindi")
            page.reload()
            selected_lang = page.get_by_label(re.compile(r"default voice language", re.I)).input_value()
            if selected_lang != "Hindi":
                raise RuntimeError(f"Expected persisted language 'Hindi', got '{selected_lang}'.")
            print("✓ All secondary routes & Settings persistence verified.")

            # 8. Mobile viewport check (390x844) & no horizontal overflow
            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(f"{BASE_URL}/dashboard")
            page.get_by_role("heading", name="Dashboard").wait_for()
            has_overflow = page.evaluate(
                "() => document.documentElement.scrollWidth > window.innerWidth"
            )
            if has_overflow:
                raise RuntimeError("Horizontal overflow detected on mobile viewport (390x844).")
            print("✓ Mobile viewport (390x844) verified with zero horizontal overflow.")

            # 9. Due Reminder Dialog Box test (wait up to 1 minute for live dialog popup)
            page.set_viewport_size({"width": 1280, "height": 800})
            page.goto(f"{BASE_URL}/create/manual")
            due_dt = datetime.now() + timedelta(minutes=1)
            due_date = due_dt.strftime("%Y-%m-%d")
            due_time = due_dt.strftime("%H:%M")

            page.get_by_label(re.compile(r"title", re.I)).fill("Live 1-Minute Dialog Alert")
            page.get_by_label(re.compile(r"date", re.I)).fill(due_date)
            page.get_by_label(re.compile(r"time", re.I)).fill(due_time)
            page.get_by_role("button", name=re.compile(r"review & confirm", re.I)).click()
            page.get_by_role("heading", name="Confirm Reminder").wait_for()
            page.get_by_role("button", name=re.compile(r"confirm & save", re.I)).click()
            page.get_by_role("heading", name="Dashboard").wait_for()

            print(f"Waiting up to 65s for Due Reminder dialog at {due_time}...")
            dialog = page.get_by_role("dialog")
            dialog.wait_for(timeout=65_000)
            dialog.get_by_text("Live 1-Minute Dialog Alert").wait_for()
            dialog.get_by_role("button", name=re.compile(r"mark complete", re.I)).click()
            dialog.wait_for(state="detached", timeout=5_000)
            print("✓ Due Reminder dialog opened on time and 'Mark Complete' worked.")

            if page_errors:
                raise RuntimeError(f"Uncaught page errors: {' | '.join(page_errors)}")

            print("\nALL PYTHON PLAYWRIGHT CHECKS PASSED!")
            return 0
        finally:
            browser.close()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"\nTEST FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
