import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../app/AppContext';
import { ConfirmReminderPage } from '../pages/ConfirmReminderPage';
import { VoiceCreatePage } from '../pages/VoiceCreatePage';
import type { AiCompletionTransport } from '../services/ai/aiClient';
import { processReminderTranscript } from '../services/ai/reminderWorkflow';
import type { SpeechRecognitionProvider } from '../services/speech/types';

const REF_NOW = new Date('2026-12-01T09:30:00.000Z');

const dummySpeechProvider: SpeechRecognitionProvider = {
  name: 'Mock',
  isSupported: () => true,
  checkLanguageSupport: () => 'supported',
  getMicrophonePermission: async () => 'granted',
  start: vi.fn(),
  stop: vi.fn(),
  abort: vi.fn(),
};

describe('Phase 05 — Conditional Workflow & Human Approval', () => {
  it('retries invalid AI responses up to maxRetries and succeeds when a retry returns valid JSON', async () => {
    const responses = [
      'INVALID_JSON_FIRST_TRY',
      // Retry succeeds with 4 valid stages:
      JSON.stringify({
        intent: 'create_reminder',
        title: 'Buy milk',
        originalDateExpression: 'tomorrow',
        originalTimeExpression: '8 AM',
        description: null,
        recurrenceExpression: null,
        originalLanguage: 'English',
      }),
      JSON.stringify({
        date: '2026-12-02',
        time: '08:00',
        timezone: 'Asia/Kolkata',
        needsClarification: false,
        missingFields: [],
        clarificationQuestion: null,
      }),
      JSON.stringify({ category: 'Personal' }),
      JSON.stringify({
        validationStatus: 'VALID',
        missingFields: [],
        clarificationQuestion: null,
        issues: [],
      }),
    ];
    let i = 0;
    const transport: AiCompletionTransport = {
      complete: vi.fn(async () => responses[i++] ?? ''),
    };

    const result = await processReminderTranscript({
      transcript: 'Buy milk tomorrow at 8 AM',
      selectedLanguage: 'English',
      timezone: 'Asia/Kolkata',
      referenceDate: REF_NOW,
      transport,
      maxRetries: 2,
    });

    expect(result.outcome).toBe('ready_for_approval');
    expect(result.attempts).toBe(2);
    expect(result.draft?.title).toBe('Buy milk');
  });

  it('falls back to manual review after exhausting retries on invalid AI responses', async () => {
    const transport: AiCompletionTransport = {
      complete: vi.fn(async () => 'NOT_JSON'),
    };

    const result = await processReminderTranscript({
      transcript: 'Pay electricity bill tomorrow at 5 PM',
      selectedLanguage: 'English',
      timezone: 'Asia/Kolkata',
      referenceDate: REF_NOW,
      transport,
      maxRetries: 2,
    });

    expect(result.attempts).toBe(3); // 1 initial + 2 retries
    expect(result.outcome).toBe('fallback_manual');
    expect(result.draft?.category).toBe('Finance');
    expect(result.draft?.date).toBe('2026-12-02');
    expect(result.draft?.time).toBe('17:00');
  });

  it('asks for clarification inline when time is missing and proceeds after user fills it', async () => {
    const responses = [
      JSON.stringify({
        intent: 'create_reminder',
        title: 'Call client',
        originalDateExpression: 'tomorrow',
        originalTimeExpression: null,
        description: null,
        recurrenceExpression: null,
        originalLanguage: 'English',
      }),
      JSON.stringify({
        date: '2026-12-02',
        time: null,
        timezone: 'Asia/Kolkata',
        needsClarification: true,
        missingFields: ['time'],
        clarificationQuestion: 'What time tomorrow should I remind you?',
      }),
      JSON.stringify({ category: 'Work' }),
      JSON.stringify({
        validationStatus: 'NEEDS_CLARIFICATION',
        missingFields: ['time'],
        clarificationQuestion: 'What time tomorrow should I remind you?',
        issues: ['Missing time'],
      }),
    ];
    let i = 0;
    const transport: AiCompletionTransport = {
      complete: vi.fn(async () => responses[i++] ?? ''),
    };

    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/create/voice']}>
          <Routes>
            <Route
              path="/create/voice"
              element={
                <VoiceCreatePage
                  speechProvider={dummySpeechProvider}
                  aiTransport={transport}
                />
              }
            />
            <Route path="/create/confirm" element={<ConfirmReminderPage />} />
          </Routes>
        </MemoryRouter>
      </AppProvider>
    );

    fireEvent.change(screen.getByLabelText(/transcript preview/i), {
      target: { value: 'Call client tomorrow' },
    });
    fireEvent.click(screen.getByRole('button', { name: /review reminder/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: /clarification required/i })
      ).toBeInTheDocument();
      expect(screen.getByText(/what exact time/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/^time$/i), {
      target: { value: '15:30' },
    });
    fireEvent.click(screen.getByRole('button', { name: /apply & review/i }));

    expect(screen.getByRole('heading', { name: 'Confirm Reminder' })).toBeInTheDocument();
    expect(screen.getByText('Call client')).toBeInTheDocument();
  });

  it('offers manual reminder creation when message is not a reminder', async () => {
    const transport: AiCompletionTransport = {
      complete: vi.fn(async () =>
        JSON.stringify({
          intent: 'not_a_reminder',
          title: null,
          originalDateExpression: null,
          originalTimeExpression: null,
          description: null,
          recurrenceExpression: null,
          originalLanguage: 'English',
        })
      ),
    };

    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/create/voice']}>
          <Routes>
            <Route
              path="/create/voice"
              element={
                <VoiceCreatePage
                  speechProvider={dummySpeechProvider}
                  aiTransport={transport}
                />
              }
            />
          </Routes>
        </MemoryRouter>
      </AppProvider>
    );

    fireEvent.change(screen.getByLabelText(/transcript preview/i), {
      target: { value: 'Hello how are you?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /review reminder/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /create reminder manually/i })
      ).toBeInTheDocument();
    });
  });

  it('preserves user edits on ConfirmReminderPage even if draftReminder updates later', () => {
    function TestHarness() {
      const { setDraftReminder } = useApp();
      return (
        <>
          <button
            type="button"
            onClick={() =>
              setDraftReminder({
                title: 'AI Initial Title',
                description: '',
                language: 'English',
                date: '2026-12-05',
                time: '18:00',
                timezone: 'Asia/Kolkata',
                category: 'Personal',
              })
            }
          >
            Load Draft
          </button>
          <button
            type="button"
            onClick={() =>
              setDraftReminder({
                title: 'Late AI Overwrite Attempt',
                description: '',
                language: 'English',
                date: '2026-12-05',
                time: '18:00',
                timezone: 'Asia/Kolkata',
                category: 'Work',
              })
            }
          >
            Simulate Late AI
          </button>
          <ConfirmReminderPage />
        </>
      );
    }

    render(
      <AppProvider>
        <MemoryRouter>
          <TestHarness />
        </MemoryRouter>
      </AppProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load Draft' }));
    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    fireEvent.change(screen.getByLabelText(/^title$/i), {
      target: { value: 'My Custom Edited Title' },
    });
    fireEvent.click(screen.getByRole('button', { name: /done editing/i }));

    // Simulate an earlier AI response arriving late
    fireEvent.click(screen.getByRole('button', { name: 'Simulate Late AI' }));

    // User's edit must be preserved
    expect(screen.getByText('My Custom Edited Title')).toBeInTheDocument();
    expect(screen.queryByText('Late AI Overwrite Attempt')).not.toBeInTheDocument();
  });
});
