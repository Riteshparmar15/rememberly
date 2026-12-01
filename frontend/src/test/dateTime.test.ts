import { describe, expect, it } from 'vitest';
import { suggestCategory } from '../utils/category';
import {
  convertDateTimeBetweenTimezones,
  DEFAULT_TIMEZONE,
  getNowInTimezone,
  interpretDateTimeExpression,
  validateReminderDateTime,
} from '../utils/dateTime';

// Fixed reference instant: 2026-12-01T15:00:00+05:30 (Tuesday in Asia/Kolkata)
const REF_NOW = new Date('2026-12-01T09:30:00.000Z');

describe('Phase 04 — Date, Time, Timezone & Category Intelligence', () => {
  it('uses Asia/Kolkata as default timezone and reads local parts accurately', () => {
    expect(DEFAULT_TIMEZONE).toBe('Asia/Kolkata');
    const now = getNowInTimezone(DEFAULT_TIMEZONE, REF_NOW);
    expect(now.date).toBe('2026-12-01');
    expect(now.time).toBe('15:00');
  });

  it('converts date and time accurately between timezones', () => {
    const utc = convertDateTimeBetweenTimezones(
      '2026-12-01',
      '18:00',
      'Asia/Kolkata',
      'UTC'
    );
    expect(utc).toEqual({ date: '2026-12-01', time: '12:30' });

    const ny = convertDateTimeBetweenTimezones(
      '2026-12-01',
      '18:00',
      'Asia/Kolkata',
      'America/New_York'
    );
    expect(ny).toEqual({ date: '2026-12-01', time: '07:30' });
  });

  it('parses English 12-hour, 24-hour, and weekday expressions', () => {
    const tmrw = interpretDateTimeExpression('Tomorrow at 5 PM', DEFAULT_TIMEZONE, REF_NOW);
    expect(tmrw.status).toBe('VALID');
    expect(tmrw.date).toBe('2026-12-02');
    expect(tmrw.time).toBe('17:00');

    // 2026-12-01 is Tuesday -> Next Monday is 2026-12-07
    const mon = interpretDateTimeExpression('Next Monday at 9 AM', DEFAULT_TIMEZONE, REF_NOW);
    expect(mon.status).toBe('VALID');
    expect(mon.date).toBe('2026-12-07');
    expect(mon.time).toBe('09:00');

    const h24 = interpretDateTimeExpression('2026-12-05 at 18:30', DEFAULT_TIMEZONE, REF_NOW);
    expect(h24.status).toBe('VALID');
    expect(h24.date).toBe('2026-12-05');
    expect(h24.time).toBe('18:30');
  });

  it('parses Hindi date and time expressions', () => {
    const hi1 = interpretDateTimeExpression('कल सुबह 9 बजे', DEFAULT_TIMEZONE, REF_NOW);
    expect(hi1.status).toBe('VALID');
    expect(hi1.date).toBe('2026-12-02');
    expect(hi1.time).toBe('09:00');

    const hi2 = interpretDateTimeExpression('परसों शाम 6 बजे', DEFAULT_TIMEZONE, REF_NOW);
    expect(hi2.status).toBe('VALID');
    expect(hi2.date).toBe('2026-12-03');
    expect(hi2.time).toBe('18:00');
  });

  it('parses Gujarati date and time expressions', () => {
    const gu1 = interpretDateTimeExpression('આવતીકાલે સાંજે 7 વાગ્યે', DEFAULT_TIMEZONE, REF_NOW);
    expect(gu1.status).toBe('VALID');
    expect(gu1.date).toBe('2026-12-02');
    expect(gu1.time).toBe('19:00');

    const gu2 = interpretDateTimeExpression('પરમદિવસે બપોરે 2 વાગ્યે', DEFAULT_TIMEZONE, REF_NOW);
    expect(gu2.status).toBe('VALID');
    expect(gu2.date).toBe('2026-12-03');
    expect(gu2.time).toBe('14:00');
  });

  it('detects missing date or missing time without fabricating values', () => {
    const noTime = interpretDateTimeExpression('Tomorrow', DEFAULT_TIMEZONE, REF_NOW);
    expect(noTime.status).toBe('NEEDS_CLARIFICATION');
    expect(noTime.date).toBe('2026-12-02');
    expect(noTime.time).toBeNull();
    expect(noTime.missingFields).toEqual(['time']);

    const noDate = interpretDateTimeExpression('at 6 PM', DEFAULT_TIMEZONE, REF_NOW);
    expect(noDate.status).toBe('NEEDS_CLARIFICATION');
    expect(noDate.date).toBeNull();
    expect(noDate.time).toBe('18:00');
    expect(noDate.missingFields).toEqual(['date']);
  });

  it('detects ambiguous dates and ambiguous times', () => {
    const ambDate = interpretDateTimeExpression('next week at 5 PM', DEFAULT_TIMEZONE, REF_NOW);
    expect(ambDate.status).toBe('NEEDS_CLARIFICATION');
    expect(ambDate.ambiguousDate).toBe(true);

    const ambPeriod = interpretDateTimeExpression('tomorrow evening', DEFAULT_TIMEZONE, REF_NOW);
    expect(ambPeriod.status).toBe('NEEDS_CLARIFICATION');
    expect(ambPeriod.ambiguousTime).toBe(true);

    const ambHour = interpretDateTimeExpression('tomorrow at 5', DEFAULT_TIMEZONE, REF_NOW);
    expect(ambHour.status).toBe('NEEDS_CLARIFICATION');
    expect(ambHour.ambiguousTime).toBe(true);
  });

  it('detects past dates and invalid date/time/timezone values', () => {
    const past = interpretDateTimeExpression('yesterday at 10 AM', DEFAULT_TIMEZONE, REF_NOW);
    expect(past.status).toBe('INVALID');
    expect(past.isPast).toBe(true);

    const pastToday = validateReminderDateTime({
      date: '2026-12-01',
      time: '10:00',
      timezone: DEFAULT_TIMEZONE,
      referenceDate: REF_NOW,
    });
    expect(pastToday.status).toBe('INVALID');
    expect(pastToday.isPast).toBe(true);

    const badCal = interpretDateTimeExpression('2026-02-30 at 10:00', DEFAULT_TIMEZONE, REF_NOW);
    expect(badCal.status).toBe('INVALID');

    const badTime = interpretDateTimeExpression('tomorrow at 25:00', DEFAULT_TIMEZONE, REF_NOW);
    expect(badTime.status).toBe('INVALID');

    const badTz = validateReminderDateTime({
      date: '2026-12-02',
      time: '10:00',
      timezone: 'Mars/Olympus',
      referenceDate: REF_NOW,
    });
    expect(badTz.status).toBe('INVALID');
  });

  it('suggests categories across English, Hindi, and Gujarati', () => {
    expect(suggestCategory('Take evening medicine')).toBe('Health');
    expect(suggestCategory('દવા લેવાની છે')).toBe('Health');
    expect(suggestCategory('बिजली का बिल भरना है')).toBe('Finance');
    expect(suggestCategory('Client project meeting')).toBe('Work');
    expect(suggestCategory('Call Mom tonight')).toBe('Family');
    expect(suggestCategory('Dentist appointment')).toBe('Appointment');
    expect(suggestCategory('Buy groceries')).toBe('Personal');
  });
});
