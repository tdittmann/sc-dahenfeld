import type { Chronicle } from '@/models/chronicle';
import { request } from './http';
import { arr, num, obj, one, str, strOrNull, type JsonApiDocument } from './jsonapi';

/** Club chronicle: chapters in the editor's order. */
export async function fetchChronicle(signal?: AbortSignal): Promise<Chronicle> {
  const { data } = await request<JsonApiDocument>('scdapp/chronicle', { signal });
  const c = one(data);
  return {
    title: str(c.title),
    subtitle: str(c.subtitle),
    entries: arr(c.entries)
      .map(obj)
      .map((e) => ({ id: num(e.id), title: str(e.title), year: strOrNull(e.year), teaser: str(e.teaser) }))
      .filter((e) => e.id > 0),
  };
}
