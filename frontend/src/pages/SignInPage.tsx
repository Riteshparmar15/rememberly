import { AlertTriangle, ArrowLeft, Info, LogOut, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import {
  defaultFirestoreAdapter,
  type FirestoreSyncAdapter,
} from '../services/firebase/firestoreReminders';
import {
  defaultGoogleTransport,
  type GoogleCalendarTransport,
} from '../services/google/googleCalendar';

interface SignInPageProps {
  googleTransport?: GoogleCalendarTransport;
  firestoreAdapter?: FirestoreSyncAdapter;
}

export function SignInPage({
  googleTransport,
  firestoreAdapter = defaultFirestoreAdapter,
}: SignInPageProps) {
  const navigate = useNavigate();
  const {
    settings,
    cloudSyncError,
    updateSettings,
    setGoogleAccessToken,
    signOutAll,
  } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const displayError = error || cloudSyncError;

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsLoading(true);
    try {
      if (!googleTransport && firestoreAdapter.isConfigured()) {
        const user = await firestoreAdapter.signInWithGoogle();
        if (!user) {
          // Redirect flow started on mobile browser; page will reload after auth
          return;
        }
        updateSettings({
          hasCompletedOnboarding: true,
          googleAccount: {
            signedIn: true,
            name: user.name,
            email: user.email,
          },
        });
        navigate('/dashboard');
        return;
      }

      const transport = googleTransport ?? defaultGoogleTransport;
      const { account, accessToken } = await transport.signIn();
      setGoogleAccessToken(accessToken);
      updateSettings({
        hasCompletedOnboarding: true,
        googleAccount: {
          signedIn: true,
          name: account.name,
          email: account.email,
        },
      });
      navigate('/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google Sign-In failed. You can continue using Rememberly locally.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (googleTransport) {
      await googleTransport.signOut();
    }
    await signOutAll();
  };

  return (
    <div className="stack-lg animate-in" style={{ maxWidth: 520, margin: '0 auto' }}>
      <div>
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} />
          Back
        </Button>
      </div>

      <div className="card stack-md">
        <div>
          <h1 className="page-title" style={{ fontSize: 'var(--text-xl)' }}>
            Google Sign-In
          </h1>
          <p className="page-subtitle">
            Optional account connection for Google Calendar integration.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 'var(--space-3)',
            padding: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--status-info-bg)',
            color: 'var(--status-info)',
            fontSize: 'var(--text-sm)',
          }}
        >
          <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Signing in with Google does <strong>not</strong> automatically upload or
            sync your local reminders to the cloud. Your reminders remain stored on
            this device.
          </span>
        </div>

        {displayError && (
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
            <span>{displayError}</span>
          </div>
        )}

        {settings.googleAccount?.signedIn ? (
          <div className="stack-md">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--accent-soft)',
              }}
            >
              <UserCheck size={22} color="var(--accent-primary)" />
              <div>
                <div style={{ fontWeight: 600 }}>{settings.googleAccount.name}</div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  {settings.googleAccount.email}
                </div>
              </div>
            </div>

            <div className="stack-sm">
              <Button variant="secondary" onClick={() => navigate('/calendar')}>
                Manage Google Calendar
              </Button>
              <Button variant="danger" onClick={handleSignOut}>
                <LogOut size={16} />
                Sign out
              </Button>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleGoogleSignIn}
              disabled={isLoading}
            >
              {isLoading ? 'Signing in...' : 'Sign in with Google'}
            </Button>
            <Button
              variant="ghost"
              size="md"
              fullWidth
              onClick={() => navigate('/dashboard')}
            >
              Continue without signing in
            </Button>
            {!firestoreAdapter.isConfigured() &&
              !(googleTransport ?? defaultGoogleTransport).isConfigured() && (
              <p
                style={{
                  margin: 0,
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-muted)',
                  textAlign: 'center',
                }}
              >
                Set VITE_GOOGLE_CLIENT_ID in your frontend environment to enable live
                Google OAuth.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
