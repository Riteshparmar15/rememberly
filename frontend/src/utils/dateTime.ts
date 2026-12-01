export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export type ValidationStatus =
  | 'VALID'
  | 'NEEDS_CLARIFICATION'
  | 'INVALID';

export interface ParsedDateTimeResult {
  date: string | null; // YYYY-MM-DD
  time: string | null; // HH:mm (24-hour)
  timezone: string;
  status: ValidationStatus;
  needsClarification: boolean;
  ambiguousDate: boolean;
  ambiguousTime: boolean;
  isPast: boolean;
  missingFields: Array<'date' | 'time'>;
  clarificationQuestion: string | null;
  errors: string[];
}

export interface LocalDateTimeParts {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday .. 6 = Saturday
}

const WEEKDAY_NAMES: Array<{ names: string[]; index: number }> = [
  { index: 0, names: ['sunday', 'sun', 'रविवार', 'રવિવાર'] },
  { index: 1, names: ['monday', 'mon', 'सोमवार', 'સોમવાર'] },
  { index: 2, names: ['tuesday', 'tue', 'tues', 'मंगलवार', 'મંગળવાર'] },
  { index: 3, names: ['wednesday', 'wed', 'बुधवार', 'બુધવાર'] },
  { index: 4, names: ['thursday', 'thu', 'thurs', 'गुरुवार', 'ગુરુવાર'] },
  { index: 5, names: ['friday', 'fri', 'शुक्रवार', 'શુક્રવાર'] },
  { index: 6, names: ['saturday', 'sat', 'शनिवार', 'શનિવાર'] },
];

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isValidTimezone(timezone: string): boolean {
  if (!timezone || !timezone.trim()) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function getNowInTimezone(
  timezone: string = DEFAULT_TIMEZONE,
  referenceDate: Date = new Date()
): LocalDateTimeParts {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });

  const parts = formatter.formatToParts(referenceDate);
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));

  const weekdayStr = get('weekday').toLowerCase();
  const weekdayMap: Record<string, number> = {
    sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
  };

  return {
    date: `${year}-${pad2(month)}-${pad2(day)}`,
    time: `${pad2(hour)}:${pad2(minute)}`,
    year,
    month,
    day,
    hour,
    minute,
    weekday: weekdayMap[weekdayStr] ?? 0,
  };
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/**
 * Converts a local date (YYYY-MM-DD) and time (HH:mm) from one IANA timezone to another.
 */
