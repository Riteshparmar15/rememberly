import {
  REMINDER_CATEGORIES,
  SUPPORTED_LANGUAGES,
  type Reminder,
} from '../../types/reminder';

const DB_NAME = 'rememberly_db';
const DB_VERSION = 1;
const STORE_NAME = 'reminders';

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new StorageError('IndexedDB is not available in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new StorageError(
          request.error?.message || 'Failed to open local IndexedDB database.'
        )
      );
  });
}

export async function getAllRemindersFromDb(): Promise<Reminder[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();

    req.onsuccess = () => {
      db.close();
      const items = (req.result as Reminder[]) ?? [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(new StorageError('Failed to read reminders from IndexedDB.'));
    };
  });
}

export async function saveReminderToDb(reminder: Reminder): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(reminder);

    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(new StorageError('Failed to save reminder to IndexedDB.'));
    };
  });
}

export async function deleteReminderFromDb(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);

    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(new StorageError('Failed to delete reminder from IndexedDB.'));
    };
  });
}

export async function replaceAllRemindersInDb(reminders: Reminder[]): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    for (const item of reminders) {
      store.put(item);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(new StorageError('Failed to import reminders into IndexedDB.'));
    };
  });
}

export interface ReminderBackupPayload {
  app: 'Rememberly';
  version: 1;
  exportedAt: string;
  reminders: Reminder[];
}

export function exportRemindersToJson(reminders: Reminder[]): string {
  const payload: ReminderBackupPayload = {
    app: 'Rememberly',
    version: 1,
    exportedAt: new Date().toISOString(),
    reminders,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedRemindersJson(jsonText: string): Reminder[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new StorageError('Backup file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new StorageError('Invalid backup format.');
  }

  const record = parsed as Record<string, unknown>;
  const list = Array.isArray(parsed) ? parsed : record.reminders;

  if (!Array.isArray(list)) {
    throw new StorageError('Backup file does not contain a reminders list.');
  }

  return list.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new StorageError(`Invalid reminder entry at index ${index}.`);
    }
    const r = item as Record<string, unknown>;
    if (typeof r.id !== 'string' || !r.id.trim()) {
      throw new StorageError(`Missing reminder ID at index ${index}.`);
    }
    if (typeof r.title !== 'string' || !r.title.trim()) {
      throw new StorageError(`Missing reminder title at index ${index}.`);
    }
    if (typeof r.date !== 'string' || typeof r.time !== 'string') {
      throw new StorageError(`Missing date or time at index ${index}.`);
    }

    const category = (REMINDER_CATEGORIES as string[]).includes(String(r.category))
      ? (r.category as Reminder['category'])
      : 'Other';
    const language = (SUPPORTED_LANGUAGES as string[]).includes(String(r.language))
      ? (r.language as Reminder['language'])
      : 'English';
    const status =
      r.status === 'completed' || r.status === 'active'
        ? r.status
        : 'active';

    return {
      id: r.id,
      title: r.title,
      description: typeof r.description === 'string' ? r.description : null,
      language,
      date: r.date,
      time: r.time,
      timezone: typeof r.timezone === 'string' ? r.timezone : 'Asia/Kolkata',
      category,
      status,
      createdAt:
        typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      calendarEventId:
        typeof r.calendarEventId === 'string' ? r.calendarEventId : null,
    };
  });
}
