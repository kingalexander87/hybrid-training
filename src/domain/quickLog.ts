import { FOOD_CATALOG, type CatalogFood, type FoodTag, type ServingUnit } from './foodCatalog';
import type { CustomFood, MealSlot } from './types';

export interface ParsedFoodItem {
  name: string;
  /** Total protein for the amount in this line. */
  proteinG: number;
  /** Protein for one catalog serving, before the multiplier. */
  baseProteinG: number;
  multiplier: number;
  servingLabel: string;
  servingAmount: number;
  servingUnit: ServingUnit;
  tags: FoodTag[];
  unknown: boolean;
  catalogId: string | null;
}

export interface ParsedLift {
  name: string;
  sets: number;
  reps: number;
  weightLb: number | null;
}

export interface ParsedCardio {
  activityType: string;
  name: string;
  durationSec: number;
  distanceM: number | null;
}

export type QuickParse =
  | { kind: 'food'; meal: MealSlot; items: ParsedFoodItem[]; text: string; time: string | null }
  | { kind: 'workout'; title: string; lifts: ParsedLift[]; cardio: ParsedCardio | null; text: string }
  | { kind: 'empty' };

const CLASS_TYPES: [RegExp, string][] = [
  [/body\s*pump|bodypump/i, 'Body Pump'],
  [/body\s*combat|bodycombat/i, 'Body Combat'],
  [/\brpm\b/i, 'RPM'],
  [/\bhyrox\b/i, 'HYROX'],
  [/\bhiit\b/i, 'HIIT'],
  [/\byoga\b/i, 'Yoga'],
  [/\bpilates\b/i, 'Pilates'],
  [/\bspin\b/i, 'Spin'],
  [/\bbarre\b/i, 'Barre'],
];

const MILE = 1609.344;
const OZ_PER_G = 1 / 28.3495;

const STOP = new Set(['with', 'and', 'plus', 'the', 'of', 'for', 'a', 'an', 'some', 'my']);

export function habitHints(items: ParsedFoodItem[]): { fruitVeg: boolean; proteinEach: boolean } {
  return {
    fruitVeg: items.some((item) => item.tags.includes('fruit') || item.tags.includes('veg')),
    proteinEach: items.some((item) => item.tags.includes('protein') || item.proteinG >= 8),
  };
}

export function parseQuickLog(text: string, options?: { now?: Date; customFoods?: CustomFood[] }): QuickParse {
  const raw = text.replace(/\s+/g, ' ').trim();
  if (!raw) return { kind: 'empty' };
  const foods = catalogWithCustom(options?.customFoods ?? []);
  if (looksLikeWorkout(raw)) {
    const workout = parseWorkout(raw);
    if (workout.lifts.length > 0 || workout.cardio) return { kind: 'workout', text: raw, ...workout };
  }
  return { kind: 'food', text: raw, ...parseFood(raw, foods, options?.now ?? new Date()) };
}

function catalogWithCustom(custom: CustomFood[]): CatalogFood[] {
  const extras: CatalogFood[] = custom.map((food) => ({
    id: food.id,
    name: food.name,
    aliases: [food.name],
    proteinG: food.proteinG,
    servingAmount: food.servingAmount,
    servingUnit: food.servingUnit,
    servingLabel: food.servingLabel,
    tags: food.tags,
  }));
  return [...extras, ...FOOD_CATALOG];
}

function looksLikeWorkout(text: string): boolean {
  if (/\d\s*x\s*\d/i.test(text)) return true;
  if (CLASS_TYPES.some(([pattern]) => pattern.test(text)) && !/\b(i had|i ate|for lunch|for dinner|for breakfast)\b/i.test(text)) return true;
  if (/\bclass\b/i.test(text) && !/\b(i had|i ate|for lunch|for dinner|for breakfast)\b/i.test(text)) return true;
  const cardio = /\b(ran|run|running|jog|jogged|walked|walk|biked|bike|biking|cycled|cycle|rode|ride|rowed|row|swam|swim|skiing|skied|elliptical|hiked|hike)\b/i;
  const amount = /\d(?:\.\d+)?\s*(miles|mile|mi|km|kilometers|min|mins|minutes|hr|hrs|hours)\b/i;
  return cardio.test(text) && amount.test(text);
}

