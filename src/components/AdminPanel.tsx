import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bot,
  Check,
  Database,
  Download,
  FolderPlus,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Code2,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  IMAGE_PRESETS,
  type AssistantConfig,
  type ChangelogEntry,
  type Language,
  type ProjectCategory,
  type ProjectItem,
  type RoadmapStatus,
  type SiteOverrides,
  type StorePayload,
} from '../data/content';

type AdminTab = 'overview' | 'projects' | 'changelog' | 'roadmap' | 'users' | 'studio' | 'backup';

interface AdminUserRow {
  id: string;
  username: string;
  verified: boolean;
  isDeveloper: boolean;
  bxc: number;
  createdAt: string;
  lastLoginAt: string | null;
}

interface AdminPanelProps {
  open: boolean;
  lang: Language;
  store: StorePayload;
  onClose: () => void;
  onStoreUpdate: (next: StorePayload) => void;
  onNotify: (msg: string) => void;
}

interface ProjectDraft {
  id?: string;
  title: string;
  category: Exclude<ProjectCategory, 'all'>;
  version: string;
  tagsTr: string;
  tagsEn: string;
  shortTr: string;
  shortEn: string;
  highlightTr: string;
  highlightEn: string;
  image: string;
  primaryUrl: string;
  primaryCtaTr: string;
  primaryCtaEn: string;
  statusTr: string;
  statusEn: string;
  notesTr: string;
  notesEn: string;
  featuresTr: string;
  featuresEn: string;
  accentColor: string;
}

const EMPTY_DRAFT: ProjectDraft = {
  title: '',
  category: 'desktop',
  version: 'v1.0',
  tagsTr: 'v1.0, Windows',
  tagsEn: 'v1.0, Windows',
  shortTr: '',
  shortEn: '',
  highlightTr: '',
  highlightEn: '',
  image: IMAGE_PRESETS[0].url,
  primaryUrl: 'https://',
  primaryCtaTr: 'İncele',
  primaryCtaEn: 'Open',
  statusTr: 'v1.0 aktif olarak yayında.',
  statusEn: 'v1.0 is currently live.',
  notesTr: '',
  notesEn: '',
  featuresTr: '',
  featuresEn: '',
  accentColor: '#7c3aed',
};

function projectToDraft(p: ProjectItem): ProjectDraft {
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    version: p.version,
    tagsTr: p.tags.tr.join(', '),
    tagsEn: p.tags.en.join(', '),
    shortTr: p.shortDescription.tr,
    shortEn: p.shortDescription.en,
    highlightTr: p.highlightMetric?.tr ?? '',
    highlightEn: p.highlightMetric?.en ?? '',
    image: p.image,
    primaryUrl: p.primaryUrl,
    primaryCtaTr: p.primaryCta.tr,
    primaryCtaEn: p.primaryCta.en,
    statusTr: p.versionStatus.tr,
    statusEn: p.versionStatus.en,
    notesTr: p.notes.tr.join('\n'),
    notesEn: p.notes.en.join('\n'),
    featuresTr: p.features?.tr.join('\n') ?? '',
    featuresEn: p.features?.en.join('\n') ?? '',
    accentColor: p.accentColor,
  };
}

