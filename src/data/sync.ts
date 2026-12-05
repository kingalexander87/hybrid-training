import type { AppSnapshot } from './snapshotTypes';

export interface SyncStatus {
  state: 'disabled' | 'idle' | 'syncing' | 'error';
  detail?: string;
}

/**
 * Opt-in sync boundary. The app ships with a local provider only.
 * A later Supabase (or similar) adapter can implement this interface.
 * Nothing in the UI calls push or pull.
 */
export interface SyncProvider {
  readonly id: string;
  readonly label: string;
  isEnabled(): boolean;
  status(): SyncStatus;
  push(snapshot: AppSnapshot): Promise<{ ok: true } | { ok: false; reason: string }>;
  pull(): Promise<AppSnapshot | null>;
}

export const localOnlySync: SyncProvider = {
  id: 'local',
  label: 'This phone only',
  isEnabled: () => false,
  status: () => ({ state: 'disabled', detail: 'Sync is not configured.' }),
  async push() {
    return { ok: false, reason: 'Sync is not configured.' };
  },
  async pull() {
    return null;
  },
};
