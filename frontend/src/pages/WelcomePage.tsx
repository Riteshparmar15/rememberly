import { CheckCircle2, Languages, Mic, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';

export function WelcomePage() {
  const navigate = useNavigate();
  const { updateSettings } = useApp();

  const handleGetStarted = () => {
    updateSettings({ hasCompletedOnboarding: true });
    navigate('/dashboard');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-6) var(--space-4)',
      }}
    >
      <div
        className="card animate-in"
        style={{
          maxWidth: 520,
          width: '100%',
          padding: 'var(--space-8) var(--space-6)',
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-primary)',
            color: 'var(--text-inverse)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: 'var(--text-xl)',
            marginBottom: 'var(--space-4)',
          }}
        >
          R
        </div>

        <h1 className="page-title">Rememberly</h1>
        <p
          style={{
            margin: 'var(--space-1) 0 var(--space-4)',
            fontSize: 'var(--text-lg)',
            fontWeight: 600,
            color: 'var(--accent-primary)',
          }}
        >
          Speak it. Save it. Remember it.
        </p>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-6)' }}>
          A calm, mobile-first personal reminder assistant designed for everyday
          tasks, family commitments, and work responsibilities.
        </p>

        <div className="stack-md" style={{ marginBottom: 'var(--space-6)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
            <Languages size={20} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Multilingual voice & text</strong>
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                Designed for English, Hindi, and Gujarati reminders.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
            <CheckCircle2 size={20} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Always review before saving</strong>
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                You confirm and edit every reminder before it is saved.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
            <ShieldCheck size={20} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Private by default</strong>
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                Reminders stay on your device. Google Calendar sync is always optional.
              </p>
            </div>
          </div>
        </div>

        <div className="stack-sm">
          <Button variant="primary" size="lg" fullWidth onClick={handleGetStarted}>
            <Mic size={18} />
            Get Started
          </Button>
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => navigate('/signin')}
          >
            Sign in with Google (Optional)
          </Button>
        </div>
      </div>
    </div>
  );
}
