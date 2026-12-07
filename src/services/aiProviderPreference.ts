/**
 * Client-side status & preference helper for Gemini API running securely on the backend.
 * Never stores or handles any API keys in the browser.
 */

import { parseApiJsonResponse, getFriendlyFetchError } from '../utils/apiResponse';

export type AiProviderPreference = 'gemini';

export interface AiProviderStatus {
  geminiConfigured: boolean;
  geminiModel: string;
  defaultProvider: 'gemini' | 'none';
  keySource?: 'GEMINI_API_KEY' | 'API_KEY' | null;
}

export interface GeminiConnectionTestResult {
  ok: boolean;
  provider?: 'gemini';
  model?: string;
  keySource?: string | null;
  message: string;
}

export type OpenAIConnectionTestResult = GeminiConnectionTestResult;

const STORAGE_KEY = 'sbc_ai_provider_pref';
const CHANGE_EVENT = 'sbc-ai-provider-changed';

export function getSavedAiProvider(): AiProviderPreference {
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== 'gemini') {
        window.localStorage.setItem(STORAGE_KEY, 'gemini');
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return 'gemini';
}

export function setSavedAiProvider(_provider: AiProviderPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, 'gemini');
  } catch {
    // Ignore storage access errors
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: 'gemini' }));
}

export function subscribeAiProviderChange(callback: (provider: AiProviderPreference) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => {
    callback('gemini');
  };
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

let cachedStatus: AiProviderStatus | null = null;

export async function fetchAiProviderStatus(forceRefresh = false): Promise<AiProviderStatus> {
  if (cachedStatus && !forceRefresh) {
    return cachedStatus;
  }
  try {
    const res = await fetch('/api/ai-provider-status');
    if (res.ok) {
      const data = await res.json();
      cachedStatus = {
        geminiConfigured: Boolean(data?.geminiConfigured),
        geminiModel: typeof data?.geminiModel === 'string' ? data.geminiModel : 'gemini-4-hydrogen',
        defaultProvider: data?.geminiConfigured ? 'gemini' : 'none',
        keySource:
          data?.keySource === 'GEMINI_API_KEY' || data?.keySource === 'API_KEY'
            ? data.keySource
            : null,
      };
      return cachedStatus;
    }
  } catch {
    // Return safe defaults on network failure
  }
  return {
    geminiConfigured: false,
    geminiModel: 'gemini-4-hydrogen',
    defaultProvider: 'none',
    keySource: null,
  };
}

export async function testGeminiConnection(
  language: 'ar' | 'en' = 'ar'
): Promise<GeminiConnectionTestResult> {
  try {
    const res = await fetch('/api/test-gemini-connection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language }),
    });
    const parsed = await parseApiJsonResponse<{
      success: boolean;
      provider?: 'gemini';
      model?: string;
      keySource?: string | null;
      messageAr?: string;
      messageEn?: string;
      error?: string;
    }>(res, language);

    if (parsed.ok && parsed.data?.success) {
      await fetchAiProviderStatus(true);
      const model = parsed.data.model || 'gemini-4-hydrogen';
      return {
        ok: true,
        provider: 'gemini',
        model,
        keySource: parsed.data.keySource || null,
        message:
          language === 'ar'
            ? parsed.data.messageAr || `تم التحقق بنجاح: محرك Gemini متصل ويعمل (${model})`
            : parsed.data.messageEn || `Verified: Gemini vision engine connected (${model})`,
      };
    }

    return {
      ok: false,
      message:
        parsed.error ||
        (language === 'ar'
          ? 'تعذّر التحقق من الاتصال بمحرك Gemini.'
          : 'Failed to verify Gemini API connection.'),
    };
  } catch (err: any) {
    return {
      ok: false,
      message: getFriendlyFetchError(err, language),
    };
  }
}

export const testOpenAIConnection = testGeminiConnection;
