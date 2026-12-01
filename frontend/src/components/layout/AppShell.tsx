import {
  Calendar,
  CalendarClock,
  FolderKanban,
  Home,
  ListChecks,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { Button } from '../ui/Button';
import { DueReminderWatcher } from '../ui/DueReminderWatcher';
import './AppShell.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/reminders', label: 'All Reminders', icon: ListChecks },
  { to: '/upcoming', label: 'Upcoming', icon: CalendarClock },
  { to: '/categories', label: 'Categories', icon: FolderKanban },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function getInitials(name?: string | null): string {
  if (!name) return 'ME';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell() {
  const navigate = useNavigate();
  const { settings } = useApp();
  const [collapsed, setCollapsed] = useState(false);

  const accountName = settings.googleAccount?.signedIn
    ? settings.googleAccount.name
    : 'Local Profile';
  const accountSub = settings.googleAccount?.signedIn
    ? settings.googleAccount.email
    : 'Sign in for cloud sync';

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside
        className={`app-sidebar ${collapsed ? 'app-sidebar--collapsed' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top">
          <div className="brand">
            <div className="brand__mark" aria-hidden="true">
              R
            </div>
            {!collapsed && (
              <div className="brand__text">
                <span className="brand__name">Rememberly</span>
                <span className="brand__tag">Speak it. Save it. Remember it.</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>

        <div className="sidebar-actions">
          <Button
            variant="primary"
            size="md"
            fullWidth
            onClick={() => navigate('/create/voice')}
            aria-label="Voice"
            title="Speak a new reminder"
          >
            <Mic size={16} />
            {!collapsed && <span>Speak Reminder</span>}
          </Button>
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => navigate('/create/manual')}
            aria-label="Create manual reminder"
            title="Create manual reminder"
          >
            <Plus size={16} />
            {!collapsed && <span>Manual Reminder</span>}
          </Button>
        </div>

        <nav className="sidebar-nav">
          {!collapsed && <div className="sidebar-section-label">Workspace</div>}
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`
              }
            >
              <Icon size={18} />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink
            to={settings.googleAccount?.signedIn ? '/settings' : '/signin'}
            className="profile-card"
            title={accountName}
          >
            <div className="profile-avatar" aria-hidden="true">
              {getInitials(settings.googleAccount?.name)}
            </div>
            {!collapsed && (
              <div className="profile-meta">
                <div className="profile-name">{accountName}</div>
                <div className="profile-sub">{accountSub}</div>
              </div>
            )}
          </NavLink>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="app-header-mobile">
        <NavLink to="/dashboard" className="brand">
          <div className="brand__mark" aria-hidden="true">
            R
          </div>
          <span className="brand__name">Rememberly</span>
        </NavLink>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/create/manual')}
            aria-label="New manual reminder"
          >
            <Plus size={16} />
            Add
          </Button>
          <NavLink
            to="/settings"
            aria-label="Settings"
            style={{
              padding: '6px',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-secondary)',
            }}
          >
            <Settings size={20} />
          </NavLink>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        <Outlet />
      </main>

      <DueReminderWatcher />

      {/* Mobile Bottom Navigation */}
      <nav className="app-bottom-nav" aria-label="Mobile navigation">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `mobile-nav-item ${isActive ? 'mobile-nav-item--active' : ''}`
          }
        >
          <Home size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/reminders"
          className={({ isActive }) =>
            `mobile-nav-item ${isActive ? 'mobile-nav-item--active' : ''}`
          }
        >
          <ListChecks size={20} />
          <span>All</span>
        </NavLink>
        <NavLink
          to="/create/voice"
          className="mobile-mic-btn"
          aria-label="Voice reminder"
        >
          <Mic size={22} />
        </NavLink>
        <NavLink
          to="/upcoming"
          className={({ isActive }) =>
            `mobile-nav-item ${isActive ? 'mobile-nav-item--active' : ''}`
          }
        >
          <CalendarClock size={20} />
          <span>Upcoming</span>
        </NavLink>
        <NavLink
          to="/categories"
          className={({ isActive }) =>
            `mobile-nav-item ${isActive ? 'mobile-nav-item--active' : ''}`
          }
        >
          <FolderKanban size={20} />
          <span>Groups</span>
        </NavLink>
      </nav>
    </div>
  );
}
