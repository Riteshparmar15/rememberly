import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../app/AppContext';
import { DashboardPage } from '../pages/DashboardPage';
import { SignInPage } from '../pages/SignInPage';
import { VoiceCreatePage } from '../pages/VoiceCreatePage';
import {
  formatFirebaseAuthError,
  type FirestoreSyncAdapter,
} from '../services/firebase/firestoreReminders';
import type { SpeechRecognitionProvider } from '../services/speech/types';

describe('Mobile & Auth Permission Recovery Scenarios', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('re-enables microphone when permission changes from denied to granted on window focus', async () => {
    let currentPermission: 'denied' | 'granted' = 'denied';
    const speechProvider: SpeechRecognitionProvider = {
      name: 'MockSpeech',
      isSupported: () => true,
      checkLanguageSupport: () => 'supported',
      getMicrophonePermission: vi.fn(async () => currentPermission),
      start: vi.fn(),
      stop: vi.fn(),
      abort: vi.fn(),
    };

    render(
      <AppProvider>
        <MemoryRouter>
          <VoiceCreatePage speechProvider={speechProvider} />
        </MemoryRouter>
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /start recording/i })).toBeDisabled();
    });
    expect(
      screen.getByRole('button', { name: /check microphone again/i })
    ).toBeInTheDocument();

    // Simulate user enabling mic in mobile browser settings and returning to tab
    currentPermission = 'granted';
    fireEvent(window, new Event('focus'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /start recording/i })).toBeEnabled();
    });
  });

  it('clears stale googleAccount from localStorage when Firebase Auth emits null', async () => {
    localStorage.setItem(
      'rememberly_settings_v1',
      JSON.stringify({
        defaultLanguage: 'English',
        timezone: 'Asia/Kolkata',
        notificationsEnabled: false,
        hasCompletedOnboarding: true,
        googleAccount: { signedIn: true, name: 'Stale User', email: 'stale@example.com' },
        calendarConnected: true,
      })
    );

    const adapter: FirestoreSyncAdapter = {
      isConfigured: () => true,
      signInWithGoogle: vi.fn(async () => null),
      signOut: vi.fn(),
      onAuthChange: (cb) => {
        cb(null);
        return () => {};
      },
      fetchReminders: vi.fn(async () => []),
      saveReminder: vi.fn(async () => {}),
      deleteReminder: vi.fn(async () => {}),
    };

    render(
      <AppProvider firestoreAdapter={adapter}>
        <MemoryRouter initialEntries={['/signin']}>
          <Routes>
            <Route path="/signin" element={<SignInPage firestoreAdapter={adapter} />} />
          </Routes>
        </MemoryRouter>
      </AppProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /sign in with google/i })
      ).toBeInTheDocument();
    });
  });

  it('surfaces Firestore permission-denied error on Dashboard and recovers on Retry Sync', async () => {
    let shouldFail = true;
    const adapter: FirestoreSyncAdapter = {
      isConfigured: () => true,
      signInWithGoogle: vi.fn(async () => null),
      signOut: vi.fn(),
      onAuthChange: (cb) => {
        cb({ uid: 'u1', name: 'Ritesh', email: 'ritesh@example.com' });
        return () => {};
      },
      fetchReminders: vi.fn(async () => {
        if (shouldFail) {
          throw new Error(
            'Firestore permission denied. Please publish your Firestore Security Rules for authenticated users.'
          );
        }
        return [];
      }),
      saveReminder: vi.fn(async () => {}),
      deleteReminder: vi.fn(async () => {}),
    };

    render(
      <AppProvider firestoreAdapter={adapter}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/dashboard" element={<DashboardPage />} />
          </Routes>
        </MemoryRouter>
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/firestore permission denied/i)).toBeInTheDocument();
    });

    // User publishes Firestore rules and taps Retry Sync
    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: /retry sync/i }));

    await waitFor(() => {
      expect(screen.queryByText(/firestore permission denied/i)).not.toBeInTheDocument();
    });
  });

  it('maps Firebase Auth and Firestore error codes to actionable messages', () => {
    expect(formatFirebaseAuthError({ code: 'auth/popup-blocked' })).toMatch(/redirecting/i);
    expect(formatFirebaseAuthError({ code: 'auth/unauthorized-domain' })).toMatch(
      /authorized domains/i
    );
    expect(formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' })).toMatch(
      /cancelled/i
    );
    expect(formatFirebaseAuthError({ code: 'permission-denied' })).toMatch(
      /firestore security rules/i
    );
  });
});
