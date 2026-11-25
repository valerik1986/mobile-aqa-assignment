import {
  FAILURE_SYSTEM_PROMPT,
  type FailureInput,
  classify,
  mergeModelNote,
  redact,
  suggestLocators,
  summarizeLocally,
} from './analysis';

const LOG_LIMIT = 8000;
const SOURCE_LIMIT = 6000;

export async function summarizeFailure(input: FailureInput): Promise<string> {
  const local = summarizeLocally(input);
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) return local;

  const failureClass = classify(input);
  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  const user = [
    `Local summary:\n${local}`,
    `Error:\n${redact(input.errorMessage).slice(0, 2000)}`,
    `Logcat excerpt:\n${redact(input.logcat).slice(-LOG_LIMIT)}`,
    `Hierarchy text sample:\n${redact(input.pageSource).slice(0, SOURCE_LIMIT)}`,
    `Locator candidates:\n${JSON.stringify(suggestLocators(input.pageSource).slice(0, 8))}`,
  ].join('\n\n');

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: FAILURE_SYSTEM_PROMPT },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      return `${local}\n\nModel note failed: HTTP ${response.status}`;
    }
    const body = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const note = body.choices?.[0]?.message?.content?.trim();
    if (!note) return `${local}\n\nModel note was empty.`;
    return mergeModelNote(local, note, failureClass);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'request failed';
    return `${local}\n\nModel note failed: ${message}`;
  }
}
