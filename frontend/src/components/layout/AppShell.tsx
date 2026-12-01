import {
  Calendar,
  CalendarClock,
  FolderKanban,
  Home,
  ListChecks,
  Mic,
  Plus,
  Settings,
  UserCircle,
} from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { Button } from '../ui/Button';
import './AppShell.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/reminders', label: 'All Reminders', icon: ListChecks },
  { to: '/upcoming', label: 'Upcoming', icon: CalendarClock },
  { to: '/categories', label: 'Categories', icon: FolderKanban },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell() {
  const navigate = useNavigate();
  const { settings } = useApp();

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="app-sidebar" aria-label="Primary navigation">
        <div className="brand">
          <div className="brand__mark" aria-hidden="true">
            R
          </div>
          <div>
            <span className="brand__name">Rememberly</span>
            <span className="brand__tag">Speak it. Save it.</span>
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-5)', display: 'flex', gap: 'var(--space-2)' }}>
          <Button
            variant="primary"
            size="md"
            fullWidth
            onClick={() => navigate('/create/voice')}
          >
            <Mic size={16} />
            Voice
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => navigate('/create/manual')}
            aria-label="Create manual reminder"
            title="Create manual reminder"
          >
            <Plus size={16} />
          </Button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink
            to="/signin"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'sidebar-link--active' : ''}`
            }
          >
            <UserCircle size={18} />
            <span>
              {settings.googleAccount?.signedIn
                ? settings.googleAccount.name
                : 'Sign in'}
            </span>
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
