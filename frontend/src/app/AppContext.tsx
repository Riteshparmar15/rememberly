import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { INITIAL_REMINDERS } from '../data/sampleReminders';
import {
  defaultFirestoreAdapter,
  mergeLocalAndCloudReminders,
  type FirebaseUserProfile,
  type FirestoreSyncAdapter,
} from '../services/firebase/firestoreReminders';
import {
  defaultGoogleTransport,
  syncReminderToGoogleCalendar,
  type CalendarSyncResult,
  type GoogleCalendarTransport,
} from '../services/google/googleCalendar';
import {
  deleteReminderFromDb,
  getAllRemindersFromDb,
  replaceAllRemindersInDb,
  saveReminderToDb,
} from '../services/storage/indexedDbReminders';
import {
  loadPreferences,
  savePreferences,
} from '../services/storage/preferencesStorage';
import type { AppSettings, DraftReminder, Reminder } from '../types/reminder';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface AppContextValue {
  reminders: Reminder[];
  draftReminder: DraftReminder | null;
  settings: AppSettings;
  storageError: string | null;
  googleAccessToken: string | null;
  firebaseUser: FirebaseUserProfile | null;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  setDraftReminder: (draft: DraftReminder | null) => void;
  addReminder: (draft: DraftReminder) => Reminder;
  updateReminder: (id: string, updates: Partial<Reminder>) => void;
  toggleComplete: (id: string) => void;
  deleteReminder: (id: string) => void;
  importReminders: (items: Reminder[]) => Promise<void>;
  updateSettings: (updates: Partial<AppSettings>) => void;
  setGoogleAccessToken: (token: string | null) => void;
  syncReminderToCalendar: (
    reminderId: string,
    transport?: GoogleCalendarTransport
  ) => Promise<CalendarSyncResult>;
  syncNowWithFirestore: () => Promise<void>;
  signOutAll: () => Promise<void>;
}

