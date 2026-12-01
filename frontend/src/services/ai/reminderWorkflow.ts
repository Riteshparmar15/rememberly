import { SchemaValidationError } from '../../prompts/schemas';
import type { DraftReminder, SupportedLanguage } from '../../types/reminder';
import { suggestCategory } from '../../utils/category';
import {
  DEFAULT_TIMEZONE,
  interpretDateTimeExpression,
} from '../../utils/dateTime';
import type { AiCompletionTransport } from './aiClient';
import { runReminderPromptChain } from './promptChain';

export type WorkflowOutcome =
  | 'ready_for_approval'
  | 'needs_clarification'
  | 'not_a_reminder'
  | 'fallback_manual';

export interface WorkflowResult {
  outcome: WorkflowOutcome;
  draft: DraftReminder | null;
  clarificationQuestion: string | null;
  missingFields: string[];
  attempts: number;
  message: string | null;
}

export interface WorkflowOptions {
  transcript: string;
  selectedLanguage: SupportedLanguage;
  timezone?: string;
  referenceDate?: Date;
  transport: AiCompletionTransport;
  maxRetries?: number;
}

/**
 * Executes the conditional reminder workflow with bounded retries.
 * Never saves a reminder automatically; always produces a DraftReminder
 * or clarification/fallback state for human review.
 */
export async function processReminderTranscript(
  options: WorkflowOptions
): Promise<WorkflowResult> {
  const maxRetries = Math.max(0, options.maxRetries ?? 2);
  const timezone = options.timezone?.trim() || DEFAULT_TIMEZONE;
  let attempts = 0;
  let lastError: unknown = null;

  while (attempts <= maxRetries) {
    attempts += 1;
    try {
      const { contract } = await runReminderPromptChain({
        transcript: options.transcript,
        selectedLanguage: options.selectedLanguage,
        timezone,
        referenceDate: options.referenceDate,
        transport: options.transport,
      });

      if (contract.status === 'not_a_reminder') {
        return {
          outcome: 'not_a_reminder',
          draft: null,
          clarificationQuestion: null,
          missingFields: [],
          attempts,
          message:
            contract.clarificationQuestion ||
            'This message does not appear to be a reminder. You can create one manually instead.',
        };
      }

      const draft: DraftReminder = {
        title: contract.title || options.transcript.trim(),
        description: contract.description ?? '',
        language: contract.language,
        date: contract.date ?? '',
        time: contract.time ?? '',
        timezone: contract.timezone,
        category: contract.category,
        sourceTranscript: options.transcript.trim(),
      };

      if (
        contract.status === 'needs_clarification' ||
        contract.status === 'invalid'
      ) {
        return {
          outcome: 'needs_clarification',
          draft,
          clarificationQuestion:
            contract.clarificationQuestion ||
            'Please clarify the date or time for this reminder.',
          missingFields: contract.missingFields,
          attempts,
          message: null,
        };
      }

      return {
        outcome: 'ready_for_approval',
        draft,
        clarificationQuestion: null,
        missingFields: [],
        attempts,
        message: null,
      };
    } catch (err) {
      lastError = err;
      // Retry on invalid AI JSON/schema or transient proxy failures up to maxRetries
      if (attempts <= maxRetries) {
        continue;
      }
    }
  }

  // All retries exhausted -> deterministic local fallback for manual review
  const local = interpretDateTimeExpression(
    options.transcript,
    timezone,
    options.referenceDate
  );

  const fallbackDraft: DraftReminder = {
    title: options.transcript.trim(),
    description: '',
    language: options.selectedLanguage,
    date: local.date ?? '',
    time: local.time ?? '',
    timezone,
    category: suggestCategory(options.transcript),
    sourceTranscript: options.transcript.trim(),
  };

  const reason =
    lastError instanceof SchemaValidationError
      ? 'AI returned an invalid response after retries.'
      : 'AI assistant is currently unavailable.';

  return {
    outcome: 'fallback_manual',
    draft: fallbackDraft,
    clarificationQuestion: local.clarificationQuestion,
    missingFields: local.missingFields,
    attempts,
    message: `${reason} Switched to manual review so you can confirm the details.`,
  };
}
