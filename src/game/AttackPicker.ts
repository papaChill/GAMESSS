import type { PhaseConfig } from './config';

/** Не больше стольких атак одного типа (щит / уклонение) подряд. */
const MAX_SAME_TYPE_IN_ROW = 2;
/** Сколько раз перетасовать колоду, пытаясь соблюсти правило выше. */
const SHUFFLE_ATTEMPTS = 20;

export interface AttackPick {
  index: number;
  /** Оставшаяся колода после выбора. */
  bag: number[];
}

/**
 * Выбор следующей атаки босса — «колодой», а не чистым рандомом:
 * 1. Ход 0 — всегда обучающая атака (PHASES[0]).
 * 2. Как только атака открывается (unlockTurn), она выпадает сразу —
 *    игрок гарантированно увидит каждую.
 * 3. Дальше атаки идут из перетасованной колоды: каждая по разу, потом
 *    колода собирается заново. Обучающая атака в колоду не попадает.
 * 4. Не больше MAX_SAME_TYPE_IN_ROW атак одного типа подряд и без повтора
 *    одной и той же атаки два раза подряд.
 */
export function pickNextAttack(
  phases: readonly PhaseConfig[],
  turn: number,
  history: readonly number[],
  bag: readonly number[],
): AttackPick {
  if (turn === 0) return { index: 0, bag: [...bag] };

  const unlocked = phases
    .map((_, index) => index)
    .filter((index) => index !== 0 && phases[index].unlockTurn <= turn);

  const notShownYet = unlocked.find((index) => !history.includes(index));
  if (notShownYet !== undefined) return { index: notShownYet, bag: [...bag] };

  let nextBag = bag.filter((index) => unlocked.includes(index));
  if (nextBag.length === 0) nextBag = shuffleBag(phases, unlocked, history);

  // Берём первую атаку колоды, которая не нарушает правила; если таких нет — просто первую.
  const position = Math.max(
    0,
    nextBag.findIndex((index) => fitsRules(phases, index, history)),
  );
  const [index] = nextBag.splice(position, 1);
  return { index, bag: nextBag };
}

function shuffleBag(
  phases: readonly PhaseConfig[],
  unlocked: readonly number[],
  history: readonly number[],
): number[] {
  let best = shuffle(unlocked);
  for (let attempt = 0; attempt < SHUFFLE_ATTEMPTS; attempt++) {
    if (isGoodOrder(phases, best, history)) return best;
    best = shuffle(unlocked);
  }
  return best;
}

/** Проверяет весь порядок колоды вместе с последними сыгранными атаками. */
function isGoodOrder(
  phases: readonly PhaseConfig[],
  order: readonly number[],
  history: readonly number[],
): boolean {
  const played = [...history];
  for (const index of order) {
    if (!fitsRules(phases, index, played)) return false;
    played.push(index);
  }
  return true;
}

function fitsRules(phases: readonly PhaseConfig[], index: number, history: readonly number[]): boolean {
  if (history[history.length - 1] === index) return false;
  const recent = history.slice(-MAX_SAME_TYPE_IN_ROW);
  const allSameType =
    recent.length === MAX_SAME_TYPE_IN_ROW &&
    recent.every((played) => phases[played].type === phases[index].type);
  return !allSameType;
}

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
