import type { FoodRules, MealWindow, NutritionPlan, Phase, QuickFood } from './types';

export function defaultNutrition(): NutritionPlan {
  return {
    proteinTargetG: 125,
    mealWindows: [
      {
        id: 'breakfast',
        label: 'Breakfast',
        time: 'Around 9:00',
        guidance: 'Protein first. A smoothie, the egg sandwich, or protein oatmeal all fit.',
      },
      {
        id: 'snack-am',
        label: 'Snack',
        time: '11:30–12:00',
        guidance: 'Protein here too. Jerky, a bar, cheese and crackers, or nuts and fruit.',
      },
      {
        id: 'lunch',
        label: 'Lunch',
        time: '1:30–2:30',
        guidance: 'Rice capped at 1 cup. Add extra vegetables. A beef or turkey rice bowl fits.',
      },
      {
        id: 'snack-pm',
        label: 'Snack',
        time: '3:00–4:00',
        guidance: 'Bridge to dinner with protein. Keep it simple.',
      },
      {
        id: 'dinner',
        label: 'Dinner',
        time: 'Evening, then stop',
        guidance: 'Built around protein and vegetables, with a moderate starch. Stop eating early.',
      },
    ],
    quickFoods: [
      { id: 'smoothie', name: 'Smoothie', proteinG: 45, detail: 'Greek yogurt, berries, spinach, whey, milk', group: 'meal' },
      { id: 'egg-sandwich', name: '2-egg sandwich', proteinG: 30, detail: 'Canadian bacon and cheese on a thin English muffin', group: 'meal' },
      { id: 'protein-oatmeal', name: 'Protein oatmeal', proteinG: 35, detail: 'Berries and Canadian bacon', group: 'meal' },
      { id: 'rice-bowl', name: 'Beef or turkey rice bowl', proteinG: 40, detail: 'Ground beef or turkey, rice, vegetables', group: 'meal' },
      { id: 'coffee', name: '32 oz coffee', proteinG: 0, detail: '10 g creatine and creamer', group: 'drink' },
      { id: 'apple-butter', name: 'Apple and almond butter', proteinG: 4, detail: 'Snack', group: 'snack' },
      { id: 'jerky', name: 'Beef jerky', proteinG: 10, detail: 'Snack', group: 'snack' },
      { id: 'cheese-crackers', name: 'String cheese and whole grain crackers', proteinG: 8, detail: 'Snack', group: 'snack' },
      { id: 'bar', name: 'Perfect Bar or RxBar', proteinG: 12, detail: 'Snack', group: 'snack' },
      { id: 'hummus', name: 'Hummus and veggies', proteinG: 4, detail: 'Snack', group: 'snack' },
      { id: 'avocado', name: 'Half an avocado', proteinG: 2, detail: 'Snack', group: 'snack' },
      { id: 'nuts-fruit', name: 'Nuts and fruit', proteinG: 7, detail: 'Snack', group: 'snack' },
    ],
    rules: defaultRules(),
  };
}

function defaultRules(): FoodRules {
  return {
    good: [
      'Fat, fiber, and protein together',
      'Low GI',
      'Whole foods',
      'Grass-fed, hormone-free meat',
      'Organic produce when you can',
      'Marinara over cream sauce',
      'Corn tortillas',
      'Sourdough or lettuce wraps',
      'Half the burger bun',
    ],
    limit: [
      'Processed foods: frozen meals, boxed and bagged snacks, store cookies, cereal',
      'Processed meats: deli meat, sausage, bacon, brats',
      'Fried food and fries',
      'Big bread and pasta portions',
      'Late-night eating',
    ],
    notes: [
      'Treats are fine in moderation, just not late at night.',
      'No special workout fueling unless an event is active.',
    ],
  };
}

export type NutritionImportResult =
  | { ok: true; plan: NutritionPlan; updated: string[] }
  | { ok: false; error: string };

