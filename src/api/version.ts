import type { Platform } from '@/models/device';
import { request } from './http';
import { many, str, strOrNull, type JsonApiDocument } from './jsonapi';

/** Latest / minimum app version per platform + store URL (`scdapp/version`, spec §4.13.8.9). */
export interface VersionInfo {
  platform: Platform;
  latest: string;
  minimum: string | null;
  url: string | null;
}

export async function fetchVersions(signal?: AbortSignal): Promise<VersionInfo[]> {
  const { data } = await request<JsonApiDocument>('scdapp/version', { signal });
  return many(data)
    .filter((v) => v.id === 'ios' || v.id === 'android')
    .map((v) => ({
      platform: v.id as Platform,
      latest: str(v.latest),
      minimum: strOrNull(v.minimum),
      url: strOrNull(v.url),
    }));
}
