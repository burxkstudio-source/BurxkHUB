import { Check } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 animate-toast-in"
    >
      <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-[#0b1218]/92 px-4 py-2.5 text-xs font-medium text-emerald-100 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="whitespace-nowrap">{message}</span>
      </div>
    </div>
  );
}
