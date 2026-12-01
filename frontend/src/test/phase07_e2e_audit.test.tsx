import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../app/AppContext';
import { AllRemindersPage } from '../pages/AllRemindersPage';
import { CalendarConnectPage } from '../pages/CalendarConnectPage';
import { ReminderDetailPage } from '../pages/ReminderDetailPage';
import { SchemaValidationError, validatePrompt01Output } from '../prompts/schemas';
import { AiProxyError, ProxyAiTransport } from '../services/ai/aiClient';
import {
  GoogleServiceError,
  type GoogleCalendarTransport,
} from '../services/google/googleCalendar';
import { interpretDateTimeExpression } from '../utils/dateTime';

const REF_NOW = new Date('2026-12-01T09:30:00.000Z'); // 2026-12-01 15:00 Asia/Kolkata

describe('Phase 07 — E2E, Prompt Edge Cases, Application CRUD & Security Audit', () => {
  it('handles mixed-language (Hinglish/Gujlish) date/time expressions', () => {
    const hinglish = interpretDateTimeExpression(
      'aaje shaam 7 baje medicine',
      'Asia/Kolkata',
      REF_NOW
    );
    expect(hinglish.status).toBe('VALID');
    expect(hinglish.date).toBe('2026-12-01');
    expect(hinglish.time).toBe('19:00');
  });

  it('rejects AI JSON with missing required properties and falls back safely on invalid language', () => {
    expect(() =>
      validatePrompt01Output(JSON.stringify({ title: 'Call mom' }), 'English')
    ).toThrow(SchemaValidationError);

    const withBadLang = validatePrompt01Output(
      JSON.stringify({
        intent: 'create_reminder',
        title: 'Call mom',
        originalDateExpression: null,
        originalTimeExpression: null,
        description: null,
        recurrenceExpression: null,
        originalLanguage: 'Klingon',
      }),
      'Gujarati'
    );
    expect(withBadLang.originalLanguage).toBe('Gujarati');
  });

  it('handles AI proxy timeout cleanly with AiProxyError', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }) as unknown as typeof fetch;

    try {
      const transport = new ProxyAiTransport('http://localhost:5050', 50);
      await expect(transport.complete('sys', 'usr')).rejects.toThrow(AiProxyError);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('edits and deletes a reminder from ReminderDetailPage', () => {
    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/reminders/rem-1']}>
          <Routes>
            <Route path="/reminders/:id" element={<ReminderDetailPage />} />
            <Route path="/reminders" element={<AllRemindersPage />} />
          </Routes>
        </MemoryRouter>
      </AppProvider>
    );

    const titleInput = screen.getByLabelText(/title/i);
    fireEvent.change(titleInput, { target: { value: 'Updated Family Dinner Call' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(screen.getByText('Changes saved.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(screen.getByRole('heading', { name: 'All Reminders' })).toBeInTheDocument();
    expect(screen.queryByText('Updated Family Dinner Call')).not.toBeInTheDocument();
  });

  it('handles Google Calendar permission denied on CalendarConnectPage', async () => {
    localStorage.setItem(
      'rememberly_settings_v1',
      JSON.stringify({
        defaultLanguage: 'English',
        timezone: 'Asia/Kolkata',
        notificationsEnabled: false,
        hasCompletedOnboarding: true,
        googleAccount: { signedIn: true, name: 'Test User', email: 'test@example.com' },
        calendarConnected: false,
      })
    );

    const deniedTransport: GoogleCalendarTransport = {
      isConfigured: () => true,
      signIn: vi.fn(),
      requestCalendarAccess: vi.fn(async () => {
        throw new GoogleServiceError(
          'permission_denied',
          'Google authorization was denied or cancelled.'
        );
      }),
      signOut: vi.fn(),
      findExistingEventByRememberlyId: vi.fn(),
      insertEvent: vi.fn(),
    };

    render(
      <AppProvider>
        <MemoryRouter>
          <CalendarConnectPage googleTransport={deniedTransport} />
        </MemoryRouter>
      </AppProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /connect google calendar/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/google authorization was denied or cancelled/i)
      ).toBeInTheDocument();
    });

    localStorage.clear();
  });
});
