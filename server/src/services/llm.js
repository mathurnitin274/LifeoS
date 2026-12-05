import { env } from '../config/env.js';

/**
 * Optional LLM layer. When no key is configured the assistant still answers —
 * the rules engine in ../modules/assistant/engine.js handles everything.
 */
export async function askLLM(messages) {
  if (!env.ai.key) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(`${env.ai.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.ai.key}`,
      },
      body: JSON.stringify({
        model: env.ai.model,
        temperature: 0.4,
        max_tokens: 500,
        messages,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      console.warn('[ai] provider responded', res.status);
      return null;
    }

    const data = await res.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch (err) {
    console.warn('[ai] request failed, using rules engine:', err.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const aiConfigured = () => Boolean(env.ai.key);
