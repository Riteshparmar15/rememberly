import { AlertTriangle, Calendar, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import {
  defaultGoogleTransport,
  type GoogleCalendarTransport,
} from '../services/google/googleCalendar';

interface CalendarConnectPageProps {
  googleTransport?: GoogleCalendarTransport;
}

export function CalendarConnectPage({
  googleTransport = defaultGoogleTransport,
}: CalendarConnectPageProps) {
  const navigate = useNavigate();
  const { settings, updateSettings, setGoogleAccessToken } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleConnect = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const token = await googleTransport.requestCalendarAccess();
      setGoogleAccessToken(token);
      updateSettings({ calendarConnected: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not authorize Google Calendar access.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = () => {
    setError(null);
    updateSettings({ calendarConnected: false });
  };

  return (
    <div className="stack-lg animate-in" style={{ maxWidth: 620 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Google Calendar</h1>
          <p className="page-subtitle">
            Optional calendar integration for scheduled event notifications.
          </p>
        </div>
      </div>

      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 'var(--radius-md)',
              background: settings.calendarConnected
                ? 'var(--status-success-bg)'
                : 'var(--bg-subtle)',
              color: settings.calendarConnected
                ? 'var(--status-success)'
                : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {settings.calendarConnected ? <CheckCircle2 size={22} /> : <Calendar size={22} />}
          </div>
          <div>
            <div style={{ fontWeight: 700 }}>
              {settings.calendarConnected ? 'Calendar Connected' : 'Not Connected'}
            </div>
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
              {settings.googleAccount?.signedIn
                ? `Account: ${settings.googleAccount.email}`
                : 'Sign in with Google first to link your calendar.'}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 'var(--space-3)',
            padding: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-subtle)',
            fontSize: 'var(--text-sm)',
            color: 'var(--text-secondary)',
          }}
        >
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Rememberly requests minimum Calendar permissions (events only) and creates
            events only after your explicit approval. Duplicate events are prevented
            automatically.
          </span>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              display: 'flex',
              gap: 'var(--space-2)',
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--status-danger-bg)',
              color: 'var(--status-danger)',
              fontSize: 'var(--text-sm)',
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {!settings.googleAccount?.signedIn ? (
            <Button variant="primary" onClick={() => navigate('/signin')}>
              Go to Google Sign-In
            </Button>
          ) : settings.calendarConnected ? (
            <Button variant="danger" onClick={handleDisconnect}>
              Disconnect Calendar
            </Button>
          ) : (
            <Button variant="primary" onClick={handleConnect} disabled={isLoading}>
              {isLoading ? 'Connecting...' : 'Connect Google Calendar'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
