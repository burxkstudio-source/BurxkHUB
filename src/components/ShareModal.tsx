import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Link2, QrCode, X } from 'lucide-react';
import { COPY, SOCIAL_LINKS, type Language } from '../data/content';

interface ShareModalProps {
  open: boolean;
  lang: Language;
  title: string;
  url: string;
  onClose: () => void;
  onCopied: (message: string) => void;
}

export function ShareModal({
  open,
  lang,
  title,
  url,
  onClose,
  onCopied,
}: ShareModalProps) {
  const t = COPY[lang].share;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedKey, setCopiedKey] = useState<'url' | 'handle' | null>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    QRCode.toCanvas(
      canvasRef.current,
      url,
      {
        width: 192,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#f8fafc',
        },
      },
      () => {
        // Rendered silently on canvas
      }
    );
  }, [open, url]);

  if (!open) return null;

  const copyText = async (text: string, key: 'url' | 'handle', toastMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopiedKey(key);
    onCopied(toastMsg);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-[88] flex items-center justify-center bg-black/72 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-enter w-full max-w-sm overflow-hidden rounded-2xl border border-white/14 bg-[#0a0d16]/95 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[var(--accent-c)]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-white">{t.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col items-center px-6 py-6 text-center">
          <p className="font-display text-sm font-semibold text-white">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{t.subtitle}</p>

          <div className="mt-5 rounded-2xl border border-white/20 bg-white p-2.5 shadow-[0_0_28px_rgba(var(--accent-a-rgb),0.25)]">
            <canvas ref={canvasRef} className="block rounded-lg" />
          </div>
          <p className="mt-2.5 font-mono text-[10.5px] text-slate-500">{t.qrHint}</p>

          <div className="mt-5 flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={() => copyText(url, 'url', t.copiedLink)}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] px-4 text-xs font-semibold text-white transition hover:brightness-110 cursor-pointer"
            >
              {copiedKey === 'url' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t.copyDirectLink}</span>
            </button>

            <button
              type="button"
              onClick={() => copyText(SOCIAL_LINKS.instagramHandle, 'handle', t.copiedHandle)}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09] hover:text-white cursor-pointer"
            >
              {copiedKey === 'handle' ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              )}
              <span>{t.copyHandle}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
