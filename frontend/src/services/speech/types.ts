import type { SupportedLanguage } from '../../types/reminder';

export type SpeechLanguageCode = 'en-IN' | 'hi-IN' | 'gu-IN';

export const LANGUAGE_TO_BCP47: Record<SupportedLanguage, SpeechLanguageCode> = {
  English: 'en-IN',
  Hindi: 'hi-IN',
  Gujarati: 'gu-IN',
};

export type SpeechSupportStatus =
  | 'supported'
  | 'limited_language'
  | 'unsupported_browser';

export type MicrophonePermissionState =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'unknown';

export type SpeechErrorCode =
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'language-not-supported'
  | 'aborted'
  | 'unknown';

export interface SpeechStartOptions {
  language: SupportedLanguage;
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onError: (code: SpeechErrorCode, message: string) => void;
  onEnd: () => void;
}

export interface SpeechRecognitionProvider {
  readonly name: string;
  isSupported(): boolean;
  checkLanguageSupport(language: SupportedLanguage): SpeechSupportStatus;
  getMicrophonePermission(): Promise<MicrophonePermissionState>;
  start(options: SpeechStartOptions): void;
  stop(): void;
  abort(): void;
}

/**
 * Lightweight deterministic script detection for English, Hindi (Devanagari),
 * and Gujarati Unicode blocks. Returns null if script cannot be determined.
 */
export function detectTranscriptLanguage(text: string): SupportedLanguage | null {
  if (!text.trim()) return null;
  if (/[\u0A80-\u0AFF]/.test(text)) return 'Gujarati';
  if (/[\u0900-\u097F]/.test(text)) return 'Hindi';
  if (/[a-zA-Z]/.test(text)) return 'English';
  return null;
}
