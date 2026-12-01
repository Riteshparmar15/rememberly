import type { Reminder } from '../types/reminder';

const today = new Date().toISOString().slice(0, 10);
const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const nextWeekDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

export const INITIAL_REMINDERS: Reminder[] = [
  {
    id: 'rem-1',
    title: 'Call Mom about Sunday dinner',
    description: 'Confirm whether to bring dessert.',
    language: 'English',
    date: today,
    time: '18:30',
    timezone: 'Asia/Kolkata',
    category: 'Family',
    status: 'active',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rem-2',
    title: 'Submit quarterly project budget',
    description: 'Send updated spreadsheet to finance lead.',
    language: 'English',
    date: today,
    time: '16:00',
    timezone: 'Asia/Kolkata',
    category: 'Work',
    status: 'active',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rem-3',
    title: 'દવા લેવાની છે (Take evening medicine)',
    description: 'After dinner with warm water.',
    language: 'Gujarati',
    date: tomorrowDate,
    time: '21:00',
    timezone: 'Asia/Kolkata',
    category: 'Health',
    status: 'active',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rem-4',
    title: 'बिजली का बिल भरना है (Pay electricity bill)',
    description: null,
    language: 'Hindi',
    date: nextWeekDate,
    time: '10:30',
    timezone: 'Asia/Kolkata',
    category: 'Finance',
    status: 'active',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'rem-5',
    title: 'Dentist checkup with Dr. Mehta',
    description: 'Bring previous X-ray report.',
    language: 'English',
    date: today,
    time: '09:30',
    timezone: 'Asia/Kolkata',
    category: 'Appointment',
    status: 'completed',
    createdAt: new Date().toISOString(),
  },
];
