import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Bot,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  COPY,
  SOCIAL_LINKS,
  type AssistantConfig,
  type Language,
} from '../data/content';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
}

interface BurxkAssistantProps {
  lang: Language;
  config: AssistantConfig;
  open: boolean;
  onOpenChange: (next: boolean) => void;
  pendingPrompt?: string | null;
  onPromptConsumed?: () => void;
  onFirstChat?: () => void;
}

export function BurxkAssistant({
  lang,
  config,
  open,
  onOpenChange,
  pendingPrompt,
  onPromptConsumed,
  onFirstChat,
}: BurxkAssistantProps) {
  const t = COPY[lang].assistant;
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: config.greeting[lang],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Keep welcome message synced with language / admin edits if chat hasn't started
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [
          {
            id: 'welcome',
            role: 'assistant',
            text: config.greeting[lang],
          },
        ];
      }
      return prev;
    });
  }, [lang, config.greeting]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const timer = window.setTimeout(() => inputRef.current?.focus(), 140);
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onOpenChange(false);
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener('keydown', onKeyDown);
      };
    }
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [open, messages, loading]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
    };

    const nextHistory = [...messages.filter((m) => !m.error), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setLoading(true);
    onFirstChat?.();

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          messages: nextHistory
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: data.error || t.errorGeneric,
            error: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply!,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: t.errorGeneric,
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && pendingPrompt && pendingPrompt.trim()) {
      const q = pendingPrompt;
      onPromptConsumed?.();
      void sendMessage(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingPrompt]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleClear = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: config.greeting[lang],
      },
    ]);
  };

  return (
    <>
      {/* Drawer Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end sm:p-4 animate-backdrop-fade"
          role="dialog"
          aria-modal="true"
          aria-label={config.name}
        >
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label={t.close}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm cursor-default"
          />

          <aside className="relative z-10 flex h-full w-full max-w-md flex-col overflow-hidden sm:rounded-2xl border border-white/14 bg-[#080b14]/94 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl animate-drawer-in">
            {/* Top gradient accent hairline */}
            <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400" />

            {/* Header */}
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/80 to-blue-600/80 shadow-[0_0_24px_rgba(124,58,237,0.45)]">
                  <span
                    className="absolute inset-0 rounded-xl border border-violet-300/40 animate-pulse-ring"
                    aria-hidden="true"
                  />
                  <Bot className="h-5 w-5 text-white" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-semibold text-white">
                    {config.name}
                  </h2>
                  <p className="font-mono text-[11px] text-cyan-300/90">
                    {t.onlineLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={SOCIAL_LINKS.burakai}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t.openBurakAI}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 font-mono text-[10.5px] text-slate-300 transition-colors hover:border-cyan-400/40 hover:text-white whitespace-nowrap"
                >
                  <span>BurakAI</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={handleClear}
                  title={t.clear}
                  aria-label={t.clear}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label={t.close}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-violet-600/90 to-blue-600/90 text-white shadow-[0_8px_24px_rgba(124,58,237,0.28)]'
                        : msg.error
                        ? 'border border-rose-500/35 bg-rose-500/10 text-rose-200'
                        : 'border border-white/[0.08] bg-white/[0.04] text-slate-200'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-3 text-xs text-slate-300">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-typing-dot"
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-typing-dot"
                        style={{ animationDelay: '160ms' }}
                      />
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-typing-dot"
                        style={{ animationDelay: '320ms' }}
                      />
                    </span>
                    <span>{t.thinking}</span>
                  </div>
                </div>
              )}

              {/* Quick suggestions when chat is fresh */}
              {messages.length <= 1 && !loading && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {t.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendMessage(suggestion)}
                      className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs text-slate-300 transition-all hover:border-violet-400/45 hover:bg-violet-500/12 hover:text-white cursor-pointer"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="shrink-0 border-t border-white/[0.08] bg-[#060911]/95 p-4"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.placeholder}
                  disabled={loading}
                  maxLength={1500}
                  className="h-11 flex-1 rounded-xl border border-white/12 bg-white/[0.04] px-4 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-violet-400/60 focus:bg-white/[0.06] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label={t.send}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-[0_0_20px_rgba(124,58,237,0.35)] transition-all hover:from-violet-500 hover:to-blue-500 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* 11. Floating Assistant Trigger with Breathing Aura Rings & Hover Equalizer Bars */}
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        aria-label={t.openButton}
        className="keep-light group fixed right-5 bottom-[4.25rem] z-40 inline-flex h-11 items-center gap-2.5 rounded-full border border-white/25 px-4 text-xs font-semibold text-white backdrop-blur-xl transition-all duration-200 hover:scale-[1.04] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        style={{
          background:
            'linear-gradient(120deg, var(--accent-a) 0%, var(--accent-b) 100%)',
          boxShadow: '0 12px 36px rgba(var(--accent-a-rgb), 0.45)',
        }}
      >
        {/* Soft breathing aura rings */}
        <span
          className="pointer-events-none absolute inset-0 rounded-full border border-white/35 animate-pulse-ring"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute -inset-1 rounded-full border border-white/20 animate-pulse-ring-delayed"
          aria-hidden="true"
        />

        <span className="relative flex h-5 w-5 items-center justify-center">
          <Bot className="relative h-4 w-4 transition-transform duration-200 group-hover:scale-90" aria-hidden="true" />
        </span>

        <span className="relative whitespace-nowrap">{config.name || t.openButton}</span>

        {/* Mini sound-wave equalizer bars appearing smoothly on hover */}
        <span
          className="relative flex h-3.5 items-end gap-[2px] w-0 opacity-0 overflow-hidden transition-all duration-200 group-hover:w-4 group-hover:opacity-100"
          aria-hidden="true"
        >
          <span
            className="w-[2.5px] h-full rounded-full bg-white animate-eq-bar"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="w-[2.5px] h-full rounded-full bg-white animate-eq-bar"
            style={{ animationDelay: '180ms' }}
          />
          <span
            className="w-[2.5px] h-full rounded-full bg-white animate-eq-bar"
            style={{ animationDelay: '340ms' }}
          />
        </span>
      </button>
    </>
  );
}
