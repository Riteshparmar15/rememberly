import { CalendarClock, Mic } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ReminderCard } from '../components/ui/ReminderCard';

export function UpcomingRemindersPage() {
  const navigate = useNavigate();
  const { reminders, toggleComplete } = useApp();

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const active = reminders
    .filter((r) => r.status === 'active')
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const todayList = active.filter((r) => r.date === today);
  const tomorrowList = active.filter((r) => r.date === tomorrow);
  const laterList = active.filter((r) => r.date > tomorrow);

  const sections = [
    { label: 'Today', items: todayList },
    { label: 'Tomorrow', items: tomorrowList },
    { label: 'Later', items: laterList },
  ].filter((sec) => sec.items.length > 0);

  return (
    <div className="stack-lg animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Upcoming</h1>
          <p className="page-subtitle">Chronological view of your active reminders.</p>
        </div>
      </div>

      {sections.length === 0 ? (
        <EmptyState
          icon={<CalendarClock size={22} />}
          title="No upcoming reminders"
          description="Enjoy the breathing room, or speak a new reminder whenever something comes up."
          action={
            <Button variant="primary" onClick={() => navigate('/create/voice')}>
              <Mic size={16} />
              Speak Reminder
            </Button>
          }
        />
      ) : (
        sections.map((section) => (
          <section key={section.label} className="stack-sm">
            <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>{section.label}</h2>
            {section.items.map((rem) => (
              <ReminderCard
                key={rem.id}
                reminder={rem}
                onToggleComplete={toggleComplete}
              />
            ))}
          </section>
        ))
      )}
    </div>
  );
}