export function convertDateTimeBetweenTimezones(
  date: string,
  time: string,
  fromTimezone: string,
  toTimezone: string
): { date: string; time: string } | null {
  if (!isValidTimezone(fromTimezone) || !isValidTimezone(toTimezone)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;

  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  if (!isValidCalendarDate(y, m, d) || hh > 23 || mm > 59) return null;

  // Start with a UTC guess and refine by the offset of fromTimezone at that instant
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  const inSource = getNowInTimezone(fromTimezone, utcGuess);
  const sourceAsUtc = Date.UTC(
    inSource.year,
    inSource.month - 1,
    inSource.day,
    inSource.hour,
    inSource.minute
  );
  const offsetMs = sourceAsUtc - utcGuess.getTime();
  const actualInstant = new Date(utcGuess.getTime() - offsetMs);

  const converted = getNowInTimezone(toTimezone, actualInstant);
  return { date: converted.date, time: converted.time };
}

interface DateParseOutput {
  date: string | null;
  ambiguous: boolean;
  invalidError?: string;
}

export function parseNaturalDate(
  input: string,
  now: LocalDateTimeParts
): DateParseOutput {
  const text = input.trim();
  if (!text) return { date: null, ambiguous: false };

  const lower = text.toLowerCase();

  // 1. Explicit ISO YYYY-MM-DD
  const isoMatch = lower.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (!isValidCalendarDate(y, m, d)) {
      return { date: null, ambiguous: false, invalidError: `Invalid calendar date: ${isoMatch[0]}.` };
    }
    return { date: `${y}-${pad2(m)}-${pad2(d)}`, ambiguous: false };
  }

  // 2. Explicit DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = lower.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (!isValidCalendarDate(y, m, d)) {
      return { date: null, ambiguous: false, invalidError: `Invalid calendar date: ${dmyMatch[0]}.` };
    }
    return { date: `${y}-${pad2(m)}-${pad2(d)}`, ambiguous: false };
  }

  // 3. Explicit "5 December" or "Dec 5" (with optional year)
  const monthNamesPattern = Object.keys(MONTHS).join('|');
  const dmText = lower.match(new RegExp(`\\b(\\d{1,2})\\s+(${monthNamesPattern})(?:\\s+(\\d{4}))?\\b`));
  if (dmText) {
    const d = Number(dmText[1]);
    const m = MONTHS[dmText[2]];
    const y = dmText[3] ? Number(dmText[3]) : now.year;
    if (!isValidCalendarDate(y, m, d)) {
      return { date: null, ambiguous: false, invalidError: `Invalid calendar date: ${dmText[0]}.` };
    }
    return { date: `${y}-${pad2(m)}-${pad2(d)}`, ambiguous: false };
  }

  const mdText = lower.match(new RegExp(`\\b(${monthNamesPattern})\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b`));
  if (mdText) {
    const m = MONTHS[mdText[1]];
    const d = Number(mdText[2]);
    const y = mdText[3] ? Number(mdText[3]) : now.year;
    if (!isValidCalendarDate(y, m, d)) {
      return { date: null, ambiguous: false, invalidError: `Invalid calendar date: ${mdText[0]}.` };
    }
    return { date: `${y}-${pad2(m)}-${pad2(d)}`, ambiguous: false };
  }

  // 4. Day after tomorrow (EN / HI / GU) — check before "tomorrow"
  if (/\b(day after tomorrow|parso)\b/i.test(lower) || /परसों|પરમદિવસે/.test(text)) {
    return { date: addDaysToDateString(now.date, 2), ambiguous: false };
  }

  // 5. Tomorrow (EN / HI / GU)
  if (/\b(tomorrow|tmrw|aavti\s*kale)\b/i.test(lower) || /कल|આવતીકાલે|કાલે/.test(text)) {
    return { date: addDaysToDateString(now.date, 1), ambiguous: false };
  }

  // 6. Yesterday (explicit past expressions)
  if (/\b(yesterday)\b/i.test(lower) || /बीता कल|ગઈકાલે/.test(text)) {
    return { date: addDaysToDateString(now.date, -1), ambiguous: false };
  }

  // 7. Today (EN / HI / GU)
  if (/\b(today|aaj|aaje)\b/i.test(lower) || /आज|આજે/.test(text)) {
    return { date: now.date, ambiguous: false };
  }

  // 8. Weekdays (EN / HI / GU)
  for (const entry of WEEKDAY_NAMES) {
    for (const name of entry.names) {
      const isAscii = /^[a-z]+$/.test(name);
      const matched = isAscii
        ? new RegExp(`\\b(?:next\\s+|this\\s+)?${name}\\b`, 'i').test(lower)
        : text.includes(name);

      if (matched) {
        let diff = (entry.index - now.weekday + 7) % 7;
        if (diff === 0) diff = 7; // Next occurrence of that weekday
        return { date: addDaysToDateString(now.date, diff), ambiguous: false };
      }
    }
  }

  // 9. Vague/ambiguous date phrases
  if (
    /\b(next week|later|soon|sometime|weekend|kisi din)\b/i.test(lower) ||
    /अगले हफ्ते|बाद में|પછી|આવતા અઠવાડિયે/.test(text)
  ) {
    return { date: null, ambiguous: true };
  }

  return { date: null, ambiguous: false };
}

interface TimeParseOutput {
  time: string | null; // HH:mm
  ambiguous: boolean;
  invalidError?: string;
}