export function mergeNutrition(current: NutritionPlan, raw: unknown): NutritionImportResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Paste a JSON object. Arrays and empty text won’t import.' };
  }
  const source = raw as Record<string, unknown>;
  const next: NutritionPlan = {
    proteinTargetG: current.proteinTargetG,
    mealWindows: current.mealWindows.map((item) => ({ ...item })),
    quickFoods: current.quickFoods.map((item) => ({ ...item })),
    rules: {
      good: [...current.rules.good],
      limit: [...current.rules.limit],
      notes: [...current.rules.notes],
    },
  };
  const updated: string[] = [];

  if ('proteinTargetG' in source) {
    if (typeof source.proteinTargetG !== 'number' || !Number.isFinite(source.proteinTargetG) || source.proteinTargetG < 0 || source.proteinTargetG > 400) {
      return { ok: false, error: 'proteinTargetG needs to be a number from 0 to 400.' };
    }
    next.proteinTargetG = Math.round(source.proteinTargetG);
    updated.push('protein target');
  }

  if ('mealWindows' in source) {
    const windows = parseWindows(source.mealWindows);
    if (!windows.ok) return windows;
    next.mealWindows = windows.value;
    updated.push('meal windows');
  }

  if ('quickFoods' in source) {
    const foods = parseFoods(source.quickFoods);
    if (!foods.ok) return foods;
    next.quickFoods = foods.value;
    updated.push('quick foods');
  }

  if ('rules' in source) {
    const rules = parseRules(source.rules);
    if (!rules.ok) return rules;
    next.rules = rules.value;
    updated.push('food rules');
  }

  if (updated.length === 0) {
    return { ok: false, error: 'Nothing to update. Include proteinTargetG, mealWindows, quickFoods, or rules.' };
  }
  return { ok: true, plan: next, updated };
}

function parseWindows(value: unknown): { ok: true; value: MealWindow[] } | { ok: false; error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, error: 'mealWindows needs to be a non-empty list.' };
  }
  const windows: MealWindow[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Each meal window needs a label, time, and guidance.' };
    const row = item as Record<string, unknown>;
    if (typeof row.label !== 'string' || typeof row.time !== 'string' || typeof row.guidance !== 'string') {
      return { ok: false, error: 'Each meal window needs a label, time, and guidance.' };
    }
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : slug(row.label);
    windows.push({ id, label: row.label.trim(), time: row.time.trim(), guidance: row.guidance.trim() });
  }
  return { ok: true, value: windows };
}

function parseFoods(value: unknown): { ok: true; value: QuickFood[] } | { ok: false; error: string } {
  if (!Array.isArray(value)) return { ok: false, error: 'quickFoods needs to be a list.' };
  const foods: QuickFood[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Each food needs a name and proteinG.' };
    const row = item as Record<string, unknown>;
    if (typeof row.name !== 'string' || !row.name.trim()) return { ok: false, error: 'Each food needs a name and proteinG.' };
    if (typeof row.proteinG !== 'number' || !Number.isFinite(row.proteinG) || row.proteinG < 0 || row.proteinG > 200) {
      return { ok: false, error: `Protein for ${row.name} needs to be a number from 0 to 200.` };
    }
    const group = row.group === 'meal' || row.group === 'snack' || row.group === 'drink' ? row.group : undefined;
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : slug(row.name);
    foods.push({
      id,
      name: row.name.trim(),
      proteinG: Math.round(row.proteinG),
      detail: typeof row.detail === 'string' ? row.detail.trim() : '',
      group,
    });
  }
  return { ok: true, value: foods };
}

function parseRules(value: unknown): { ok: true; value: FoodRules } | { ok: false; error: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'rules needs to be an object with good, limit, and notes lists.' };
  }
  const row = value as Record<string, unknown>;
  const good = stringList(row.good);
  const limit = stringList(row.limit);
  const notes = stringList(row.notes);
  if (!good || !limit || !notes) {
    return { ok: false, error: 'rules.good, rules.limit, and rules.notes need to be lists of text.' };
  }
  return { ok: true, value: { good, limit, notes } };
}

function stringList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const lines: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item.trim()) return null;
    lines.push(item.trim());
  }
  return lines;
}

function slug(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}

export function fuelingNote(phase: Phase | null, active: boolean): string | null {
  if (!active || !phase || phase === 'after') return null;
  if (phase === 'base' || phase === 'build') {
    return 'An event is on the calendar. Daily meals still cover training. No special workout fueling yet.';
  }
  if (phase === 'specific') {
    return 'For a long session, about 75 minutes or more, water and a familiar snack are enough. Nothing new on a hard day.';
  }
  if (phase === 'taper') {
    return 'Keep the same meals. Practice the breakfast you want on race morning.';
  }
  return 'Race day: a familiar breakfast, and your usual coffee if you want it. Eat early enough that you aren’t full at the start.';
}

export function proteinSum(entries: { proteinG: number }[]): number {
  return entries.reduce((sum, entry) => sum + entry.proteinG, 0);
}
