export type Platform = 'ios' | 'android';

/** Device record from `scdapp/devices` (spec §4.13.8.4). */
export interface Device {
  /** Install id (UUID created by the app). */
  id: string;
  platform: Platform;
  hasPushToken: boolean;
  name: string;
  pushArticles: boolean;
  pushMatchday: boolean;
  pushBirthdays: boolean;
  appVersion: string;
}

export type DeviceSettings = Partial<Pick<Device, 'name' | 'pushArticles' | 'pushMatchday' | 'pushBirthdays'>>;
