import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Terminal, X } from 'lucide-react';
import {
  COPY,
  type CosmicThemeMode,
  type Language,
  type ProjectItem,
} from '../data/content';
import { ALL_ACHIEVEMENTS, type AchievementState } from '../utils/achievements';

interface LogLine {
  id: number;
  kind: 'cmd' | 'out' | 'ok' | 'err';
  text: string;
}

interface BurxkTerminalProps {
  open: boolean;
  lang: Language;
  projects: ProjectItem[];
  achievements: AchievementState;
  onClose: () => void;
  onCommandExecuted: () => void;
  onOpenProject: (project: ProjectItem) => void;
  onSetTheme: (theme: CosmicThemeMode) => void;
  onSetLang: (lang: Language) => void;
  onTriggerWarp: () => void;
  onTriggerScan: () => void;
  onToggleAmbient: (enable?: boolean) => void;
  onToggleZen: () => void;
  onToggleHud: () => void;
  onOpenGame: () => void;
  onOpenAdmin: () => void;
  onAskAssistant: (prompt: string) => void;
  onOpenVault: (tab?: 'capsules' | 'inventory' | 'market' | 'trade') => void;
  onOpenArena: () => void;
  onOpenProfile: () => void;
  onTerminalScanShard: () => boolean;
  bxc: number;
  shardsFoundCount: number;
}

