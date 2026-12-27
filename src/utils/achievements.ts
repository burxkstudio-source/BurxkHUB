import type { CosmicThemeMode } from '../data/content';

export type AchievementId = 'warp' | 'radar' | 'terminal' | 'pilot' | 'theme' | 'assistant';

export interface AchievementState {
  unlocked: AchievementId[];
  visitedThemes: CosmicThemeMode[];
}

export const ALL_ACHIEVEMENTS: AchievementId[] = [
  'warp',
  'radar',
  'terminal',
  'pilot',
  'theme',
  'assistant',
];

const STORAGE_KEY = 'burxk_achievements_v1';

export function loadAchievements(): AchievementState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlocked: [], visitedThemes: ['deep-space'] };
    const parsed = JSON.parse(raw) as Partial<AchievementState>;
    const unlocked = Array.isArray(parsed.unlocked)
      ? parsed.unlocked.filter((id): id is AchievementId => ALL_ACHIEVEMENTS.includes(id as AchievementId))
      : [];
    const visitedThemes = Array.isArray(parsed.visitedThemes)
      ? parsed.visitedThemes.filter(
          (t): t is CosmicThemeMode =>
            t === 'deep-space' || t === 'supernova' || t === 'aurora' || t === 'quartz'
        )
      : (['deep-space'] as CosmicThemeMode[]);
    return { unlocked, visitedThemes };
  } catch {
    return { unlocked: [], visitedThemes: ['deep-space'] };
  }
}

function saveAchievements(state: AchievementState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage issues
  }
}

export function unlockAchievement(
  current: AchievementState,
  id: AchievementId
): { state: AchievementState; newlyUnlocked: boolean } {
  if (current.unlocked.includes(id)) {
    return { state: current, newlyUnlocked: false };
  }
  const next: AchievementState = {
    ...current,
    unlocked: [...current.unlocked, id],
  };
  saveAchievements(next);
  return { state: next, newlyUnlocked: true };
}

export function recordThemeVisit(
  current: AchievementState,
  theme: CosmicThemeMode
): { state: AchievementState; newlyUnlocked: boolean } {
  const visitedThemes = current.visitedThemes.includes(theme)
    ? current.visitedThemes
    : [...current.visitedThemes, theme];
  const updated: AchievementState = { ...current, visitedThemes };
  if (visitedThemes.length >= 4 && !updated.unlocked.includes('theme')) {
    updated.unlocked = [...updated.unlocked, 'theme'];
    saveAchievements(updated);
    return { state: updated, newlyUnlocked: true };
  }
  saveAchievements(updated);
  return { state: updated, newlyUnlocked: false };
}
