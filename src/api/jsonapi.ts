import { ApiError } from './http';

/**
 * Minimal JSON:API reader for the SC Dahenfeld endpoints: the API serialises plain read models,
 * so a resource is `{ type, id, attributes }` without relationships. `id` is merged into the
 * attributes; resource modules turn the result into typed domain models.
 */

export interface JsonApiResource {
  type: string;
  id: string;
  attributes?: Record<string, unknown>;
}

export interface JsonApiDocument {
  data?: JsonApiResource | JsonApiResource[] | null;
  meta?: Record<string, unknown>;
  links?: Record<string, string>;
}

export type Attributes = Record<string, unknown> & { id: string };

function flatten(resource: JsonApiResource): Attributes {
  if (!resource || typeof resource !== 'object' || typeof resource.id !== 'string') {
    throw new ApiError('parse');
  }
  return { ...(resource.attributes ?? {}), id: resource.id };
}

export function one(doc: JsonApiDocument): Attributes {
  if (!doc.data || Array.isArray(doc.data)) throw new ApiError('parse');
  return flatten(doc.data);
}

export function many(doc: JsonApiDocument): Attributes[] {
  if (!Array.isArray(doc.data)) throw new ApiError('parse');
  return doc.data.map(flatten);
}

/* ---- small typed readers: the API is ours, but a bad value must not crash a view ---- */

export const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
export const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
export const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : Number.NaN;
  return Number.isFinite(n) ? n : fallback;
};
export const numOrNull = (v: unknown): number | null =>
  v === null || v === undefined || v === '' ? null : num(v, 0) || null;
export const bool = (v: unknown): boolean => v === true || v === 1 || v === '1' || v === 'true';
export const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