function parseWorkout(text: string): { title: string; lifts: ParsedLift[]; cardio: ParsedCardio | null } {
  const chunks = text
    .split(/\s*,\s*|\s+then\s+|\s+and then\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
  const lifts: ParsedLift[] = [];
  let cardio: ParsedCardio | null = null;
  for (const chunk of chunks) {
    const lift = parseLift(chunk);
    if (lift) {
      lifts.push(lift);
      continue;
    }
    const next = parseCardio(chunk) ?? parseClass(chunk);
    if (next) cardio = next;
  }
  if (!cardio && lifts.length === 0) {
    const whole = parseCardio(text) ?? parseClass(text);
    if (whole) cardio = whole;
  }
  const title = lifts.length > 0 ? lifts.map((lift) => lift.name).slice(0, 3).join(', ') : (cardio?.name ?? 'Workout');
  return { title, lifts, cardio };
}

function parseLift(chunk: string): ParsedLift | null {
  const match = chunk.match(
    /^(.+?)\s+(\d+)\s*x\s*(\d+)(?:\s*(?:@|at)\s*(\d+(?:\.\d+)?)\s*(lb|lbs|pounds|kg|kgs)?)?(?:\s+(\d+(?:\.\d+)?)\s*(s|lb|lbs|kg|kgs)?)?\s*$/i,
  );
  if (!match) return null;
  const name = titleName(match[1] ?? '');
  const sets = Number(match[2]);
  const reps = Number(match[3]);
  const primary = match[4] ? Number(match[4]) : null;
  const primaryUnit = (match[5] ?? '').toLowerCase();
  const secondary = match[6] ? Number(match[6]) : null;
  const secondaryUnit = (match[7] ?? '').toLowerCase();
  const weight = toPounds(primary, primaryUnit) ?? toPounds(secondary, secondaryUnit || 'lb');
  if (!name || sets <= 0 || reps <= 0) return null;
  return { name, sets, reps, weightLb: weight };
}

function toPounds(value: number | null, unit: string): number | null {
  if (value == null || Number.isNaN(value)) return null;
  if (unit.startsWith('kg')) return Math.round(value * 2.20462);
  return value;
}

function parseCardio(text: string): ParsedCardio | null {
  const kind = cardioKind(text);
  if (!kind) return null;
  const minutes = durationMinutes(text);
  const miles = text.match(/(\d+(?:\.\d+)?)\s*(miles|mile|mi)\b/i);
  const km = text.match(/(\d+(?:\.\d+)?)\s*(km|kilometers)\b/i);
  if (minutes == null && !miles && !km) return null;
  const distanceM = miles ? Number(miles[1]) * MILE : km ? Number(km[1]) * 1000 : null;
  return {
    activityType: kind.type,
    name: kind.name,
    durationSec: Math.round((minutes ?? 0) * 60),
    distanceM,
  };
}

function cardioKind(text: string): { type: string; name: string } | null {
  const rules: [RegExp, string, string][] = [
    [/\b(ran|run|running|jog|jogged)\b/i, 'run', 'Run'],
    [/\b(biked|bike|biking|cycled|cycle|rode|ride)\b/i, 'bike', 'Bike'],
    [/\b(rowed|row|rowing)\b/i, 'row', 'Row'],
    [/\b(swam|swim|swimming)\b/i, 'swim', 'Swim'],
    [/\b(walked|walk|hike|hiked)\b/i, 'walk', 'Walk'],
    [/\b(skied|skiing|ski)\b/i, 'ski', 'Ski'],
    [/\belliptical\b/i, 'elliptical', 'Elliptical'],
  ];
  for (const [pattern, type, name] of rules) {
    if (pattern.test(text)) return { type, name };
  }
  return null;
}

function parseClass(text: string): ParsedCardio | null {
  const minutes = durationMinutes(text);
  for (const [pattern, name] of CLASS_TYPES) {
    if (pattern.test(text)) {
      return { activityType: 'class', name: `${name} class`, durationSec: Math.round((minutes ?? 0) * 60), distanceM: null };
    }
  }
  const named = text.match(/([a-z0-9][a-z0-9+&' .-]*?)\s+class\b/i);
  if (!named && !/\bclass\b/i.test(text)) return null;
  const name = titleName((named?.[1] ?? 'Workout').trim());
  return { activityType: 'class', name: `${name} class`, durationSec: Math.round((minutes ?? 0) * 60), distanceM: null };
}

function durationMinutes(text: string): number | null {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(hours|hour|hrs|hr|minutes|minute|mins|min)\b/i);
  if (!match) return null;
  const value = Number(match[1]);
  return /hour|hr/i.test(match[2] ?? '') ? value * 60 : value;
}

function parseFood(text: string, foods: CatalogFood[], now: Date): { meal: MealSlot; items: ParsedFoodItem[]; time: string | null } {
  const spoken = stripFillers(text);
  const clock = extractClock(spoken);
  const { meal: namedMeal, body } = detectMeal(clock.text, now);
  const meal = namedMeal ?? clock.meal ?? mealFromHour(now.getHours());
  const clauses = splitClauses(body, foods).filter((clause) => !isClockClause(clause));
  const items = clauses.map((clause) => matchClause(clause, foods)).filter((item): item is ParsedFoodItem => item != null);
  if (items.length === 0) {
    items.push(unknownItem(body || spoken));
  }
  return { meal, items, time: clock.time };
}

function stripFillers(text: string): string {
  return text
    .replace(/\b(um+|uh+|er+|hmm+|i think|you know|kind of|kinda)\b/gi, ' ')
    .replace(/\blike\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractClock(text: string): { text: string; meal: MealSlot | null; time: string | null } {
  let meal: MealSlot | null = null;
  let time: string | null = null;
  let next = text;
  const phrases: [RegExp, MealSlot, string][] = [
    [/\bthis morning\b/i, 'breakfast', '08:00'],
    [/\bthis afternoon\b/i, 'lunch', '14:00'],
    [/\bthis evening\b/i, 'dinner', '18:30'],
    [/\bat noon\b/i, 'lunch', '12:00'],
    [/\bat midnight\b/i, 'dinner', '00:00'],
    [/\bat night\b/i, 'dinner', '20:00'],
  ];
  for (const [pattern, slot, clock] of phrases) {
    if (pattern.test(next)) {
      next = next.replace(pattern, ' ');
      meal = slot;
      time = clock;
    }
  }
  const match = next.match(/\b(?:at\s+)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b|\b(\d{1,2}):(\d{2})\s*(am|pm)?\b|\b(\d{1,2})\s*(am|pm)\b/i);
  if (match) {
    const hour = Number(match[1] ?? match[4] ?? match[7]);
    const minute = Number(match[2] ?? match[5] ?? 0);
    const ampm = match[3] ?? match[6] ?? match[8];
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      time = to24(hour, minute, ampm);
      meal = mealFromHour(Number(time.slice(0, 2)));
      next = next.replace(match[0], ' ');
    }
  }
  return { text: next.replace(/\s+/g, ' ').trim(), meal, time };
}

function isClockClause(clause: string): boolean {
  return /^(at\s+)?\d{1,2}(:\d{2})?\s*(am|pm)?$/i.test(clause.trim());
}

function to24(hour: number, minute: number, ampm?: string): string {
  let h = hour;
  const mark = ampm?.toLowerCase();
  if (mark === 'pm' && h < 12) h += 12;
  if (mark === 'am' && h === 12) h = 0;
  if (!mark && h > 23) h = h % 24;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function detectMeal(text: string, now: Date): { meal: MealSlot | null; body: string } {
  let body = text.replace(/^(i had|i ate|i've had|just had|just ate|had|ate)\s+/i, '');
  const phrase = body.match(/\bfor\s+(breakfast|lunch|dinner|a snack|snack)\b/i);
  if (phrase) {
    body = body.replace(phrase[0], ' ').replace(/\s+/g, ' ').trim();
    return { meal: mealFromWord(phrase[1] ?? '', now), body };
  }
  const standalone = body.match(/\b(breakfast|lunch|dinner|snack)\b(?!\s+(sandwich|burrito|wrap|taco|bowl|muffin))/i);
  if (standalone && !/\b(breakfast sandwich|egg sandwich)\b/i.test(body)) {
    body = body.replace(standalone[0], ' ').replace(/\s+/g, ' ').trim();
    return { meal: mealFromWord(standalone[1] ?? '', now), body };
  }
  return { meal: null, body };
}

function mealFromWord(word: string, now: Date): MealSlot {
  const value = word.toLowerCase();
  if (value.includes('breakfast')) return 'breakfast';
  if (value.includes('lunch')) return 'lunch';
  if (value.includes('dinner')) return 'dinner';
  return now.getHours() < 15 ? 'snack-am' : 'snack-pm';
}

function mealFromHour(hour: number): MealSlot {
  if (hour < 10.5) return 'breakfast';
  if (hour < 12.5) return 'snack-am';
  if (hour < 15) return 'lunch';
  if (hour < 17.5) return 'snack-pm';
  return 'dinner';
}

function splitClauses(text: string, foods: CatalogFood[]): string[] {
  const parts = text.split(/\s*,\s*|\s+&\s+|\s+\+\s+/).map((part) => part.trim()).filter(Boolean);
  const clauses: string[] = [];
  for (const part of parts) {
    if (covers(part, foods)) {
      clauses.push(part);
      continue;
    }
    const bits = part.split(/\s+and\s+|\s+with\s+|\s+plus\s+/i).map((bit) => bit.trim()).filter(Boolean);
    clauses.push(...(bits.length > 0 ? bits : [part]));
  }
  return clauses;
}

function covers(clause: string, foods: CatalogFood[]): boolean {
  const { food } = parseQuantity(clause);
  const hit = bestFood(food, foods);
  if (!hit) return false;
  const tokens = meaningful(food);
  if (tokens.length === 0) return false;
  const alias = meaningful(hit.alias);
  const covered = tokens.filter((token) => alias.some((item) => item === token || close(item, token)));
  return covered.length / tokens.length >= 0.75;
}

function matchClause(clause: string, foods: CatalogFood[]): ParsedFoodItem | null {
  const { count, unit, food } = parseQuantity(clause);
  if (!food) return null;
  const hit = bestFood(food, foods);
  if (!hit) return unknownItem(cleanUnknown(food));
  const multiplier = scale(count, unit, hit.food);
  const proteinG = Math.round(hit.food.proteinG * multiplier);
  return {
    name: hit.food.name,
    proteinG,
    baseProteinG: hit.food.proteinG,
    multiplier,
    servingLabel: hit.food.servingLabel,
    servingAmount: hit.food.servingAmount,
    servingUnit: hit.food.servingUnit,
    tags: hit.food.tags,
    unknown: false,
    catalogId: hit.food.id,
  };
}

function scale(count: number, unit: ServingUnit | null, food: CatalogFood): number {
  if (!unit) return count <= 0 ? 1 : count;
  const amount = toUnit(count, unit, food.servingUnit);
  if (amount == null || food.servingAmount <= 0) return count <= 0 ? 1 : count;
  return amount / food.servingAmount;
}

function toUnit(count: number, from: ServingUnit, to: ServingUnit): number | null {
  if (from === to) return count;
  if (from === 'oz' && to === 'g') return count / OZ_PER_G;
  if (from === 'g' && to === 'oz') return count * OZ_PER_G;
  if ((from === 'oz' || from === 'g') && to === 'each') return null;
  return null;
}

function unknownItem(name: string): ParsedFoodItem {
  const label = name.trim() || 'Unknown food';
  return {
    name: label,
    proteinG: 0,
    baseProteinG: 0,
    multiplier: 1,
    servingLabel: '1',
    servingAmount: 1,
    servingUnit: 'each',
    tags: [],
    unknown: true,
    catalogId: null,
  };
}

function bestFood(clause: string, foods: CatalogFood[]): { food: CatalogFood; alias: string; score: number } | null {
  let winner: { food: CatalogFood; alias: string; score: number } | null = null;
  for (const food of foods) {
    const aliases = [food.name, ...food.aliases];
    for (const alias of aliases) {
      const score = scoreMatch(clause, alias) + (food.id.startsWith('custom-') ? 25 : 0);
      if (score < 500) continue;
      if (!winner || score > winner.score) winner = { food, alias, score };
    }
  }
  return winner;
}

function scoreMatch(clause: string, alias: string): number {
  const left = norm(clause);
  const right = norm(alias);
  if (!left || !right) return 0;
  if (left === right) return 1000 + right.length;
  const leftTokens = left.split(' ');
  const rightTokens = right.split(' ');
  if (includesPhrase(left, right)) return 700 + right.length;
  if (rightTokens.every((token) => leftTokens.includes(token))) return 650 + right.length;
  const fuzzy = rightTokens.every((token) => leftTokens.some((item) => close(item, token)));
  if (fuzzy && rightTokens.length === leftTokens.length) return 550 + right.length;
  if (rightTokens.length === 1 && leftTokens.length === 1 && close(leftTokens[0] ?? '', rightTokens[0] ?? '')) return 500;
  return 0;
}

function includesPhrase(haystack: string, needle: string): boolean {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(haystack);
}

function close(left: string, right: string): boolean {
  if (!left || !right || left === right) return left === right;
  if (left.length < 5 || right.length < 5) return false;
  const distance = editDistance(left, right);
  return distance <= (Math.max(left.length, right.length) >= 8 ? 2 : 1);
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j] ?? 0;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(current + 1, (row[j - 1] ?? 0) + 1, prev + cost);
      prev = current;
    }
  }
  return row[b.length] ?? a.length;
}

function parseQuantity(clause: string): { count: number; unit: ServingUnit | null; food: string } {
  let rest = clause.trim();
  const slice = rest.match(/^(a|an|\d+)\s+slices?\s+of\s+(.*)$/i);
  if (slice) {
    const count = /^(a|an)$/i.test(slice[1] ?? '') ? 1 : parseNum(slice[1] ?? '1');
    return { count, unit: 'slice', food: cleanFood(slice[2] ?? '') };
  }
  const words: [RegExp, number][] = [
    [/^(a couple of|a couple|couple of)\s+/i, 2],
    [/^(a few|few)\s+/i, 3],
    [/^(an|a)\s+/i, 1],
  ];
  const numberWords: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const attached = rest.match(/^(\d+(?:\.\d+)?|\d+\s*\/\s*\d+)\s*(oz|ounce|ounces|g|gram|grams|cup|cups|scoop|scoops|slice|slices|tbsp|tablespoon|tablespoons)\b\s*(?:of\s+)?(.*)$/i);
  if (attached) {
    return { count: parseNum(attached[1] ?? '1'), unit: mapUnit(attached[2] ?? ''), food: cleanFood(attached[3] ?? '') };
  }
  for (const [pattern, count] of words) {
    if (pattern.test(rest)) {
      rest = rest.replace(pattern, '');
      return { count, unit: null, food: cleanFood(rest) };
    }
  }
  const numbered = rest.match(/^(\d+(?:\.\d+)?|\d+\s*\/\s*\d+)\s+(.*)$/);
  if (numbered) return { count: parseNum(numbered[1] ?? '1'), unit: null, food: cleanFood(numbered[2] ?? '') };
  const word = rest.match(/^(one|two|three|four|five|six)\s+(.*)$/i);
  if (word) return { count: numberWords[(word[1] ?? '').toLowerCase()] ?? 1, unit: null, food: cleanFood(word[2] ?? '') };
  return { count: 1, unit: null, food: cleanFood(rest) };
}

function parseNum(value: string): number {
  const fraction = value.match(/(\d+)\s*\/\s*(\d+)/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2] || 1);
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 1;
}

function mapUnit(value: string): ServingUnit | null {
  const unit = value.toLowerCase();
  if (unit.startsWith('oz') || unit.startsWith('ounce')) return 'oz';
  if (unit === 'g' || unit.startsWith('gram')) return 'g';
  if (unit.startsWith('cup')) return 'cup';
  if (unit.startsWith('scoop')) return 'scoop';
  if (unit.startsWith('slice')) return 'slice';
  if (unit.startsWith('tbsp') || unit.startsWith('tablespoon')) return 'tbsp';
  return null;
}

function cleanFood(value: string): string {
  return value.replace(/^(of)\s+/i, '').replace(/\s+/g, ' ').trim();
}

function cleanUnknown(value: string): string {
  const text = cleanFood(value).replace(/^(i had|had|ate)\s+/i, '');
  return text || 'Unknown food';
}

function meaningful(value: string): string[] {
  return norm(value)
    .split(' ')
    .filter((token) => token && !STOP.has(token));
}

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map(singularize)
    .join(' ');
}

function singularize(word: string): string {
  if (word.length <= 3) return word;
  if (/(ss|us|is)$/.test(word)) return word;
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (/(?:sh|ch|x|z|s)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function titleName(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((word, index) => {
      if (word === word.toUpperCase() && /[A-Z]/.test(word)) return word;
      if (index === 0) return word.charAt(0).toUpperCase() + word.slice(1);
      return word;
    })
    .join(' ');
}
