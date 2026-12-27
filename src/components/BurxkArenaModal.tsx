import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  Activity,
  Award,
  CheckCircle2,
  Compass,
  Crosshair,
  History,
  LogIn,
  Shield,
  ShieldAlert,
  Sliders,
  Sparkles,
  Swords,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { Language } from '../data/content';
import type { AuthUserProfile } from './ProfileModal';
import { soundEngine } from '../utils/soundEngine';
import {
  AFK_INTERVAL_MS,
  AFK_ZONES,
  ARENA_CHALLENGE_GLYPHS,
  ARENA_WEAPONS,
  clampWorldPosition,
  EXPLORE_COOLDOWN_MS,
  EXPLORE_NODES,
  findNearbyExploreNode,
  getArenaWeapon,
  isInsideAfkZone,
  resolveZoneAt,
  type ArenaDuelView,
  type ArenaInviteView,
  type ArenaMatchHistoryItem,
  type ArenaPresenceView,
  type ArenaProfileSummary,
  type ArenaWeaponId,
  type ArenaZoneId,
} from '../shared/arenaLogic';
import { createConcretePlazaMaps, createWetAsphaltMaps } from '../arena/arenaTextures';
import {
  applyWetGroundReflection,
  buildQualitySettings,
  createGpuRainSystem,
  DEFAULT_ARENA_GRAPHICS,
  MotionBlurShader,
  SsaoShader,
  WetSsrShader,
  type ArenaGraphicsSettings,
  type EffectQuality,
  type FresnelUniformBundle,
} from '../arena/arenaShaders';
import {
  animateExoVanguard,
  createAfkSanctuary,
  createArcNovaRingMesh,
  createDuelColiseum,
  createExoVanguardModel,
  createExploreLandmark,
  createFuturisticCityBackdrop,
  createQuantumSpire,
  createWeaponProjectileMesh,
  setRigWeapon,
  type ExoVanguardRig,
} from '../arena/arenaModels';

interface BurxkArenaModalProps {
  open: boolean;
  lang: Language;
  authUser: AuthUserProfile | null;
  authToken: string | null;
  bxc: number;
  onClose: () => void;
  onOpenProfile: () => void;
  onVaultAdoptedFromArena: (vault: Record<string, unknown>) => void;
  onNotify: (msg: string) => void;
}

interface ProjectedLabel {
  userId: string;
  username: string;
  level: number;
  x: number;
  y: number;
  pvpEnabled: boolean;
  status: string;
  zone: ArenaZoneId;
}

interface ActiveFx {
  mesh: THREE.Object3D;
  kind: 'bolt' | 'nova' | 'hit';
  vx: number;
  vz: number;
  bornAt: number;
  ttl: number;
}

const GRAPHICS_STORAGE_KEY = 'burxk_arena_graphics_v1';
const WEAPON_STORAGE_KEY = 'burxk_arena_weapon_v1';

