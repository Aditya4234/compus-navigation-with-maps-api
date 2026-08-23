// Verified MUIT Lucknow campus location
// Source: Google Maps / latlong.net entry "Maharishi University Of Information Technology 26.9302879,80.9278433"
// Address: Sitapur Road, P.O. Maharishi Vidya Mandir, Lucknow - 226013, Uttar Pradesh, India (IIM Road, Sitapur Bypass)
// If precise campus boundary is updated by admin, update these coordinates via admin map picker.
export const MUIT_CENTER = {
  lat: 26.9302879,
  lng: 80.9278433,
} as const;

// Fallback campus name for UI (do not present unverified internal locations as official)
export const CAMPUS_NAME = "Maharishi University of Information Technology";
export const CAMPUS_SHORT = "MUIT Lucknow";
export const CAMPUS_ADDRESS = "Sitapur Road, P.O. Maharishi Vidya Mandir, Lucknow - 226013, U.P.";

// Demo fallback map bounds for skeleton (when no API key). Delta covers ~800m
export const CAMPUS_DEMO_DELTA = 0.008;

// Type shared with backend seed
export type CampusLocation = {
  id: string | number;
  name: string;
  category: string;
  description?: string;
  latitude: number;
  longitude: number;
  building?: string;
  floor?: string;
  room?: string;
};

// Helper to compute fallback x/y percent for demo skeleton map
export function toDemoPercent(lat: number, lng: number, center = MUIT_CENTER, delta = CAMPUS_DEMO_DELTA) {
  const x = ((lng - (center.lng - delta/2)) / delta) * 100;
  const y = ((center.lat + delta/2 - lat) / delta) * 100;
  return { x: Math.max(6, Math.min(94, x)), y: Math.max(8, Math.min(92, y)) };
}