const SEED_FLAG_KEY = 'rememberly_seeded_v1';

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({
  children,
  firestoreAdapter = defaultFirestoreAdapter,
}: {
  children: React.ReactNode;
  firestoreAdapter?: FirestoreSyncAdapter;
}) {
  const [reminders, setReminders] = useState<Reminder[]>(INITIAL_REMINDERS);
  const remindersRef = useRef<Reminder[]>(reminders);
  remindersRef.current = reminders;

  const [draftReminder, setDraftReminder] = useState<DraftReminder | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => loadPreferences());
  const [storageError, setStorageError] = useState<string | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUserProfile | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  // Hydrate reminders from IndexedDB on mount
  useEffect(() => {
    if (typeof indexedDB === 'undefined') {
      return;
    }

    let cancelled = false;
    getAllRemindersFromDb()
      .then(async (stored) => {
        if (cancelled) return;
        if (stored.length > 0) {
          setReminders(stored);
          return;
        }
        const alreadySeeded =
          typeof localStorage !== 'undefined' &&
          localStorage.getItem(SEED_FLAG_KEY) === '1';

        if (!alreadySeeded) {
          await replaceAllRemindersInDb(INITIAL_REMINDERS);
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(SEED_FLAG_KEY, '1');
          }
          if (!cancelled) setReminders(INITIAL_REMINDERS);
        } else {
          setReminders([]);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStorageError(
            err instanceof Error ? err.message : 'Failed to load local reminders.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const syncWithCloudForUser = async (user: FirebaseUserProfile) => {
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const cloud = await firestoreAdapter.fetchReminders(user.uid);
      const merged = mergeLocalAndCloudReminders(remindersRef.current, cloud);
      setReminders(merged);

      if (typeof indexedDB !== 'undefined') {
        await replaceAllRemindersInDb(merged);
      }

      // Push any local-only reminders up to Firestore
      const cloudIds = new Set(cloud.map((c) => c.id));
      const localOnly = merged.filter((m) => !cloudIds.has(m.id));
      for (const item of localOnly) {
        await firestoreAdapter.saveReminder(user.uid, item);
      }

      setCloudSyncStatus('synced');
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(
        err instanceof Error ? err.message : 'Failed to sync with Firestore.'
      );
    }
  };

  // Subscribe to Firebase Auth state & complete any pending mobile redirect sign-in
  useEffect(() => {
    if (!firestoreAdapter.isConfigured()) return;

    firestoreAdapter.completeRedirectSignIn?.().catch((err) => {
      setCloudSyncStatus('error');
      setCloudSyncError(
        err instanceof Error ? err.message : 'Google Sign-In redirect failed.'
      );
    });

    const unsubscribe = firestoreAdapter.onAuthChange((user) => {
      setFirebaseUser(user);
      if (user) {
        setSettings((prev) => {
          const next: AppSettings = {
            ...prev,
            googleAccount: {
              signedIn: true,
              name: user.name,
              email: user.email,
            },
          };
          savePreferences(next);
          return next;
        });
        syncWithCloudForUser(user);
      } else {
        setCloudSyncStatus('idle');
        setSettings((prev) => {
          if (!prev.googleAccount) return prev;
          const next: AppSettings = {
            ...prev,
            googleAccount: null,
            calendarConnected: false,
          };
          savePreferences(next);
          return next;
        });
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firestoreAdapter]);

  const persistReminder = (item: Reminder) => {
    if (typeof indexedDB !== 'undefined') {
      saveReminderToDb(item).catch((err) => {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to save reminder locally.'
        );
      });
    }
    if (firebaseUser && firestoreAdapter.isConfigured()) {
      firestoreAdapter.saveReminder(firebaseUser.uid, item).catch((err) => {
        setCloudSyncStatus('error');
        setCloudSyncError(
          err instanceof Error ? err.message : 'Failed to sync reminder to Firestore.'
        );
      });
    }
  };

  const addReminder = (draft: DraftReminder): Reminder => {
    const created: Reminder = {
      id: `rem-${Date.now()}`,
      title: draft.title.trim(),
      description: draft.description.trim() || null,
      language: draft.language,
      date: draft.date,
      time: draft.time,
      timezone: draft.timezone || settings.timezone,
      category: draft.category,
      status: 'active',
      createdAt: new Date().toISOString(),
      calendarEventId: null,
    };
    setReminders((prev) => [created, ...prev]);
    persistReminder(created);
    return created;
  };

  const updateReminder = (id: string, updates: Partial<Reminder>) => {
    setReminders((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...updates };
        persistReminder(next);
        return next;
      })
    );
  };

  const toggleComplete = (id: string) => {
    setReminders((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next: Reminder = {
          ...item,
          status: item.status === 'completed' ? 'active' : 'completed',
        };
        persistReminder(next);
        return next;
      })
    );
  };

  const deleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((item) => item.id !== id));
    if (typeof indexedDB !== 'undefined') {
      deleteReminderFromDb(id).catch((err) => {
        setStorageError(
          err instanceof Error ? err.message : 'Failed to delete reminder locally.'
        );
      });
    }
    if (firebaseUser && firestoreAdapter.isConfigured()) {
      firestoreAdapter.deleteReminder(firebaseUser.uid, id).catch((err) => {
        setCloudSyncStatus('error');
        setCloudSyncError(
          err instanceof Error ? err.message : 'Failed to delete reminder in Firestore.'
        );
      });
    }
  };

  const importReminders = async (items: Reminder[]) => {
    if (typeof indexedDB !== 'undefined') {
      await replaceAllRemindersInDb(items);
    }
    setReminders(items);
    setStorageError(null);
    if (firebaseUser && firestoreAdapter.isConfigured()) {
      for (const item of items) {
        await firestoreAdapter.saveReminder(firebaseUser.uid, item);
      }
    }
  };

  const updateSettings = (updates: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...updates };
      savePreferences(next);
      return next;
    });
  };

  const syncReminderToCalendar = async (
    reminderId: string,
    transport: GoogleCalendarTransport = defaultGoogleTransport
  ): Promise<CalendarSyncResult> => {
    const target = reminders.find((r) => r.id === reminderId);
    if (!target) {
      throw new Error('Reminder not found.');
    }

    const result = await syncReminderToGoogleCalendar(
      target,
      googleAccessToken,
      transport
    );

    if (target.calendarEventId !== result.eventId) {
      updateReminder(target.id, { calendarEventId: result.eventId });
    }
    return result;
  };

  const syncNowWithFirestore = async () => {
    if (!firebaseUser) return;
    await syncWithCloudForUser(firebaseUser);
  };

  const signOutAll = async () => {
    if (firestoreAdapter.isConfigured()) {
      await firestoreAdapter.signOut();
    }
    setFirebaseUser(null);
    setGoogleAccessToken(null);
    setCloudSyncStatus('idle');
    setCloudSyncError(null);
    updateSettings({
      googleAccount: null,
      calendarConnected: false,
    });
  };

  return (
    <AppContext.Provider
      value={{
        reminders,
        draftReminder,
        settings,
        storageError,
        googleAccessToken,
        firebaseUser,
        cloudSyncStatus,
        cloudSyncError,
        setDraftReminder,
        addReminder,
        updateReminder,
        toggleComplete,
        deleteReminder,
        importReminders,
        updateSettings,
        setGoogleAccessToken,
        syncReminderToCalendar,
        syncNowWithFirestore,
        signOutAll,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}
