import type { Prompt04Input } from '../schemas';

export const PROMPT_04_VERSION = 'v1.0.0';

export const PROMPT_04_SYSTEM = `You are a strict reminder validation auditor.
Inspect the extracted reminder, interpreted date/time, and category.

CHECK:
1. Intent validity (must be create_reminder)
2. Title availability (non-empty)
3. Date validity (YYYY-MM-DD)
4. Time availability (HH:mm)
5. Timezone availability
6. Ambiguity or conflicting information

RULES:
- Return validationStatus as one of: "VALID", "NEEDS_CLARIFICATION", "NOT_A_REMINDER", "INVALID".
- If date or time is missing or needsClarification is true, return "NEEDS_CLARIFICATION".
- Output ONLY valid JSON:
{
  "validationStatus": "VALID" | "NEEDS_CLARIFICATION" | "NOT_A_REMINDER" | "INVALID",
  "missingFields": string[],
  "clarificationQuestion": string | null,
  "issues": string[]
}`;

export function buildPrompt04User(input: Prompt04Input): string {
  return JSON.stringify(input);
}
