import {
  buildAssistantSystemPrompt,
  jsonResponse,
  readEdgeStore,
  type PagesContext,
} from '../../src/shared/cfBackend.ts';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface InteractionContentBlock {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentBlock[];
}

interface InteractionApiResponse {
  output_text?: string;
  steps?: InteractionStep[];
  outputs?: InteractionContentBlock[];
  error?: { message?: string; status?: string };
}

function extractInteractionReply(data: InteractionApiResponse): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  if (Array.isArray(data.steps)) {
    const trailingModelTexts: string[] = [];
    for (let i = data.steps.length - 1; i >= 0; i--) {
      const step = data.steps[i];
      if (step?.type !== 'model_output') {
        if (trailingModelTexts.length > 0) break;
        continue;
      }
      if (Array.isArray(step.content)) {
        const text = step.content
          .filter((block) => block?.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text as string)
          .join('');
        if (text) trailingModelTexts.unshift(text);
      }
    }
    const joined = trailingModelTexts.join('').trim();
    if (joined) return joined;
  }

  if (Array.isArray(data.outputs)) {
    const text = data.outputs
      .filter((out) => out?.type === 'text' && typeof out.text === 'string')
      .map((out) => out.text as string)
      .join('')
      .trim();
    if (text) return text;
  }

  return '';
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const apiKey = context.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return jsonResponse(
      {
        error: 'API key is not configured. Please set GEMINI_API_KEY in Cloudflare Pages environment variables.',
        code: 'KEY_MISSING',
      },
      503
    );
  }

  let body: { messages?: unknown; lang?: unknown } | null = null;
  try {
    body = (await context.request.json()) as { messages?: unknown; lang?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  const lang: 'tr' | 'en' = body?.lang === 'en' ? 'en' : 'tr';

  const cleanHistory: ChatTurn[] = [];
  for (const m of rawMessages.slice(-14)) {
    const msg = m as { role?: unknown; text?: unknown };
    const role: 'user' | 'assistant' = msg?.role === 'assistant' ? 'assistant' : 'user';
    const text = typeof msg?.text === 'string' ? msg.text.trim().slice(0, 1800) : '';
    if (text) {
      cleanHistory.push({ role, text });
    }
  }

  if (cleanHistory.length === 0 || cleanHistory[cleanHistory.length - 1].role !== 'user') {
    return jsonResponse({ error: 'A user message is required.' }, 400);
  }

  const store = await readEdgeStore(context.env);
  const systemInstruction = buildAssistantSystemPrompt(store, lang);

  const formattedInput = cleanHistory.map((m) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.text }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.text }] }
  );

  const model =
    (typeof context.env.GEMINI_MODEL === 'string' && context.env.GEMINI_MODEL.trim()) ||
    'gemini-helium';

  try {
    const upstreamRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
          'User-Agent': 'aistudio-build',
        },
        body: JSON.stringify({
          model,
          input: formattedInput,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          store: false,
        }),
      }
    );

    if (!upstreamRes.ok) {
      if (upstreamRes.status === 401 || upstreamRes.status === 403) {
        return jsonResponse(
          {
            error: 'Gemini API authentication failed. Please check GEMINI_API_KEY in Cloudflare Pages environment variables.',
            code: 'AUTH_ERROR',
          },
          upstreamRes.status
        );
      }
      if (upstreamRes.status === 429) {
        return jsonResponse(
          {
            error: 'Assistant quota temporarily reached. Please try again shortly.',
            code: 'RATE_LIMIT',
          },
          429
        );
      }
      return jsonResponse(
        {
          error: 'Assistant service could not respond right now. Please try again.',
          code: 'UPSTREAM_ERROR',
        },
        502
      );
    }

    const data = (await upstreamRes.json()) as InteractionApiResponse;
    const reply = extractInteractionReply(data);
    if (!reply) {
      return jsonResponse({ error: 'Empty response from assistant model.' }, 502);
    }

    return jsonResponse({ reply }, 200);
  } catch {
    return jsonResponse(
      {
        error: 'Assistant service could not respond right now. Please try again.',
        code: 'UPSTREAM_ERROR',
      },
      502
    );
  }
}
