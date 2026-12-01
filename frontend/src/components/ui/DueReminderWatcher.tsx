import { BellRing, Check, Clock, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/AppContext';
import type { Reminder } from '../../types/reminder';
import { getNowInTimezone } from '../../utils/dateTime';
import { Button } from './Button';
import { CategoryBadge } from './CategoryBadge';

export function DueReminderWatcher() {
  const { reminders, settings, toggleComplete } = useApp();
  const [activeAlert, setActiveAlert] = useState<Reminder | null>(null);
  const triggeredIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const checkDue = () => {
      const now = getNowInTimezone(settings.timezone);
      const due = reminders.find(
        (r) =>
          r.status === 'active' &&
          r.date === now.date &&
          r.time === now.time &&
          !triggeredIdsRef.current.has(r.id)
      );

      if (!due) return;

      triggeredIdsRef.current.add(due.id);
      setActiveAlert(due);

      if (
        settings.notificationsEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`Rememberly: ${due.title}`, {
            body: `${due.category} · ${due.time}`,
          });
        } catch {
          // Ignore browser notification errors in restricted contexts
        }
      }
    };

    checkDue();
    const timer = setInterval(checkDue, 3000);
    return () => clearInterval(timer);
  }, [reminders, settings.timezone, settings.notificationsEnabled]);

  if (!activeAlert) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(37, 45, 40, 0.42)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-4)',
        zIndex: 100,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="due-reminder-heading"
        className="card animate-in stack-md"
        style={{
          maxWidth: 420,
          width: '100%',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              padding: '0.25rem 0.7rem',
              borderRadius: 'var(--radius-full)',
              background: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
              fontSize: 'var(--text-xs)',
              fontWeight: 700,
            }}
          >
            <BellRing size={14} />
            <span>Reminder Due</span>
          </div>

          <button
            type="button"
            aria-label="Dismiss reminder dialog"
            onClick={() => setActiveAlert(null)}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-muted)',
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div>
          <CategoryBadge category={activeAlert.category} />
          <h2
            id="due-reminder-heading"
            style={{ margin: 'var(--space-2) 0 0', fontSize: 'var(--text-xl)' }}
          >
            {activeAlert.title}
          </h2>
          {activeAlert.description && (
            <p style={{ margin: 'var(--space-2) 0 0', color: 'var(--text-secondary)' }}>
              {activeAlert.description}
            </p>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            fontSize: 'var(--text-sm)',
            color: 'var(--text-secondary)',
          }}
        >
          <Clock size={15} />
          <span>
            {activeAlert.date} at {activeAlert.time} ({activeAlert.timezone})
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <Button variant="ghost" onClick={() => setActiveAlert(null)}>
            Dismiss
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              toggleComplete(activeAlert.id);
              setActiveAlert(null);
            }}
          >
            <Check size={16} />
            Mark Complete
          </Button>
        </div>
      </div>
    </div>
  );
}
