/**
 * Field-collection configuration (Phase 3).
 *
 * GPS accuracy tiers are a UX convention, not a scientific claim: they only
 * decide how the capture UI labels a reading. The backend accepts any
 * non-negative accuracy (or null) and the *measured* value is always what
 * gets submitted — it is never modified client-side.
 */
export const GPS_ACCURACY = {
  /** <= this many meters: reading labelled "Good". */
  goodMaxMeters: 10,
  /** <= this many meters: "Fair". Above: "Poor" (user may still submit). */
  fairMaxMeters: 25,
  /** Watch-position / single-fix timeout. */
  timeoutMs: 15000,
  /** Discard fixes older than this (stale GPS cache). */
  maxAgeMs: 30000,
} as const;

export type GpsQuality = "good" | "fair" | "poor" | "unknown";

export function gpsQuality(accuracy: number | null | undefined): GpsQuality {
  if (accuracy == null || Number.isNaN(accuracy)) return "unknown";
  if (accuracy <= GPS_ACCURACY.goodMaxMeters) return "good";
  if (accuracy <= GPS_ACCURACY.fairMaxMeters) return "fair";
  return "poor";
}

/** Location categories exposed in the capture form (mirrors backend enum). */
export const CAPTURE_CATEGORIES = [
  "GATE", "ENTRANCE", "BUILDING", "PATH", "LANDMARK", "PARKING",
  "CANTEEN", "FOOD", "LIBRARY", "LABORATORY", "CLASSROOM", "DEPARTMENT",
  "OFFICE", "AUDITORIUM", "HOSTEL", "SPORTS", "MEDICAL", "WASHROOM",
  "ATM", "SECURITY", "ADMINISTRATION", "EXAMINATION", "OTHER",
] as const;

/** Client-side photo guards (backend re-validates everything). */
export const PHOTO_LIMITS = {
  maxFilesPerCapture: 5,
  /** Per-file client guard; backend enforces PHOTO_MAX_BYTES (8 MB). */
  maxFileBytes: 8 * 1024 * 1024,
  accept: "image/jpeg,image/png,image/webp",
} as const;

/** localStorage keys for the draft + outbox queue. */
export const CAPTURE_DRAFT_KEY = "campusnav.capture.draft.v1";
export const CAPTURE_OUTBOX_KEY = "campusnav.capture.outbox.v1";
