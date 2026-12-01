import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../app/AppContext';
import { ConfirmReminderPage } from '../pages/ConfirmReminderPage';
import { VoiceCreatePage } from '../pages/VoiceCreatePage';
import {
  detectTranscriptLanguage,
  type SpeechRecognitionProvider,
  type SpeechStartOptions,
} from '../services/speech/types';

function createMockProvider(
  overrides: Partial<SpeechRecognitionProvider> = {}
): SpeechRecognitionProvider {
  return {
    name: 'MockSpeech',
    isSupported: () => true,
    checkLanguageSupport: (lang) =>
      lang === 'Gujarati' ? 'limited_language' : 'supported',
    getMicrophonePermission: async () => 'granted',
    start: vi.fn(),
    stop: vi.fn(),
    abort: vi.fn(),
    ...overrides,
  };
}

function renderVoicePage(provider: SpeechRecognitionProvider) {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={['/create/voice']}>
        <Routes>
          <Route
            path="/create/voice"
            element={<VoiceCreatePage speechProvider={provider} />}
          />
          <Route path="/create/confirm" element={<ConfirmReminderPage />} />
        </Routes>
      </MemoryRouter>
    </AppProvider>
  );
}

describe('Phase 02 — Voice Capture & Multilingual Transcription', () => {
  it('detects English, Hindi, and Gujarati scripts accurately', () => {
    expect(detectTranscriptLanguage('Call mom at 6 PM')).toBe('English');
    expect(detectTranscriptLanguage('कल सुबह 9 बजे मीटिंग है')).toBe('Hindi');
    expect(detectTranscriptLanguage('સાંજે 7 વાગે દવા લેવી')).toBe('Gujarati');
    expect(detectTranscriptLanguage('   ')).toBeNull();
  });

  it('captures voice transcript, shows success banner, allows editing, and proceeds to confirm', async () => {
    let capturedOptions: SpeechStartOptions | null = null;
    const provider = createMockProvider({
      start: vi.fn((opts) => {
        capturedOptions = opts;
      }),
      stop: vi.fn(() => {
        capturedOptions?.onEnd();
      }),
    });

    renderVoicePage(provider);

    const micBtn = screen.getByRole('button', { name: /start recording/i });
    fireEvent.click(micBtn);

    expect(screen.getByText(/listening in english/i)).toBeInTheDocument();

    // Simulate speech recognition returning a transcript
    capturedOptions!.onTranscript('Remind me to pay rent tomorrow', true);
    fireEvent.click(screen.getByRole('button', { name: /stop recording/i }));

    await waitFor(() => {
      expect(screen.getByText(/voice capture succeeded/i)).toBeInTheDocument();
    });

    const textarea = screen.getByLabelText(/transcript preview/i);
    fireEvent.change(textarea, {
      target: { value: 'Pay house rent tomorrow at 10 AM' },
    });

    fireEvent.click(screen.getByRole('button', { name: /review reminder/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Confirm Reminder' })).toBeInTheDocument();
    });
    expect(screen.getByText('Pay house rent tomorrow at 10 AM')).toBeInTheDocument();
  });

  it('shows limited-support notice when Gujarati is selected', async () => {
    const provider = createMockProvider();
    renderVoicePage(provider);

    fireEvent.click(screen.getByRole('button', { name: 'Gujarati' }));

    await waitFor(() => {
      expect(
        screen.getByText(/browser support for/i)
      ).toBeInTheDocument();
    });
  });

  it('disables mic and provides manual text fallback when browser is unsupported', async () => {
    const provider = createMockProvider({
      isSupported: () => false,
      checkLanguageSupport: () => 'unsupported_browser',
    });

    renderVoicePage(provider);

    expect(
      screen.getByText(/voice recognition is not supported in this browser/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start recording/i })).toBeDisabled();

    // Manual text fallback still works
    fireEvent.change(screen.getByLabelText(/transcript preview/i), {
      target: { value: 'Call dentist at 4 PM' },
    });
    fireEvent.click(screen.getByRole('button', { name: /review reminder/i }));
    await waitFor(() => {
      expect(screen.getByText('Call dentist at 4 PM')).toBeInTheDocument();
    });
  });

  it('handles microphone permission denied gracefully with manual fallback', async () => {
    const provider = createMockProvider({
      getMicrophonePermission: async () => 'denied',
    });

    renderVoicePage(provider);

    await waitFor(() => {
      expect(screen.getByText(/microphone permission is blocked/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /start recording/i })).toBeDisabled();
  });

  it('displays error message and Retry Recording button when speech recognition errors', async () => {
    let capturedOptions: SpeechStartOptions | null = null;
    const provider = createMockProvider({
      start: vi.fn((opts) => {
        capturedOptions = opts;
      }),
    });

    renderVoicePage(provider);

    fireEvent.click(screen.getByRole('button', { name: /start recording/i }));
    capturedOptions!.onError(
      'no-speech',
      'No speech was detected. Please try speaking again or type your reminder manually.'
    );

    await waitFor(() => {
      expect(screen.getByText(/no speech was detected/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /retry recording/i })).toBeInTheDocument();
  });
});
