/**
 * Future hook for a remote nutrition.json feed, for example a file a
 * nutrition assistant publishes. The app does not fetch it.
 * Paste-import on the nutrition screen is the manual path.
 */
export interface NutritionSource {
  readonly id: string;
  readonly url?: string;
  pull(): Promise<unknown | null>;
}

export const unsetNutritionSource: NutritionSource = {
  id: 'manual',
  async pull() {
    return null;
  },
};
