"use client";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { GPS_ACCURACY } from "./fieldConfig";

export type GpsFix = {
  latitude: number;
  longitude: number;
  /** Meters reported by the device, or null when unavailable. Never fabricated. */
  accuracy: number | null;
  altitude: number | null;
  /** ISO timestamp of when the fix was taken. */
  capturedAt: string;
};

export type GpsErrorKind = "permission-denied" | "unavailable" | "timeout" | "unknown";

export class GpsError extends Error {
  kind: GpsErrorKind;
  constructor(kind: GpsErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

function toFix(lat: number, lng: number, accuracy?: number | null, altitude?: number | null): GpsFix {
  return {
    latitude: lat,
    longitude: lng,
    accuracy: typeof accuracy === "number" && Number.isFinite(accuracy) ? accuracy : null,
    altitude: typeof altitude === "number" && Number.isFinite(altitude) ? altitude : null,
    capturedAt: new Date().toISOString(),
  };
}

function webFix(): Promise<GpsFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new GpsError("unavailable", "Geolocation is not available in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve(
          toFix(
            p.coords.latitude,
            p.coords.longitude,
            p.coords.accuracy ?? null,
            p.coords.altitude ?? null
          )
        ),
      (err) => {
        if (err.code === err.PERMISSION_DENIED)
          reject(new GpsError("permission-denied", "Location permission was denied. Enable it in the browser site settings, then retry."));
        else if (err.code === err.TIMEOUT)
          reject(new GpsError("timeout", "Timed out waiting for a GPS fix. Move somewhere with a clearer sky view and retry."));
        else
          reject(new GpsError("unavailable", "Position unavailable. Check that location services are on, then retry."));
      },
      { enableHighAccuracy: true, timeout: GPS_ACCURACY.timeoutMs, maximumAge: GPS_ACCURACY.maxAgeMs }
    );
  });
}

async function nativeFix(): Promise<GpsFix> {
  try {
    const perm = await Geolocation.checkPermissions();
    if (perm.location !== "granted") {
      const req = await Geolocation.requestPermissions();
      if (req.location !== "granted")
        throw new GpsError(
          "permission-denied",
          "Location permission was denied. Enable it in the app settings, then retry."
        );
    }
  } catch (e) {
    if (e instanceof GpsError) throw e;
    throw new GpsError("unknown", "Could not check location permission.");
  }
  try {
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: GPS_ACCURACY.timeoutMs,
      maximumAge: GPS_ACCURACY.maxAgeMs,
    } as never);
    return toFix(
      pos.coords.latitude,
      pos.coords.longitude,
      (pos.coords as { accuracy?: number }).accuracy ?? null,
      (pos.coords as { altitude?: number }).altitude ?? null
    );
  } catch {
    throw new GpsError("timeout", "Timed out waiting for a GPS fix. Move somewhere with a clearer sky view and retry.");
  }
}

/**
 * Obtain one GPS fix. Uses Capacitor native geolocation when running inside
 * the native shell, otherwise the browser geolocation API. Rejects with a
 * GpsError (never resolves fabricated coordinates).
 */
export async function getCurrentFix(): Promise<GpsFix> {
  try {
    if (Capacitor.isNativePlatform()) return await nativeFix();
    return await webFix();
  } catch (e) {
    if (e instanceof GpsError) throw e;
    throw new GpsError("unknown", "Unexpected location error.");
  }
}