function splitCsv(val: string): string[] {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitLines(val: string): string[] {
  return val
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AdminPanel({
  open,
  lang,
  store,
  onClose,
  onStoreUpdate,
  onNotify,
}: AdminPanelProps) {
  const [token, setToken] = useState<string | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envOverride, setEnvOverride] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [busy, setBusy] = useState(false);

  // Project editor state
  const [editingDraft, setEditingDraft] = useState<ProjectDraft | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Changelog form state
  const [logVersion, setLogVersion] = useState('v1.1');
  const [logProject, setLogProject] = useState('');
  const [logUrl, setLogUrl] = useState('https://');
  const [logTagTr, setLogTagTr] = useState('Güncelleme');
  const [logColor, setLogColor] = useState<'violet' | 'blue' | 'emerald'>('violet');
  const [logDescTr, setLogDescTr] = useState('');
  const [logDescEn, setLogDescEn] = useState('');

  // Roadmap form state
  const [rmTitleTr, setRmTitleTr] = useState('');
  const [rmTitleEn, setRmTitleEn] = useState('');
  const [rmDescTr, setRmDescTr] = useState('');
  const [rmDescEn, setRmDescEn] = useState('');
  const [rmCategory, setRmCategory] = useState<Exclude<ProjectCategory, 'all'>>('desktop');
  const [rmStatus, setRmStatus] = useState<RoadmapStatus>('planned');

  // Studio & Assistant settings state
  const [siteDraft, setSiteDraft] = useState<SiteOverrides>(store.site);
  const [assistantDraft, setAssistantDraft] = useState<AssistantConfig>(store.assistant);
  const [currentPassChange, setCurrentPassChange] = useState('');
  const [newPassChange, setNewPassChange] = useState('');

  // Backup import state
  const [importText, setImportText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // Registered users state
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [bxcInputs, setBxcInputs] = useState<Record<string, string>>({});
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);

  const isTr = lang === 'tr';
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isTrRef = useRef(isTr);
  isTrRef.current = isTr;
  const tokenRef = useRef(token);
  tokenRef.current = token;

  useEffect(() => {
    setSiteDraft(store.site);
    setAssistantDraft(store.assistant);
  }, [store]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setCheckingAuth(true);
    setAuthError(null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);

    const curToken = tokenRef.current;
    fetch('/api/admin/status', {
      headers: curToken ? { Authorization: `Bearer ${curToken}` } : {},
    })
      .then(async (r) => {
        const ct = r.headers.get('content-type') || '';
        if (!ct.includes('application/json')) throw new Error('Invalid status response');
        return (await r.json()) as {
          setupRequired: boolean;
          authenticated: boolean;
          envOverride: boolean;
        };
      })
      .then((data) => {
        if (!active) return;
        setSetupRequired(Boolean(data.setupRequired));
        setEnvOverride(Boolean(data.envOverride));
        if (!data.authenticated && tokenRef.current) {
          setToken(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthError(isTrRef.current ? 'Sunucuya ulaşılamadı.' : 'Could not reach server.');
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!open) return null;

  const authedFetch = async (url: string, options: RequestInit = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (res.status === 401) {
      setToken(null);
      throw new Error(isTr ? 'Oturum sona erdi.' : 'Session expired.');
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || (isTr ? 'İşlem başarısız.' : 'Request failed.'));
    }
    return data;
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (setupRequired) {
      if (passwordInput.length < 6) {
        setAuthError(
          isTr ? 'Şifre en az 6 karakter olmalıdır.' : 'Password must be at least 6 characters.'
        );
        return;
      }
      if (passwordInput !== passwordConfirm) {
        setAuthError(isTr ? 'Şifreler eşleşmiyor.' : 'Passwords do not match.');
        return;
      }
    }

    setAuthLoading(true);
    try {
      const endpoint = setupRequired ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(
          data.error || (isTr ? 'Giriş başarısız. Tekrar deneyin.' : 'Sign in failed.')
        );
        return;
      }
      setToken(data.token);
      setSetupRequired(false);
      setPasswordInput('');
      setPasswordConfirm('');
      onNotify(isTr ? 'Yönetim paneli açıldı.' : 'Admin panel unlocked.');
    } catch {
      setAuthError(isTr ? 'Bağlantı hatası oluştu.' : 'Connection error.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      // ignore
    }
    setToken(null);
    setEditingDraft(null);
    onNotify(isTr ? 'Çıkış yapıldı.' : 'Signed out.');
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingDraft || !editingDraft.title.trim()) return;
    setBusy(true);
    try {
      const existing = editingDraft.id
        ? store.projects.find((p) => p.id === editingDraft.id)
        : undefined;

      const payload = {
        ...existing,
        id: editingDraft.id,
        title: editingDraft.title,
        category: editingDraft.category,
        version: editingDraft.version,
        tags: {
          tr: splitCsv(editingDraft.tagsTr),
          en: splitCsv(editingDraft.tagsEn || editingDraft.tagsTr),
        },
        shortDescription: {
          tr: editingDraft.shortTr,
          en: editingDraft.shortEn || editingDraft.shortTr,
        },
        highlightMetric: editingDraft.highlightTr.trim()
          ? {
              tr: editingDraft.highlightTr,
              en: editingDraft.highlightEn || editingDraft.highlightTr,
            }
          : undefined,
        image: editingDraft.image,
        imageAlt: {
          tr: editingDraft.title,
          en: editingDraft.title,
        },
        primaryUrl: editingDraft.primaryUrl,
        primaryCta: {
          tr: editingDraft.primaryCtaTr || 'İncele',
          en: editingDraft.primaryCtaEn || 'Open',
        },
        versionStatus: {
          tr: editingDraft.statusTr,
          en: editingDraft.statusEn || editingDraft.statusTr,
        },
        notes: {
          tr: splitLines(editingDraft.notesTr),
          en: splitLines(editingDraft.notesEn || editingDraft.notesTr),
        },
        features: editingDraft.featuresTr.trim()
          ? {
              tr: splitLines(editingDraft.featuresTr),
              en: splitLines(editingDraft.featuresEn || editingDraft.featuresTr),
            }
          : undefined,
        accentColor: editingDraft.accentColor,
      };

      const isEdit = Boolean(editingDraft.id);
      const data = (await authedFetch(
        isEdit ? `/api/admin/projects/${editingDraft.id}` : '/api/admin/projects',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        }
      )) as StorePayload;

      onStoreUpdate(data);
      setEditingDraft(null);
      onNotify(isTr ? 'Proje kaydedildi!' : 'Project saved!');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    setBusy(true);
    try {
      const data = (await authedFetch(`/api/admin/projects/${id}`, {
        method: 'DELETE',
      })) as StorePayload;
      onStoreUpdate(data);
      setConfirmDeleteId(null);
      onNotify(isTr ? 'Proje silindi.' : 'Project deleted.');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleMoveProject = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= store.projects.length) return;
    const ids = store.projects.map((p) => p.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setBusy(true);
    try {
      const data = (await authedFetch('/api/admin/projects/reorder', {
        method: 'POST',
        body: JSON.stringify({ ids }),
      })) as StorePayload;
      onStoreUpdate(data);
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddChangelog = async (e: FormEvent) => {
    e.preventDefault();
    if (!logProject.trim() || !logDescTr.trim()) return;
    setBusy(true);
    try {
      const payload: Partial<ChangelogEntry> = {
        version: logVersion,
        project: logProject,
        projectUrl: logUrl,
        statusColor: logColor,
        tag: { tr: logTagTr, en: logTagTr },
        description: { tr: logDescTr, en: logDescEn || logDescTr },
      };
      const data = (await authedFetch('/api/admin/changelog', {
        method: 'POST',
        body: JSON.stringify(payload),
      })) as StorePayload;
      onStoreUpdate(data);
      setLogProject('');
      setLogDescTr('');
      setLogDescEn('');
      onNotify(isTr ? 'Günlük kaydı eklendi!' : 'Changelog entry added!');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteChangelog = async (id: string) => {
    setBusy(true);
    try {
      const data = (await authedFetch(`/api/admin/changelog/${id}`, {
        method: 'DELETE',
      })) as StorePayload;
      onStoreUpdate(data);
      onNotify(isTr ? 'Kayıt silindi.' : 'Entry removed.');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddRoadmap = async (e: FormEvent) => {
    e.preventDefault();
    if (!rmTitleTr.trim() || !rmDescTr.trim()) return;
    setBusy(true);
    try {
      const data = (await authedFetch('/api/admin/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          title: { tr: rmTitleTr, en: rmTitleEn || rmTitleTr },
          description: { tr: rmDescTr, en: rmDescEn || rmDescTr },
          category: rmCategory,
          status: rmStatus,
          votes: 1,
        }),
      })) as StorePayload;
      onStoreUpdate(data);
      setRmTitleTr('');
      setRmTitleEn('');
      setRmDescTr('');
      setRmDescEn('');
      onNotify(isTr ? 'Yol haritası öğesi eklendi!' : 'Roadmap item added!');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateRoadmapStatus = async (id: string, status: RoadmapStatus) => {
    setBusy(true);
    try {
      const data = (await authedFetch(`/api/admin/roadmap/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      })) as StorePayload;
      onStoreUpdate(data);
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRoadmap = async (id: string) => {
    setBusy(true);
    try {
      const data = (await authedFetch(`/api/admin/roadmap/${id}`, {
        method: 'DELETE',
      })) as StorePayload;
      onStoreUpdate(data);
      onNotify(isTr ? 'Yol haritası öğesi silindi.' : 'Roadmap item deleted.');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = (await authedFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ site: siteDraft, assistant: assistantDraft }),
      })) as StorePayload;
      onStoreUpdate(data);
      onNotify(isTr ? 'Stüdyo ve asistan ayarları kaydedildi!' : 'Settings saved!');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authedFetch('/api/admin/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: currentPassChange,
          newPassword: newPassChange,
        }),
      });
      setCurrentPassChange('');
      setNewPassChange('');
      onNotify(isTr ? 'Şifre güncellendi!' : 'Password updated!');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `burxk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(isTr ? 'Yedek indirildi!' : 'Backup exported!');
  };

  const handleImport = async () => {
    if (!importText.trim()) return;
    setBusy(true);
    try {
      const parsed = JSON.parse(importText);
      const data = (await authedFetch('/api/admin/import', {
        method: 'POST',
        body: JSON.stringify(parsed),
      })) as StorePayload;
      onStoreUpdate(data);
      setImportText('');
      onNotify(isTr ? 'Yedek başarıyla yüklendi!' : 'Backup restored!');
    } catch (err) {
      onNotify((err as Error).message || (isTr ? 'Geçersiz JSON.' : 'Invalid JSON.'));
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefaults = async () => {
    setBusy(true);
    try {
      const data = (await authedFetch('/api/admin/reset', {
        method: 'POST',
      })) as StorePayload;
      onStoreUpdate(data);
      setConfirmReset(false);
      onNotify(isTr ? 'Varsayılan içerik geri yüklendi.' : 'Defaults restored.');
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const loadUsers = async () => {
    if (!token) return;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const data = (await authedFetch('/api/admin/users')) as { users?: AdminUserRow[] };
      setUsersList(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      setUsersError((err as Error).message);
    } finally {
      setUsersLoading(false);
    }
  };

  const handleToggleUserBadge = async (
    user: AdminUserRow,
    field: 'verified' | 'isDeveloper'
  ) => {
    setBusy(true);
    try {
      const payload =
        field === 'verified'
          ? { verified: !user.verified }
          : { isDeveloper: !user.isDeveloper };
      const data = (await authedFetch(`/api/admin/users/${encodeURIComponent(user.id)}/badges`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })) as { user: AdminUserRow };
      setUsersList((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
      onNotify(
        isTr
          ? `@${user.username} rozeti güncellendi.`
          : `Updated badges for @${user.username}.`
      );
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateUserBxc = async (user: AdminUserRow, mode: 'set' | 'add') => {
    const raw = (bxcInputs[user.id] ?? '').trim();
    const amount = Number(raw);
    if (!raw || !Number.isFinite(amount) || (mode === 'set' && amount < 0)) {
      onNotify(isTr ? 'Geçerli bir BXC miktarı gir.' : 'Enter a valid BXC amount.');
      return;
    }
    setBusy(true);
    try {
      const data = (await authedFetch(`/api/admin/users/${encodeURIComponent(user.id)}/bxc`, {
        method: 'PUT',
        body: JSON.stringify({ mode, amount: Math.trunc(amount) }),
      })) as { user: AdminUserRow };
      setUsersList((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
      setBxcInputs((prev) => ({ ...prev, [user.id]: '' }));
      onNotify(
        isTr
          ? `@${user.username} bakiyesi: ${data.user.bxc.toLocaleString()} BXC`
          : `@${user.username} balance: ${data.user.bxc.toLocaleString()} BXC`
      );
    } catch (err) {
      onNotify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-violet-400/60 focus:bg-white/[0.07] transition-colors';

  const labelClass = 'mb-1 block font-mono text-[10.5px] text-slate-400 uppercase';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 animate-backdrop-fade"
      role="dialog"
      aria-modal="true"
      aria-label="BURXK Admin"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={isTr ? 'Kapat' : 'Close'}
        className="absolute inset-0 bg-[#020308]/85 backdrop-blur-md cursor-default"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#090c15]/96 shadow-[0_32px_90px_rgba(0,0,0,0.82)] backdrop-blur-2xl animate-modal-enter">
        <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400" />

        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600/25 text-violet-300 border border-violet-400/30">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                {isTr ? 'BURXK Yönetim Paneli' : 'BURXK Admin Panel'}
              </h2>
              <p className="font-mono text-[10.5px] text-slate-400">
                {token
                  ? isTr
                    ? 'Yönetici oturumu aktif'
                    : 'Admin session active'
                  : setupRequired
                  ? isTr
                    ? 'İlk kurulum gerekli'
                    : 'Initial setup required'
                  : isTr
                  ? 'Kimlik doğrulama gerekli'
                  : 'Authentication required'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {token && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs text-slate-300 transition-colors hover:border-rose-400/40 hover:text-rose-200 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isTr ? 'Çıkış' : 'Sign out'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isTr ? 'Kapat' : 'Close'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Auth Gate */}
        {!token ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
            {checkingAuth ? (
              <p className="font-mono text-xs text-slate-400">
                {isTr ? 'Doğrulanıyor...' : 'Checking...'}
              </p>
            ) : (
              <form
                onSubmit={handleAuthSubmit}
                className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6"
              >
                <div className="text-center">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600/20 text-violet-300 border border-violet-400/25">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {setupRequired
                      ? isTr
                        ? 'Yönetici Şifresi Oluştur'
                        : 'Set Admin Password'
                      : isTr
                      ? 'Yönetici Girişi'
                      : 'Admin Sign In'}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {setupRequired
                      ? isTr
                        ? 'İlk kullanıma özel yönetici şifrenizi tanımlayın. Şifre sunucuda şifrelenerek saklanır.'
                        : 'Create your admin password for first-time setup. It is securely hashed on the server.'
                      : isTr
                      ? 'Projeleri, günlüğü ve asistan ayarlarını yönetmek için şifrenizi girin.'
                      : 'Enter your password to manage projects, changelog, and assistant settings.'}
                  </p>
                </div>

                <div>
                  <label className={labelClass}>{isTr ? 'Şifre' : 'Password'}</label>
                  <input
                    type="password"
                    autoComplete={setupRequired ? 'new-password' : 'current-password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    required
                    className={inputClass}
                  />
                </div>

                {setupRequired && (
                  <div>
                    <label className={labelClass}>
                      {isTr ? 'Şifre Tekrar' : 'Confirm Password'}
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      placeholder="••••••••••••"
                      required
                      className={inputClass}
                    />
                  </div>
                )}

                {authError && (
                  <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-xs font-semibold text-white transition-all hover:from-violet-500 hover:to-blue-500 disabled:opacity-50 cursor-pointer"
                >
                  {authLoading
                    ? isTr
                      ? 'İşleniyor...'
                      : 'Please wait...'
                    : setupRequired
                    ? isTr
                      ? 'Şifreyi Kaydet ve Aç'
                      : 'Save Password & Enter'
                    : isTr
                    ? 'Giriş Yap'
                    : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        ) : (
          /* Authenticated Dashboard */
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Sidebar Navigation */}
            <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#070a12]/80 p-3 md:w-48 md:flex-col md:overflow-x-visible md:border-r md:border-b-0">
              {(
                [
                  { id: 'overview', icon: LayoutDashboard, label: isTr ? 'Genel Bakış' : 'Overview' },
                  { id: 'projects', icon: FolderPlus, label: isTr ? 'Projeler' : 'Projects' },
                  { id: 'changelog', icon: History, label: isTr ? 'Günlük' : 'Changelog' },
                  { id: 'roadmap', icon: Plus, label: isTr ? 'Yol Haritası' : 'Roadmap' },
                  { id: 'users', icon: Users, label: isTr ? 'Kullanıcılar' : 'Users' },
                  { id: 'studio', icon: Settings, label: isTr ? 'Stüdyo & AI' : 'Studio & AI' },
                  { id: 'backup', icon: Database, label: isTr ? 'Yedek & Sıfırla' : 'Backup' },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      if (item.id !== 'projects') setEditingDraft(null);
                      if (item.id === 'users') void loadUsers();
                    }}
                    className={`inline-flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-violet-600/25 text-white border border-violet-400/30'
                        : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Main Content */}
            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                      <div className="text-[11px] text-slate-400">
                        {isTr ? 'Toplam Proje' : 'Total Projects'}
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                        {store.projects.length}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                      <div className="text-[11px] text-slate-400">
                        {isTr ? 'Oyunlar' : 'Games'}
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold text-indigo-300 tabular-nums">
                        {store.projects.filter((p) => p.category === 'game').length}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                      <div className="text-[11px] text-slate-400">
                        {isTr ? 'Masaüstü' : 'Desktop'}
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold text-violet-300 tabular-nums">
                        {store.projects.filter((p) => p.category === 'desktop').length}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                      <div className="text-[11px] text-slate-400">
                        {isTr ? 'Günlük Kaydı' : 'Log Entries'}
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold text-cyan-300 tabular-nums">
                        {store.changelog.length}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-sm font-semibold text-white">
                        {isTr ? 'Hızlı İşlemler' : 'Quick Actions'}
                      </h3>
                      <span className="font-mono text-[10.5px] text-slate-500">
                        {new Date(store.updatedAt).toLocaleString(isTr ? 'tr-TR' : 'en-US')}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('projects');
                          setEditingDraft({ ...EMPTY_DRAFT });
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{isTr ? 'Yeni Proje Ekle' : 'Add Project'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('changelog')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 text-xs text-slate-200 hover:bg-white/[0.08] cursor-pointer"
                      >
                        <History className="h-3.5 w-3.5 text-blue-300" />
                        <span>{isTr ? 'Güncelleme Paylaş' : 'Post Changelog'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('studio')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 text-xs text-slate-200 hover:bg-white/[0.08] cursor-pointer"
                      >
                        <Bot className="h-3.5 w-3.5 text-cyan-300" />
                        <span>{isTr ? 'Asistanı Özelleştir' : 'Customize Assistant'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PROJECTS MANAGER */}
              {activeTab === 'projects' && !editingDraft && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-semibold text-white">
                      {isTr ? 'Projeler' : 'Projects'} ({store.projects.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingDraft({ ...EMPTY_DRAFT })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isTr ? 'Yeni Proje' : 'New Project'}</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {store.projects.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={p.image}
                            alt={p.title}
                            className="h-12 w-16 shrink-0 rounded-lg object-cover border border-white/10"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-display text-sm font-semibold text-white">
                              {p.title}
                            </div>
                            <div className="font-mono text-[11px] text-slate-400">
                              {p.categoryLabel[lang]} · {p.version}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busy || idx === 0}
                            onClick={() => void handleMoveProject(idx, -1)}
                            title={isTr ? 'Yukarı taşı' : 'Move up'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.09] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy || idx === store.projects.length - 1}
                            onClick={() => void handleMoveProject(idx, 1)}
                            title={isTr ? 'Aşağı taşı' : 'Move down'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.09] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDraft(projectToDraft(p))}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs text-slate-200 hover:bg-white/[0.1] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>{isTr ? 'Düzenle' : 'Edit'}</span>
                          </button>
                          {confirmDeleteId === p.id ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteProject(p.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              <span>{isTr ? 'Onayla' : 'Confirm'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              title={isTr ? 'Sil' : 'Delete'}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PROJECT CREATE/EDIT FORM */}
              {activeTab === 'projects' && editingDraft && (
                <form onSubmit={handleSaveProject} className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-semibold text-white">
                      {editingDraft.id
                        ? isTr
                          ? 'Projeyi Düzenle'
                          : 'Edit Project'
                        : isTr
                        ? 'Yeni Proje Oluştur'
                        : 'Create New Project'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingDraft(null)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      {isTr ? 'Geri dön' : 'Back'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-1">
                      <label className={labelClass}>{isTr ? 'Proje Adı' : 'Title'}</label>
                      <input
                        className={inputClass}
                        required
                        value={editingDraft.title}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, title: e.target.value })
                        }
                        placeholder="Burxk Studio Tool"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>{isTr ? 'Kategori' : 'Category'}</label>
                      <select
                        className={inputClass}
                        value={editingDraft.category}
                        onChange={(e) =>
                          setEditingDraft({
                            ...editingDraft,
                            category: e.target.value as Exclude<ProjectCategory, 'all'>,
                          })
                        }
                      >
                        <option value="game" className="bg-[#0b0f1c]">
                          {isTr ? 'Oyun' : 'Game'}
                        </option>
                        <option value="desktop" className="bg-[#0b0f1c]">
                          {isTr ? 'Masaüstü Yazılımı' : 'Desktop Software'}
                        </option>
                        <option value="ai" className="bg-[#0b0f1c]">
                          {isTr ? 'Yapay Zekâ' : 'AI'}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>{isTr ? 'Sürüm' : 'Version'}</label>
                      <input
                        className={inputClass}
                        value={editingDraft.version}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, version: e.target.value })
                        }
                        placeholder="v1.0"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>
                        {isTr ? 'Etiketler (TR, virgülle)' : 'Tags (TR, comma separated)'}
                      </label>
                      <input
                        className={inputClass}
                        value={editingDraft.tagsTr}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, tagsTr: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>
                        {isTr ? 'Etiketler (EN, virgülle)' : 'Tags (EN, comma separated)'}
                      </label>
                      <input
                        className={inputClass}
                        value={editingDraft.tagsEn}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, tagsEn: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>{isTr ? 'Açıklama (TR)' : 'Description (TR)'}</label>
                      <textarea
                        rows={3}
                        required
                        className={inputClass}
                        value={editingDraft.shortTr}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, shortTr: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>{isTr ? 'Açıklama (EN)' : 'Description (EN)'}</label>
                      <textarea
                        rows={3}
                        className={inputClass}
                        value={editingDraft.shortEn}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, shortEn: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>{isTr ? 'Görsel URL' : 'Image URL'}</label>
                      <input
                        className={inputClass}
                        value={editingDraft.image}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, image: e.target.value })
                        }
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {IMAGE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              setEditingDraft({ ...editingDraft, image: preset.url })
                            }
                            className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300 hover:border-violet-400/50 cursor-pointer"
                          >
                            {preset.label[lang]}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>{isTr ? 'Ana Bağlantı URL' : 'Primary Link URL'}</label>
                      <input
                        className={inputClass}
                        value={editingDraft.primaryUrl}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, primaryUrl: e.target.value })
                        }
                      />
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="color"
                          value={editingDraft.accentColor}
                          onChange={(e) =>
                            setEditingDraft({ ...editingDraft, accentColor: e.target.value })
                          }
                          className="h-7 w-10 rounded border border-white/15 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[11px] text-slate-400">
                          {editingDraft.accentColor}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>
                        {isTr ? 'Ana Buton Yazısı (TR)' : 'Primary CTA (TR)'}
                      </label>
                      <input
                        className={inputClass}
                        value={editingDraft.primaryCtaTr}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, primaryCtaTr: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>
                        {isTr ? 'Ana Buton Yazısı (EN)' : 'Primary CTA (EN)'}
                      </label>
                      <input
                        className={inputClass}
                        value={editingDraft.primaryCtaEn}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, primaryCtaEn: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>
                        {isTr ? 'Özellikler (satır başı 1 madde)' : 'Highlights (one per line)'}
                      </label>
                      <textarea
                        rows={3}
                        className={inputClass}
                        value={editingDraft.featuresTr}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, featuresTr: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass}>
                        {isTr ? 'Bilinen Notlar (satır başı 1 madde)' : 'Notes (one per line)'}
                      </label>
                      <textarea
                        rows={3}
                        className={inputClass}
                        value={editingDraft.notesTr}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, notesTr: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingDraft(null)}
                      className="h-9 rounded-lg border border-white/12 px-4 text-xs text-slate-300 hover:bg-white/[0.06] cursor-pointer"
                    >
                      {isTr ? 'İptal' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-9 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                    >
                      {busy
                        ? isTr
                          ? 'Kaydediliyor...'
                          : 'Saving...'
                        : isTr
                        ? 'Projeyi Kaydet'
                        : 'Save Project'}
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 3: CHANGELOG */}
              {activeTab === 'changelog' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleAddChangelog}
                    className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4"
                  >
                    <h3 className="font-display text-sm font-semibold text-white">
                      {isTr ? 'Yeni Günlük Kaydı Ekle' : 'Add Changelog Entry'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        className={inputClass}
                        placeholder="v1.1"
                        required
                        value={logVersion}
                        onChange={(e) => setLogVersion(e.target.value)}
                      />
                      <input
                        className={inputClass}
                        placeholder={isTr ? 'Proje Adı' : 'Project Name'}
                        required
                        value={logProject}
                        onChange={(e) => setLogProject(e.target.value)}
                      />
                      <select
                        className={inputClass}
                        value={logColor}
                        onChange={(e) =>
                          setLogColor(e.target.value as 'violet' | 'blue' | 'emerald')
                        }
                      >
                        <option value="violet" className="bg-[#0b0f1c]">Violet</option>
                        <option value="blue" className="bg-[#0b0f1c]">Blue</option>
                        <option value="emerald" className="bg-[#0b0f1c]">Emerald</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        className={inputClass}
                        placeholder={isTr ? 'Etiket (örn: Güncelleme)' : 'Tag (e.g. Update)'}
                        value={logTagTr}
                        onChange={(e) => setLogTagTr(e.target.value)}
                      />
                      <input
                        className={inputClass}
                        placeholder={isTr ? 'Bağlantı URL' : 'Link URL'}
                        value={logUrl}
                        onChange={(e) => setLogUrl(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <textarea
                        rows={2}
                        className={inputClass}
                        required
                        placeholder={isTr ? 'Açıklama (TR)' : 'Description (TR)'}
                        value={logDescTr}
                        onChange={(e) => setLogDescTr(e.target.value)}
                      />
                      <textarea
                        rows={2}
                        className={inputClass}
                        placeholder={isTr ? 'Açıklama (EN - opsiyonel)' : 'Description (EN - optional)'}
                        value={logDescEn}
                        onChange={(e) => setLogDescEn(e.target.value)}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isTr ? 'Ekle' : 'Add Entry'}</span>
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {store.changelog.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5"
                      >
                        <div>
                          <div className="font-mono text-xs text-violet-300">
                            {c.version} · {c.project}
                          </div>
                          <p className="mt-1 text-xs text-slate-300">{c.description[lang]}</p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteChangelog(c.id)}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: ROADMAP */}
              {activeTab === 'roadmap' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleAddRoadmap}
                    className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4"
                  >
                    <h3 className="font-display text-sm font-semibold text-white">
                      {isTr ? 'Yeni Yol Haritası Hedefi' : 'Add Roadmap Item'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        className={inputClass}
                        placeholder={isTr ? 'Başlık (TR)' : 'Title (TR)'}
                        required
                        value={rmTitleTr}
                        onChange={(e) => setRmTitleTr(e.target.value)}
                      />
                      <input
                        className={inputClass}
                        placeholder={isTr ? 'Başlık (EN)' : 'Title (EN)'}
                        value={rmTitleEn}
                        onChange={(e) => setRmTitleEn(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        className={inputClass}
                        placeholder={isTr ? 'Açıklama (TR)' : 'Description (TR)'}
                        required
                        value={rmDescTr}
                        onChange={(e) => setRmDescTr(e.target.value)}
                      />
                      <input
                        className={inputClass}
                        placeholder={isTr ? 'Açıklama (EN)' : 'Description (EN)'}
                        value={rmDescEn}
                        onChange={(e) => setRmDescEn(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        className={inputClass}
                        value={rmCategory}
                        onChange={(e) =>
                          setRmCategory(e.target.value as Exclude<ProjectCategory, 'all'>)
                        }
                      >
                        <option value="game" className="bg-[#0b0f1c]">Game</option>
                        <option value="desktop" className="bg-[#0b0f1c]">Desktop</option>
                        <option value="ai" className="bg-[#0b0f1c]">AI</option>
                      </select>
                      <select
                        className={inputClass}
                        value={rmStatus}
                        onChange={(e) => setRmStatus(e.target.value as RoadmapStatus)}
                      >
                        <option value="planned" className="bg-[#0b0f1c]">Planned</option>
                        <option value="in-progress" className="bg-[#0b0f1c]">In Progress</option>
                        <option value="soon" className="bg-[#0b0f1c]">Coming Soon</option>
                        <option value="shipped" className="bg-[#0b0f1c]">Shipped</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isTr ? 'Hedef Ekle' : 'Add Item'}</span>
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {(store.roadmap ?? []).map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white truncate">
                            {item.title[lang]}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {item.votes} {isTr ? 'oy' : 'votes'} · {item.category}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            className="rounded-lg border border-white/12 bg-[#0b0f1c] px-2.5 py-1.5 text-xs text-slate-200"
                            value={item.status}
                            onChange={(e) =>
                              handleUpdateRoadmapStatus(item.id, e.target.value as RoadmapStatus)
                            }
                          >
                            <option value="planned">Planned</option>
                            <option value="in-progress">In Progress</option>
                            <option value="soon">Coming Soon</option>
                            <option value="shipped">Shipped</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoadmap(item.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                            aria-label={isTr ? 'Sil' : 'Delete'}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: STUDIO & ASSISTANT */}
              {activeTab === 'studio' && (
                <div className="space-y-6">
                  <form onSubmit={handleSaveSettings} className="space-y-4">
                    <h3 className="font-display text-base font-semibold text-white">
                      {isTr ? 'Ana Sayfa ve Duyuru' : 'Hero & Studio Notice'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>{isTr ? 'Hero Başlık (TR)' : 'Hero Title (TR)'}</label>
                        <input
                          className={inputClass}
                          value={siteDraft.heroTitle.tr}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              heroTitle: { ...siteDraft.heroTitle, tr: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelClass}>{isTr ? 'Hero Başlık (EN)' : 'Hero Title (EN)'}</label>
                        <input
                          className={inputClass}
                          value={siteDraft.heroTitle.en}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              heroTitle: { ...siteDraft.heroTitle, en: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>
                          {isTr ? 'Üst Duyuru Şeridi (TR - boş bırakılırsa gizlenir)' : 'Announcement Banner (TR)'}
                        </label>
                        <input
                          className={inputClass}
                          value={siteDraft.studioNotice.tr}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              studioNotice: { ...siteDraft.studioNotice, tr: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelClass}>
                          {isTr ? 'Üst Duyuru Şeridi (EN)' : 'Announcement Banner (EN)'}
                        </label>
                        <input
                          className={inputClass}
                          value={siteDraft.studioNotice.en}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              studioNotice: { ...siteDraft.studioNotice, en: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>

                    <h3 className="pt-3 font-display text-base font-semibold text-white">
                      {isTr ? 'Burxk Asistan Ayarları' : 'Burxk Assistant Settings'}
                    </h3>
                    <div>
                      <label className={labelClass}>{isTr ? 'Asistan Adı' : 'Assistant Name'}</label>
                      <input
                        className={inputClass}
                        value={assistantDraft.name}
                        onChange={(e) =>
                          setAssistantDraft({ ...assistantDraft, name: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>{isTr ? 'Karşılama Mesajı (TR)' : 'Greeting (TR)'}</label>
                        <textarea
                          rows={2}
                          className={inputClass}
                          value={assistantDraft.greeting.tr}
                          onChange={(e) =>
                            setAssistantDraft({
                              ...assistantDraft,
                              greeting: { ...assistantDraft.greeting, tr: e.target.value },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelClass}>{isTr ? 'Karşılama Mesajı (EN)' : 'Greeting (EN)'}</label>
                        <textarea
                          rows={2}
                          className={inputClass}
                          value={assistantDraft.greeting.en}
                          onChange={(e) =>
                            setAssistantDraft({
                              ...assistantDraft,
                              greeting: { ...assistantDraft.greeting, en: e.target.value },
                            })
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>
                        {isTr ? 'Ek Bilgi / Davranış Talimatı' : 'Extra System Instructions'}
                      </label>
                      <textarea
                        rows={3}
                        className={inputClass}
                        value={assistantDraft.extraInstructions}
                        onChange={(e) =>
                          setAssistantDraft({
                            ...assistantDraft,
                            extraInstructions: e.target.value,
                          })
                        }
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="h-9 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {isTr ? 'Tüm Ayarları Kaydet' : 'Save Settings'}
                    </button>
                  </form>

                  {/* Password Change */}
                  {!envOverride && (
                    <form
                      onSubmit={handleChangePassword}
                      className="space-y-3 border-t border-white/[0.08] pt-5"
                    >
                      <h3 className="font-display text-sm font-semibold text-white">
                        {isTr ? 'Yönetici Şifresini Değiştir' : 'Change Admin Password'}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="password"
                          className={inputClass}
                          placeholder={isTr ? 'Mevcut şifre' : 'Current password'}
                          value={currentPassChange}
                          onChange={(e) => setCurrentPassChange(e.target.value)}
                          required
                        />
                        <input
                          type="password"
                          className={inputClass}
                          placeholder={isTr ? 'Yeni şifre (en az 6 karakter)' : 'New password'}
                          value={newPassChange}
                          onChange={(e) => setNewPassChange(e.target.value)}
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="h-9 rounded-lg border border-white/15 bg-white/[0.05] px-4 text-xs font-medium text-white hover:bg-white/[0.1] cursor-pointer"
                      >
                        {isTr ? 'Şifreyi Güncelle' : 'Update Password'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* TAB 5: BACKUP & RESET */}
              {activeTab === 'backup' && (
                <div className="space-y-6">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-5 space-y-3">
                    <h3 className="font-display text-sm font-semibold text-white">
                      {isTr ? 'JSON Yedek Dışa Aktar' : 'Export JSON Backup'}
                    </h3>
                    <button
                      type="button"
                      onClick={handleExport}
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{isTr ? 'Yedeği İndir (.json)' : 'Download Backup (.json)'}</span>
                    </button>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-5 space-y-3">
                    <h3 className="font-display text-sm font-semibold text-white">
                      {isTr ? 'Yedekten Geri Yükle' : 'Import JSON Backup'}
                    </h3>
                    <textarea
                      rows={4}
                      className={inputClass}
                      placeholder={isTr ? 'Yedek JSON içeriğini yapıştırın...' : 'Paste backup JSON...'}
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={busy || !importText.trim()}
                      onClick={() => void handleImport()}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-white/[0.05] px-4 text-xs font-medium text-white hover:bg-white/[0.1] disabled:opacity-45 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{isTr ? 'Yedeği Yükle' : 'Restore Backup'}</span>
                    </button>
                  </div>

                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-5 space-y-3">
                    <h3 className="font-display text-sm font-semibold text-rose-200">
                      {isTr ? 'Fabrika Ayarlarına Sıfırla' : 'Reset Content to Defaults'}
                    </h3>
                    <p className="text-xs text-rose-100/75">
                      {isTr
                        ? 'Projeleri, günlüğü ve asistan ayarlarını başlangıç haline döndürür. Yönetici şifreniz korunur.'
                        : 'Restores default projects, changelog, and assistant settings. Your admin password stays intact.'}
                    </p>
                    {confirmReset ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResetDefaults()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isTr ? 'Evet, Sıfırla' : 'Confirm Reset'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="h-9 rounded-lg border border-white/12 px-3 text-xs text-slate-300 cursor-pointer"
                        >
                          {isTr ? 'Vazgeç' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/15 px-4 text-xs font-medium text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{isTr ? 'Varsayılana Dön' : 'Reset to Defaults'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
              {/* TAB: USERS & BADGES */}
              {activeTab === 'users' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white">
                        {isTr ? 'Kayıtlı Kullanıcılar & Rozetler' : 'Registered Users & Badges'}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {isTr
                          ? 'Kullanıcılara tek tıkla Mavi Tik veya Developer rozeti ver.'
                          : 'Grant or revoke Blue Tick and Developer badges for registered accounts.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={usersLoading}
                      onClick={() => void loadUsers()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs text-slate-200 hover:bg-white/[0.1] disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className={`h-3 w-3 ${usersLoading ? 'animate-spin' : ''}`} />
                      <span>{isTr ? 'Yenile' : 'Refresh'}</span>
                    </button>
                  </div>

                  {usersError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                      {usersError}
                    </div>
                  )}

                  {usersLoading && usersList.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center text-xs text-slate-400">
                      {isTr ? 'Kullanıcılar yükleniyor...' : 'Loading users...'}
                    </div>
                  ) : usersList.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center text-xs text-slate-400">
                      {isTr ? 'Henüz kayıtlı kullanıcı yok.' : 'No registered users yet.'}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {usersList.map((u) => (
                        <div
                          key={u.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-display text-sm font-bold text-white">
                                @{u.username}
                              </span>
                              {u.verified && (
                                <span className="rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 font-mono text-[9.5px] font-bold text-sky-200">
                                  {isTr ? 'Mavi Tik' : 'Verified'}
                                </span>
                              )}
                              {u.isDeveloper && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/40 bg-violet-500/20 px-2 py-0.5 font-mono text-[9.5px] font-bold text-violet-200">
                                  <Code2 className="h-2.5 w-2.5" />
                                  Developer
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                              {isTr ? 'Kayıt:' : 'Joined:'} {new Date(u.createdAt).toLocaleDateString()}
                              {u.lastLoginAt
                                ? ` · ${isTr ? 'Son giriş:' : 'Last:'} ${new Date(u.lastLoginAt).toLocaleDateString()}`
                                : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/12 px-2.5 font-mono text-[11px] font-semibold tabular-nums text-amber-200">
                              ◈ {(u.bxc ?? 44).toLocaleString()}
                            </span>
                            <input
                              type="number"
                              value={bxcInputs[u.id] ?? ''}
                              onChange={(e) =>
                                setBxcInputs((prev) => ({ ...prev, [u.id]: e.target.value }))
                              }
                              placeholder={isTr ? 'BXC...' : 'BXC...'}
                              className="h-8 w-24 rounded-lg border border-white/15 bg-black/35 px-2 font-mono text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-amber-400/60"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleUpdateUserBxc(u, 'set')}
                              className="inline-flex h-8 items-center rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
                            >
                              {isTr ? 'Ayarla' : 'Set'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleUpdateUserBxc(u, 'add')}
                              className="inline-flex h-8 items-center rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
                            >
                              {isTr ? '+Ekle' : '+Add'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleUserBadge(u, 'verified')}
                              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                                u.verified
                                  ? 'border-sky-400/50 bg-sky-500/25 text-sky-100'
                                  : 'border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/[0.09]'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                              <span>{isTr ? 'Mavi Tik' : 'Blue Tick'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleUserBadge(u, 'isDeveloper')}
                              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                                u.isDeveloper
                                  ? 'border-violet-400/50 bg-violet-500/25 text-violet-100'
                                  : 'border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/[0.09]'
                              }`}
                            >
                              <Code2 className="h-3 w-3" />
                              <span>Developer</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
