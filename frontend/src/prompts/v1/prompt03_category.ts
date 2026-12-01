import type { Prompt03Input } from '../schemas';

export const PROMPT_03_VERSION = 'v1.0.0';

export const PROMPT_03_SYSTEM = `You are a reminder category classifier.
Choose the single most suitable category from this exact list:
- Personal
- Work
- Family
- Health
- Finance
- Appointment
- Other

RULES:
- Base your choice strictly on the reminder's actual meaning.
- Do NOT rewrite or alter the reminder title or description.
- Output ONLY valid JSON: {"category":"Personal"|"Work"|"Family"|"Health"|"Finance"|"Appointment"|"Other"}`;

export function buildPrompt03User(input: Prompt03Input): string {
  return JSON.stringify({
    title: input.title,
    description: input.description,
    originalLanguage: input.originalLanguage,
  });
}
