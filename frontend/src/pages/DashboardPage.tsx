import {
  CalendarClock,
  CheckCircle2,
  Globe,
  ListTodo,
  Mic,
  Plus,
  Sun,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import { ReminderCard } from '../components/ui/ReminderCard';
import { addDaysToDateString, getNowInTimezone } from '../utils/dateTime';
import './DashboardPage.css';

function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatReadableDate(dateStr: string, timezone: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0));
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(dt);
  } catch {
    return dateStr;
  }
}

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    reminders,
    toggleComplete,
    settings,
    cloudSyncError,
    firebaseUser,
    syncNowWithFirestore,
  } = useApp();

  const nowParts = useMemo(
    () => getNowInTimezone(settings.timezone),
    [settings.timezone]
  );
  const todayStr = nowParts.date;
  const tomorrowStr = useMemo(
    () => addDaysToDateString(todayStr, 1),
    [todayStr]
  );

  const greeting = getGreetingForHour(nowParts.hour);
  const formattedDate = formatReadableDate(todayStr, settings.timezone);

  const activeReminders = reminders.filter((r) => r.status === 'active');
  const completedCount = reminders.filter((r) => r.status === 'completed').length;
  const todayReminders = activeReminders
    .filter((r) => r.date === todayStr)
    .sort((a, b) => a.time.localeCompare(b.time));

  const upcomingReminders = activeReminders
    .filter((r) => r.date > todayStr)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5);

  const groupedUpcoming = useMemo(() => {
    const groups: Array<{ date: string; label: string; items: typeof upcomingReminders }> = [];
    for (const item of upcomingReminders) {
      let group = groups.find((g) => g.date === item.date);
      if (!group) {
        group = {
          date: item.date,
          label:
            item.date === tomorrowStr
              ? 'Tomorrow'
              : formatReadableDate(item.date, settings.timezone),
          items: [],
        };
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  }, [upcomingReminders, tomorrowStr, settings.timezone]);

  return (
    <div className="stack-lg animate-in">
      {/* Header */}
      <header className="dash-header">
        <div>
          <div className="dash-meta-row">
            <span className="dash-date">{formattedDate}</span>
            <Link
              to="/settings"
              className="dash-lang-pill"
              title="Change default voice language"
            >
              <Globe size={12} />
              <span>{settings.defaultLanguage}</span>
            </Link>
          </div>
          <h1 className="dash-greeting" aria-label="Dashboard">
            {greeting}
          </h1>
          <p className="dash-welcome">
            Your day, organized one reminder at a time.
          </p>
        </div>

        <div className="dash-cta-group">
          <Button variant="primary" onClick={() => navigate('/create/voice')}>
            <Mic size={16} />
            Speak Reminder
          </Button>
          <Button variant="secondary" onClick={() => navigate('/create/manual')}>
            <Plus size={16} />
            Manual Reminder
          </Button>
        </div>
      </header>

      {/* Cloud Sync Error Banner (recoverable) */}
      {cloudSyncError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-2)',
            padding: 'var(--space-3) var(--space-4)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--status-danger-bg)',
            color: 'var(--status-danger)',
            fontSize: 'var(--text-sm)',
          }}
        >
          <span>{cloudSyncError}</span>
          {firebaseUser && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => syncNowWithFirestore()}
            >
              Retry Sync
            </Button>
          )}
        </div>
      )}

      {/* Statistics Cards */}
      <section className="dash-stats" aria-label="Reminder summary">
        <div className="stat-card">
          <div>
            <div className="stat-card__label">TODAY</div>
            <div className="stat-card__value">{todayReminders.length}</div>
            <div className="stat-card__sub">Due today</div>
          </div>
          <div className="stat-card__icon stat-card__icon--sage" aria-hidden="true">
            <Sun size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-card__label">ACTIVE REMINDERS</div>
            <div className="stat-card__value">{activeReminders.length}</div>
            <div className="stat-card__sub">Pending tasks</div>
          </div>
          <div className="stat-card__icon stat-card__icon--neutral" aria-hidden="true">
            <ListTodo size={20} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-card__label">COMPLETED</div>
            <div className="stat-card__value">{completedCount}</div>
            <div className="stat-card__sub">Finished tasks</div>
          </div>
          <div className="stat-card__icon stat-card__icon--lavender" aria-hidden="true">
            <CheckCircle2 size={20} />
          </div>
        </div>
      </section>

      {/* Two-Column Content */}
      <div className="dash-columns">
        {/* Today Section */}
        <section aria-labelledby="today-heading">
          <div className="dash-section-head">
            <h2 id="today-heading" className="dash-section-title">
              Today
            </h2>
            <Link to="/reminders" className="dash-section-link">
              View all
            </Link>
          </div>

          {todayReminders.length === 0 ? (
            <div className="dash-empty-compact">
              <p className="dash-empty-compact__title">
                You're all clear for today.
              </p>
              <p className="dash-empty-compact__desc">
                Take a breath. Nothing needs your attention right now.
              </p>
              <Button
                variant="soft"
                size="sm"
                onClick={() => navigate('/create/voice')}
                style={{ marginTop: 'var(--space-1)' }}
              >
                <Mic size={15} />
                Create Reminder
              </Button>
            </div>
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

        {/* Upcoming Section */}
        <section aria-labelledby="upcoming-heading">
          <div className="dash-section-head">
            <h2 id="upcoming-heading" className="dash-section-title">
              Upcoming
            </h2>
            <Link to="/upcoming" className="dash-section-link">
              View Schedule
            </Link>
          </div>

          {groupedUpcoming.length === 0 ? (
            <div className="dash-empty-compact">
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <CalendarClock size={18} color="var(--text-muted)" />
                <p className="dash-empty-compact__title">No upcoming reminders</p>
              </div>
              <p className="dash-empty-compact__desc">
                Scheduled reminders for tomorrow and later will appear here.
              </p>
            </div>
          ) : (
            <div className="stack-sm">
              {groupedUpcoming.map((group) => (
                <div key={group.date} className="stack-sm">
                  <div className="upcoming-group-label">{group.label}</div>
                  {group.items.map((rem) => (
                    <ReminderCard
                      key={rem.id}
                      reminder={rem}
                      onToggleComplete={toggleComplete}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
