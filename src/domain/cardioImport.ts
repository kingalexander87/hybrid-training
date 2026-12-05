import type { CardioEntry, CardioSource, Focus } from './types';

export interface CardioDraft {
  source: CardioSource;
  externalId: string;
  activityType: string;
  name: string;
  date: string;
  durationSec: number;
  distanceM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  calories: number | null;
}

const MILE = 1609.344;

export function paceSecPerMile(distanceM: number | null, durationSec: number): number | null {
  if (!distanceM || distanceM <= 0 || durationSec <= 0) return null;
  return durationSec / (distanceM / MILE);
}

export function formatPace(secPerMile: number | null): string {
  if (!secPerMile || !Number.isFinite(secPerMile)) return '';
  const minutes = Math.floor(secPerMile / 60);
  const seconds = Math.round(secPerMile % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}/mi`;
}

export function formatMiles(distanceM: number | null): string {
  if (!distanceM) return '';
  return `${(distanceM / MILE).toFixed(2)} mi`;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function toEntry(draft: CardioDraft, id: string): CardioEntry {
  return { ...draft, id, paceSecPerMile: paceSecPerMile(draft.distanceM, draft.durationSec) };
}

/** Same workout imported twice, including once from Garmin and once from Strava. */
export function sameCardio(a: Pick<CardioEntry, 'externalId' | 'date' | 'durationSec' | 'distanceM'>, b: Pick<CardioEntry, 'externalId' | 'date' | 'durationSec' | 'distanceM'>): boolean {
  if (a.externalId && a.externalId === b.externalId) return true;
  if (a.date !== b.date) return false;
  if (Math.abs(a.durationSec - b.durationSec) > 90) return false;
  if (a.distanceM && b.distanceM) {
    const diff = Math.abs(a.distanceM - b.distanceM) / Math.max(a.distanceM, b.distanceM);
    if (diff > 0.05) return false;
  }
  return true;
}

export function dedupeCardio(existing: CardioEntry[], incoming: CardioEntry[]): CardioEntry[] {
  const kept = [...existing];
  for (const entry of incoming) {
    if (kept.some((item) => sameCardio(item, entry))) continue;
    kept.push(entry);
  }
  return kept;
}

export function cardioMatchesPlan(activityType: string, focus: Focus): boolean {
  const type = activityType.toLowerCase();
  const run = /run|trail|treadmill|walk|hike/.test(type);
  const ride = /cycl|bike|ride|spin/.test(type);
  const row = /row/.test(type);
  const ski = /ski/.test(type);
  const swim = /swim/.test(type);
  if (focus === 'run') return run;
  if (focus === 'bike') return ride;
  if (focus === 'swim') return swim;
  if (focus === 'brick') return ride || run;
  if (focus === 'cardio' || focus === 'hybrid') return run || ride || row || ski || swim || /cardio|elliptical/.test(type);
  return false;
}

function parseDuration(value: string): number {
  const text = value.trim();
  if (!text) return 0;
  if (/^\d+(\.\d+)?$/.test(text)) return Math.round(Number(text));
  const parts = text.split(':').map((part) => Number(part));
  if (parts.some((part) => !Number.isFinite(part))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + Math.round(parts[2]);
  if (parts.length === 2) return parts[0] * 60 + Math.round(parts[1]);
  return 0;
}

function parseDate(value: string): string {
  const match = value.trim().match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!match) return '';
  return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
}

function num(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(String(value).replace(/[,]/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** Garmin's CSV distance is meters when large and miles when small (a US account). */
export function distanceToMeters(raw: number | null): number | null {
  if (raw == null || raw <= 0) return null;
  if (raw >= 300) return raw;
  return raw * MILE;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (const char of line) {
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === ',' && !quoted) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Garmin Connect → Activities → Export CSV.
 * Headers vary slightly by account; names are matched loosely.
 */
export function parseGarminCsv(text: string): CardioDraft[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase());
  const col = (...names: string[]) => headers.findIndex((header) => names.some((name) => header.includes(name)));
  const typeCol = col('activity type', 'type');
  const dateCol = col('date');
  const titleCol = col('title', 'name');
  const distanceCol = col('distance');
  const caloriesCol = col('calorie');
  const timeCol = headers.findIndex((header) => header === 'time' || header.includes('moving time') || header === 'elapsed time');
  const avgHrCol = col('avg hr', 'average heart', 'avg heart');
  const maxHrCol = col('max hr', 'max heart');
  const drafts: CardioDraft[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const activityType = typeCol >= 0 ? cells[typeCol] || 'Cardio' : 'Cardio';
    const date = dateCol >= 0 ? parseDate(cells[dateCol] || '') : '';
    const durationSec = timeCol >= 0 ? parseDuration(cells[timeCol] || '') : 0;
    if (!date || durationSec <= 0) continue;
    const distanceM = distanceToMeters(distanceCol >= 0 ? num(cells[distanceCol]) : null);
    const name = titleCol >= 0 ? cells[titleCol] || activityType : activityType;
    drafts.push({
      source: 'garmin-csv',
      externalId: `garmin:${activityType}:${date}:${durationSec}:${Math.round(distanceM ?? 0)}`,
      activityType,
      name,
      date,
      durationSec,
      distanceM,
      avgHr: avgHrCol >= 0 ? num(cells[avgHrCol]) : null,
      maxHr: maxHrCol >= 0 ? num(cells[maxHrCol]) : null,
      calories: caloriesCol >= 0 ? num(cells[caloriesCol]) : null,
    });
  }
  return drafts;
}

function haversine(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const lat1 = (aLat * Math.PI) / 180;
  const lat2 = (bLat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** A single-activity GPX track. Heart rate is read from Garmin's trackpoint extension when present. */
export function parseGpx(xml: string, fileName = 'activity.gpx'): CardioDraft | null {
  const points: { lat: number; lon: number; time: number | null; hr: number | null }[] = [];
  const chunks = xml.split(/<trkpt\b/i).slice(1);
  for (const chunk of chunks) {
    const lat = Number(chunk.match(/\blat="([^"]+)"/i)?.[1]);
    const lon = Number(chunk.match(/\blon="([^"]+)"/i)?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const timeText = chunk.match(/<time>([^<]+)<\/time>/i)?.[1];
    const hrText = chunk.match(/<(?:\w+:)?hr>(\d+(?:\.\d+)?)<\/(?:\w+:)?hr>/i)?.[1];
    points.push({
      lat,
      lon,
      time: timeText ? Date.parse(timeText) : null,
      hr: hrText ? Number(hrText) : null,
    });
  }
  if (points.length < 2) return null;
  let distance = 0;
  const hrs = points.map((point) => point.hr).filter((hr): hr is number => hr != null && hr > 0);
  for (let i = 1; i < points.length; i += 1) {
    distance += haversine(points[i - 1].lat, points[i - 1].lon, points[i].lat, points[i].lon);
  }
  const times = points.map((point) => point.time).filter((time): time is number => time != null);
  const durationSec = times.length >= 2 ? Math.max(1, Math.round((times[times.length - 1] - times[0]) / 1000)) : 0;
  if (durationSec <= 0) return null;
  const start = times[0] ? new Date(times[0]) : new Date();
  const date = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  const typeMatch = xml.match(/<(?:\w+:)?type>([^<]+)<\/(?:\w+:)?type>/i)?.[1] ?? '';
  const activityType = /cycl|bike|ride/i.test(typeMatch + fileName) ? 'Cycling' : /row/i.test(fileName) ? 'Rowing' : 'Running';
  return {
    source: 'garmin-gpx',
    externalId: `gpx:${date}:${durationSec}:${Math.round(distance)}`,
    activityType,
    name: fileName.replace(/\.gpx$/i, ''),
    date,
    durationSec,
    distanceM: distance,
    avgHr: hrs.length ? Math.round(hrs.reduce((sum, hr) => sum + hr, 0) / hrs.length) : null,
    maxHr: hrs.length ? Math.round(Math.max(...hrs)) : null,
    calories: null,
  };
}

const FIT_EPOCH = Date.UTC(1989, 11, 31);
const FIT_SPORT: Record<number, string> = {
  0: 'Generic',
  1: 'Running',
  2: 'Cycling',
  5: 'Swimming',
  10: 'Training',
  15: 'Rowing',
  17: 'Hiking',
};

/**
 * Reads the first session message in a FIT file (sport, time, distance, HR, calories).
 * Returns null when the file isn't a FIT activity we can read.
 */
export function parseFit(buffer: ArrayBuffer): CardioDraft | null {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 16) return null;
  const headerSize = bytes[0];
  if (String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) !== '.FIT') return null;
  let offset = headerSize;
  const definitions = new Map<number, { arch: number; global: number; fields: { num: number; size: number; base: number }[] }>();
  let session: Record<number, number> | null = null;
  while (offset < bytes.length - 2) {
    const header = bytes[offset];
    offset += 1;
    const local = header & 0x0f;
    const isDef = (header & 0x40) !== 0;
    if (isDef) {
      if (offset + 5 > bytes.length) break;
      const arch = bytes[offset + 1];
      const global = arch === 0 ? bytes[offset + 2] | (bytes[offset + 3] << 8) : (bytes[offset + 2] << 8) | bytes[offset + 3];
      const count = bytes[offset + 4];
      offset += 5;
      const fields: { num: number; size: number; base: number }[] = [];
      for (let i = 0; i < count; i += 1) {
        if (offset + 3 > bytes.length) return null;
        fields.push({ num: bytes[offset], size: bytes[offset + 1], base: bytes[offset + 2] });
        offset += 3;
      }
      definitions.set(local, { arch, global, fields });
      continue;
    }
    const def = definitions.get(local);
    if (!def) break;
    const values: Record<number, number> = {};
    for (const field of def.fields) {
      if (offset + field.size > bytes.length) return null;
      values[field.num] = readFit(bytes, offset, field.size, def.arch);
      offset += field.size;
    }
    if (def.global === 18) session = values;
  }
  if (!session) return null;
  const start = session[2];
  const timer = session[8] ?? session[7];
  const durationSec = timer ? Math.round(timer / 1000) : 0;
  if (!durationSec) return null;
  const when = new Date(FIT_EPOCH + (start ?? 0) * 1000);
  const date = `${when.getUTCFullYear()}-${String(when.getUTCMonth() + 1).padStart(2, '0')}-${String(when.getUTCDate()).padStart(2, '0')}`;
  const distanceM = session[9] != null ? session[9] / 100 : null;
  const activityType = FIT_SPORT[session[5] ?? 0] ?? 'Cardio';
  return {
    source: 'garmin-fit',
    externalId: `fit:${date}:${durationSec}:${Math.round(distanceM ?? 0)}`,
    activityType,
    name: activityType,
    date,
    durationSec,
    distanceM,
    avgHr: session[16] ?? null,
    maxHr: session[17] ?? null,
    calories: session[11] ?? null,
  };
}

function readFit(bytes: Uint8Array, offset: number, size: number, arch: number): number {
  let value = 0;
  if (arch === 0) {
    for (let i = 0; i < size; i += 1) value |= bytes[offset + i] << (8 * i);
  } else {
    for (let i = 0; i < size; i += 1) value = (value << 8) | bytes[offset + i];
  }
  return value >>> 0;
}

export interface StravaActivity {
  id: number;
  name?: string;
  type?: string;
  sport_type?: string;
  start_date_local?: string;
  moving_time?: number;
  elapsed_time?: number;
  distance?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  calories?: number;
}

export function mapStravaActivity(activity: StravaActivity): CardioDraft | null {
  const date = (activity.start_date_local ?? '').slice(0, 10);
  const durationSec = activity.moving_time || activity.elapsed_time || 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || durationSec <= 0) return null;
  const activityType = activity.sport_type || activity.type || 'Workout';
  return {
    source: 'strava',
    externalId: `strava:${activity.id}`,
    activityType,
    name: activity.name || activityType,
    date,
    durationSec,
    distanceM: activity.distance ?? null,
    avgHr: activity.average_heartrate ?? null,
    maxHr: activity.max_heartrate ?? null,
    calories: activity.calories ?? null,
  };
}
