import { Check, Edit3, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import { CategoryBadge } from '../components/ui/CategoryBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { REMINDER_CATEGORIES, type ReminderCategory } from '../types/reminder';
import { validateReminderDateTime } from '../utils/dateTime';

export function ConfirmReminderPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const fallbackNotice = (location.state as { notice?: string } | null)?.notice ?? null;

  const { draftReminder, setDraftReminder, addReminder } = useApp();

  const [isEditing, setIsEditing] = useState(false);
  const [hasUserEdited, setHasUserEdited] = useState(false);

  const [title, setTitle] = useState(draftReminder?.title ?? '');
  const [description, setDescription] = useState(draftReminder?.description ?? '');
  const [date, setDate] = useState(draftReminder?.date ?? '');
  const [time, setTime] = useState(draftReminder?.time ?? '');
  const [category, setCategory] = useState<ReminderCategory>(
    draftReminder?.category ?? 'Personal'
  );

  // Preserve user edits: never overwrite fields if the user has already edited them
  useEffect(() => {
    if (!draftReminder || hasUserEdited) return;
    setTitle(draftReminder.title);
    setDescription(draftReminder.description);
    setDate(draftReminder.date);
    setTime(draftReminder.time);
    setCategory(draftReminder.category);
  }, [draftReminder, hasUserEdited]);

  if (!draftReminder) {
    return (
      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <EmptyState
          icon={<Edit3 size={22} />}
          title="Nothing to confirm yet"
          description="Create a reminder using voice or manual entry first."
          action={
            <Button variant="primary" onClick={() => navigate('/create/manual')}>
              Create Reminder
            </Button>
          }
        />
      </div>
    );
  }

  const validation = validateReminderDateTime({
    date: date || null,
    time: time || null,
    timezone: draftReminder.timezone,
  });

  const handleConfirm = () => {
    if (!title.trim() || validation.status !== 'VALID') return;
    addReminder({
      ...draftReminder,
      title: title.trim(),
      description: description.trim(),
      date,
      time,
      category,
    });
    setDraftReminder(null);
    navigate('/dashboard');
  };

  const handleCancel = () => {
    setDraftReminder(null);
    navigate('/dashboard');
  };

  return (
    <div className="stack-lg animate-in" style={{ maxWidth: 600, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Confirm Reminder</h1>
          <p className="page-subtitle">
            Review the details below before saving to your device.
          </p>
        </div>
      </div>

      {fallbackNotice && (
        <div
          role="status"
          style={{
            display: 'flex',
            gap: 'var(--space-2)',
            padding: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--status-info-bg)',
            color: 'var(--status-info)',
            fontSize: 'var(--text-sm)',
          }}
        >
          <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{fallbackNotice}</span>
        </div>
      )}

      <div className="card stack-md">
        {isEditing ? (
          <div className="stack-md">
            <div className="stack-sm">
              <label htmlFor="confirm-title" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                Title
              </label>
              <input
                id="confirm-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setHasUserEdited(true);
                  setTitle(e.target.value);
                }}
                style={{
                  padding: '0.6rem 0.8rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-default)',
                }}
              />
            </div>

            <div className="grid-2">
              <div className="stack-sm">
                <label htmlFor="confirm-date" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  Date
                </label>
                <input
                  id="confirm-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setHasUserEdited(true);
                    setDate(e.target.value);
                  }}
                  style={{
                    padding: '0.6rem 0.8rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                  }}
                />
              </div>
              <div className="stack-sm">
                <label htmlFor="confirm-time" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  Time
                </label>
                <input
                  id="confirm-time"
                  type="time"
                  value={time}
                  onChange={(e) => {
                    setHasUserEdited(true);
                    setTime(e.target.value);
                  }}
                  style={{
                    padding: '0.6rem 0.8rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                  }}
                />
              </div>
            </div>

            <div className="stack-sm">
              <label htmlFor="confirm-category" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                Category
              </label>
              <select
                id="confirm-category"
                value={category}
                onChange={(e) => {
                  setHasUserEdited(true);
                  setCategory(e.target.value as ReminderCategory);
                }}
                style={{
                  padding: '0.6rem 0.8rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-default)',
                }}
              >
                {REMINDER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="stack-sm">
              <label htmlFor="confirm-desc" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                Description
              </label>
              <textarea
                id="confirm-desc"
                rows={2}
                value={description}
                onChange={(e) => {
                  setHasUserEdited(true);
                  setDescription(e.target.value);
                }}
                style={{
                  padding: '0.6rem 0.8rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-default)',
                }}
              />
            </div>

            <Button variant="soft" onClick={() => setIsEditing(false)}>
              Done Editing
            </Button>
          </div>
        ) : (
          <div className="stack-md">
            <div>
              <CategoryBadge category={category} />
              <h2 style={{ margin: 'var(--space-2) 0 0', fontSize: 'var(--text-xl)' }}>
                {title}
              </h2>
              {description && (
                <p style={{ margin: 'var(--space-2) 0 0', color: 'var(--text-secondary)' }}>
                  {description}
                </p>
              )}
            </div>

            <div
              className="grid-2"
              style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              <div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>DATE</div>
                <div style={{ fontWeight: 600 }}>{date || 'Missing'}</div>
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>TIME</div>
                <div style={{ fontWeight: 600 }}>
                  {time ? `${time} (${draftReminder.timezone})` : 'Missing'}
                </div>
              </div>
            </div>
          </div>
        )}

        {validation.status !== 'VALID' && (
          <div
            role="alert"
            style={{
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--status-warning-bg)',
              color: 'var(--status-warning)',
              fontSize: 'var(--text-sm)',
            }}
          >
            {validation.errors[0] ||
              validation.clarificationQuestion ||
              'Please provide a valid future date and time.'}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 'var(--space-2)',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 'var(--space-4)',
          }}
        >
          <Button variant="ghost" onClick={handleCancel}>
            <X size={16} />
            Cancel
          </Button>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {!isEditing && (
              <Button variant="secondary" onClick={() => setIsEditing(true)}>
                <Edit3 size={16} />
                Edit
              </Button>
            )}
            <Button
              variant="primary"
              onClick={handleConfirm}
              disabled={!title.trim() || validation.status !== 'VALID'}
            >
              <Check size={16} />
              Confirm & Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