function loadSavedWeapon(): ArenaWeaponId {
  try {
    const raw = localStorage.getItem(WEAPON_STORAGE_KEY);
    if (raw === 'pulse-rifle' || raw === 'scatter-blaster' || raw === 'rail-lance' || raw === 'vortex-orb') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'pulse-rifle';
}

async function safeReadJson<T>(res: Response): Promise<T | null> {
  try {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function loadSavedGraphics(): ArenaGraphicsSettings {
  try {
    const raw = localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (!raw) return DEFAULT_ARENA_GRAPHICS;
    const parsed = JSON.parse(raw) as Partial<ArenaGraphicsSettings>;
    return { ...DEFAULT_ARENA_GRAPHICS, ...parsed };
  } catch {
    return DEFAULT_ARENA_GRAPHICS;
  }
}

const EFFECT_LABELS: Array<{
  key: keyof Omit<ArenaGraphicsSettings, 'preset'>;
  tr: string;
  en: string;
}> = [
  { key: 'proceduralDetail', tr: 'Prosedürel Asfalt & Beton', en: 'Procedural Asphalt & Concrete' },
  { key: 'normalRelief', tr: 'Normal Map Çatlak Kabartma', en: 'Normal Map Relief & Cracks' },
  { key: 'wetRoughness', tr: 'Islak Yüzey Pürüzlülük', en: 'Wet Puddle Roughness Map' },
  { key: 'ssao', tr: 'SSAO Ortam Kapatma', en: 'SSAO Ambient Occlusion' },
  { key: 'shadows', tr: 'Yumuşak Gölgeler (PCFSoft)', en: 'Soft Shadows (PCFSoft)' },
  { key: 'rain', tr: 'GPU Yağmur Parçacıkları', en: 'GPU Rain Particles' },
  { key: 'ssr', tr: 'Ekran Alanı & Su Yansıması', en: 'Screen-Space & Puddle Reflections' },
  { key: 'motionBlur', tr: 'Hareket Bulanıklığı', en: 'Velocity Motion Blur' },
  { key: 'fresnelRim', tr: 'Fresnel Kenar Işıması', en: 'Fresnel Rim Lighting' },
  { key: 'volumetric', tr: 'Hacimsel Sis & Far Huzmesi', en: 'Volumetric Fog & Headlight Cones' },
  { key: 'bloom', tr: 'Emissive HDR & Bloom', en: 'Emissive Materials & Bloom' },
  { key: 'toneMapping', tr: 'ACES Filmic Tone Mapping', en: 'ACES Filmic Tone Mapping' },
];

export function BurxkArenaModal({
  open,
  lang,
  authUser,
  authToken,
  bxc,
  onClose,
  onOpenProfile,
  onVaultAdoptedFromArena,
  onNotify,
}: BurxkArenaModalProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [graphics, setGraphics] = useState<ArenaGraphicsSettings>(loadSavedGraphics);
  const graphicsRef = useRef<ArenaGraphicsSettings>(graphics);
  graphicsRef.current = graphics;
  const graphicsVersionRef = useRef(0);

  const [selectedWeaponId, setSelectedWeaponId] = useState<ArenaWeaponId>(loadSavedWeapon);
  const weaponIdRef = useRef<ArenaWeaponId>(selectedWeaponId);
  weaponIdRef.current = selectedWeaponId;

  const [players, setPlayers] = useState<ArenaPresenceView[]>([]);
  const [profile, setProfile] = useState<ArenaProfileSummary | null>(null);
  const [recentMatches, setRecentMatches] = useState<ArenaMatchHistoryItem[]>([]);
  const [pendingInvites, setPendingInvites] = useState<ArenaInviteView[]>([]);
  const [activeDuel, setActiveDuel] = useState<ArenaDuelView | null>(null);
  const [finishedDuel, setFinishedDuel] = useState<ArenaDuelView | null>(null);
  const [exploreCooldowns, setExploreCooldowns] = useState<Record<string, number>>({});
  const [serverBxc, setServerBxc] = useState<number>(bxc);

  const [zone, setZone] = useState<ArenaZoneId>('hub');
  const [nearbyExploreId, setNearbyExploreId] = useState<string | null>(null);
  const [afkProgressMs, setAfkProgressMs] = useState(0);
  const [afkFeedback, setAfkFeedback] = useState<string | null>(null);
  const [challengeCode, setChallengeCode] = useState<string | null>(null);
  const [selectedPilot, setSelectedPilot] = useState<ArenaPresenceView | null>(null);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);

  const [drawer, setDrawer] = useState<'none' | 'players' | 'graphics' | 'history'>('none');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsAvailable, setWsAvailable] = useState<boolean | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [lastShotAt, setLastShotAt] = useState(0);

  // Stable refs so the Three.js WebGL context & WebSocket never tear down mid-match
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const langRef = useRef(lang);
  langRef.current = lang;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const onVaultAdoptedRef = useRef(onVaultAdoptedFromArena);
  onVaultAdoptedRef.current = onVaultAdoptedFromArena;

  const playersRef = useRef<ArenaPresenceView[]>([]);
  playersRef.current = players;
  const activeDuelRef = useRef<ArenaDuelView | null>(null);
  activeDuelRef.current = activeDuel;
  const exploreCooldownsRef = useRef<Record<string, number>>({});
  exploreCooldownsRef.current = exploreCooldowns;
  const localPosRef = useRef({ x: 0, z: 18, yaw: 0, speed: 0, isDashing: false });
  const keysRef = useRef<Record<string, boolean>>({});
  const mobileVecRef = useRef({ x: 0, y: 0, sprint: false });
  const camOrbitRef = useRef({ yaw: 0, pitch: 0.32, dist: 10.5, dragging: false, lastX: 0, lastY: 0 });
  const wsRef = useRef<WebSocket | null>(null);
  const seenDuelEventsRef = useRef<Set<string>>(new Set());
  const pendingEventQueueRef = useRef<Array<{
    id: string;
    kind: 'bolt' | 'nova' | 'shield' | 'hit';
    weaponId?: ArenaWeaponId;
    x: number;
    y: number;
    z: number;
    dx?: number;
    dz?: number;
    color: string;
  }>>([]);
  const prevDuelIdRef = useRef<string | null>(null);
  const afkClaimInFlightRef = useRef(false);
  const lastAfkClaimAttemptRef = useRef(0);
  const duelBusyRef = useRef(false);
  const lastFiredAtRef = useRef<Record<ArenaWeaponId, number>>({
    'pulse-rifle': 0,
    'scatter-blaster': 0,
    'rail-lance': 0,
    'vortex-orb': 0,
  });
  const localRecoilPendingRef = useRef(false);
  const hadLabelsRef = useRef(false);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'fetch',
    };
    const t = authTokenRef.current;
    if (t) h.Authorization = `Bearer ${t}`;
    return h;
  }, []);

  useEffect(() => {
    setServerBxc(bxc);
  }, [bxc]);

  useEffect(() => {
    graphicsVersionRef.current += 1;
    try {
      localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(graphics));
    } catch {
      // ignore storage quota errors
    }
  }, [graphics]);

  useEffect(() => {
    try {
      localStorage.setItem(WEAPON_STORAGE_KEY, selectedWeaponId);
    } catch {
      // ignore storage errors
    }
  }, [selectedWeaponId]);

  // Adaptive HUD tick (fast during duel/AFK/cooldown, calm 1000ms otherwise)
  useEffect(() => {
    if (!open) return;
    const fast = Boolean(activeDuel) || zone === 'afk' || nearbyExploreId !== null;
    const id = window.setInterval(() => setNowTick(Date.now()), fast ? 200 : 1000);
    return () => window.clearInterval(id);
  }, [open, activeDuel, zone, nearbyExploreId]);

  // Push combat events from updated duel snapshot into 3D FX queue
  const ingestDuelSnapshot = useCallback((duel: ArenaDuelView | null) => {
    setActiveDuel(duel);
    if (!duel) {
      if (prevDuelIdRef.current) {
        localPosRef.current.x = 0;
        localPosRef.current.z = 18;
        prevDuelIdRef.current = null;
      }
      return;
    }

    const curUser = authUserRef.current;
    if (prevDuelIdRef.current !== duel.id && curUser) {
      prevDuelIdRef.current = duel.id;
      const isP1 = duel.p1Id === curUser.id;
      localPosRef.current.x = isP1 ? duel.p1X : duel.p2X;
      localPosRef.current.z = isP1 ? duel.p1Z : duel.p2Z;
      localPosRef.current.yaw = isP1 ? duel.p1Yaw : duel.p2Yaw;
      camOrbitRef.current.yaw = localPosRef.current.yaw + Math.PI;
      setFinishedDuel(null);
    }

    for (const ev of duel.events) {
      if (!seenDuelEventsRef.current.has(ev.id)) {
        seenDuelEventsRef.current.add(ev.id);
        pendingEventQueueRef.current.push(ev);
        if (seenDuelEventsRef.current.size > 120) {
          const first = seenDuelEventsRef.current.values().next().value;
          if (first) seenDuelEventsRef.current.delete(first);
        }
      }
    }
  }, []);

  // Fetch initial arena state & low-frequency fallback poll
  const fetchArenaState = useCallback(async () => {
    if (!open) return;
    try {
      const headers: Record<string, string> = {};
      if (authTokenRef.current) headers.Authorization = `Bearer ${authTokenRef.current}`;
      const res = await fetch('/api/arena/state', { credentials: 'include', headers });
      if (!res.ok) return;
      const data = await safeReadJson<{
        authenticated: boolean;
        wsAvailable?: boolean;
        bxc?: number;
        players: ArenaPresenceView[];
        recentMatches: ArenaMatchHistoryItem[];
        profile: ArenaProfileSummary | null;
        exploreCooldowns: Record<string, number>;
        pendingInvites: ArenaInviteView[];
        activeDuel: ArenaDuelView | null;
      }>(res);
      if (!data) return;
      setWsAvailable(Boolean(data.wsAvailable));
      setPlayers(data.players ?? []);
      setRecentMatches(data.recentMatches ?? []);
      setProfile(data.profile ?? null);
      if (data.profile?.afkChallengeCode) {
        setChallengeCode(data.profile.afkChallengeCode);
      }
      setExploreCooldowns(data.exploreCooldowns ?? {});
      setPendingInvites(data.pendingInvites ?? []);
      if (typeof data.bxc === 'number') {
        setServerBxc(data.bxc);
      }
      ingestDuelSnapshot(data.activeDuel ?? null);
    } catch {
      // ignore transient network glitches
    }
  }, [open, ingestDuelSnapshot]);

  useEffect(() => {
    if (!open) {
      setWsAvailable(null);
      return;
    }
    void fetchArenaState();
    const stateTimer = window.setInterval(() => {
      void fetchArenaState();
    }, 3500);
    return () => window.clearInterval(stateTimer);
  }, [open, fetchArenaState]);

  // WebSocket live transport (Node/Express when wsAvailable=true) + smart REST heartbeat fallback (Cloudflare Pages)
  useEffect(() => {
    if (!open || !authUser?.id || wsAvailable === null) {
      setWsConnected(false);
      return;
    }

    let ws: WebSocket | null = null;
    let alive = true;
    let wsDisabled = wsAvailable !== true;
    let lastHttpSentAt = 0;
    let lastSentX = localPosRef.current.x;
    let lastSentZ = localPosRef.current.z;
    let lastSentWeapon: ArenaWeaponId = weaponIdRef.current;

    if (wsAvailable === true) {
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const tokenQ = authTokenRef.current ? `?token=${encodeURIComponent(authTokenRef.current)}` : '';
        ws = new WebSocket(`${proto}//${window.location.host}/ws/arena${tokenQ}`);
        wsRef.current = ws;

      ws.onopen = () => {
        if (!alive) return;
        setWsConnected(true);
      };
      ws.onmessage = (evt) => {
        if (!alive) return;
        try {
          const msg = JSON.parse(String(evt.data)) as {
            type?: string;
            players?: ArenaPresenceView[];
            duel?: ArenaDuelView;
            invite?: ArenaInviteView;
            inviteId?: string;
            myVault?: Record<string, unknown> | null;
          };
          if (msg.type === 'world:state' && Array.isArray(msg.players)) {
            setPlayers(msg.players);
          } else if (msg.type === 'duel:started' && msg.duel) {
            soundEngine.playWarp();
            ingestDuelSnapshot(msg.duel);
          } else if (msg.type === 'duel:update' && msg.duel) {
            ingestDuelSnapshot(msg.duel);
          } else if (msg.type === 'duel:ended' && msg.duel) {
            setFinishedDuel(msg.duel);
            ingestDuelSnapshot(null);
            if (msg.myVault) {
              onVaultAdoptedRef.current(msg.myVault);
            }
            void fetchArenaState();
          } else if (msg.type === 'invite:received' && msg.invite) {
            soundEngine.playModal();
            setPendingInvites((prev) =>
              prev.some((i) => i.id === msg.invite!.id) ? prev : [msg.invite!, ...prev]
            );
          } else if (msg.type === 'invite:declined' && msg.inviteId) {
            setPendingInvites((prev) => prev.filter((i) => i.id !== msg.inviteId));
            onNotifyRef.current(langRef.current === 'tr' ? 'Düello davetin reddedildi.' : 'Your duel invite was declined.');
          }
        } catch {
          // ignore invalid frames
        }
      };
      ws.onclose = () => {
        if (alive) {
          setWsConnected(false);
          wsDisabled = true;
        }
      };
      ws.onerror = () => {
        if (alive) {
          setWsConnected(false);
          wsDisabled = true;
        }
      };
      } catch {
        setWsConnected(false);
        wsDisabled = true;
      }
    } else {
      setWsConnected(false);
    }

    let hbInFlight = false;
    const moveTimer = window.setInterval(async () => {
      if (!alive || document.hidden) return;
      const p = localPosRef.current;
      const wId = weaponIdRef.current;

      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'move', x: p.x, z: p.z, yaw: p.yaw, speed: p.speed, weaponId: wId }));
        return;
      }

      // HTTP heartbeat fallback (skip while WS handshake is connecting unless timed out)
      if (ws && ws.readyState === WebSocket.CONNECTING && !wsDisabled) return;
      if (hbInFlight) return;

      const now = Date.now();
      const movedDist = Math.hypot(p.x - lastSentX, p.z - lastSentZ);
      const minInterval = activeDuelRef.current ? 300 : movedDist > 1.8 || wId !== lastSentWeapon ? 350 : 1100;
      if (now - lastHttpSentAt < minInterval) return;

      hbInFlight = true;
      lastHttpSentAt = now;
      lastSentX = p.x;
      lastSentZ = p.z;
      lastSentWeapon = wId;

      try {
        const res = await fetch('/api/arena/heartbeat', {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(),
          body: JSON.stringify({ x: p.x, z: p.z, yaw: p.yaw, speed: p.speed, weaponId: wId }),
        });
        if (!res.ok) return;
        const hb = await safeReadJson<{
          players?: ArenaPresenceView[];
          pendingInvites?: ArenaInviteView[];
          activeDuel?: ArenaDuelView | null;
          bxc?: number;
        }>(res);
        if (!hb || !alive) return;
        if (hb.players) setPlayers(hb.players);
        if (hb.pendingInvites) setPendingInvites(hb.pendingInvites);
        if (typeof hb.bxc === 'number') setServerBxc(hb.bxc);
        if (hb.activeDuel !== undefined) {
          if (!hb.activeDuel && activeDuelRef.current) {
            setFinishedDuel({ ...activeDuelRef.current, status: 'finished' });
          }
          ingestDuelSnapshot(hb.activeDuel ?? null);
        }
      } catch {
        // ignore heartbeat hiccups
      } finally {
        hbInFlight = false;
      }
    }, 160);

    return () => {
      alive = false;
      window.clearInterval(moveTimer);
      if (ws && ws.readyState <= WebSocket.OPEN) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
      wsRef.current = null;
    };
  }, [open, authUser?.id, wsAvailable, authHeaders, ingestDuelSnapshot, fetchArenaState]);

  // AFK Reward Loop (server-authoritative 2 BXC every 5s inside AFK zone while tab is visible)
  useEffect(() => {
    if (!open || !authUser) return;
    const timer = window.setInterval(async () => {
      if (document.hidden || activeDuelRef.current) return;
      const p = localPosRef.current;
      const inAfk = Boolean(isInsideAfkZone(p.x, p.z));
      if (!inAfk) {
        setAfkProgressMs(0);
        setAfkFeedback(null);
        return;
      }
      if (challengeCode) return;

      const now = Date.now();
      const baseAt = Math.max(profile?.lastAfkClaimAt ?? 0, lastAfkClaimAttemptRef.current);
      const elapsed = Math.max(0, now - baseAt);
      setAfkProgressMs(Math.min(AFK_INTERVAL_MS, elapsed));

      if (elapsed >= AFK_INTERVAL_MS && !afkClaimInFlightRef.current) {
        afkClaimInFlightRef.current = true;
        lastAfkClaimAttemptRef.current = now;
        try {
          const res = await fetch('/api/arena/afk-claim', {
            method: 'POST',
            credentials: 'include',
            headers: authHeaders(),
            body: JSON.stringify({ x: p.x, z: p.z, yaw: p.yaw, speed: p.speed }),
          });
          const data = await safeReadJson<{
            ok?: boolean;
            error?: string;
            code?: string;
            challengeCode?: string;
            credited?: number;
            bxc?: number;
            myVault?: Record<string, unknown>;
            profile?: ArenaProfileSummary;
          }>(res);
          if (!data) return;
          if (res.ok && data.ok) {
            soundEngine.playCoin();
            setAfkProgressMs(0);
            setAfkFeedback(`+${data.credited ?? 2} BXC`);
            if (typeof data.bxc === 'number') setServerBxc(data.bxc);
            if (data.profile) setProfile(data.profile);
            if (data.myVault) onVaultAdoptedFromArena(data.myVault);
          } else if (data.code === 'BOT_CHECK' && data.challengeCode) {
            setChallengeCode(data.challengeCode);
            soundEngine.playScan();
          } else if (data.error) {
            setAfkFeedback(data.error);
          }
        } catch {
          // retry next tick
        } finally {
          afkClaimInFlightRef.current = false;
        }
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [open, authUser, authHeaders, challengeCode, profile?.lastAfkClaimAt, onVaultAdoptedFromArena]);

  const handleVerifyBotGlyph = async (code: string) => {
    try {
      const res = await fetch('/api/arena/afk-verify', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ code }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        error?: string;
        profile?: ArenaProfileSummary;
      }>(res);
      if (!res.ok || !data?.ok) {
        onNotify(data?.error ?? 'Doğrulama başarısız.');
        return;
      }
      setChallengeCode(null);
      if (data.profile) setProfile(data.profile);
      soundEngine.playCrystal();
      onNotify(lang === 'tr' ? 'Bot doğrulaması tamamlandı! AFK kazancı devam ediyor.' : 'Verified! AFK earning resumed.');
    } catch {
      onNotify('Doğrulama sırasında hata oluştu.');
    }
  };

  const handleClaimExplore = useCallback(async () => {
    if (!authUser) {
      onOpenProfile();
      return;
    }
    const p = localPosRef.current;
    const node = findNearbyExploreNode(p.x, p.z);
    if (!node) return;
    try {
      const res = await fetch('/api/arena/explore-claim', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ nodeId: node.id, x: p.x, z: p.z, yaw: p.yaw, speed: p.speed }),
      });
      const data = await safeReadJson<{
        ok?: boolean;
        error?: string;
        credited?: number;
        scoreAdded?: number;
        bxc?: number;
        myVault?: Record<string, unknown>;
        exploreCooldowns?: Record<string, number>;
        profile?: ArenaProfileSummary;
      }>(res);
      if (!res.ok || !data?.ok) {
        onNotify(data?.error ?? 'Keşif ödülü alınamadı.');
        return;
      }
      soundEngine.playCrystal();
      if (typeof data.bxc === 'number') setServerBxc(data.bxc);
      if (data.exploreCooldowns) setExploreCooldowns(data.exploreCooldowns);
      if (data.profile) setProfile(data.profile);
      if (data.myVault) onVaultAdoptedFromArena(data.myVault);
      onNotify(
        lang === 'tr'
          ? `${node.name.tr}: +${data.credited ?? 1} BXC ve +${data.scoreAdded ?? 15} Puan!`
          : `${node.name.en}: +${data.credited ?? 1} BXC & +${data.scoreAdded ?? 15} XP!`
      );
    } catch {
      onNotify('Bağlantı hatası.');
    }
  }, [authUser, authHeaders, lang, onNotify, onOpenProfile, onVaultAdoptedFromArena]);

  const handleTogglePvp = async () => {
    if (!authUser) {
      onOpenProfile();
      return;
    }
    const nextVal = !(profile?.pvpEnabled ?? true);
    try {
      const res = await fetch('/api/arena/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ pvpEnabled: nextVal }),
      });
      const data = await safeReadJson<{ ok?: boolean; profile?: ArenaProfileSummary }>(res);
      if (res.ok && data?.profile) {
        setProfile(data.profile);
        soundEngine.playClick();
      }
    } catch {
      onNotify('Ayar kaydedilemedi.');
    }
  };

  const handleSendInvite = async (targetUserId: string) => {
    if (!authUser) {
      onOpenProfile();
      return;
    }
    try {
      const res = await fetch('/api/arena/duel/invite', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ targetUserId }),
      });
      const data = await safeReadJson<{ ok?: boolean; error?: string; invite?: ArenaInviteView }>(res);
      if (!res.ok || !data?.ok) {
        onNotify(data?.error ?? 'Davet gönderilemedi.');
        return;
      }
      soundEngine.playVote();
      if (data.invite) {
        setPendingInvites((prev) => [data.invite!, ...prev]);
      }
      setSelectedPilot(null);
      onNotify(lang === 'tr' ? '1v1 Düello daveti gönderildi!' : '1v1 Duel invite sent!');
    } catch {
      onNotify('Davet gönderilemedi.');
    }
  };

  const handleRespondInvite = async (inviteId: string, accept: boolean) => {
    try {
      const res = await fetch('/api/arena/duel/respond', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ inviteId, accept }),
      });
      const data = await safeReadJson<{ ok?: boolean; error?: string; duel?: ArenaDuelView }>(res);
      setPendingInvites((prev) => prev.filter((i) => i.id !== inviteId));
      if (!res.ok || !data) {
        onNotify(data?.error ?? 'İşlem başarısız.');
        return;
      }
      if (accept && data.duel) {
        soundEngine.playWarp();
        ingestDuelSnapshot(data.duel);
      } else {
        soundEngine.playClick();
      }
    } catch {
      onNotify('Bağlantı hatası.');
    }
  };

  const triggerDuelAction = useCallback(
    async (kind: 'bolt' | 'nova' | 'shield', explicitWeaponId?: ArenaWeaponId) => {
      const curUser = authUserRef.current;
      if (!activeDuelRef.current || !curUser || duelBusyRef.current) return;
      const weaponId = explicitWeaponId ?? weaponIdRef.current;
      const yaw = localPosRef.current.yaw;
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);

      if (kind === 'bolt') {
        if (weaponId === 'rail-lance') soundEngine.playWarp();
        else if (weaponId === 'vortex-orb') soundEngine.playScan();
        else soundEngine.playLaser();
      } else if (kind === 'nova') {
        soundEngine.playWarp();
      } else {
        soundEngine.playCrystal();
      }

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'duel:action', kind, weaponId, dx, dz }));
        return;
      }

      duelBusyRef.current = true;
      try {
        const res = await fetch('/api/arena/duel/action', {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(),
          body: JSON.stringify({ kind, weaponId, dx, dz }),
        });
        const data = await safeReadJson<{
          ok?: boolean;
          duel?: ArenaDuelView;
          finished?: boolean;
          myVault?: Record<string, unknown> | null;
        }>(res);
        if (!data) return;
        if (data.myVault) {
          onVaultAdoptedRef.current(data.myVault);
        }
        if (data.duel) {
          if (data.finished) {
            setFinishedDuel(data.duel);
            ingestDuelSnapshot(null);
            void fetchArenaState();
          } else {
            ingestDuelSnapshot(data.duel);
          }
        }
      } catch {
        // ignore transient combat errors
      } finally {
        duelBusyRef.current = false;
      }
    },
    [authHeaders, fetchArenaState, ingestDuelSnapshot]
  );

  // Unified weapon fire (server-authoritative in 1v1 Duel; live practice FX in Plaza)
  const handleFireWeapon = useCallback(() => {
    const weapon = getArenaWeapon(weaponIdRef.current);
    const now = Date.now();
    if (now - lastFiredAtRef.current[weapon.id] < weapon.cooldownMs) return;
    lastFiredAtRef.current[weapon.id] = now;
    setLastShotAt(now);
    localRecoilPendingRef.current = true;

    if (activeDuelRef.current && authUserRef.current) {
      void triggerDuelAction('bolt', weapon.id);
      return;
    }

    // Plaza practice fire (client-only visual projectile + SFX)
    if (weapon.id === 'rail-lance') soundEngine.playWarp();
    else if (weapon.id === 'vortex-orb') soundEngine.playScan();
    else soundEngine.playLaser();

    const p = localPosRef.current;
    const pellets = weapon.pellets;
    for (let i = 0; i < pellets; i++) {
      const offset = pellets === 1 ? 0 : (i - (pellets - 1) / 2) * weapon.spreadRad;
      const a = p.yaw + offset;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      pendingEventQueueRef.current.push({
        id: `local-${now}-${i}`,
        kind: 'bolt',
        weaponId: weapon.id,
        x: p.x + dx * 0.9,
        y: 1.25,
        z: p.z + dz * 0.9,
        dx,
        dz,
        color: weapon.color,
      });
    }
  }, [triggerDuelAction]);

  const handleFireWeaponRef = useRef(handleFireWeapon);
  handleFireWeaponRef.current = handleFireWeapon;
  const triggerDuelActionRef = useRef(triggerDuelAction);
  triggerDuelActionRef.current = triggerDuelAction;
  const handleClaimExploreRef = useRef(handleClaimExplore);
  handleClaimExploreRef.current = handleClaimExplore;

  // Keyboard bindings (WASD, 1-4 Weapons, Space Fire, R Nova, Q Shield, E Explore)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.pointerLockElement) {
        onClose();
        return;
      }
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;

      if (k === '1' || k === '2' || k === '3' || k === '4') {
        const w = ARENA_WEAPONS[Number(k) - 1];
        if (w) {
          setSelectedWeaponId(w.id);
          soundEngine.playClick();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleFireWeaponRef.current();
      } else if (k === 'r' && activeDuelRef.current) {
        void triggerDuelActionRef.current('nova');
      } else if (k === 'q' && activeDuelRef.current) {
        void triggerDuelActionRef.current('shield');
      } else if (k === 'e' && !activeDuelRef.current) {
        void handleClaimExploreRef.current();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [open, onClose]);

  // --- THREE.JS ENGINE LIFECYCLE ---
  useEffect(() => {
    if (!open) return;
    const container = canvasMountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Microsoft Basic/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040712);
    const fog = new THREE.FogExp2(0x060b19, 0.0062);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.25, 420);
    const mirrorCamera = new THREE.PerspectiveCamera(62, width / height, 0.25, 420);

    // Environment IBL reflections for metallic armor, helmets & visors
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Lighting setup (Hemisphere + Directional soft shadow key)
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x090d1a, 0.65);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xc7d2fe, 1.9);
    sunLight.position.set(52, 84, 38);
    sunLight.castShadow = true;
    const shadowRes = isSoftwareGl ? 512 : 1024;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 250;
    sunLight.shadow.camera.left = -105;
    sunLight.shadow.camera.right = 105;
    sunLight.shadow.camera.top = 105;
    sunLight.shadow.camera.bottom = -105;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.radius = 3;
    scene.add(sunLight);

    // Distant cosmic star points
    const starCount = 1200;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 290 + Math.random() * 60;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 1.15, transparent: true, opacity: 0.72 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Cached procedural wet asphalt & concrete PBR textures
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const asphaltMaps = createWetAsphaltMaps(256, 22, maxAniso);
    const concreteMaps = createConcretePlazaMaps(256, 8, maxAniso);
    const fresnelBundles: FresnelUniformBundle[] = [];

    // Main circular wet plaza floor
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphaltMaps.map,
      normalMap: asphaltMaps.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: asphaltMaps.roughnessMap,
      roughness: 0.84,
      metalness: 0.18,
    });
    const wetGroundUniforms = applyWetGroundReflection(groundMat, asphaltMaps.wetnessMap, 22);
    wetGroundUniforms.uResolution.value.set(width, height);

    const groundMesh = new THREE.Mesh(new THREE.CircleGeometry(132, 72), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Outer perimeter containment ring
    const borderMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
    });
    const worldBorderRing = new THREE.Mesh(new THREE.TorusGeometry(108.4, 0.24, 10, 96), borderMat);
    worldBorderRing.rotation.x = Math.PI / 2;
    worldBorderRing.position.y = 0.25;
    scene.add(worldBorderRing);

    // Landmarks & skyline (instanced)
    const quantumSpire = createQuantumSpire(fresnelBundles, concreteMaps);
    scene.add(quantumSpire.group);

    const afkSanctuaries = AFK_ZONES.map((z) => {
      const built = createAfkSanctuary(z, concreteMaps, fresnelBundles);
      scene.add(built.group);
      return built;
    });

    const exploreLandmarks = EXPLORE_NODES.map((node) => {
      const built = createExploreLandmark(node, fresnelBundles);
      scene.add(built.group);
      return { def: node, built };
    });

    const duelColiseum = createDuelColiseum(asphaltMaps, concreteMaps, fresnelBundles);
    scene.add(duelColiseum.group);

    const skyline = createFuturisticCityBackdrop(fresnelBundles);
    scene.add(skyline);

    // GPU Rain particle system
    const rainSys = createGpuRainSystem(7000);
    scene.add(rainSys.points);

    // Local Player Exo-Vanguard + initial weapon
    const localPlayer = createExoVanguardModel({
      accentHex: 0x22d3ee,
      isLocal: true,
      fresnelBundles,
    });
    setRigWeapon(localPlayer.rig, weaponIdRef.current);
    localPlayer.group.position.set(localPosRef.current.x, 0, localPosRef.current.z);
    scene.add(localPlayer.group);

    const remoteActors = new Map<string, { group: THREE.Group; rig: ExoVanguardRig; targetX: number; targetZ: number; targetYaw: number; speed: number }>();

    // Dynamic transient Combat FX + cached projectile materials (zero GPU leaks)
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    const activeFx: ActiveFx[] = [];
    const projMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const getBoltMaterial = (weaponId: ArenaWeaponId | undefined, cHex: number) => {
      const key = `${weaponId ?? 'pulse-rifle'}:${cHex}`;
      let mat = projMatCache.get(key);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: cHex,
          emissive: cHex,
          emissiveIntensity: weaponId === 'rail-lance' ? 4.2 : 3.2,
        });
        projMatCache.set(key, mat);
      }
      return mat;
    };

    // Scaled planar reflection target (rendered on even frames at 0.35x res)
    const getMirrorDims = (w: number, h: number) => ({
      mw: Math.max(160, Math.floor(w * 0.35)),
      mh: Math.max(120, Math.floor(h * 0.35)),
    });
    const initMirror = getMirrorDims(width, height);
    const mirrorTarget = new THREE.WebGLRenderTarget(initMirror.mw, initMirror.mh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    wetGroundUniforms.uReflMap.value = mirrorTarget.texture;

    // Scaled SSAO Depth target (recreated cleanly on resize to prevent GL incomplete FBO errors!)
    const depthOverrideMat = new THREE.MeshDepthMaterial();
    const createDepthRt = (w: number, h: number) => {
      const dw = Math.max(160, Math.floor(w * 0.38));
      const dh = Math.max(120, Math.floor(h * 0.38));
      const rt = new THREE.WebGLRenderTarget(dw, dh, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
      rt.depthTexture = new THREE.DepthTexture(dw, dh);
      return rt;
    };
    let ssaoDepthTarget = createDepthRt(width, height);

    let composer: EffectComposer | null = null;
    let ssaoPass: ShaderPass | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let wetSsrPass: ShaderPass | null = null;
    let motionBlurPass: ShaderPass | null = null;

    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));

      ssaoPass = new ShaderPass(SsaoShader);
      ssaoPass.uniforms.tDepth.value = ssaoDepthTarget.depthTexture;
      ssaoPass.uniforms.uNear.value = camera.near;
      ssaoPass.uniforms.uFar.value = camera.far;
      ssaoPass.uniforms.uResolution.value.set(width, height);
      composer.addPass(ssaoPass);

      bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.35, 0.86);
      composer.addPass(bloomPass);

      wetSsrPass = new ShaderPass(WetSsrShader);
      composer.addPass(wetSsrPass);

      motionBlurPass = new ShaderPass(MotionBlurShader);
      composer.addPass(motionBlurPass);

      composer.addPass(new OutputPass());
    }

    // ResizeObserver wrapped in rAF & delta-thresholded to prevent loop errors & FBO churn
    let resizeRaf = 0;
    let prevW = width;
    let prevH = height;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        if (disposed) return;
        const w = Math.max(container.clientWidth, 320);
        const h = Math.max(container.clientHeight, 240);
        if (Math.abs(w - prevW) <= 2 && Math.abs(h - prevH) <= 2) return;
        prevW = w;
        prevH = h;

        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        const dpr = renderer.getPixelRatio();
        wetGroundUniforms.uResolution.value.set(w * dpr, h * dpr);

        const md = getMirrorDims(w, h);
        mirrorTarget.setSize(md.mw, md.mh);

        // Recreate depth target + depthTexture safely instead of setSize()
        ssaoDepthTarget.depthTexture?.dispose();
        ssaoDepthTarget.dispose();
        ssaoDepthTarget = createDepthRt(w, h);
        if (ssaoPass) {
          ssaoPass.uniforms.tDepth.value = ssaoDepthTarget.depthTexture;
          ssaoPass.uniforms.uResolution.value.set(w, h);
        }

        if (composer) {
          composer.setSize(w, h);
          bloomPass?.setSize(w, h);
        }
      });
    });
    ro.observe(container);

    // Camera pointer orbit + wheel zoom + click shoot
    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0 && document.pointerLockElement === dom) {
        handleFireWeaponRef.current();
        return;
      }
      camOrbitRef.current.dragging = true;
      camOrbitRef.current.lastX = e.clientX;
      camOrbitRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === dom) {
        camOrbitRef.current.yaw -= e.movementX * 0.0032;
        camOrbitRef.current.pitch = Math.max(0.08, Math.min(1.05, camOrbitRef.current.pitch + e.movementY * 0.0026));
      } else if (camOrbitRef.current.dragging) {
        const dx = e.clientX - camOrbitRef.current.lastX;
        const dy = e.clientY - camOrbitRef.current.lastY;
        camOrbitRef.current.lastX = e.clientX;
        camOrbitRef.current.lastY = e.clientY;
        camOrbitRef.current.yaw -= dx * 0.005;
        camOrbitRef.current.pitch = Math.max(0.08, Math.min(1.05, camOrbitRef.current.pitch + dy * 0.004));
      }
    };
    const onPointerUp = () => {
      camOrbitRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camOrbitRef.current.dist = Math.max(5.5, Math.min(22, camOrbitRef.current.dist + e.deltaY * 0.01));
    };
    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === dom);
    };
    const onPointerLockError = () => {
      setPointerLocked(false);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameIndex = 0;
    let labelTick = 0;
    let lastZoneSent: ArenaZoneId = 'hub';
    let lastNearbySent: string | null = null;
    let lastAppliedGraphicsVersion = -1;
    const prevCamTarget = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    const projVec = new THREE.Vector3();

    const applyLiveGraphics = (g: ArenaGraphicsSettings) => {
      const normAmt = g.normalRelief === 'high' ? 1.35 : g.normalRelief === 'medium' ? 0.85 : 0.25;
      groundMat.normalScale.set(normAmt, normAmt);
      groundMat.roughness = g.wetRoughness === 'high' ? 0.88 : g.wetRoughness === 'medium' ? 0.78 : 0.65;

      wetGroundUniforms.uReflStrength.value =
        isSoftwareGl || g.ssr === 'low' ? 0 : g.ssr === 'high' ? 0.78 : 0.45;

      if (ssaoPass) {
        ssaoPass.enabled = g.ssao !== 'low';
        ssaoPass.uniforms.uIntensity.value = g.ssao === 'high' ? 0.65 : 0.36;
        ssaoPass.uniforms.uSamples.value = g.ssao === 'high' ? 9 : 5;
      }

      const shadowsOn = g.shadows !== 'low';
      renderer.shadowMap.enabled = shadowsOn;
      sunLight.castShadow = shadowsOn;
      sunLight.shadow.radius = g.shadows === 'high' ? 4 : 1.5;

      if (wetSsrPass) {
        wetSsrPass.enabled = g.ssr !== 'low';
        wetSsrPass.uniforms.uIntensity.value = g.ssr === 'high' ? 0.34 : 0.18;
        wetSsrPass.uniforms.uSteps.value = g.ssr === 'high' ? 9 : 5;
      }

      if (motionBlurPass) {
        motionBlurPass.enabled = g.motionBlur !== 'low';
        motionBlurPass.uniforms.uStrength.value = g.motionBlur === 'high' ? 1.1 : 0.5;
        motionBlurPass.uniforms.uSamples.value = g.motionBlur === 'high' ? 8 : 4;
      }

      const rimScale = g.fresnelRim === 'high' ? 1.05 : g.fresnelRim === 'medium' ? 0.62 : 0.15;
      for (const b of fresnelBundles) {
        b.uRimStrength.value = rimScale;
      }

      fog.density = g.volumetric === 'high' ? 0.0085 : g.volumetric === 'medium' ? 0.0055 : 0.0025;
      localPlayer.rig.beamGroup.visible = g.volumetric !== 'low';

      if (bloomPass) {
        bloomPass.enabled = g.bloom !== 'low';
        bloomPass.strength = g.bloom === 'high' ? 0.52 : 0.28;
        bloomPass.radius = g.bloom === 'high' ? 0.44 : 0.24;
      }

      renderer.toneMapping = g.toneMapping === 'low' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = g.toneMapping === 'high' ? 1.1 : 0.98;
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
      lastTime = nowMs;
      elapsed += dt;
      frameIndex += 1;

      const g = graphicsRef.current;
      if (lastAppliedGraphicsVersion !== graphicsVersionRef.current) {
        lastAppliedGraphicsVersion = graphicsVersionRef.current;
        applyLiveGraphics(g);
      }

      // Sync local weapon model & recoil
      if (localPlayer.rig.currentWeaponId !== weaponIdRef.current) {
        setRigWeapon(localPlayer.rig, weaponIdRef.current);
      }
      if (localRecoilPendingRef.current) {
        localRecoilPendingRef.current = false;
        localPlayer.rig.aimRecoil = 1;
      }

      // 1. Player locomotion (camera-relative WASD + mobile stick + sprint)
      const k = keysRef.current;
      const mob = mobileVecRef.current;
      let moveRight = (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0) + mob.x;
      let moveFwd = (k['w'] || k['arrowup'] ? 1 : 0) - (k['s'] || k['arrowdown'] ? 1 : 0) - mob.y;
      const mag = Math.hypot(moveRight, moveFwd);
      if (mag > 1) {
        moveRight /= mag;
        moveFwd /= mag;
      }

      const isDashing = Boolean(k['shift'] || mob.sprint) && mag > 0.05;
      const baseSpeed = activeDuelRef.current ? 16.5 : 13.5;
      const targetSpeed = mag * (isDashing ? baseSpeed * 1.48 : baseSpeed);
      localPosRef.current.speed = THREE.MathUtils.lerp(localPosRef.current.speed, targetSpeed, Math.min(1, dt * 12));
      localPosRef.current.isDashing = isDashing;

      if (mag > 0.05) {
        const camForwardX = -Math.sin(camOrbitRef.current.yaw);
        const camForwardZ = -Math.cos(camOrbitRef.current.yaw);
        const camRightX = Math.cos(camOrbitRef.current.yaw);
        const camRightZ = -Math.sin(camOrbitRef.current.yaw);

        const dirX = camForwardX * moveFwd + camRightX * moveRight;
        const dirZ = camForwardZ * moveFwd + camRightZ * moveRight;
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        const vx = (dirX / dirLen) * localPosRef.current.speed;
        const vz = (dirZ / dirLen) * localPosRef.current.speed;

        const nextPos = clampWorldPosition(
          localPosRef.current.x + vx * dt,
          localPosRef.current.z + vz * dt,
          Boolean(activeDuelRef.current)
        );
        localPosRef.current.x = nextPos.x;
        localPosRef.current.z = nextPos.z;

        const desiredYaw = Math.atan2(dirX, dirZ);
        let diff = desiredYaw - localPosRef.current.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        localPosRef.current.yaw += diff * Math.min(1, dt * 14);
      }

      localPlayer.group.position.set(localPosRef.current.x, 0, localPosRef.current.z);
      localPlayer.group.rotation.y = localPosRef.current.yaw;

      const duel = activeDuelRef.current;
      const myUid = authUserRef.current?.id;
      const nowEpoch = Date.now();
      const myShieldOn = Boolean(
        duel &&
          myUid &&
          ((duel.p1Id === myUid && duel.p1ShieldUntil > nowEpoch) ||
            (duel.p2Id === myUid && duel.p2ShieldUntil > nowEpoch))
      );

      animateExoVanguard(localPlayer.rig, dt, elapsed, localPosRef.current.speed, myShieldOn, isDashing);

      const curZone = resolveZoneAt(localPosRef.current.x, localPosRef.current.z, Boolean(duel));
      if (curZone !== lastZoneSent) {
        lastZoneSent = curZone;
        setZone(curZone);
      }
      const nearNode = duel ? null : findNearbyExploreNode(localPosRef.current.x, localPosRef.current.z);
      const nearId = nearNode?.id ?? null;
      if (nearId !== lastNearbySent) {
        lastNearbySent = nearId;
        setNearbyExploreId(nearId);
      }

      // 2. Sync & animate real remote players + equipped weapons
      const activeIds = new Set<string>();
      for (const rp of playersRef.current) {
        if (rp.userId === myUid) continue;
        activeIds.add(rp.userId);
        let actor = remoteActors.get(rp.userId);
        if (!actor) {
          const built = createExoVanguardModel({
            accentHex: rp.duelId ? 0xf43f5e : rp.pvpEnabled ? 0xa855f7 : 0x94a3b8,
            isLocal: false,
            fresnelBundles,
          });
          setRigWeapon(built.rig, rp.weaponId ?? 'pulse-rifle');
          built.group.position.set(rp.x, 0, rp.z);
          scene.add(built.group);
          actor = {
            group: built.group,
            rig: built.rig,
            targetX: rp.x,
            targetZ: rp.z,
            targetYaw: rp.yaw,
            speed: rp.speed,
          };
          remoteActors.set(rp.userId, actor);
        }
        if (rp.weaponId && actor.rig.currentWeaponId !== rp.weaponId) {
          setRigWeapon(actor.rig, rp.weaponId);
        }
        actor.targetX = rp.x;
        actor.targetZ = rp.z;
        actor.targetYaw = rp.yaw;
        actor.speed = rp.speed;

        actor.group.position.x = THREE.MathUtils.lerp(actor.group.position.x, actor.targetX, Math.min(1, dt * 10));
        actor.group.position.z = THREE.MathUtils.lerp(actor.group.position.z, actor.targetZ, Math.min(1, dt * 10));
        actor.group.rotation.y = actor.targetYaw;

        const rpShieldOn = Boolean(
          duel &&
            ((duel.p1Id === rp.userId && duel.p1ShieldUntil > nowEpoch) ||
              (duel.p2Id === rp.userId && duel.p2ShieldUntil > nowEpoch))
        );
        animateExoVanguard(actor.rig, dt, elapsed, actor.speed, rpShieldOn, false);
      }

      for (const [uid, actor] of remoteActors.entries()) {
        if (!activeIds.has(uid)) {
          scene.remove(actor.group);
          remoteActors.delete(uid);
        }
      }

      // 3. Consume queued combat events -> spawn 3D weapon bolts & rings
      while (pendingEventQueueRef.current.length > 0) {
        const ev = pendingEventQueueRef.current.shift()!;
        const cHex = new THREE.Color(ev.color).getHex();
        if (ev.kind === 'bolt') {
          const weaponDef = getArenaWeapon(ev.weaponId);
          const bolt = createWeaponProjectileMesh(ev.weaponId, cHex);
          if (Array.isArray(bolt.material)) bolt.material.forEach((m) => m.dispose());
          else bolt.material.dispose();
          bolt.material = getBoltMaterial(ev.weaponId, cHex);
          bolt.position.set(ev.x, 1.25, ev.z);
          bolt.rotation.y = Math.atan2(ev.dx ?? 0, ev.dz ?? 1);
          fxGroup.add(bolt);
          activeFx.push({
            mesh: bolt,
            kind: 'bolt',
            vx: (ev.dx ?? 0) * weaponDef.projectileSpeed,
            vz: (ev.dz ?? 1) * weaponDef.projectileSpeed,
            bornAt: elapsed,
            ttl: weaponDef.id === 'rail-lance' ? 0.52 : weaponDef.id === 'scatter-blaster' ? 0.36 : 0.68,
          });
        } else if (ev.kind === 'nova') {
          const nova = createArcNovaRingMesh(cHex);
          nova.position.set(ev.x, 0.35, ev.z);
          fxGroup.add(nova);
          activeFx.push({
            mesh: nova,
            kind: 'nova',
            vx: 0,
            vz: 0,
            bornAt: elapsed,
            ttl: 0.52,
          });
        } else if (ev.kind === 'hit') {
          const burst = createArcNovaRingMesh(0xfbbf24);
          burst.position.set(ev.x, 1.35, ev.z);
          burst.scale.setScalar(0.6);
          fxGroup.add(burst);
          activeFx.push({
            mesh: burst,
            kind: 'hit',
            vx: 0,
            vz: 0,
            bornAt: elapsed,
            ttl: 0.32,
          });
        }
      }

      for (let i = activeFx.length - 1; i >= 0; i--) {
        const fx = activeFx[i];
        const age = elapsed - fx.bornAt;
        if (age >= fx.ttl) {
          fxGroup.remove(fx.mesh);
          if (fx.kind !== 'bolt' && fx.mesh instanceof THREE.Mesh) {
            (fx.mesh.material as THREE.Material).dispose();
          }
          activeFx.splice(i, 1);
          continue;
        }
        if (fx.kind === 'bolt') {
          fx.mesh.position.x += fx.vx * dt;
          fx.mesh.position.z += fx.vz * dt;
        } else if (fx.kind === 'nova') {
          const p = age / fx.ttl;
          fx.mesh.scale.setScalar(1 + p * 9.2);
          const m = (fx.mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;
          m.opacity = 1 - p;
        } else if (fx.kind === 'hit') {
          const p = age / fx.ttl;
          fx.mesh.scale.setScalar(0.7 + p * 2.6);
        }
      }

      // 4. Animate world landmarks, rain & camera
      quantumSpire.update(elapsed);
      for (const s of afkSanctuaries) s.update(elapsed);
      for (const l of exploreLandmarks) {
        const lastClaim = exploreCooldownsRef.current[l.def.id] ?? 0;
        l.built.setReady(nowEpoch - lastClaim >= EXPLORE_COOLDOWN_MS);
        l.built.update(elapsed);
      }
      duelColiseum.update(elapsed);

      const dist = camOrbitRef.current.dist;
      const horizDist = Math.cos(camOrbitRef.current.pitch) * dist;
      const vertDist = Math.sin(camOrbitRef.current.pitch) * dist + 1.85;
      const targetCamX = localPosRef.current.x + Math.sin(camOrbitRef.current.yaw) * horizDist;
      const targetCamZ = localPosRef.current.z + Math.cos(camOrbitRef.current.yaw) * horizDist;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, Math.min(1, dt * 11));
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, vertDist, Math.min(1, dt * 11));
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, Math.min(1, dt * 11));

      const lookTarget = tmpVec.set(localPosRef.current.x, 1.45, localPosRef.current.z);
      camera.lookAt(lookTarget);

      const targetFov = isDashing ? 71 : 62;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 8));
        camera.updateProjectionMatrix();
      }

      const rainCount = g.rain === 'high' ? 6800 : g.rain === 'medium' ? 3200 : 900;
      const rainOpacity = g.rain === 'high' ? 0.5 : g.rain === 'medium' ? 0.36 : 0.22;
      rainSys.update(elapsed, camera.position, rainCount, rainOpacity);

      wetGroundUniforms.uTime.value = elapsed;
      if (wetSsrPass) {
        wetSsrPass.uniforms.uTime.value = elapsed;
      }
      if (motionBlurPass) {
        const moveVel = localPosRef.current.speed / 22;
        const deltaCam = lookTarget.distanceTo(prevCamTarget);
        const blurMag = Math.min(0.032, (isDashing ? 0.018 : 0.004) * moveVel + deltaCam * 0.0025);
        motionBlurPass.uniforms.uVelocity.value.set(0, blurMag);
      }
      prevCamTarget.copy(lookTarget);

      // Project remote player 3D nameplates (skip React state updates when world is solo)
      labelTick += dt;
      if (labelTick >= 0.08) {
        labelTick = 0;
        if (remoteActors.size === 0) {
          if (hadLabelsRef.current) {
            hadLabelsRef.current = false;
            setProjectedLabels([]);
          }
        } else {
          const w = renderer.domElement.clientWidth;
          const h = renderer.domElement.clientHeight;
          const nextLabels: ProjectedLabel[] = [];
          for (const rp of playersRef.current) {
            if (rp.userId === myUid) continue;
            const actor = remoteActors.get(rp.userId);
            if (!actor) continue;
            projVec.copy(actor.group.position);
            projVec.y += 2.35;
            projVec.project(camera);
            if (projVec.z > 0 && projVec.z < 1) {
              const sx = (projVec.x * 0.5 + 0.5) * w;
              const sy = (-projVec.y * 0.5 + 0.5) * h;
              if (sx > -40 && sx < w + 40 && sy > -20 && sy < h + 20) {
                nextLabels.push({
                  userId: rp.userId,
                  username: rp.username,
                  level: rp.level,
                  x: sx,
                  y: sy,
                  pvpEnabled: rp.pvpEnabled,
                  status: rp.status,
                  zone: rp.zone,
                });
              }
            }
          }
          hadLabelsRef.current = nextLabels.length > 0;
          setProjectedLabels(nextLabels);
        }
      }

      // Alternating-frame planar puddle reflections (even frames, 0.35x res)
      if (!isSoftwareGl && g.ssr !== 'low' && frameIndex % 2 === 0) {
        mirrorCamera.fov = camera.fov;
        mirrorCamera.aspect = camera.aspect;
        mirrorCamera.near = camera.near;
        mirrorCamera.far = camera.far;
        mirrorCamera.updateProjectionMatrix();
        mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
        mirrorCamera.lookAt(lookTarget.x, -lookTarget.y, lookTarget.z);

        groundMesh.visible = false;
        rainSys.points.visible = false;
        renderer.setRenderTarget(mirrorTarget);
        renderer.clear();
        renderer.render(scene, mirrorCamera);
        renderer.setRenderTarget(null);
        groundMesh.visible = true;
        rainSys.points.visible = true;
      }

      // Alternating-frame lightweight depth-only SSAO pass (odd frames, 0.38x res)
      if (!isSoftwareGl && g.ssao !== 'low' && ssaoPass && frameIndex % 2 === 1) {
        rainSys.points.visible = false;
        scene.overrideMaterial = depthOverrideMat;
        renderer.setRenderTarget(ssaoDepthTarget);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        scene.overrideMaterial = null;
        rainSys.points.visible = true;
      }

      if (isSoftwareGl || !composer) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }

      if (isSoftwareGl) {
        setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 0);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      if (document.pointerLockElement === dom) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
      for (const m of projMatCache.values()) m.dispose();
      projMatCache.clear();
      depthOverrideMat.dispose();
      composer?.dispose();
      bloomPass?.dispose();
      ssaoDepthTarget.depthTexture?.dispose();
      ssaoDepthTarget.dispose();
      mirrorTarget.dispose();
      envTarget.dispose();
      pmrem.dispose();
      asphaltMaps.dispose();
      concreteMaps.dispose();
      rainSys.dispose();
      starGeo.dispose();
      starMat.dispose();
      groundMesh.geometry.dispose();
      groundMat.dispose();
      renderer.dispose();
      if (container.contains(dom)) container.removeChild(dom);
    };
  }, [open]);

  if (!open) return null;

  const isTr = lang === 'tr';
  const nearbyNode = nearbyExploreId ? EXPLORE_NODES.find((n) => n.id === nearbyExploreId) ?? null : null;
  const nearClaimAt = nearbyNode ? exploreCooldowns[nearbyNode.id] ?? 0 : 0;
  const nearCooldownLeft = nearbyNode ? Math.max(0, Math.ceil((nearClaimAt + EXPLORE_COOLDOWN_MS - nowTick) / 1000)) : 0;
  const otherPlayers = players.filter((p) => p.userId !== authUser?.id);
  const incomingInvites = pendingInvites.filter((i) => i.recipientId === authUser?.id);

  const zoneLabel =
    zone === 'duel'
      ? isTr
        ? '1v1 Düello Arenası'
        : '1v1 Duel Coliseum'
      : zone === 'afk'
      ? isTr
        ? 'AFK Kazanç Bölgesi (+2 BXC / 5sn)'
        : 'AFK Sanctuary (+2 BXC / 5s)'
      : zone === 'explore'
      ? nearbyNode?.name[lang] ?? (isTr ? 'Keşif Bölgesi' : 'Explore Zone')
      : isTr
      ? 'Merkez Kozmik Meydan'
      : 'Quantum Central Plaza';

  const duelSecondsLeft = activeDuel
    ? Math.max(0, Math.ceil((activeDuel.endsAt - nowTick) / 1000))
    : 0;

  return (
    <div
      className="fixed inset-0 z-[95] flex flex-col overflow-hidden bg-[#040712] text-slate-100 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="BURXK Arena 3D"
    >
      {/* Isolated WebGL Viewport */}
      <div ref={canvasMountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

      {/* Projected 3D Player Nameplates */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {projectedLabels.map((lbl) => (
          <button
            key={lbl.userId}
            type="button"
            onClick={() => {
              const found = players.find((p) => p.userId === lbl.userId) ?? null;
              setSelectedPilot(found);
            }}
            style={{ transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)` }}
            className="pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 rounded-lg border border-white/18 bg-[#070b17]/88 px-2 py-0.5 text-[11px] font-medium text-white shadow-lg transition hover:border-cyan-400 cursor-pointer"
          >
            <span className="font-mono text-[10px] text-cyan-300">Lv.{lbl.level}</span>
            <span>@{lbl.username}</span>
            {lbl.pvpEnabled && lbl.status !== 'in_duel' && (
              <Swords className="h-3 w-3 text-rose-400" aria-hidden="true" />
            )}
          </button>
        ))}
      </div>

      {/* TOP BAR HUD (minimal crisp glass-free over WebGL) */}
      <header className="pointer-events-none relative z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:px-5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/12 bg-[#060914]/90 px-3 py-2 shadow-xl">
          <span className="font-display text-sm font-bold tracking-wide text-white">BURXK ARENA</span>
          <span className="h-4 w-px bg-white/12" />
          <span className="inline-flex items-center gap-1 font-mono text-xs text-cyan-300 tabular-nums">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {players.length} {isTr ? 'Çevrimiçi' : 'Online'}
          </span>
          <span className="h-4 w-px bg-white/12 hidden sm:inline-block" />
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-300">
            <Compass className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            {zoneLabel}
          </span>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Live BXC Balance + Score */}
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/35 bg-[#060914]/92 px-3 py-2 font-mono text-xs tabular-nums">
            <span className="font-bold text-amber-300">◈ {serverBxc.toLocaleString()} BXC</span>
            {profile && (
              <>
                <span className="h-3.5 w-px bg-white/12" />
                <span className="text-violet-200">
                  Lv.{profile.level} · {profile.score} XP
                </span>
              </>
            )}
          </div>

          {/* PvP Invite Toggle */}
          {authUser && (
            <button
              type="button"
              onClick={handleTogglePvp}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                profile?.pvpEnabled !== false
                  ? 'border-emerald-400/40 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/28'
                  : 'border-rose-400/40 bg-rose-500/18 text-rose-200 hover:bg-rose-500/28'
              }`}
            >
              <Swords className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {profile?.pvpEnabled !== false
                  ? isTr
                    ? 'PvP Açık'
                    : 'PvP Open'
                  : isTr
                  ? 'PvP Kapalı'
                  : 'PvP Off'}
              </span>
            </button>
          )}

          {/* Pointer Lock Mouse Aim Toggle */}
          <button
            type="button"
            onClick={() => {
              const canvas = canvasMountRef.current?.querySelector('canvas');
              if (!canvas) return;
              if (document.pointerLockElement === canvas) {
                try {
                  document.exitPointerLock?.();
                } catch {
                  // ignore
                }
              } else {
                try {
                  const maybePromise = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
                  if (maybePromise && typeof maybePromise.catch === 'function') {
                    maybePromise.catch(() => {});
                  }
                } catch {
                  // ignore pointer lock restrictions in embedded frames
                }
              }
            }}
            className={`hidden md:inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              pointerLocked
                ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                : 'border-white/12 bg-[#060914]/90 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pointerLocked ? 'ESC: Serbest' : isTr ? 'Fare Kilidi' : 'Lock Cam'}</span>
          </button>

          {/* Drawer Triggers */}
          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'players' ? 'none' : 'players'))}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              drawer === 'players'
                ? 'border-violet-400 bg-violet-500/25 text-white'
                : 'border-white/12 bg-[#060914]/90 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span className="hidden sm:inline">{isTr ? 'Oyuncular' : 'Players'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'history' ? 'none' : 'history'))}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              drawer === 'history'
                ? 'border-violet-400 bg-violet-500/25 text-white'
                : 'border-white/12 bg-[#060914]/90 text-slate-200 hover:bg-white/10'
            }`}
          >
            <History className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">{isTr ? 'Maçlar' : 'Matches'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'graphics' ? 'none' : 'graphics'))}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              drawer === 'graphics'
                ? 'border-cyan-400 bg-cyan-500/25 text-white'
                : 'border-white/12 bg-[#060914]/90 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Sliders className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span className="hidden sm:inline">{isTr ? 'Grafik (12)' : 'Graphics (12)'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={isTr ? 'Arenadan Çık' : 'Exit Arena'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/18 text-rose-200 transition hover:bg-rose-500/30 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Guest Login Callout */}
      {!authUser && (
        <div className="pointer-events-auto relative z-20 mx-auto mt-1 flex items-center gap-3 rounded-xl border border-amber-400/40 bg-[#080c18]/92 px-4 py-2 text-xs shadow-xl">
          <span className="text-slate-200">
            {isTr
              ? 'Misafir olarak 3D dünyayı gezebilirsin. AFK BXC, Keşif puanı ve 1v1 PvP için giriş yap.'
              : 'Exploring as guest. Sign in to earn AFK BXC, Discovery XP & 1v1 PvP duels.'}
          </span>
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isTr ? 'Giriş Yap' : 'Sign In'}</span>
          </button>
        </div>
      )}

      {/* Incoming 1v1 Duel Invites */}
      {incomingInvites.length > 0 && !activeDuel && (
        <div className="pointer-events-auto absolute top-20 left-1/2 z-30 flex w-[92%] max-w-md -translate-x-1/2 flex-col gap-2">
          {incomingInvites.map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/50 bg-[#090d1c]/95 p-3.5 shadow-2xl"
            >
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Swords className="h-4 w-4 text-rose-400" aria-hidden="true" />
                  <span>
                    @{inv.senderUsername} (Lv.{inv.senderLevel})
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  {isTr ? 'Seni 1v1 Düelloya davet ediyor (+50 BXC)!' : 'Challenges you to a 1v1 Duel (+50 BXC)!'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRespondInvite(inv.id, true)}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  {isTr ? 'Kabul Et' : 'Accept'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleRespondInvite(inv.id, false)}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  {isTr ? 'Reddet' : 'Decline'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ACTIVE 1v1 DUEL HUD */}
      {activeDuel && authUser && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex flex-col items-center gap-2 px-4">
          <div className="pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-2xl border border-rose-400/35 bg-[#070a15]/92 px-4 py-3 shadow-2xl">
            <div className="flex-1 min-w-0">
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="truncate text-cyan-300">@{activeDuel.p1Username}</span>
                <span className="font-mono text-white tabular-nums">{activeDuel.p1Hp} HP</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-cyan-400 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, activeDuel.p1Hp))}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col items-center shrink-0 px-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-rose-300">1v1</span>
              <span className="font-mono text-lg font-bold text-white tabular-nums">{duelSecondsLeft}s</span>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="font-mono text-white tabular-nums">{activeDuel.p2Hp} HP</span>
                <span className="truncate text-rose-300">@{activeDuel.p2Username}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="ml-auto h-full rounded-full bg-rose-400 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, activeDuel.p2Hp))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Duel Ability Bar */}
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/12 bg-[#070a15]/90 p-1.5">
            <button
              type="button"
              onClick={handleFireWeapon}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{getArenaWeapon(selectedWeaponId).name[lang]} [Space]</span>
            </button>
            <button
              type="button"
              onClick={() => void triggerDuelAction('nova')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/30 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTr ? 'Arc Nova [R]' : 'Arc Nova [R]'}</span>
            </button>
            <button
              type="button"
              onClick={() => void triggerDuelAction('shield')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTr ? 'Kalkan [Q]' : 'Shield [Q]'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Finished Duel Result Modal */}
      {finishedDuel && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#080c18] p-6 text-center shadow-2xl">
            <Award className="mx-auto h-10 w-10 text-amber-300 mb-3" aria-hidden="true" />
            <h3 className="font-display text-xl font-bold text-white">
              {finishedDuel.winnerId === null
                ? isTr
                  ? 'Beraberlik!'
                  : 'Match Draw!'
                : finishedDuel.winnerId === authUser?.id
                ? isTr
                  ? 'Zafer Senin!'
                  : 'Victory!'
                : isTr
                ? 'Düello Tamamlandı'
                : 'Duel Complete'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-300">
              @{finishedDuel.p1Username} ({finishedDuel.p1Hp} HP) vs @{finishedDuel.p2Username} ({finishedDuel.p2Hp} HP)
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3 font-mono text-xs">
              {finishedDuel.winnerId === authUser?.id && finishedDuel.rewardBxc > 0 ? (
                <span className="font-bold text-amber-300">
                  +◈ {finishedDuel.rewardBxc} BXC · +100 XP
                </span>
              ) : finishedDuel.winnerId === null ? (
                <span className="text-slate-300">
                  {isTr ? 'Beraberlikte galibiyet BXC ödülü verilmez.' : 'No victory reward on draws.'}
                </span>
              ) : finishedDuel.winnerId === authUser?.id ? (
                <span className="text-amber-200">
                  {isTr
                    ? `Ödül kuralı: ${finishedDuel.rewardNote}`
                    : `Reward note: ${finishedDuel.rewardNote}`}
                </span>
              ) : (
                <span className="text-slate-400">
                  {isTr ? 'Kaybedene galibiyet ödülü verilmez.' : 'No win reward for defeat.'}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFinishedDuel(null)}
              className="mt-5 w-full rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 py-2.5 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
            >
              {isTr ? "Hub'a Dön" : 'Return to Plaza'}
            </button>
          </div>
        </div>
      )}

      {/* Bot-Protection Verification Modal (triggers every 10 AFK claims) */}
      {challengeCode && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/45 bg-[#080c18] p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-300 mb-2">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold">
                {isTr ? 'AFK Bot Koruması Doğrulaması' : 'AFK Human Verification'}
              </h3>
            </div>
            <p className="text-xs text-slate-300 mb-3">
              {isTr
                ? `Devam etmek için aşağıdaki sembolü seç:`
                : `Select the matching seal to continue earning:`}{' '}
              <strong className="font-mono text-amber-200">{challengeCode}</strong>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {ARENA_CHALLENGE_GLYPHS.map((g) => (
                <button
                  key={g.code}
                  type="button"
                  onClick={() => void handleVerifyBotGlyph(g.code)}
                  className="rounded-xl border border-white/14 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-white hover:border-amber-400 hover:bg-amber-500/15 cursor-pointer"
                >
                  <span className="block font-mono text-amber-300">{g.code}</span>
                  <span className="text-[10px] text-slate-400">{g.label[lang]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Clicked Player Profile Action Card */}
      {selectedPilot && (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 z-30 w-72 -translate-x-1/2 rounded-2xl border border-cyan-400/40 bg-[#070b18]/95 p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display text-sm font-bold text-white">@{selectedPilot.username}</p>
              <p className="font-mono text-[11px] text-cyan-300">
                Lv.{selectedPilot.level} · {selectedPilot.zone.toUpperCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPilot(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={!selectedPilot.pvpEnabled || selectedPilot.status === 'in_duel'}
              onClick={() => void handleSendInvite(selectedPilot.userId)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-40 cursor-pointer"
            >
              <Swords className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {selectedPilot.pvpEnabled
                  ? isTr
                    ? '1v1 Düello Başlat'
                    : 'Challenge 1v1'
                  : isTr
                  ? 'PvP Kapalı'
                  : 'PvP Disabled'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* RIGHT SLIDE DRAWERS: Players / Match History / 12-Effect Graphics Settings */}
      {drawer !== 'none' && (
        <aside className="pointer-events-auto absolute top-20 right-3 bottom-20 z-30 flex w-[92%] max-w-sm flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#070b18]/94 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-sm font-bold text-white">
              {drawer === 'players'
                ? isTr
                  ? `Çevrimiçi Pilotlar (${players.length})`
                  : `Online Pilots (${players.length})`
                : drawer === 'history'
                ? isTr
                  ? 'Profil & Maç Geçmişi'
                  : 'Profile & Match History'
                : isTr
                ? '12 Grafik Efekti Kontrolü'
                : '12 Visual Effects Quality'}
            </h3>
            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {drawer === 'players' && (
              <>
                {otherPlayers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    {isTr
                      ? 'Şu anda arenada senden başka aktif pilot yok. İkinci bir hesapla katılarak 1v1 düello başlatabilirsin.'
                      : 'No other live pilots in the plaza right now. Join from another account to start a real 1v1 duel.'}
                  </p>
                ) : (
                  otherPlayers.map((p) => (
                    <div
                      key={p.userId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">@{p.username}</p>
                        <p className="font-mono text-[10px] text-slate-400">
                          Lv.{p.level} · {p.zone.toUpperCase()} ·{' '}
                          {p.status === 'in_duel'
                            ? isTr
                              ? 'Düelloda'
                              : 'In Duel'
                            : p.pvpEnabled
                            ? isTr
                              ? 'PvP Açık'
                              : 'PvP On'
                            : isTr
                            ? 'PvP Kapalı'
                            : 'PvP Off'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!p.pvpEnabled || p.status === 'in_duel' || !authUser}
                        onClick={() => void handleSendInvite(p.userId)}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-500/85 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-400 disabled:opacity-40 cursor-pointer"
                      >
                        <Swords className="h-3 w-3" aria-hidden="true" />
                        <span>1v1</span>
                      </button>
                    </div>
                  ))
                )}
              </>
            )}

            {drawer === 'history' && (
              <>
                {profile && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isTr ? 'Galibiyet / Mağlubiyet / Berabere' : 'W / L / D'}</span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {profile.wins} / {profile.losses} / {profile.draws}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isTr ? 'Günlük AFK Kazancı' : 'Daily AFK BXC'}</span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        {profile.afkBxcToday} / {profile.afkDailyLimit} BXC
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isTr ? 'Keşif Puanı & Noktası' : 'Score & Nodes'}</span>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {profile.score} XP ({profile.explorations})
                      </span>
                    </div>
                  </div>
                )}

                <p className="pt-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  {isTr ? 'Son 1v1 Maç Kayıtları' : 'Recent 1v1 Matches'}
                </p>
                {recentMatches.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    {isTr ? 'Henüz tamamlanmış 1v1 maç yok.' : 'No completed 1v1 matches yet.'}
                  </p>
                ) : (
                  recentMatches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-xs"
                    >
                      <div className="flex justify-between font-semibold text-white">
                        <span>
                          @{m.p1Username} vs @{m.p2Username}
                        </span>
                        <span className="font-mono text-amber-300 tabular-nums">
                          {m.rewardBxc > 0 ? `+◈${m.rewardBxc}` : '0 BXC'}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {m.isDraw
                          ? isTr
                            ? 'Berabere'
                            : 'Draw'
                          : `${isTr ? 'Kazanan' : 'Winner'}: @${m.winnerUsername ?? '?'}`}{' '}
                        · {m.durationSec}s
                      </p>
                    </div>
                  ))
                )}
              </>
            )}

            {drawer === 'graphics' && (
              <>
                <div className="grid grid-cols-3 gap-1.5 pb-1">
                  {(['low', 'medium', 'high'] as EffectQuality[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGraphics(buildQualitySettings(preset))}
                      className={`rounded-xl border py-2 text-xs font-semibold uppercase transition cursor-pointer ${
                        graphics.preset === preset
                          ? 'border-cyan-400 bg-cyan-500/25 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      {preset === 'low'
                        ? isTr
                          ? 'Düşük'
                          : 'Low'
                        : preset === 'medium'
                        ? isTr
                          ? 'Orta'
                          : 'Medium'
                        : isTr
                        ? 'Yüksek'
                        : 'High'}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  {EFFECT_LABELS.map((eff) => (
                    <div
                      key={eff.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2"
                    >
                      <span className="text-[11px] font-medium text-slate-200">
                        {isTr ? eff.tr : eff.en}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {(['low', 'medium', 'high'] as EffectQuality[]).map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() =>
                              setGraphics((prev) => ({
                                ...prev,
                                [eff.key]: q,
                              }))
                            }
                            className={`rounded-md px-2 py-1 font-mono text-[10px] uppercase cursor-pointer ${
                              graphics[eff.key] === q
                                ? 'bg-cyan-500 text-slate-950 font-bold'
                                : 'bg-white/5 text-slate-400 hover:text-white'
                            }`}
                          >
                            {q === 'low' ? 'L' : q === 'medium' ? 'M' : 'H'}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {/* ZONE ACTION BANNERS (AFK / Explore) & CONTROLS FOOTER */}
      <footer className="pointer-events-none relative z-20 mt-auto flex flex-col items-center gap-2 p-3 sm:px-5">
        {/* AFK Zone Progress Pill */}
        {zone === 'afk' && authUser && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-400/45 bg-[#080b16]/94 px-4 py-2 text-xs shadow-xl">
            <Activity className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-200">
                {isTr ? 'AFK Kazanç Alanı' : 'AFK Sanctuary'}{' '}
                {afkFeedback && <span className="ml-1.5 font-mono text-emerald-300">{afkFeedback}</span>}
              </p>
              <div className="mt-1 h-1.5 w-44 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-200"
                  style={{ width: `${Math.min(100, (afkProgressMs / AFK_INTERVAL_MS) * 100)}%` }}
                />
              </div>
            </div>
            <span className="font-mono text-[11px] text-slate-300 tabular-nums">
              {profile?.afkBxcToday ?? 0}/{profile?.afkDailyLimit ?? 120} BXC
            </span>
          </div>
        )}

        {/* Explore Node Action Banner */}
        {nearbyNode && !activeDuel && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-cyan-400/45 bg-[#080c18]/94 px-4 py-2.5 text-xs shadow-xl">
            <Compass className="h-4 w-4 text-cyan-300 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-white">{nearbyNode.name[lang]}</p>
              <p className="text-[11px] text-slate-400">{nearbyNode.subtitle[lang]}</p>
            </div>
            {nearCooldownLeft > 0 ? (
              <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-slate-300 tabular-nums">
                {nearCooldownLeft}s
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleClaimExplore()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-300 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isTr ? 'Keşfet (+1 BXC) [E]' : 'Claim (+1 BXC) [E]'}</span>
              </button>
            )}
          </div>
        )}

        {/* Weapon Arsenal Hotbar (Slots 1-4 + Fire) */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#060914]/92 p-1.5 shadow-xl">
          {ARENA_WEAPONS.map((w) => {
            const active = selectedWeaponId === w.id;
            const elapsedShot = Math.max(0, nowTick - (lastFiredAtRef.current[w.id] || 0));
            const cdPct = active && lastShotAt > 0 && elapsedShot < w.cooldownMs
              ? Math.max(0, 100 - (elapsedShot / w.cooldownMs) * 100)
              : 0;
            return (
              <button
                key={w.id}
                type="button"
                title={w.role[lang]}
                onClick={() => {
                  setSelectedWeaponId(w.id);
                  soundEngine.playClick();
                }}
                className={`relative overflow-hidden flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer ${
                  active
                    ? 'border-cyan-400/70 bg-white/10 text-white shadow-md'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                {cdPct > 0 && (
                  <span
                    className="pointer-events-none absolute inset-y-0 left-0 bg-cyan-400/20"
                    style={{ width: `${cdPct}%` }}
                  />
                )}
                <span
                  className="relative flex h-5 w-5 items-center justify-center rounded-md font-mono text-[10px] font-bold text-slate-950"
                  style={{ backgroundColor: w.color }}
                >
                  {w.slot}
                </span>
                <span className="relative">
                  <span className="block text-[11px] font-semibold leading-tight">{w.name[lang]}</span>
                  <span className="block font-mono text-[9px] text-slate-400">
                    {w.damage * w.pellets} DMG · {w.range}m
                  </span>
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleFireWeapon}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 px-3 py-2 text-xs font-bold text-white shadow-md hover:brightness-110 active:scale-95 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isTr ? 'Ateşle [Space]' : 'Fire [Space]'}</span>
          </button>
        </div>

        {/* Bottom Dock: Controls Legend + Touch Controls */}
        <div className="flex w-full items-end justify-between gap-3">
          {/* Compact Touch Pad on Mobile */}
          <div className="pointer-events-auto flex md:hidden items-center gap-1.5 rounded-xl border border-white/12 bg-[#070a15]/88 p-1.5">
            {(['W', 'A', 'S', 'D'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onPointerDown={() => {
                  keysRef.current[k.toLowerCase()] = true;
                }}
                onPointerUp={() => {
                  keysRef.current[k.toLowerCase()] = false;
                }}
                onPointerLeave={() => {
                  keysRef.current[k.toLowerCase()] = false;
                }}
                className="h-9 w-9 rounded-lg border border-white/15 bg-white/5 font-mono text-xs font-bold text-white active:bg-cyan-500/30"
              >
                {k}
              </button>
            ))}
          </div>

          <div className="pointer-events-auto mx-auto hidden sm:flex items-center gap-4 rounded-xl border border-white/10 bg-[#060914]/88 px-4 py-1.5 font-mono text-[11px] text-slate-300">
            <span>WASD: {isTr ? 'Hareket' : 'Move'}</span>
            <span>Shift: {isTr ? 'Depar' : 'Dash'}</span>
            <span>1-4 / Space: {isTr ? 'Silah & Ateş' : 'Weapons & Fire'}</span>
            <span>E: {isTr ? 'Keşif' : 'Explore'}</span>
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <UserCheck className="h-3 w-3" aria-hidden="true" />
              {wsConnected ? 'WS' : 'SYNC'}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
