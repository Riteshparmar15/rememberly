import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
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
  signInWithGoogle(): Promise<FirebaseUserProfile>;
  signOut(): Promise<void>;
  onAuthChange(cb: (user: FirebaseUserProfile | null) => void): () => void;
  fetchReminders(uid: string): Promise<Reminder[]>;
  saveReminder(uid: string, reminder: Reminder): Promise<void>;
  deleteReminder(uid: string, reminderId: string): Promise<void>;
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

  async signInWithGoogle(): Promise<FirebaseUserProfile> {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Firebase is not configured.');
    }
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(services.auth, provider);
    return {
      uid: result.user.uid,
      name: result.user.displayName || 'Google User',
      email: result.user.email || '',
    };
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
    const colRef = collection(services.db, 'users', uid, 'reminders');
    const snap = await getDocs(colRef);
    const items: Reminder[] = [];
    snap.forEach((docSnap) => {
      items.push(docSnap.data() as Reminder);
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveReminder(uid: string, reminder: Reminder): Promise<void> {
    const services = getFirebaseServices();
    if (!services) return;
    const docRef = doc(services.db, 'users', uid, 'reminders', reminder.id);
    await setDoc(docRef, {
      ...reminder,
      description: reminder.description ?? null,
      calendarEventId: reminder.calendarEventId ?? null,
    });
  }

  async deleteReminder(uid: string, reminderId: string): Promise<void> {
    const services = getFirebaseServices();
    if (!services) return;
    const docRef = doc(services.db, 'users', uid, 'reminders', reminderId);
    await deleteDoc(docRef);
  }
}

export const defaultFirestoreAdapter = new FirebaseFirestoreAdapter();
