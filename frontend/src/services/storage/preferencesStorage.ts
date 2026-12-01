import type { AppSettings } from '../../types/reminder';
import { DEFAULT_TIMEZONE } from '../../utils/dateTime';

const SETTINGS_KEY = 'rememberly_settings_v1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultLanguage: 'English',
  timezone: DEFAULT_TIMEZONE,
  notificationsEnabled: false,
  hasCompletedOnboarding: false,
  googleAccount: null,
  calendarConnected: false,
};

export function loadPreferences(): AppSettings {
  if (typeof localStorage === 'undefined') {
    return DEFAULT_APP_SETTINGS;
  }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function savePreferences(settings: AppSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota/private-mode errors for lightweight settings
  }
}
