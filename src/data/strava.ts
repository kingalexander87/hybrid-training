import { mapStravaActivity, type StravaActivity } from '../domain/cardioImport';
import type { CardioDraft } from '../domain/cardioImport';

const TOKEN_KEY = 'hybrid-training-strava-tokens';

export interface StravaTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  athleteName: string;
  lastSyncAt: number;
}

export function readStravaTokens(): StravaTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StravaTokens;
    if (!parsed.accessToken || !parsed.refreshToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStravaTokens(tokens: StravaTokens | null): void {
  if (!tokens) localStorage.removeItem(TOKEN_KEY);
  else localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

export function stravaRedirectUri(): string {
  const base = import.meta.env.BASE_URL || '/';
  return new URL(base, window.location.origin).href.replace(/\/?$/, '/');
}

export function stravaAuthorizeUrl(clientId: string): string {
  const url = new URL('https://www.strava.com/oauth/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', stravaRedirectUri());
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('approval_prompt', 'auto');
  url.searchParams.set('scope', 'activity:read_all');
  return url.toString();
}

function apiRoot(apiBase: string): string {
  return apiBase.replace(/\/$/, '');
}

export async function fetchStravaClientId(apiBase: string): Promise<string> {
  if (!apiBase) return '';
  const response = await fetch(`${apiRoot(apiBase)}/api/strava/config`);
  if (!response.ok) return '';
  const payload = (await response.json()) as { clientId?: string };
  return payload.clientId || '';
}

export async function exchangeStravaCode(apiBase: string, code: string): Promise<StravaTokens> {
  const response = await fetch(`${apiRoot(apiBase)}/api/strava/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, redirect_uri: stravaRedirectUri() }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.message || payload?.error || 'Strava token exchange failed');
  return { ...payload, lastSyncAt: 0 };
}

export async function refreshStrava(apiBase: string, tokens: StravaTokens): Promise<StravaTokens> {
  if (tokens.expiresAt * 1000 > Date.now() + 60_000) return tokens;
  const response = await fetch(`${apiRoot(apiBase)}/api/strava/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: tokens.refreshToken }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.message || payload?.error || 'Strava refresh failed');
  return { ...tokens, ...payload, lastSyncAt: tokens.lastSyncAt };
}

export async function fetchStravaActivities(apiBase: string, tokens: StravaTokens): Promise<CardioDraft[]> {
  const fresh = await refreshStrava(apiBase, tokens);
  writeStravaTokens(fresh);
  const response = await fetch(`${apiRoot(apiBase)}/api/strava/activities?after=${fresh.lastSyncAt || 0}`, {
    headers: { Authorization: `Bearer ${fresh.accessToken}` },
  });
  const payload = (await response.json()) as StravaActivity[] | { message?: string };
  if (!response.ok || !Array.isArray(payload)) {
    const message = !Array.isArray(payload) ? payload.message : '';
    throw new Error(message || 'Could not load Strava activities');
  }
  return payload.map(mapStravaActivity).filter((item): item is CardioDraft => item != null);
}

export function takeStravaCode(): string | null {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return null;
  url.searchParams.delete('code');
  url.searchParams.delete('scope');
  url.searchParams.delete('state');
  window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  return code;
}
