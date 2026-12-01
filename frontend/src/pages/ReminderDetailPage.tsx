import { ArrowLeft, Calendar, CheckCircle2, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import { CategoryBadge } from '../components/ui/CategoryBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { REMINDER_CATEGORIES, type ReminderCategory } from '../types/reminder';

export function ReminderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    reminders,
    settings,
    updateReminder,
    toggleComplete,
    deleteReminder,
    syncReminderToCalendar,
  } = useApp();

  const reminder = reminders.find((r) => r.id === id);

  const [title, setTitle] = useState(reminder?.title ?? '');
  const [description, setDescription] = useState(reminder?.description ?? '');
  const [date, setDate] = useState(reminder?.date ?? '');
  const [time, setTime] = useState(reminder?.time ?? '');
  const [category, setCategory] = useState<ReminderCategory>(
    reminder?.category ?? 'Personal'
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [calendarStatus, setCalendarStatus] = useState<string | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  if (!reminder) {
    return (
      <EmptyState
        icon={<CheckCircle2 size={22} />}
        title="Reminder not found"
        description="This reminder may have been deleted."
        action={
          <Button variant="primary" onClick={() => navigate('/reminders')}>
            Back to All Reminders
          </Button>
        }
      />
    );
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    updateReminder(reminder.id, {
      title: title.trim(),
      description: description.trim() || null,
      date,
      time,
      category,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleDelete = () => {
    deleteReminder(reminder.id);
    navigate('/reminders');
  };

  const handleSyncCalendar = async () => {
    setCalendarError(null);
    setCalendarStatus(null);
    setIsSyncing(true);
    try {
      const res = await syncReminderToCalendar(reminder.id);
      setCalendarStatus(
        res.status === 'already_synced'
          ? 'Already synced to Google Calendar.'
          : 'Added to Google Calendar.'
      );
    } catch (err) {
      setCalendarError(
        err instanceof Error ? err.message : 'Failed to sync with Google Calendar.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="stack-lg animate-in" style={{ maxWidth: 640, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} />
          Back
        </Button>
        <CategoryBadge category={reminder.category} />
      </div>

      <form className="card stack-md" onSubmit={handleSave}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 className="page-title" style={{ fontSize: 'var(--text-xl)' }}>
            Reminder Details
          </h1>
          <Button
            variant={reminder.status === 'completed' ? 'soft' : 'secondary'}
            size="sm"
            onClick={() => toggleComplete(reminder.id)}
          >
            <CheckCircle2 size={15} />
            {reminder.status === 'completed' ? 'Completed' : 'Mark Complete'}
          </Button>
        </div>

        <div className="stack-sm">
          <label htmlFor="detail-title" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Title
          </label>
          <input
            id="detail-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
            }}
          />
        </div>

        <div className="stack-sm">
          <label htmlFor="detail-desc" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Description
          </label>
          <textarea
            id="detail-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
            }}
          />
        </div>

        <div className="grid-2">
          <div className="stack-sm">
            <label htmlFor="detail-date" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Date
            </label>
            <input
              id="detail-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-default)',
              }}
            />
          </div>
          <div className="stack-sm">
            <label htmlFor="detail-time" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Time
            </label>
            <input
              id="detail-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-default)',
              }}
            />
          </div>
        </div>

        <div className="stack-sm">
          <label htmlFor="detail-cat" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
            Category
          </label>
          <select
            id="detail-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as ReminderCategory)}
            style={{
              padding: '0.65rem 0.85rem',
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

        {/* Optional Google Calendar Event Sync */}
        {settings.calendarConnected && (
          <div
            style={{
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-2)',
            }}
          >
            <span style={{ fontSize: 'var(--text-sm)' }}>
              {reminder.calendarEventId
                ? 'Synced to Google Calendar'
                : 'Not yet added to Google Calendar'}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSyncCalendar}
              disabled={isSyncing || Boolean(reminder.calendarEventId)}
            >
              <Calendar size={15} />
              {reminder.calendarEventId
                ? 'Synced'
                : isSyncing
                  ? 'Adding...'
                  : 'Add to Google Calendar'}
            </Button>
          </div>
        )}

        {calendarStatus && (
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--status-success)', fontWeight: 600 }}>
            {calendarStatus}
          </div>
        )}
        {calendarError && (
          <div role="alert" style={{ fontSize: 'var(--text-sm)', color: 'var(--status-danger)' }}>
            {calendarError}
          </div>
        )}

        {savedNotice && (
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--status-success)', fontWeight: 600 }}>
            Changes saved.
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 'var(--space-4)',
          }}
        >
          <Button variant="danger" onClick={handleDelete}>
            <Trash2 size={16} />
            Delete
          </Button>
          <Button type="submit" variant="primary">
            <Save size={16} />
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
