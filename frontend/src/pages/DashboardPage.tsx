import { CalendarClock, CheckCircle2, Mic, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ReminderCard } from '../components/ui/ReminderCard';

export function DashboardPage() {
  const navigate = useNavigate();
  const { reminders, toggleComplete, settings } = useApp();

  const todayStr = new Date().toISOString().slice(0, 10);
  const activeReminders = reminders.filter((r) => r.status === 'active');
  const completedCount = reminders.filter((r) => r.status === 'completed').length;
  const todayReminders = activeReminders.filter((r) => r.date === todayStr);
  const upcomingReminders = activeReminders.filter((r) => r.date > todayStr).slice(0, 3);

  return (
    <div className="stack-lg animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            {activeReminders.length} active · {completedCount} completed · Default:{' '}
            {settings.defaultLanguage}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button variant="primary" onClick={() => navigate('/create/voice')}>
            <Mic size={16} />
            Speak Reminder
          </Button>
          <Button variant="secondary" onClick={() => navigate('/create/manual')}>
            <Plus size={16} />
            Manual
          </Button>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid-3">
        <div className="card">
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontWeight: 600 }}>
            TODAY
          </div>
          <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 700, marginTop: 4 }}>
            {todayReminders.length}
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            Due today
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontWeight: 600 }}>
            ACTIVE TOTAL
          </div>
          <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 700, marginTop: 4 }}>
            {activeReminders.length}
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            Pending reminders
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontWeight: 600 }}>
            COMPLETED
          </div>
          <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 700, marginTop: 4, color: 'var(--accent-primary)' }}>
            {completedCount}
          </div>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            Finished tasks
          </div>
        </div>
      </div>

      {/* Today's Reminders */}
      <section className="stack-md">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>Today</h2>
          <Link to="/reminders" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent-primary)', fontWeight: 600 }}>
            View all
          </Link>
        </div>

        {todayReminders.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 size={24} />}
            title="All clear for today"
            description="You have no active reminders due today. Tap Speak Reminder to add one."
            action={
              <Button variant="soft" onClick={() => navigate('/create/voice')}>
                <Mic size={16} />
                Create with Voice
              </Button>
            }
          />
        ) : (
          <div className="stack-sm">
            {todayReminders.map((rem) => (
              <ReminderCard
                key={rem.id}
                reminder={rem}
                onToggleComplete={toggleComplete}
              />
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Preview */}
      <section className="stack-md">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>Upcoming</h2>
          <Link to="/upcoming" style={{ fontSize: 'var(--text-sm)', color: 'var(--accent-primary)', fontWeight: 600 }}>
            See schedule
          </Link>
        </div>

        {upcomingReminders.length === 0 ? (
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', color: 'var(--text-secondary)' }}>
            <CalendarClock size={20} />
            <span>No upcoming reminders scheduled yet.</span>
          </div>
        ) : (
          <div className="stack-sm">
            {upcomingReminders.map((rem) => (
              <ReminderCard
                key={rem.id}
                reminder={rem}
                onToggleComplete={toggleComplete}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
