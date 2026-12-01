import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Info,
  Mic,
  MicOff,
  RotateCcw,
  Square,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import {
  ProxyAiTransport,
  type AiCompletionTransport,
} from '../services/ai/aiClient';
import {
  processReminderTranscript,
  type WorkflowResult,
} from '../services/ai/reminderWorkflow';
import {
  detectTranscriptLanguage,
  type MicrophonePermissionState,
  type SpeechRecognitionProvider,
} from '../services/speech/types';
import { defaultSpeechProvider } from '../services/speech/webSpeechProvider';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../types/reminder';
import './VoiceCreatePage.css';

const defaultAiTransport = new ProxyAiTransport();

interface VoiceCreatePageProps {
  speechProvider?: SpeechRecognitionProvider;
  aiTransport?: AiCompletionTransport;
}

export function VoiceCreatePage({
  speechProvider = defaultSpeechProvider,
  aiTransport = defaultAiTransport,
}: VoiceCreatePageProps) {
  const navigate = useNavigate();
  const { settings, setDraftReminder } = useApp();

  const [language, setLanguage] = useState<SupportedLanguage>(settings.defaultLanguage);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [captureSucceeded, setCaptureSucceeded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [permissionState, setPermissionState] =
    useState<MicrophonePermissionState>('unknown');

  const [isProcessing, setIsProcessing] = useState(false);
  const [workflowResult, setWorkflowResult] = useState<WorkflowResult | null>(null);
  const [clarifiedDate, setClarifiedDate] = useState('');
  const [clarifiedTime, setClarifiedTime] = useState('');

  const isBrowserSupported = speechProvider.isSupported();
  const languageSupport = speechProvider.checkLanguageSupport(language);
  const detectedLanguage = detectTranscriptLanguage(transcript);

  useEffect(() => {
    let active = true;
    const refreshPermission = () => {
      speechProvider.getMicrophonePermission().then((state) => {
        if (active) setPermissionState(state);
      });
    };

    refreshPermission();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshPermission();
      }
    };

    window.addEventListener('focus', refreshPermission);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.removeEventListener('focus', refreshPermission);
      document.removeEventListener('visibilitychange', handleVisibility);
      speechProvider.abort();
    };
  }, [speechProvider]);

  const startRecording = () => {
    setErrorMessage(null);
    setCaptureSucceeded(false);
    setWorkflowResult(null);
    setIsListening(true);

    speechProvider.start({
      language,
      onTranscript: (text) => {
        setTranscript(text);
        if (text.trim().length > 0) {
          setCaptureSucceeded(true);
        }
      },
      onError: (code, message) => {
        if (code === 'not-allowed') {
          setPermissionState('denied');
        }
        setErrorMessage(message);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  const stopRecording = () => {
    speechProvider.stop();
    setIsListening(false);
  };

  const handleToggleMic = () => {
    if (isListening) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleRetry = () => {
    setTranscript('');
    setCaptureSucceeded(false);
    setErrorMessage(null);
    setWorkflowResult(null);
    startRecording();
  };

  const handleContinue = async () => {
    const cleanText = transcript.trim();
    if (!cleanText || isProcessing) return;

    setIsProcessing(true);
    setWorkflowResult(null);

    try {
      const result = await processReminderTranscript({
        transcript: cleanText,
        selectedLanguage: detectedLanguage || language,
        timezone: settings.timezone,
        transport: aiTransport,
      });

      if (result.outcome === 'ready_for_approval' && result.draft) {
        setDraftReminder(result.draft);
        navigate('/create/confirm');
        return;
      }

      if (result.outcome === 'fallback_manual' && result.draft) {
        setDraftReminder(result.draft);
        navigate('/create/confirm', {
          state: { notice: result.message },
        });
        return;
      }

      // needs_clarification or not_a_reminder -> handle inline
      setWorkflowResult(result);
      if (result.draft) {
        setClarifiedDate(result.draft.date);
        setClarifiedTime(result.draft.time);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyClarification = () => {
    if (!workflowResult?.draft) return;
    setDraftReminder({
      ...workflowResult.draft,
      date: clarifiedDate || workflowResult.draft.date,
      time: clarifiedTime || workflowResult.draft.time,
    });
    navigate('/create/confirm');
  };

  const micDisabled = !isBrowserSupported || permissionState === 'denied';

  return (
    <div className="stack-lg animate-in" style={{ maxWidth: 640, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Voice Reminder</h1>
          <p className="page-subtitle">
            Speak naturally in English, Hindi, or Gujarati.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate('/create/manual')}>
          <Edit3 size={15} />
          Switch to Manual
        </Button>
      </div>

      <div className="card stack-md">
        {/* Language Selector */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: 'var(--text-sm)',
              fontWeight: 600,
              marginBottom: 'var(--space-2)',
            }}
          >
            Spoken Language
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <Button
                key={lang}
                variant={language === lang ? 'soft' : 'secondary'}
                size="sm"
                onClick={() => setLanguage(lang)}
                aria-pressed={language === lang}
                disabled={isListening || isProcessing}
              >
                {lang}
              </Button>
            ))}
          </div>
        </div>

        {/* Browser / Language Support Notices */}
        {!isBrowserSupported && (
          <div className="voice-banner voice-banner--warning" role="alert">
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Voice recognition is not supported in this browser. You can type your
              reminder directly in the transcript box below or use the manual form.
            </span>
          </div>
        )}

        {isBrowserSupported && languageSupport === 'limited_language' && (
          <div className="voice-banner voice-banner--info" role="status">
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Browser support for <strong>{language}</strong> voice recognition varies by
              device. If transcription is inaccurate, edit the text below or switch to
              manual entry.
            </span>
          </div>
        )}

        {permissionState === 'denied' && (
          <div className="voice-banner voice-banner--danger" role="alert">
            <MicOff size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div className="stack-sm" style={{ flex: 1 }}>
              <span>
                Microphone permission is blocked. Enable microphone access in your browser
                settings to use voice, or type your reminder below.
              </span>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setErrorMessage(null);
                    speechProvider.getMicrophonePermission().then((state) => {
                      setPermissionState(state);
                      if (state !== 'denied') {
                        startRecording();
                      }
                    });
                  }}
                >
                  Check Microphone Again
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Microphone Stage */}
        <div className="voice-stage">
          <div className="voice-mic-wrap">
            <div
              className={`voice-mic-ring ${isListening ? 'voice-mic-ring--active' : ''}`}
              aria-hidden="true"
            />
            <button
              type="button"
              className={`voice-mic-btn ${isListening ? 'voice-mic-btn--listening' : ''}`}
              onClick={handleToggleMic}
              disabled={micDisabled || isProcessing}
              aria-label={isListening ? 'Stop recording' : 'Start recording'}
            >
              {isListening ? (
                <Square size={24} />
              ) : micDisabled ? (
                <MicOff size={28} />
              ) : (
                <Mic size={28} />
              )}
            </button>
          </div>

          <div style={{ fontWeight: 600 }} aria-live="polite">
            {isListening
              ? `Listening in ${language}... Tap to stop`
              : isProcessing
                ? 'Understanding your reminder...'
                : micDisabled
                  ? 'Voice capture unavailable — use manual text below'
                  : 'Tap microphone to speak'}
          </div>

          {isListening && (
            <>
              <div className="voice-waveform" aria-hidden="true">
                <span className="voice-wave-bar" />
                <span className="voice-wave-bar" />
                <span className="voice-wave-bar" />
                <span className="voice-wave-bar" />
                <span className="voice-wave-bar" />
              </div>
              <div className="voice-recording-pill">
                <span className="voice-recording-dot" aria-hidden="true" />
                Recording · {language}
              </div>
            </>
          )}
        </div>

        {/* Error & Success Feedback */}
        {errorMessage && (
          <div className="voice-banner voice-banner--danger" role="alert">
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {captureSucceeded && !isListening && !errorMessage && (
          <div className="voice-banner voice-banner--success" role="status">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Voice capture succeeded. Review or edit your transcript below before
              continuing.
            </span>
          </div>
        )}

        {/* Editable Transcript Box (also serves as manual fallback) */}
        <div className="stack-sm">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <label
              htmlFor="voice-transcript"
              style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}
            >
              Transcript Preview & Manual Fallback
            </label>
            {detectedLanguage && detectedLanguage !== language && (
              <button
                type="button"
                onClick={() => setLanguage(detectedLanguage)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: 'var(--text-xs)',
                  color: 'var(--accent-primary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Detected {detectedLanguage} — switch?
              </button>
            )}
          </div>

          <textarea
            id="voice-transcript"
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Speak into the microphone, or type your reminder here..."
            disabled={isProcessing}
            style={{
              width: '100%',
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
              background: 'var(--bg-surface)',
              resize: 'vertical',
            }}
          />
        </div>

        {/* Conditional Workflow: Not a Reminder */}
        {workflowResult?.outcome === 'not_a_reminder' && (
          <div className="voice-banner voice-banner--warning" role="status">
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div className="stack-sm" style={{ flex: 1 }}>
              <span>{workflowResult.message}</span>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/create/manual')}
                >
                  Create Reminder Manually
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Conditional Workflow: Clarification Needed */}
        {workflowResult?.outcome === 'needs_clarification' && workflowResult.draft && (
          <div
            className="card stack-md"
            style={{ background: 'var(--bg-subtle)' }}
            role="region"
            aria-label="Clarification required"
          >
            <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start' }}>
              <HelpCircle size={18} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
              <strong>{workflowResult.clarificationQuestion}</strong>
            </div>

            <div className="grid-2">
              <div className="stack-sm">
                <label htmlFor="clarify-date" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  Date
                </label>
                <input
                  id="clarify-date"
                  type="date"
                  value={clarifiedDate}
                  onChange={(e) => setClarifiedDate(e.target.value)}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    background: 'var(--bg-surface)',
                  }}
                />
              </div>

              <div className="stack-sm">
                <label htmlFor="clarify-time" style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  Time
                </label>
                <input
                  id="clarify-time"
                  type="time"
                  value={clarifiedTime}
                  onChange={(e) => setClarifiedTime(e.target.value)}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    background: 'var(--bg-surface)',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="primary"
                size="sm"
                onClick={handleApplyClarification}
                disabled={!clarifiedDate || !clarifiedTime}
              >
                Apply & Review
                <ArrowRight size={15} />
              </Button>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 'var(--space-2)',
          }}
        >
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <Button
              variant="ghost"
              onClick={() => {
                setTranscript('');
                setCaptureSucceeded(false);
                setErrorMessage(null);
                setWorkflowResult(null);
                stopRecording();
              }}
              disabled={(!transcript && !isListening && !errorMessage) || isProcessing}
            >
              Clear
            </Button>
            {isBrowserSupported &&
              permissionState !== 'denied' &&
              (captureSucceeded || errorMessage) && (
                <Button
                  variant="secondary"
                  onClick={handleRetry}
                  disabled={isListening || isProcessing}
                >
                  <RotateCcw size={15} />
                  Retry Recording
                </Button>
              )}
          </div>

          <Button
            variant="primary"
            onClick={handleContinue}
            disabled={!transcript.trim() || isListening || isProcessing}
          >
            {isProcessing ? 'Processing...' : 'Review Reminder'}
            <ArrowRight size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}
