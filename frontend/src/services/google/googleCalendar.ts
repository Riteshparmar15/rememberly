import type { Reminder } from '../../types/reminder';

export const GOOGLE_SIGNIN_SCOPES = 'openid email profile';
export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

export type GoogleErrorCode =
  | 'missing_client_id'
  | 'permission_denied'
  | 'token_expired'
  | 'not_connected'
  | 'network'
  | 'unknown';

export class GoogleServiceError extends Error {
  readonly code: GoogleErrorCode;

  constructor(code: GoogleErrorCode, message: string) {
    super(message);
    this.name = 'GoogleServiceError';
    this.code = code;
  }
}

export interface GoogleAccountProfile {
  name: string;
  email: string;
}

export interface GoogleCalendarTransport {
  isConfigured(): boolean;
  signIn(): Promise<{ account: GoogleAccountProfile; accessToken: string }>;
  requestCalendarAccess(): Promise<string>;
  signOut(): Promise<void>;
  findExistingEventByRememberlyId(
    rememberlyId: string,
    accessToken: string
  ): Promise<string | null>;
  insertEvent(
    reminder: Reminder,
    accessToken: string
  ): Promise<{ eventId: string }>;
}

export interface CalendarSyncResult {
  status: 'created' | 'already_synced';
  eventId: string;
}

/**
 * Browser Google Identity Services + Calendar REST transport.
 * Uses only a public OAuth Client ID (VITE_GOOGLE_CLIENT_ID) and stores
 * access tokens strictly in memory (never in localStorage).
 */
export class BrowserGoogleCalendarTransport implements GoogleCalendarTransport {
  private accessToken: string | null = null;
  private readonly clientId: string;

  constructor(clientId: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || '') {
    this.clientId = clientId.trim();
  }

  isConfigured(): boolean {
    return this.clientId.length > 0;
  }

  private requestToken(scope: string): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.isConfigured()) {
        reject(
          new GoogleServiceError(
            'missing_client_id',
            'Google Sign-In is not configured (missing VITE_GOOGLE_CLIENT_ID).'
          )
        );
        return;
      }

      const gis = (window as unknown as {
        google?: {
          accounts?: {
            oauth2?: {
              initTokenClient: (config: {
                client_id: string;
                scope: string;
                callback: (resp: { access_token?: string; error?: string }) => void;
              }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
            };
          };
        };
      }).google?.accounts?.oauth2;

      if (!gis) {
        reject(
          new GoogleServiceError(
            'network',
            'Google Identity Services script is not loaded. Check your network connection.'
          )
        );
        return;
      }

      const client = gis.initTokenClient({
        client_id: this.clientId,
        scope,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            reject(
              new GoogleServiceError(
                'permission_denied',
                'Google authorization was denied or cancelled.'
              )
            );
            return;
          }
          this.accessToken = resp.access_token;
          resolve(resp.access_token);
        },
      });

      client.requestAccessToken({ prompt: 'consent' });
    });
  }

  async signIn(): Promise<{ account: GoogleAccountProfile; accessToken: string }> {
    const token = await this.requestToken(GOOGLE_SIGNIN_SCOPES);
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new GoogleServiceError(
        res.status === 401 ? 'token_expired' : 'unknown',
        'Could not fetch Google account profile.'
      );
    }
    const profile = (await res.json()) as { name?: string; email?: string };
    return {
      account: {
        name: profile.name || 'Google User',
        email: profile.email || '',
      },
      accessToken: token,
    };
  }

  async requestCalendarAccess(): Promise<string> {
    return this.requestToken(`${GOOGLE_SIGNIN_SCOPES} ${GOOGLE_CALENDAR_SCOPE}`);
  }

  async signOut(): Promise<void> {
    this.accessToken = null;
  }

  getToken(): string | null {
    return this.accessToken;
  }

  async findExistingEventByRememberlyId(
    rememberlyId: string,
    accessToken: string
  ): Promise<string | null> {
    const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
    url.searchParams.set('privateExtendedProperty', `rememberlyId=${rememberlyId}`);
    url.searchParams.set('maxResults', '1');

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (res.status === 401) {
      throw new GoogleServiceError(
        'token_expired',
        'Your Google Calendar session has expired. Please reconnect your calendar.'
      );
    }
    if (res.status === 403) {
      throw new GoogleServiceError(
        'permission_denied',
        'Google Calendar permission was denied.'
      );
    }
    if (!res.ok) {
      throw new GoogleServiceError(
        'unknown',
        `Google Calendar lookup failed (${res.status}).`
      );
    }

    const data = (await res.json()) as { items?: Array<{ id?: string }> };
    return data.items?.[0]?.id ?? null;
  }

  async insertEvent(
    reminder: Reminder,
    accessToken: string
  ): Promise<{ eventId: string }> {
    const startDateTime = `${reminder.date}T${reminder.time}:00`;
    // Default 30-minute duration
    const [hh, mm] = reminder.time.split(':').map(Number);
    const endMinutes = hh * 60 + mm + 30;
    const endH = String(Math.floor(endMinutes / 60) % 24).padStart(2, '0');
    const endM = String(endMinutes % 60).padStart(2, '0');
    const endDateTime = `${reminder.date}T${endH}:${endM}:00`;

    const body = {
      summary: reminder.title,
      description: reminder.description ?? 'Created with Rememberly',
      start: {
        dateTime: startDateTime,
        timeZone: reminder.timezone || 'Asia/Kolkata',
      },
      end: {
        dateTime: endDateTime,
        timeZone: reminder.timezone || 'Asia/Kolkata',
      },
      extendedProperties: {
        private: {
          rememberlyId: reminder.id,
        },
      },
      reminders: {
        useDefault: true,
      },
    };

    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }
    );

    if (res.status === 401) {
      throw new GoogleServiceError(
        'token_expired',
        'Your Google Calendar session has expired. Please reconnect your calendar.'
      );
    }
    if (res.status === 403) {
      throw new GoogleServiceError(
        'permission_denied',
        'Google Calendar permission was denied.'
      );
    }
    if (!res.ok) {
      throw new GoogleServiceError(
        'unknown',
        `Failed to create Google Calendar event (${res.status}).`
      );
    }

    const created = (await res.json()) as { id?: string };
    if (!created.id) {
      throw new GoogleServiceError('unknown', 'Calendar event created without an ID.');
    }
    return { eventId: created.id };
  }
}

/**
 * Creates a Google Calendar event for a reminder ONLY if it has not already
 * been synced (checks both local calendarEventId and remote rememberlyId).
 */
export async function syncReminderToGoogleCalendar(
  reminder: Reminder,
  accessToken: string | null,
  transport: GoogleCalendarTransport
): Promise<CalendarSyncResult> {
  if (reminder.calendarEventId) {
    return {
      status: 'already_synced',
      eventId: reminder.calendarEventId,
    };
  }

  if (!accessToken) {
    throw new GoogleServiceError(
      'not_connected',
      'Google Calendar is not connected or your session expired. Please reconnect in Calendar settings.'
    );
  }

  const existingId = await transport.findExistingEventByRememberlyId(
    reminder.id,
    accessToken
  );
  if (existingId) {
    return {
      status: 'already_synced',
      eventId: existingId,
    };
  }

  const { eventId } = await transport.insertEvent(reminder, accessToken);
  return {
    status: 'created',
    eventId,
  };
}

export const defaultGoogleTransport = new BrowserGoogleCalendarTransport();
