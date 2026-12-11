import { asArray, asRecord, idOf, pickBool, pickNum, pickStr, type AnyRecord } from './normalize';
import type { GradientName } from '../components/design/theme';
import type { IconName } from '../components/design/Icon';
import type { GameType } from '../features/learning/api';

/** Tên song ngữ từ DTO backend (titleVi/titleEn, nameVi/nameEn...). */
export function localized(rec: AnyRecord, language: string, fallback = ''): string {
  const en = language.startsWith('en');
  const vi = pickStr(rec, ['titleVi', 'nameVi', 'promptVi', 'title', 'name', 'displayName']);
  const enText = pickStr(rec, ['titleEn', 'nameEn', 'promptEn', 'title', 'name', 'displayName']);
  return (en ? enText || vi : vi || enText) || fallback;
}

export interface GameProfile {
  hearts: number;
  maxHearts: number;
  unlimitedHearts: boolean;
  secondsToNextHeart: number;
  totalStars: number;
  spiritStones: number;
  experiencePoints: number;
  level: number;
  levelNameVi: string;
  levelNameEn: string;
  nextLevelRequiredStars: number;
  currentStreak: number;
  longestStreak: number;
  checkedInToday: boolean;
  wrongAnswersDue: number;
  pet: AnyRecord;
  membership: AnyRecord;
  displayName: string;
}

export function parseProfile(data: unknown): GameProfile {
  const g = asRecord(data);
  return {
    hearts: pickNum(g, ['hearts', 'heartCount']),
    maxHearts: pickNum(g, ['maxHearts'], 5),
    unlimitedHearts: pickBool(g, ['unlimitedHearts']),
    secondsToNextHeart: pickNum(g, ['secondsToNextHeart']),
    totalStars: pickNum(g, ['totalStars', 'stars']),
    spiritStones: pickNum(g, ['spiritStones', 'gems', 'gemCount']),
    experiencePoints: pickNum(g, ['experiencePoints', 'xp']),
    level: pickNum(g, ['level', 'currentLevel'], 1),
    levelNameVi: pickStr(g, ['levelNameVi']),
    levelNameEn: pickStr(g, ['levelNameEn']),
    nextLevelRequiredStars: pickNum(g, ['nextLevelRequiredStars']),
    currentStreak: pickNum(g, ['currentStreak', 'streak', 'streakDays']),
    longestStreak: pickNum(g, ['longestStreak']),
    checkedInToday: pickBool(g, ['checkedInToday', 'checkedIn']),
    wrongAnswersDue: pickNum(g, ['wrongAnswersDue']),
    pet: asRecord(g.activePet ?? g.pet),
    membership: asRecord(g.membership),
    displayName: pickStr(g, ['displayName']),
  };
}

/** Tiến độ XP tới cấp kế tiếp dựa trên sao yêu cầu của backend. */
export function levelProgress(p: GameProfile): number {
  if (!p.nextLevelRequiredStars) return 100;
  return Math.min(100, Math.round((p.totalStars / p.nextLevelRequiredStars) * 100));
}

export interface PathChapter {
  raw: AnyRecord;
  id: string;
  locked: boolean;
  completed: boolean;
  stars: number;
  questionCount: number;
  rewardStones: number;
}
export interface PathUnit {
  raw: AnyRecord;
  id: string;
  chapters: PathChapter[];
}
export interface PathStage {
  raw: AnyRecord;
  id: string;
  units: PathUnit[];
  earnedStars: number;
  totalStars: number;
}

export function parsePath(data: unknown): PathStage[] {
  const stages = asArray(data, 'stages', 'courseStages');
  const source = stages.length
    ? stages
    : asArray(data, 'units').length
      ? [{ units: asArray(data, 'units') }]
      : [];
  return source.map((stage) => ({
    raw: stage,
    id: idOf(stage),
    earnedStars: pickNum(stage, ['earnedStars']),
    totalStars: pickNum(stage, ['totalStars']),
    units: asArray(stage, 'units').map((unit) => ({
      raw: unit,
      id: idOf(unit),
      chapters: asArray(unit, 'chapters', 'lessons').map((ch) => ({
        raw: ch,
        id: idOf(ch),
        locked: pickBool(ch, ['isLocked', 'locked']) || !pickBool(ch, ['isUnlocked', 'unlocked'], true),
        completed: pickBool(ch, ['isCompleted', 'completed']),
        stars: pickNum(ch, ['bestStars', 'stars', 'earnedStars']),
        questionCount: pickNum(ch, ['questionCount']),
        rewardStones: pickNum(ch, ['rewardSpiritStones', 'rewardStones']),
      })),
    })),
  }));
}

/** Chương đang học: chương mở khóa đầu tiên chưa hoàn thành. */
export function currentChapter(stages: PathStage[]): { stage: PathStage; unit: PathUnit; chapter: PathChapter } | null {
  for (const stage of stages) {
    for (const unit of stage.units) {
      for (const chapter of unit.chapters) {
        if (!chapter.locked && !chapter.completed) return { stage, unit, chapter };
      }
    }
  }
  return null;
}

export interface GameMeta {
  type: GameType;
  icon: IconName;
  gradient: GradientName;
  titleKey: string;
  descKey: string;
  secondsPerQuestion: number;
}

export const GAMES: GameMeta[] = [
  { type: 'daily-listening', icon: 'headphones', gradient: 'primary', titleKey: 'games.dailyListening', descKey: 'games.descDailyListening', secondsPerQuestion: 0 },
  { type: 'sentence-builder', icon: 'puzzle', gradient: 'violet', titleKey: 'games.sentenceBuilder', descKey: 'games.descSentenceBuilder', secondsPerQuestion: 0 },
  { type: 'word-match', icon: 'link', gradient: 'teal', titleKey: 'games.wordMatch', descKey: 'games.descWordMatch', secondsPerQuestion: 0 },
  { type: 'vocab-challenge', icon: 'flag', gradient: 'amber', titleKey: 'games.vocabChallenge', descKey: 'games.descVocabChallenge', secondsPerQuestion: 30 },
  { type: 'grammar-battle', icon: 'swords', gradient: 'coral', titleKey: 'games.grammarBattle', descKey: 'games.descGrammarBattle', secondsPerQuestion: 20 },
];
