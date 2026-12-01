import { Calendar, Check, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Reminder } from '../../types/reminder';
import { CategoryBadge } from './CategoryBadge';
import './ReminderCard.css';

interface ReminderCardProps {
  reminder: Reminder;
  onToggleComplete: (id: string) => void;
}

export function ReminderCard({ reminder, onToggleComplete }: ReminderCardProps) {
  const navigate = useNavigate();
  const isCompleted = reminder.status === 'completed';

  return (
    <article
      className={`reminder-card ${isCompleted ? 'reminder-card--completed' : ''}`}
      data-testid={`reminder-card-${reminder.id}`}
    >
      <button
        type="button"
        className={`reminder-card__check ${isCompleted ? 'reminder-card__check--done' : ''}`}
        onClick={() => onToggleComplete(reminder.id)}
        aria-label={
          isCompleted
            ? `Mark "${reminder.title}" as active`
            : `Mark "${reminder.title}" as completed`
        }
        aria-pressed={isCompleted}
      >
        {isCompleted && <Check size={14} strokeWidth={2.75} />}
      </button>

      <div
        className="reminder-card__body"
        onClick={() => navigate(`/reminders/${reminder.id}`)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(`/reminders/${reminder.id}`);
          }
        }}
      >
        <h3 className="reminder-card__title">{reminder.title}</h3>
        {reminder.description && (
          <p className="reminder-card__desc">{reminder.description}</p>
        )}
        <div className="reminder-card__meta">
          <CategoryBadge category={reminder.category} />
          <span className="reminder-card__time">
            <Calendar size={13} />
            {reminder.date}
          </span>
          <span className="reminder-card__time">
            <Clock size={13} />
            {reminder.time}
          </span>
          <span className="reminder-card__lang">{reminder.language}</span>
        </div>
      </div>
    </article>
  );
}
