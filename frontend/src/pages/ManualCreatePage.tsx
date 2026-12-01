import { ArrowRight, Mic } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import {
  REMINDER_CATEGORIES,
  SUPPORTED_LANGUAGES,
  type ReminderCategory,
  type SupportedLanguage,
} from '../types/reminder';
import { getNowInTimezone, validateReminderDateTime } from '../utils/dateTime';

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.65rem 0.85rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border-default)',
  background: 'var(--bg-surface)',
};

export function ManualCreatePage() {
  const navigate = useNavigate();
  const { settings, setDraftReminder } = useApp();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => getNowInTimezone(settings.timezone).date);
  const [time, setTime] = useState('18:00');
  const [category, setCategory] = useState<ReminderCategory>('Personal');
  const [language, setLanguage] = useState<SupportedLanguage>(settings.defaultLanguage);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const check = validateReminderDateTime({
      date,
      time,
      timezone: settings.timezone,
    });

    if (check.status !== 'VALID') {
      setValidationError(
        check.errors[0] || check.clarificationQuestion || 'Please enter a valid future date and time.'
      );
      return;
    }

    setValidationError(null);
    setDraftReminder({
      title: title.trim(),
      description: description.trim(),
      date,
      time,
      timezone: settings.timezone,
      category,
      language,
    });
    navigate('/create/confirm');
  };

  return (
    <div className="stack-lg animate-in" style={{ maxWidth: 640, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">New Reminder</h1>
          <p className="page-subtitle">Enter your reminder details manually.</p>
        </div>
        <Button variant="soft" size="sm" onClick={() => navigate('/create/voice')}>
          <Mic size={15} />
          Use Voice
        </Button>
      </div>

      <form className="card stack-md" onSubmit={handleSubmit}>
        <div className="stack-sm">
          <label htmlFor="rem-title" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Title *
          </label>
          <input
            id="rem-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Pay internet bill"
            style={inputStyle}
          />
        </div>

        <div className="stack-sm">
          <label htmlFor="rem-desc" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Description (optional)
          </label>
          <textarea
            id="rem-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Any helpful notes..."
            style={inputStyle}
          />
        </div>

        <div className="grid-2">
          <div className="stack-sm">
            <label htmlFor="rem-date" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Date *
            </label>
            <input
              id="rem-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div className="stack-sm">
            <label htmlFor="rem-time" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Time *
            </label>
            <input
              id="rem-time"
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="stack-sm">
            <label htmlFor="rem-cat" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Category
            </label>
            <select
              id="rem-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReminderCategory)}
              style={inputStyle}
            >
              {REMINDER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="stack-sm">
            <label htmlFor="rem-lang" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Language
            </label>
            <select
              id="rem-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              style={inputStyle}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            style={{
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--status-danger-bg)',
              color: 'var(--status-danger)',
              fontSize: 'var(--text-sm)',
            }}
          >
            {validationError}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => navigate('/dashboard')}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!title.trim()}>
            Review & Confirm
            <ArrowRight size={16} />
          </Button>
        </div>
      </form>
    </div>
  );
}
