import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../app/AppContext';
import { SettingsPage } from '../pages/SettingsPage';
import {
  mergeLocalAndCloudReminders,
  type FirestoreSyncAdapter,
} from '../services/firebase/firestoreReminders';
import type { Reminder } from '../types/reminder';

const LOCAL_ITEM: Reminder = {
  id: 'rem-local-1',
  title: 'Local offline task',
  description: null,
  language: 'English',
  date: '2026-12-03',
  time: '09:00',
  timezone: 'Asia/Kolkata',
  category: 'Personal',
  status: 'active',
  createdAt: '2026-12-01T10:00:00.000Z',
};

const CLOUD_ITEM: Reminder = {
  id: 'rem-cloud-1',
  title: 'Cloud Firestore task',
  description: 'Synced across devices',
  language: 'English',
  date: '2026-12-04',
  time: '14:00',
  timezone: 'Asia/Kolkata',
  category: 'Work',
  status: 'active',
  createdAt: '2026-12-01T12:00:00.000Z',
};

describe('Firestore Sync Integration', () => {
  it('merges local and cloud reminders without duplicates', () => {
    const merged = mergeLocalAndCloudReminders(
      [LOCAL_ITEM, CLOUD_ITEM],
      [CLOUD_ITEM]
    );
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe('rem-cloud-1');
    expect(merged[1].id).toBe('rem-local-1');
  });

  it('syncs cloud reminders and uploads local-only reminders when signed in', async () => {
    const adapter: FirestoreSyncAdapter = {
      isConfigured: () => true,
      signInWithGoogle: vi.fn(),
      signOut: vi.fn(),
      onAuthChange: (cb) => {
        cb({ uid: 'user-123', name: 'Ritesh', email: 'ritesh@example.com' });
        return () => {};
      },
      fetchReminders: vi.fn(async () => [CLOUD_ITEM]),
      saveReminder: vi.fn(async () => {}),
      deleteReminder: vi.fn(async () => {}),
    };

    render(
      <AppProvider firestoreAdapter={adapter}>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/synced \(ritesh@example\.com\)/i)).toBeInTheDocument();
    });
    expect(adapter.fetchReminders).toHaveBeenCalledWith('user-123');
    // Initial sample reminders were local-only, so they should be uploaded
    expect(adapter.saveReminder).toHaveBeenCalled();
  });
});
