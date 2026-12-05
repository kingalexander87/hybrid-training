import { defaultProfiles } from './library';
import type { Settings } from './types';

export function profilesOf(settings: Settings) {
  return settings.profiles?.length ? settings.profiles : defaultProfiles();
}

export function profileForDate(settings: Settings, date: string) {
  const profiles = profilesOf(settings);
  const id = settings.locationByDate?.[date] || settings.activeProfileId || profiles[0]?.id;
  return profiles.find((profile) => profile.id === id) ?? profiles[0];
}

export function equipmentForDate(settings: Settings, date: string): string[] {
  return profileForDate(settings, date)?.equipment ?? settings.equipment;
}
