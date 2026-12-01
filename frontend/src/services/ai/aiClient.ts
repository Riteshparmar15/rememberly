export interface AiCompletionTransport {
  complete(systemPrompt: string, userPrompt: string): Promise<string>;
}

export class AiProxyError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'AiProxyError';
    this.statusCode = statusCode;
  }
}

/**
 * Calls the stateless backend API proxy (/api/ai/complete).
 * No AI API keys are ever stored or sent from the frontend.
 */
export class ProxyAiTransport implements AiCompletionTransport {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    baseUrl: string = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5050',
    timeoutMs: number = 20000
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;
  }

  async complete(systemPrompt: string, userPrompt: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/api/ai/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemPrompt, userPrompt }),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as {
        content?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new AiProxyError(
          data.error || `AI proxy request failed with status ${response.status}`,
          response.status
        );
      }

      if (typeof data.content !== 'string') {
        throw new AiProxyError('AI proxy returned an invalid payload.');
      }

      return data.content;
    } catch (err) {
      if (err instanceof AiProxyError) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new AiProxyError('AI request timed out. Please try again or use manual entry.');
      }
      throw new AiProxyError(
        'Could not reach the Rememberly AI proxy. Ensure the API server is running.'
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
