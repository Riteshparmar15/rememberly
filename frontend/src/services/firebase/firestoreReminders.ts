import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import type { Reminder } from '../../types/reminder';
import { getFirebaseServices, isFirebaseConfigured } from './firebaseApp';

export interface FirebaseUserProfile {
  uid: string;
  name: string;
  email: string;
}

export interface FirestoreSyncAdapter {
  isConfigured(): boolean;
  signInWithGoogle(): Promise<FirebaseUserProfile | null>;
  completeRedirectSignIn?(): Promise<FirebaseUserProfile | null>;
  signOut(): Promise<void>;
  onAuthChange(cb: (user: FirebaseUserProfile | null) => void): () => void;
  fetchReminders(uid: string): Promise<Reminder[]>;
  saveReminder(uid: string, reminder: Reminder): Promise<void>;
  deleteReminder(uid: string, reminderId: string): Promise<void>;
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled before completing. Tap "Sign in with Google" to try again.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Redirecting to Google Sign-In...';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Authorized domains.';
    case 'auth/network-request-failed':
      return 'Network error during sign-in. Check your internet connection and try again.';
    case 'auth/missing-initial-state':
      return 'Your browser blocked redirect storage (common in in-app browsers). Please open Rememberly in Safari or Chrome and try again.';
    case 'permission-denied':
      return 'Firestore permission denied. Please publish your Firestore Security Rules for authenticated users.';
    default:
      return err instanceof Error
        ? err.message
        : 'Authentication failed. You can continue using Rememberly locally.';
  }
}

export function isLikelyMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/**
 * Merges local IndexedDB reminders with cloud Firestore reminders by ID
 * without creating duplicates, preserving all unique items from both sources.
 */
export function mergeLocalAndCloudReminders(
  local: Reminder[],
  cloud: Reminder[]
): Reminder[] {
  const byId = new Map<string, Reminder>();
  for (const item of local) {
    byId.set(item.id, item);
  }
  for (const item of cloud) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export class FirebaseFirestoreAdapter implements FirestoreSyncAdapter {
  isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  async completeRedirectSignIn(): Promise<FirebaseUserProfile | null> {
    const services = getFirebaseServices();
    if (!services) return null;
    try {
      const result = await getRedirectResult(services.auth);
      if (!result?.user) return null;
      return {
        uid: result.user.uid,
        name: result.user.displayName || 'Google User',
        email: result.user.email || '',
      };
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async signInWithGoogle(): Promise<FirebaseUserProfile | null> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Firebase is not configured.');
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    // Prefer signInWithPopup on both desktop and mobile: modern iOS Safari and
    // Android Chrome block cross-origin sessionStorage in signInWithRedirect
    // ("missing initial state"). Fall back to redirect only if popup is blocked.
    try {
      const result = await signInWithPopup(services.auth, provider);
      return {
        uid: result.user.uid,
        name: result.user.displayName || 'Google User',
        email: result.user.email || '',
      };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';

      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(services.auth, provider);
        return null;
      }

      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async signOut(): Promise<void> {
    const services = getFirebaseServices();
    if (!services) return;
    await firebaseSignOut(services.auth);
  }

  onAuthChange(cb: (user: FirebaseUserProfile | null) => void): () => void {
    const services = getFirebaseServices();
    if (!services) {
      cb(null);
      return () => {};
    }
    return onAuthStateChanged(services.auth, (user) => {
      if (!user) {
        cb(null);
        return;
      }
      cb({
        uid: user.uid,
        name: user.displayName || 'Google User',
        email: user.email || '',
      });
    });
  }

  async fetchReminders(uid: string): Promise<Reminder[]> {
    const services = getFirebaseServices();
    if (!services) return [];
    try {
      const colRef = collection(services.db, 'users', uid, 'reminders');
      const snap = await getDocs(colRef);
      const items: Reminder[] = [];
      snap.forEach((docSnap) => {
        items.push(docSnap.data() as Reminder);
      });
      return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async saveReminder(uid: string, reminder: Reminder): Promise<void> {
    const services = getFirebaseServices();
    if (!services) return;
    try {
      const docRef = doc(services.db, 'users', uid, 'reminders', reminder.id);
      await setDoc(docRef, {
        ...reminder,
        description: reminder.description ?? null,
        calendarEventId: reminder.calendarEventId ?? null,
      });
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }

  async deleteReminder(uid: string, reminderId: string): Promise<void> {
    const services = getFirebaseServices();
    if (!services) return;
    try {
      const docRef = doc(services.db, 'users', uid, 'reminders', reminderId);
      await deleteDoc(docRef);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }
}

export const defaultFirestoreAdapter = new FirebaseFirestoreAdapter();
