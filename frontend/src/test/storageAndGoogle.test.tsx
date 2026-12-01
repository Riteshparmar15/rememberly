import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../app/AppContext';
import { SignInPage } from '../pages/SignInPage';
import {
  GoogleServiceError,
  syncReminderToGoogleCalendar,
  type GoogleCalendarTransport,
} from '../services/google/googleCalendar';
import {
  exportRemindersToJson,
  parseImportedRemindersJson,
  StorageError,
} from '../services/storage/indexedDbReminders';
import {
  DEFAULT_APP_SETTINGS,
  loadPreferences,
  savePreferences,
} from '../services/storage/preferencesStorage';
import type { Reminder } from '../types/reminder';

const SAMPLE_REMINDER: Reminder = {
  id: 'rem-100',
  title: 'Doctor checkup',
  description: 'Bring reports',
  language: 'English',
  date: '2026-12-10',
  time: '11:00',
  timezone: 'Asia/Kolkata',
  category: 'Appointment',
  status: 'active',
  createdAt: '2026-12-01T10:00:00.000Z',
  calendarEventId: null,
};

describe('Phase 06 — Storage, Backup, Google Login & Calendar Sync', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and reloads user preferences in localStorage', () => {
    expect(loadPreferences()).toEqual(DEFAULT_APP_SETTINGS);

    savePreferences({
      ...DEFAULT_APP_SETTINGS,
      defaultLanguage: 'Gujarati',
      notificationsEnabled: true,
    });

    const reloaded = loadPreferences();
    expect(reloaded.defaultLanguage).toBe('Gujarati');
    expect(reloaded.notificationsEnabled).toBe(true);
  });

  it('exports and re-imports reminders JSON backup and rejects malformed backups', () => {
    const json = exportRemindersToJson([SAMPLE_REMINDER]);
    const parsed = parseImportedRemindersJson(json);

    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe('rem-100');
    expect(parsed[0].title).toBe('Doctor checkup');

    expect(() => parseImportedRemindersJson('not-json')).toThrow(StorageError);
    expect(() =>
      parseImportedRemindersJson(JSON.stringify({ reminders: [{ id: '1' }] }))
    ).toThrow(StorageError);
  });

  it('prevents duplicate Google Calendar events when calendarEventId is already stored', async () => {
    const transport: GoogleCalendarTransport = {
      isConfigured: () => true,
      signIn: vi.fn(),
      requestCalendarAccess: vi.fn(),
      signOut: vi.fn(),
      findExistingEventByRememberlyId: vi.fn(),
      insertEvent: vi.fn(),
    };

    const alreadySynced: Reminder = {
      ...SAMPLE_REMINDER,
      calendarEventId: 'gcal-evt-999',
    };

    const result = await syncReminderToGoogleCalendar(
      alreadySynced,
      'valid-token',
      transport
    );

    expect(result).toEqual({ status: 'already_synced', eventId: 'gcal-evt-999' });
    expect(transport.findExistingEventByRememberlyId).not.toHaveBeenCalled();
    expect(transport.insertEvent).not.toHaveBeenCalled();
  });

  it('prevents duplicate Google Calendar events when remote rememberlyId already exists', async () => {
    const transport: GoogleCalendarTransport = {
      isConfigured: () => true,
      signIn: vi.fn(),
      requestCalendarAccess: vi.fn(),
      signOut: vi.fn(),
      findExistingEventByRememberlyId: vi.fn(async () => 'gcal-existing-42'),
      insertEvent: vi.fn(),
    };

    const result = await syncReminderToGoogleCalendar(
      SAMPLE_REMINDER,
      'valid-token',
      transport
    );

    expect(result).toEqual({ status: 'already_synced', eventId: 'gcal-existing-42' });
    expect(transport.insertEvent).not.toHaveBeenCalled();
  });

  it('creates a Google Calendar event when not yet synced and rejects missing token', async () => {
    const transport: GoogleCalendarTransport = {
      isConfigured: () => true,
      signIn: vi.fn(),
      requestCalendarAccess: vi.fn(),
      signOut: vi.fn(),
      findExistingEventByRememberlyId: vi.fn(async () => null),
      insertEvent: vi.fn(async () => ({ eventId: 'gcal-new-1' })),
    };

    await expect(
      syncReminderToGoogleCalendar(SAMPLE_REMINDER, null, transport)
    ).rejects.toThrow(GoogleServiceError);

    const created = await syncReminderToGoogleCalendar(
      SAMPLE_REMINDER,
      'valid-token',
      transport
    );
    expect(created).toEqual({ status: 'created', eventId: 'gcal-new-1' });
    expect(transport.insertEvent).toHaveBeenCalledTimes(1);
  });

  it('displays Google Sign-In permission failure cleanly on SignInPage', async () => {
    const failingTransport: GoogleCalendarTransport = {
      isConfigured: () => true,
      signIn: vi.fn(async () => {
        throw new GoogleServiceError(
          'permission_denied',
          'Google authorization was denied or cancelled.'
        );
      }),
      requestCalendarAccess: vi.fn(),
      signOut: vi.fn(),
      findExistingEventByRememberlyId: vi.fn(),
      insertEvent: vi.fn(),
    };

    render(
      <AppProvider>
        <MemoryRouter>
          <SignInPage googleTransport={failingTransport} />
        </MemoryRouter>
      </AppProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /sign in with google/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/google authorization was denied or cancelled/i)
      ).toBeInTheDocument();
    });
  });
});
