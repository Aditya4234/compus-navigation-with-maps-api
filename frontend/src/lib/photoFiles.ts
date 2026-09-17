"use client";
import { api } from "./api";

/**
 * Photo bytes are served from an authenticated endpoint, so plain <img src>
 * cannot be used (no Authorization header). Fetch each file once with the
 * shared axios client (which attaches the token) and expose a blob URL.
 */
const cache = new Map<number, string>();

export async function photoBlobUrl(photoId: number): Promise<string> {
  const hit = cache.get(photoId);
  if (hit) return hit;
  const res = await api.get(`/location-photos/${photoId}/file`, { responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  cache.set(photoId, url);
  return url;
}

export function revokePhotoBlobUrl(photoId: number) {
  const hit = cache.get(photoId);
  if (hit) {
    URL.revokeObjectURL(hit);
    cache.delete(photoId);
  }
}
