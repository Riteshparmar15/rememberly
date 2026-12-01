import {
  validatePrompt01Output,
  validatePrompt02Output,
  validatePrompt03Output,
  validatePrompt04Output,
  type AiReminderContract,
  type Prompt01Output,
  type Prompt02Output,
  type Prompt03Output,
  type Prompt04Output,
} from '../../prompts/schemas';
import {
  buildPrompt01User,
  PROMPT_01_SYSTEM,
} from '../../prompts/v1/prompt01_extract';
import {
  buildPrompt02User,
  PROMPT_02_SYSTEM,
} from '../../prompts/v1/prompt02_datetime';
import {
  buildPrompt03User,
  PROMPT_03_SYSTEM,
} from '../../prompts/v1/prompt03_category';
import {
  buildPrompt04User,
  PROMPT_04_SYSTEM,
} from '../../prompts/v1/prompt04_validate';
import type { SupportedLanguage } from '../../types/reminder';
import {
  DEFAULT_TIMEZONE,
  getNowInTimezone,
  validateReminderDateTime,
} from '../../utils/dateTime';
import type { AiCompletionTransport } from './aiClient';

export interface PromptChainOptions {
  transcript: string;
  selectedLanguage: SupportedLanguage;
  timezone?: string;
  referenceDate?: Date;
  transport: AiCompletionTransport;
}

export interface PromptChainTrace {
  stage1: Prompt01Output;
  stage2?: Prompt02Output;
  stage3?: Prompt03Output;
  stage4?: Prompt04Output;
}

export interface PromptChainResult {
  contract: AiReminderContract;
  trace: PromptChainTrace;
}

export async function runReminderPromptChain(
  options: PromptChainOptions
): Promise<PromptChainResult> {
  const timezone = options.timezone?.trim() || DEFAULT_TIMEZONE;
  const nowParts = getNowInTimezone(timezone, options.referenceDate);
  const currentLocalDatetime = `${nowParts.date}T${nowParts.time}`;

  // --------------------------------------------------------------------------
  // Stage 1: Prompt 01 — Intent Detection & Extraction
  // --------------------------------------------------------------------------
  const raw1 = await options.transport.complete(
    PROMPT_01_SYSTEM,
    buildPrompt01User({
      transcript: options.transcript,
      selectedLanguage: options.selectedLanguage,
    })
  );
  const stage1 = validatePrompt01Output(raw1, options.selectedLanguage);

  // Conditional short-circuit if not a reminder
  if (stage1.intent !== 'create_reminder' || !stage1.title) {
    return {
      trace: { stage1 },
      contract: {
        id: `rem-${Date.now()}`,
        intent: 'not_a_reminder',
        title: stage1.title,
        description: stage1.description,
        language: stage1.originalLanguage,
        date: null,
        time: null,
        timezone,
        category: 'Other',
        recurrence: null,
        status: 'not_a_reminder',
        needsClarification: false,
        missingFields: [],
        clarificationQuestion:
          'This does not look like a reminder request. Would you like to create one manually?',
      },
    };
  }

  // --------------------------------------------------------------------------
  // Stage 2: Prompt 02 — Date & Time Interpretation
  // --------------------------------------------------------------------------
  const raw2 = await options.transport.complete(
    PROMPT_02_SYSTEM,
    buildPrompt02User({
      extracted: stage1,
      currentLocalDatetime,
      userTimezone: timezone,
    })
  );
  const stage2 = validatePrompt02Output(raw2, timezone);

  // --------------------------------------------------------------------------
  // Stage 3: Prompt 03 — Category Classification
  // --------------------------------------------------------------------------
  const raw3 = await options.transport.complete(
    PROMPT_03_SYSTEM,
    buildPrompt03User({
      title: stage1.title,
      description: stage1.description,
      originalLanguage: stage1.originalLanguage,
    })
  );
  const stage3 = validatePrompt03Output(raw3);

  // --------------------------------------------------------------------------
  // Stage 4: Prompt 04 — AI Validation
  // --------------------------------------------------------------------------
  const raw4 = await options.transport.complete(
    PROMPT_04_SYSTEM,
    buildPrompt04User({
      extracted: stage1,
      dateTime: stage2,
      category: stage3.category,
      userTimezone: timezone,
    })
  );
  const stage4 = validatePrompt04Output(raw4);

  // --------------------------------------------------------------------------
  // Independent Application-Side Deterministic Validation (Never trust AI alone)
  // --------------------------------------------------------------------------
  const appCheck = validateReminderDateTime({
    date: stage2.date,
    time: stage2.time,
    timezone: stage2.timezone,
    ambiguousDate: stage2.needsClarification && stage2.date === null,
    ambiguousTime: stage2.needsClarification && stage2.time === null,
    referenceDate: options.referenceDate,
  });

  const mergedMissing = Array.from(
    new Set([...stage2.missingFields, ...stage4.missingFields, ...appCheck.missingFields])
  );

  let finalStatus: AiReminderContract['status'] = 'pending_confirmation';
  if (appCheck.status === 'INVALID' || stage4.validationStatus === 'INVALID') {
    finalStatus = 'invalid';
  } else if (
    appCheck.status === 'NEEDS_CLARIFICATION' ||
    stage4.validationStatus === 'NEEDS_CLARIFICATION' ||
    stage2.needsClarification
  ) {
    finalStatus = 'needs_clarification';
  }

  const clarificationQuestion =
    appCheck.clarificationQuestion ??
    stage2.clarificationQuestion ??
    stage4.clarificationQuestion ??
    null;

  return {
    trace: { stage1, stage2, stage3, stage4 },
    contract: {
      id: `rem-${Date.now()}`,
      intent: 'create_reminder',
      title: stage1.title,
      description: stage1.description,
      language: stage1.originalLanguage,
      date: appCheck.date,
      time: appCheck.time,
      timezone: appCheck.timezone,
      category: stage3.category,
      recurrence: stage1.recurrenceExpression,
      status: finalStatus,
      needsClarification: finalStatus === 'needs_clarification',
      missingFields: mergedMissing,
      clarificationQuestion,
    },
  };
}