export function BurxkTerminal({
  open,
  lang,
  projects,
  achievements,
  onClose,
  onCommandExecuted,
  onOpenProject,
  onSetTheme,
  onSetLang,
  onTriggerWarp,
  onTriggerScan,
  onToggleAmbient,
  onToggleZen,
  onToggleHud,
  onOpenGame,
  onOpenAdmin,
  onAskAssistant,
  onOpenVault,
  onOpenArena,
  onOpenProfile,
  onTerminalScanShard,
  bxc,
  shardsFoundCount,
}: BurxkTerminalProps) {
  const t = COPY[lang].terminal;
  const [input, setInput] = useState('');
  const [lines, setLines] = useState<LogLine[]>([
    { id: 1, kind: 'ok', text: t.welcome },
  ]);
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [matrixOn, setMatrixOn] = useState(false);
  const idRef = useRef(2);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines]);

  const append = (kind: LogLine['kind'], text: string) => {
    setLines((prev) => [...prev.slice(-120), { id: idRef.current++, kind, text }]);
  };

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    append('cmd', `burxk@hub:~$ ${trimmed}`);
    setHistory((prev) => [trimmed, ...prev.slice(0, 24)]);
    setHistIdx(-1);
    onCommandExecuted();

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');

    switch (cmd) {
      case 'help':
        append(
          'out',
          [
            'projects              — List all BURXK releases',
            'open <name>           — Inspect a project modal',
            'theme deep-space      — Switch to default theme (others: type "market")',
            'lang <tr|en>          — Switch interface language',
            'warp                  — Trigger lightspeed jump',
            'scan                  — Run cosmic radar & hidden shard scan',
            'market / crate / vault— Open Cosmic Capsule & Market',
            'trade / takas         — Open BURXK Trade Center',
            'arena / pvp           — Enter BURXK Arena 3D Multiplayer',
            'profile               — Open BURXK Account & Profile',
            'shards                — Show Data Shard discovery progress',
            'sound <on|off>        — Toggle ambient space audio',
            'hud                   — Toggle FPS telemetry HUD',
            'zen                   — Toggle Zen Space Mode',
            'game                  — Launch Asteroid Hunter arcade',
            'achievements          — Show unlocked explorer badges',
            'ask <question>        — Ask Burxk Assistant',
            'matrix                — Toggle holographic matrix tint',
            'whoami                — Studio identity summary',
            'admin                 — Open admin access dialog',
            'clear                 — Clear terminal buffer',
          ].join('\n')
        );
        break;
      case 'projects':
      case 'ls':
        append(
          'out',
          projects
            .map((p) => `• ${p.title} [${p.version}] — ${p.categoryLabel[lang]}`)
            .join('\n')
        );
        break;
      case 'open': {
        if (!arg) {
          append('err', 'Usage: open <project name>');
          break;
        }
        const q = arg.toLowerCase();
        const found = projects.find(
          (p) => p.title.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)
        );
        if (!found) {
          append('err', `Project not found: "${arg}"`);
          break;
        }
        append('ok', `Opening ${found.title}...`);
        onClose();
        onOpenProject(found);
        break;
      }
      case 'theme': {
        const mode = arg.toLowerCase();
        if (mode === 'deep-space' || mode === 'default') {
          onSetTheme('deep-space');
          append('ok', 'Atmosphere switched to default: deep-space');
        } else {
          append(
            'out',
            lang === 'tr'
              ? 'Özel temalar Pazaryeri üzerinden satın alınıp kuşanılır. Açmak için "market" yazın.'
              : 'Special themes are owned and equipped via the Marketplace. Type "market" to open it.'
          );
        }
        break;
      }
      case 'lang': {
        const next = arg.toLowerCase();
        if (next === 'tr' || next === 'en') {
          onSetLang(next);
          append('ok', `Language set to: ${next.toUpperCase()}`);
        } else {
          append('err', 'Usage: lang <tr|en>');
        }
        break;
      }
      case 'warp':
        onTriggerWarp();
        append('ok', 'Hyperdrive engaged.');
        break;
      case 'scan': {
        onTriggerScan();
        const foundNew = onTerminalScanShard();
        append(
          'ok',
          foundNew
            ? 'Cosmic radar sweep complete — HIDDEN DATA SHARD DETECTED (+75 BXC & +1 Discovery Capsule)!'
            : 'Cosmic radar sweep initiated.'
        );
        break;
      }
      case 'market':
        append('ok', 'Opening Cosmic Market...');
        onClose();
        onOpenVault('market');
        break;
      case 'crate':
      case 'capsule':
      case 'kapsul':
      case 'vault':
        append('ok', 'Opening Cosmic Capsule Vault...');
        onClose();
        onOpenVault('capsules');
        break;
      case 'trade':
      case 'takas':
        append('ok', 'Opening BURXK Trade Center...');
        onClose();
        onOpenVault('trade');
        break;
      case 'arena':
      case 'pvp':
        append('ok', 'Launching BURXK Arena 3D Multiplayer...');
        onClose();
        onOpenArena();
        break;
      case 'profile':
        append('ok', 'Opening BURXK Account & Profile...');
        onClose();
        onOpenProfile();
        break;
      case 'shards':
        append('out', `Balance: ◈ ${bxc} BXC | Data Shards found: ${shardsFoundCount}/7`);
        break;
      case 'sound':
        if (arg.toLowerCase() === 'on') {
          onToggleAmbient(true);
          append('ok', 'Ambient audio enabled.');
        } else if (arg.toLowerCase() === 'off') {
          onToggleAmbient(false);
          append('ok', 'Ambient audio muted.');
        } else {
          onToggleAmbient();
          append('ok', 'Ambient audio toggled.');
        }
        break;
      case 'hud':
        onToggleHud();
        append('ok', 'Telemetry HUD toggled.');
        break;
      case 'zen':
        onClose();
        onToggleZen();
        break;
      case 'game':
        append('ok', 'Launching Asteroid Hunter...');
        onClose();
        onOpenGame();
        break;
      case 'achievements':
        append(
          'out',
          `Unlocked: ${achievements.unlocked.length}/${ALL_ACHIEVEMENTS.length}\n` +
            ALL_ACHIEVEMENTS.map(
              (id) =>
                `${achievements.unlocked.includes(id) ? '[x]' : '[ ]'} ${COPY[lang].achievements.items[id].title}`
            ).join('\n')
        );
        break;
      case 'ask':
        if (!arg) {
          append('err', 'Usage: ask <your question>');
          break;
        }
        onClose();
        onAskAssistant(arg);
        break;
      case 'matrix':
        setMatrixOn((v) => !v);
        append('ok', matrixOn ? 'Matrix overlay disabled.' : 'Matrix mode enabled.');
        break;
      case 'whoami':
        append(
          'out',
          'BURXK Studio — Independent Games, Ultra-lightweight Windows Tools & AI Solutions.\nInstagram: @burxkstudio · GitHub: burxkstudio-source'
        );
        break;
      case 'admin':
        append('ok', 'Opening admin dialog...');
        onClose();
        onOpenAdmin();
        break;
      case 'clear':
        setLines([{ id: idRef.current++, kind: 'ok', text: t.welcome }]);
        break;
      default:
        append('err', `Unknown command: "${cmd}". Type "help" for a list.`);
        break;
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = input;
    setInput('');
    runCommand(val);
  };

  if (!open) return null;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-[84] flex items-center justify-center bg-black/68 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-modal-enter flex h-[440px] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-2xl transition-colors ${
          matrixOn
            ? 'border-emerald-400/45 bg-[#020b06]/95'
            : 'border-white/15 bg-[#070a12]/95'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5">
          <div className="flex items-center gap-2 font-mono text-xs text-slate-200">
            <Terminal
              className={`h-4 w-4 ${matrixOn ? 'text-emerald-400' : 'text-[var(--accent-c)]'}`}
              aria-hidden="true"
            />
            <span>{t.title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap"
        >
          {lines.map((line) => (
            <div
              key={line.id}
              className={
                line.kind === 'cmd'
                  ? matrixOn
                    ? 'mt-2 text-emerald-300'
                    : 'mt-2 text-cyan-300'
                  : line.kind === 'err'
                  ? 'mt-0.5 text-rose-300'
                  : line.kind === 'ok'
                  ? matrixOn
                    ? 'mt-0.5 text-emerald-200'
                    : 'mt-0.5 text-emerald-300/90'
                  : 'mt-0.5 text-slate-300'
              }
            >
              {line.text}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-white/[0.08] bg-black/30 px-4 py-2.5"
        >
          <span
            className={`font-mono text-xs font-semibold ${
              matrixOn ? 'text-emerald-400' : 'text-[var(--accent-c)]'
            }`}
          >
            &gt;
          </span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' && history.length) {
                e.preventDefault();
                const next = Math.min(histIdx + 1, history.length - 1);
                setHistIdx(next);
                setInput(history[next]);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (histIdx <= 0) {
                  setHistIdx(-1);
                  setInput('');
                } else {
                  const next = histIdx - 1;
                  setHistIdx(next);
                  setInput(history[next]);
                }
              }
            }}
            placeholder={t.placeholder}
            className="w-full bg-transparent font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
            autoComplete="off"
            spellCheck={false}
          />
        </form>
        <div className="border-t border-white/[0.05] px-4 py-1.5 font-mono text-[10px] text-slate-500">
          {t.hint}
        </div>
      </div>
    </div>
  );
}