export function parseNaturalTime(input: string): TimeParseOutput {
  const text = input.trim();
  if (!text) return { time: null, ambiguous: false };

  const lower = text.toLowerCase();

  // Detect period context (morning / afternoon / evening / night) in EN / HI / GU
  const isMorning = /\b(morning|subah|savare)\b/i.test(lower) || /सुबह|સવારે/.test(text);
  const isAfternoon = /\b(afternoon|dopahar|bapore)\b/i.test(lower) || /दोपहर|બપોરે/.test(text);
  const isEvening = /\b(evening|shaam|sanje)\b/i.test(lower) || /शाम|સાંજે/.test(text);
  const isNight = /\b(night|raat|ratre)\b/i.test(lower) || /रात|રાત્રે/.test(text);

  // 1. Explicit 12-hour time with AM/PM (e.g., "5 PM", "5:30 am", "12:15pm")
  const amPmMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (amPmMatch) {
    let hour = Number(amPmMatch[1]);
    const minute = amPmMatch[2] ? Number(amPmMatch[2]) : 0;
    const period = amPmMatch[3].toLowerCase();

    if (hour < 1 || hour > 12 || minute > 59) {
      return { time: null, ambiguous: false, invalidError: `Invalid 12-hour time: ${amPmMatch[0]}.` };
    }
    if (period === 'pm' && hour < 12) hour += 12;
    if (period === 'am' && hour === 12) hour = 0;

    return { time: `${pad2(hour)}:${pad2(minute)}`, ambiguous: false };
  }

  // 2. Explicit 24-hour time (e.g., "18:00", "09:30", "25:00")
  const h24Match = lower.match(/\b(\d{1,2}):(\d{2})\b/);
  if (h24Match) {
    const hour = Number(h24Match[1]);
    const minute = Number(h24Match[2]);
    if (hour > 23 || minute > 59) {
      return { time: null, ambiguous: false, invalidError: `Invalid 24-hour time: ${h24Match[0]}.` };
    }
    return { time: `${pad2(hour)}:${pad2(minute)}`, ambiguous: false };
  }

  // 3. Hour paired with period context (e.g., "सुबह 9 बजे", "સાંજે 7 વાગ્યે", "at 6 in the evening")
  const bareHourMatch =
    lower.match(/(?:at\s+)?(\d{1,2})\s*(?:baje|o'clock|बजे|વાગ્યે|વાગે)?/i) ||
    text.match(/(\d{1,2})\s*(?:बजे|વાગ્યે|વાગે)/);

  const hasPeriodContext = isMorning || isAfternoon || isEvening || isNight;
  const hasExplicitTimeKeyword =
    /\b(at|baje|o'clock)\b/i.test(lower) || /बजे|વાગ્યે|વાગે/.test(text);

  if (bareHourMatch && (hasPeriodContext || hasExplicitTimeKeyword)) {
    const rawHour = Number(bareHourMatch[1]);
    if (rawHour < 1 || rawHour > 12) {
      return { time: null, ambiguous: false, invalidError: `Invalid hour: ${rawHour}.` };
    }

    if (!hasPeriodContext) {
      // Bare hour like "at 5" or "5 बजे" without AM/PM or morning/evening
      return { time: null, ambiguous: true };
    }

    let hour = rawHour;
    if (isMorning) {
      if (hour === 12) hour = 0;
    } else if (isAfternoon) {
      if (hour < 12) hour += 12;
    } else if (isEvening || isNight) {
      if (hour < 12) hour += 12;
    }
    return { time: `${pad2(hour)}:00`, ambiguous: false };
  }

  // 4. Period-only phrase without an exact hour (e.g., "tomorrow evening", "સાંજે")
  if (hasPeriodContext) {
    return { time: null, ambiguous: true };
  }

  return { time: null, ambiguous: false };
}

/**
 * Central deterministic validator for reminder date, time, and timezone.
 */
export function validateReminderDateTime(params: {
  date: string | null;
  time: string | null;
  timezone?: string;
  ambiguousDate?: boolean;
  ambiguousTime?: boolean;
  referenceDate?: Date;
  extraErrors?: string[];
}): ParsedDateTimeResult {
  const timezone = params.timezone?.trim() || DEFAULT_TIMEZONE;
  const errors: string[] = [...(params.extraErrors ?? [])];

  if (!isValidTimezone(timezone)) {
    errors.push(`Unsupported timezone: "${timezone}".`);
    return {
      date: params.date,
      time: params.time,
      timezone,
      status: 'INVALID',
      needsClarification: false,
      ambiguousDate: Boolean(params.ambiguousDate),
      ambiguousTime: Boolean(params.ambiguousTime),
      isPast: false,
      missingFields: [],
      clarificationQuestion: null,
      errors,
    };
  }

  const now = getNowInTimezone(timezone, params.referenceDate);
  const missingFields: Array<'date' | 'time'> = [];

  if (!params.date && !params.ambiguousDate) missingFields.push('date');
  if (!params.time && !params.ambiguousTime) missingFields.push('time');

  // Validate format & calendar validity if present
  if (params.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.date)) {
      errors.push(`Invalid date format: "${params.date}". Expected YYYY-MM-DD.`);
    } else {
      const [y, m, d] = params.date.split('-').map(Number);
      if (!isValidCalendarDate(y, m, d)) {
        errors.push(`Calendar date does not exist: "${params.date}".`);
      }
    }
  }

  if (params.time) {
    if (!/^\d{2}:\d{2}$/.test(params.time)) {
      errors.push(`Invalid time format: "${params.time}". Expected HH:mm.`);
    } else {
      const [hh, mm] = params.time.split(':').map(Number);
      if (hh > 23 || mm > 59) {
        errors.push(`Invalid time value: "${params.time}".`);
      }
    }
  }

  if (errors.length > 0) {
    return {
      date: params.date,
      time: params.time,
      timezone,
      status: 'INVALID',
      needsClarification: false,
      ambiguousDate: Boolean(params.ambiguousDate),
      ambiguousTime: Boolean(params.ambiguousTime),
      isPast: false,
      missingFields,
      clarificationQuestion: null,
      errors,
    };
  }

  // Past date / past time check
  let isPast = false;
  if (params.date && params.date < now.date) {
    isPast = true;
  } else if (params.date === now.date && params.time && params.time < now.time) {
    isPast = true;
  }

  if (isPast) {
    errors.push('The selected date and time are in the past.');
    return {
      date: params.date,
      time: params.time,
      timezone,
      status: 'INVALID',
      needsClarification: false,
      ambiguousDate: false,
      ambiguousTime: false,
      isPast: true,
      missingFields,
      clarificationQuestion: 'That date or time is in the past. Which upcoming date and time would you like?',
      errors,
    };
  }

  const needsClarification =
    Boolean(params.ambiguousDate) ||
    Boolean(params.ambiguousTime) ||
    missingFields.length > 0;

  let clarificationQuestion: string | null = null;
  if (params.ambiguousDate) {
    clarificationQuestion = 'Which exact date should I set for this reminder?';
  } else if (params.ambiguousTime) {
    clarificationQuestion = 'What exact time (AM/PM) should I set for this reminder?';
  } else if (missingFields.includes('date') && missingFields.includes('time')) {
    clarificationQuestion = 'What date and time should I set for this reminder?';
  } else if (missingFields.includes('date')) {
    clarificationQuestion = 'Which date should I set for this reminder?';
  } else if (missingFields.includes('time')) {
    clarificationQuestion = 'What time should I set for this reminder?';
  }

  return {
    date: params.date,
    time: params.time,
    timezone,
    status: needsClarification ? 'NEEDS_CLARIFICATION' : 'VALID',
    needsClarification,
    ambiguousDate: Boolean(params.ambiguousDate),
    ambiguousTime: Boolean(params.ambiguousTime),
    isPast: false,
    missingFields,
    clarificationQuestion,
    errors: [],
  };
}

/**
 * Convenience entry point: parses a natural-language expression (EN/HI/GU)
 * and runs deterministic validation in the target timezone.
 */
export function interpretDateTimeExpression(
  expression: string,
  timezone: string = DEFAULT_TIMEZONE,
  referenceDate: Date = new Date()
): ParsedDateTimeResult {
  if (!isValidTimezone(timezone)) {
    return validateReminderDateTime({
      date: null,
      time: null,
      timezone,
      referenceDate,
    });
  }

  const now = getNowInTimezone(timezone, referenceDate);
  const dateParsed = parseNaturalDate(expression, now);
  const timeParsed = parseNaturalTime(expression);

  const extraErrors: string[] = [];
  if (dateParsed.invalidError) extraErrors.push(dateParsed.invalidError);
  if (timeParsed.invalidError) extraErrors.push(timeParsed.invalidError);

  return validateReminderDateTime({
    date: dateParsed.date,
    time: timeParsed.time,
    timezone,
    ambiguousDate: dateParsed.ambiguous,
    ambiguousTime: timeParsed.ambiguous,
    referenceDate,
    extraErrors,
  });
}
