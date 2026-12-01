export type ReminderCategory =
  | 'Personal'
  | 'Work'
  | 'Family'
  | 'Health'
  | 'Finance'
  | 'Appointment'
  | 'Other';

export const REMINDER_CATEGORIES: ReminderCategory[] = [
  'Personal',
  'Work',
  'Family',
  'Health',
  'Finance',
  'Appointment',
  'Other',
];

export type SupportedLanguage = 'English' | 'Hindi' | 'Gujarati';

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  'English',
  'Hindi',
  'Gujarati',
];

export type ReminderStatus = 'active' | 'completed' | 'pending_confirmation';

export interface Reminder {
  id: string;
  title: string;
  description: string | null;
  language: SupportedLanguage;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  timezone: string;
  category: ReminderCategory;
  status: ReminderStatus;
  createdAt: string;
  calendarEventId?: string | null;
}

export interface DraftReminder {
  title: string;
  description: string;
  language: SupportedLanguage;
  date: string;
  time: string;
  timezone: string;
  category: ReminderCategory;
  sourceTranscript?: string;
}

export interface AppSettings {
  defaultLanguage: SupportedLanguage;
  timezone: string;
  notificationsEnabled: boolean;
  hasCompletedOnboarding: boolean;
  googleAccount: {
    signedIn: boolean;
    name: string;
    email: string;
  } | null;
  calendarConnected: boolean;
}
