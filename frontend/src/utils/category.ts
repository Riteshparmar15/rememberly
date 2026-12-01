import type { ReminderCategory } from '../types/reminder';

const CATEGORY_KEYWORDS: Array<{ category: ReminderCategory; patterns: RegExp[] }> = [
  {
    category: 'Health',
    patterns: [
      /\b(medicine|pill|tablet|doctor|clinic|gym|workout|health|dawa|dawai)\b/i,
      /दवा|डॉक्टर|अस्पताल|દવા|ડૉક્ટર|હોસ્પિટલ/,
    ],
  },
  {
    category: 'Finance',
    patterns: [
      /\b(bill|pay|payment|bank|rent|tax|emi|invoice|salary|insurance)\b/i,
      /बिल|पैसे|बैंक|किराया|બિલ|પૈસા|બેંક|ભાડું/,
    ],
  },
  {
    category: 'Work',
    patterns: [
      /\b(meeting|project|report|client|office|email|deadline|standup|presentation)\b/i,
      /मीटिंग|ऑफिस|प्रोजेक्ट|મીટિંગ|ઓફિસ|પ્રોજેક્ટ/,
    ],
  },
  {
    category: 'Family',
    patterns: [
      /\b(mom|dad|mother|father|wife|husband|son|daughter|family|parents|anniversary|birthday)\b/i,
      /माँ|पापा|मम्मी|परिवार|મમ્મી|પપ્પા|પરિવાર/,
    ],
  },
  {
    category: 'Appointment',
    patterns: [
      /\b(appointment|dentist|checkup|salon|interview|booking|reservation)\b/i,
      /अपॉइंटमेंट|એપોઇન્ટમેન્ટ/,
    ],
  },
];

/**
 * Deterministic keyword-based category suggestion for English, Hindi, and Gujarati.
 * Always falls back to 'Personal' if no specific domain keyword matches.
 */
export function suggestCategory(text: string): ReminderCategory {
  const clean = text.trim();
  if (!clean) return 'Personal';

  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.patterns.some((re) => re.test(clean))) {
      return entry.category;
    }
  }

  return 'Personal';
}
