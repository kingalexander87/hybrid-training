import { describe, expect, it } from 'vitest';
import { dedupeCardio, mapStravaActivity, parseGarminCsv, sameCardio, toEntry } from './cardioImport';

const CSV = `Activity Type,Date,Favorite,Title,Distance,Calories,Time,Avg HR,Max HR,Avg Speed
Running,2026-12-01 07:12:00,false,Morning run,6.20,540,00:54:30,148,172,8.5
Cycling,2026-12-02 18:00:00,false,Spin,20.5,700,1:05:00,132,160,18
Strength,2026-12-02 12:00:00,false,Lift,0,200,00:40:00,110,140,0
`;

describe('Garmin CSV', () => {
  it('maps type, date, duration, distance, heart rate, and calories', () => {
    const rows = parseGarminCsv(CSV);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      source: 'garmin-csv',
      activityType: 'Running',
      date: '2026-12-01',
      durationSec: 54 * 60 + 30,
      avgHr: 148,
      maxHr: 172,
      calories: 540,
    });
    expect(rows[0].distanceM).toBeGreaterThan(9000);
    expect(rows[0].distanceM).toBeLessThan(11000);
    expect(rows[1].durationSec).toBe(65 * 60);
  });
});

describe('Strava mapping', () => {
  it('maps an activity into the cardio log shape', () => {
    const draft = mapStravaActivity({
      id: 99,
      name: 'Lunch run',
      type: 'Run',
      sport_type: 'Run',
      start_date_local: '2026-12-03T12:05:00',
      moving_time: 1800,
      distance: 5000,
      average_heartrate: 150,
      max_heartrate: 168,
      calories: 320,
    });
    expect(draft).toMatchObject({
      source: 'strava',
      externalId: 'strava:99',
      activityType: 'Run',
      date: '2026-12-03',
      durationSec: 1800,
      distanceM: 5000,
      avgHr: 150,
      maxHr: 168,
      calories: 320,
    });
  });
});

describe('dedupe', () => {
  it('drops a second import of the same external id and a near-duplicate from another source', () => {
    const run = toEntry(
      {
        source: 'garmin-csv',
        externalId: 'garmin:Running:2026-12-01:3270:9977',
        activityType: 'Running',
        name: 'Morning run',
        date: '2026-12-01',
        durationSec: 3270,
        distanceM: 9977,
        avgHr: 148,
        maxHr: 172,
        calories: 540,
      },
      'a',
    );
    const again = { ...run, id: 'b' };
    const stravaCopy = toEntry(
      {
        source: 'strava',
        externalId: 'strava:99',
        activityType: 'Run',
        name: 'Morning run',
        date: '2026-12-01',
        durationSec: 3280,
        distanceM: 10010,
        avgHr: 149,
        maxHr: 172,
        calories: 550,
      },
      'c',
    );
    const other = toEntry(
      {
        source: 'strava',
        externalId: 'strava:100',
        activityType: 'Ride',
        name: 'Ride',
        date: '2026-12-02',
        durationSec: 3600,
        distanceM: 30000,
        avgHr: 130,
        maxHr: 150,
        calories: 700,
      },
      'd',
    );
    expect(sameCardio(run, stravaCopy)).toBe(true);
    const merged = dedupeCardio([run], [again, stravaCopy, other]);
    expect(merged.map((entry) => entry.id)).toEqual(['a', 'd']);
  });
});
