import type { Device, DeviceSettings, Platform } from '@/models/device';
import { request } from './http';
import { bool, obj, one, str, type JsonApiDocument } from './jsonapi';

function toDevice(d: Record<string, unknown>): Device {
  return {
    id: str(d.id),
    platform: str(d.platform) === 'ios' ? 'ios' : 'android',
    hasPushToken: bool(d.hasPushToken),
    name: str(d.name),
    pushArticles: bool(d.pushArticles),
    pushMatchday: bool(d.pushMatchday),
    pushBirthdays: bool(d.pushBirthdays),
    appVersion: str(d.appVersion),
  };
}

export interface RegisterInput {
  installId: string;
  platform: Platform;
  appVersion: string;
  pushToken?: string | null;
  /** Push token of the Angular app (6.x), sent once for the `#__tdwapp` migration. */
  legacyToken?: string | null;
}

export interface RegisterResult {
  device: Device;
  /** Returned only on the first registration: must be stored in secure storage. */
  secret: string | null;
  migrated: boolean;
}

const secretHeader = (secret: string | null): Record<string, string> => (secret ? { 'X-Device-Secret': secret } : {});

/** Registers on every start: creates the device (201 + secret) or updates it (secret required). */
export async function registerDevice(input: RegisterInput, secret: string | null): Promise<RegisterResult> {
  const body: Record<string, unknown> = {
    installId: input.installId,
    platform: input.platform,
    appVersion: input.appVersion,
  };
  if (input.pushToken) body.pushToken = input.pushToken;
  if (input.legacyToken) body.legacyToken = input.legacyToken;

  const { data } = await request<JsonApiDocument>('scdapp/devices', {
    method: 'POST',
    body,
    headers: secretHeader(secret),
  });
  const meta = obj(data.meta);
  return { device: toDevice(one(data)), secret: str(meta.secret) || null, migrated: bool(meta.migrated) };
}

export async function fetchDevice(installId: string, secret: string): Promise<Device> {
  const { data } = await request<JsonApiDocument>(`scdapp/devices/${installId}`, { headers: secretHeader(secret) });
  return toDevice(one(data));
}

export async function updateDevice(
  installId: string,
  secret: string,
  changes: DeviceSettings & { pushToken?: string | null; appVersion?: string },
): Promise<Device> {
  const { data } = await request<JsonApiDocument>(`scdapp/devices/${installId}`, {
    method: 'PATCH',
    body: changes,
    headers: secretHeader(secret),
  });
  return toDevice(one(data));
}
