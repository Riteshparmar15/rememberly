import type { SupportedLanguage } from '../../types/reminder';
import {
  LANGUAGE_TO_BCP47,
  type MicrophonePermissionState,
  type SpeechErrorCode,
  type SpeechRecognitionProvider,
  type SpeechStartOptions,
  type SpeechSupportStatus,
} from './types';

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapErrorMessage(code: SpeechErrorCode): string {
  switch (code) {
    case 'not-allowed':
      return 'Microphone access was denied. Please allow microphone permission in your browser settings or type your reminder below.';
    case 'no-speech':
      return 'No speech was detected. Please try speaking again or type your reminder manually.';
    case 'audio-capture':
      return 'No microphone was found on this device. Please connect a microphone or use manual text entry.';
    case 'network':
      return 'Speech recognition requires an internet connection in this browser. You can type your reminder below.';
    case 'language-not-supported':
      return 'Your browser does not support voice recognition for this language. Please type your reminder or switch to English.';
    case 'aborted':
      return 'Recording was cancelled.';
    default:
      return 'Voice capture encountered an error. You can retry or type your reminder manually.';
  }
}

export class WebSpeechProvider implements SpeechRecognitionProvider {
  readonly name = 'WebSpeechAPI';
  private recognition: BrowserSpeechRecognition | null = null;

  isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  checkLanguageSupport(language: SupportedLanguage): SpeechSupportStatus {
    if (!this.isSupported()) {
      return 'unsupported_browser';
    }
    // Browser Web Speech API support for Gujarati (and sometimes Hindi) varies by OS/browser.
    if (language === 'Gujarati') {
      return 'limited_language';
    }
    return 'supported';
  }

  async getMicrophonePermission(): Promise<MicrophonePermissionState> {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
      return 'unknown';
    }
    try {
      const result = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      if (result.state === 'granted' || result.state === 'denied' || result.state === 'prompt') {
        return result.state;
      }
      return 'unknown';
    } catch {
      return 'unknown';
    }
  }

  start(options: SpeechStartOptions): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      options.onError(
        'language-not-supported',
        'Speech recognition is not supported in this browser. Please type your reminder below.'
      );
      options.onEnd();
      return;
    }

    this.abort();

    const instance = new Ctor();
    instance.lang = LANGUAGE_TO_BCP47[options.language];
    instance.continuous = true;
    instance.interimResults = true;

    let accumulatedFinal = '';

    instance.onresult = (event: BrowserSpeechRecognitionEvent) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
          accumulatedFinal = `${accumulatedFinal} ${piece}`.trim();
        } else {
          interim = `${interim} ${piece}`.trim();
        }
      }
      const combined = `${accumulatedFinal} ${interim}`.trim();
      options.onTranscript(combined, interim.length === 0 && accumulatedFinal.length > 0);
    };

    instance.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
      const raw = event.error;
      const code: SpeechErrorCode =
        raw === 'not-allowed' || raw === 'service-not-allowed'
          ? 'not-allowed'
          : raw === 'no-speech'
            ? 'no-speech'
            : raw === 'audio-capture'
              ? 'audio-capture'
              : raw === 'network'
                ? 'network'
                : raw === 'language-not-supported'
                  ? 'language-not-supported'
                  : raw === 'aborted'
                    ? 'aborted'
                    : 'unknown';

      options.onError(code, mapErrorMessage(code));
    };

    instance.onend = () => {
      this.recognition = null;
      options.onEnd();
    };

    this.recognition = instance;
    try {
      instance.start();
    } catch {
      this.recognition = null;
      options.onError('unknown', mapErrorMessage('unknown'));
      options.onEnd();
    }
  }

  stop(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
  }

  abort(): void {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore abort errors
      }
      this.recognition = null;
    }
  }
}

export const defaultSpeechProvider = new WebSpeechProvider();
