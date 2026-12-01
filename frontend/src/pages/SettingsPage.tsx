import {
  Bell,
  Calendar,
  Download,
  Globe,
  HardDrive,
  Upload,
  UserCircle,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import {
  exportRemindersToJson,
  parseImportedRemindersJson,
} from '../services/storage/indexedDbReminders';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../types/reminder';

export function SettingsPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    reminders,
    settings,
    storageError,
    firebaseUser,
    cloudSyncStatus,
    cloudSyncError,
    updateSettings,
    importReminders,
    syncNowWithFirestore,
  } = useApp();

  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const handleToggleNotifications = async (enabled: boolean) => {
    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      updateSettings({ notificationsEnabled: result === 'granted' });
      return;
    }
    updateSettings({ notificationsEnabled: enabled });
  };

  const handleExport = () => {
    setBackupError(null);
    const json = exportRemindersToJson(reminders);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rememberly-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage(`Exported ${reminders.length} reminders.`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError(null);
    setBackupMessage(null);

    try {
      const text = await file.text();
      const parsed = parseImportedRemindersJson(text);
      await importReminders(parsed);
      setBackupMessage(`Imported ${parsed.length} reminders.`);
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Failed to import backup file.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="stack-lg animate-in" style={{ maxWidth: 680 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Language, timezone, notifications, and local data backup.
          </p>
        </div>
      </div>

      {storageError && (
        <div
          role="alert"
          style={{
            padding: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--status-danger-bg)',
            color: 'var(--status-danger)',
            fontSize: 'var(--text-sm)',
          }}
        >
          {storageError}
        </div>
      )}

      {/* Language & Timezone */}
      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Globe size={18} color="var(--accent-primary)" />
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>Language & Region</h2>
        </div>

        <div className="grid-2">
          <div className="stack-sm">
            <label htmlFor="pref-lang" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Default Voice Language
            </label>
            <select
              id="pref-lang"
              value={settings.defaultLanguage}
              onChange={(e) =>
                updateSettings({ defaultLanguage: e.target.value as SupportedLanguage })
              }
              style={{
                padding: '0.6rem 0.8rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-default)',
              }}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div className="stack-sm">
            <label htmlFor="pref-tz" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              Timezone
            </label>
            <input
              id="pref-tz"
              type="text"
              value={settings.timezone}
              onChange={(e) => updateSettings({ timezone: e.target.value })}
              style={{
                padding: '0.6rem 0.8rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-default)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Bell size={18} color="var(--accent-primary)" />
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>Notifications</h2>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
          }}
        >
          <span>Enable browser reminder notifications</span>
          <input
            type="checkbox"
            checked={settings.notificationsEnabled}
            onChange={(e) => handleToggleNotifications(e.target.checked)}
          />
        </label>

        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
          Browser notification permission: <strong>{notifPermission}</strong>
        </div>

        <p style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
          Note: Browser notifications only fire reliably while your browser is open. For
          reliable background alerts on your phone or desktop, connect Google Calendar.
        </p>
      </div>

      {/* Account & Integrations */}
      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <UserCircle size={18} color="var(--accent-primary)" />
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
            Account & Integrations
          </h2>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <Button variant="secondary" onClick={() => navigate('/signin')}>
            {settings.googleAccount?.signedIn
              ? `Google: ${settings.googleAccount.email}`
              : 'Google Sign-In'}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/calendar')}>
            <Calendar size={16} />
            {settings.calendarConnected
              ? 'Google Calendar: Connected'
              : 'Connect Google Calendar'}
          </Button>
        </div>
      </div>

      {/* Local Storage & Backup */}
      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <HardDrive size={18} color="var(--accent-primary)" />
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>Local Storage & Backup</h2>
        </div>
        <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
          Your reminders are saved locally in IndexedDB on this device. Export a JSON
          backup anytime or restore from a previous backup file.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <Button variant="secondary" onClick={handleExport}>
            <Download size={16} />
            Export Backup (JSON)
          </Button>
          <Button
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            Import Backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
            aria-label="Import backup file"
          />
        </div>

        {backupMessage && (
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--status-success)', fontWeight: 600 }}>
            {backupMessage}
          </div>
        )}
        {backupError && (
          <div role="alert" style={{ fontSize: 'var(--text-sm)', color: 'var(--status-danger)' }}>
            {backupError}
          </div>
        )}

        {firebaseUser && (
          <div
            style={{
              marginTop: 'var(--space-2)',
              paddingTop: 'var(--space-3)',
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-2)',
            }}
          >
            <div style={{ fontSize: 'var(--text-sm)' }}>
              <strong>Firestore Cloud Sync:</strong>{' '}
              {cloudSyncStatus === 'syncing'
                ? 'Syncing...'
                : cloudSyncStatus === 'synced'
                  ? `Synced (${firebaseUser.email})`
                  : cloudSyncStatus === 'error'
                    ? 'Sync error'
                    : 'Ready'}
              {cloudSyncError && (
                <div style={{ color: 'var(--status-danger)', fontSize: 'var(--text-xs)' }}>
                  {cloudSyncError}
                </div>
              )}
            </div>
            <Button
              variant="soft"
              size="sm"
              onClick={() => syncNowWithFirestore()}
              disabled={cloudSyncStatus === 'syncing'}
            >
              Sync Now
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
