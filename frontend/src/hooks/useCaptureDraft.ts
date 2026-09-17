"use client";
import { useCallback, useState } from "react";
import { CAPTURE_DRAFT_KEY, CAPTURE_OUTBOX_KEY } from "@/lib/fieldConfig";
import type { GpsFix } from "@/lib/gps";

export type CaptureDraft = {
  name: string;
  description: string;
  category: string;
  buildingId: number | null;
  floorId: number | null;
  roomId: number | null;
  fix: GpsFix | null;
  updatedAt: string;
};

export const EMPTY_DRAFT: CaptureDraft = {
  name: "",
  description: "",
  category: "GATE",
  buildingId: null,
  floorId: null,
  roomId: null,
  fix: null,
  updatedAt: new Date().toISOString(),
};

export type OutboxPhoto = { name: string; type: string; dataUrl: string };

export type OutboxItem = {
  localId: string;
  status: "pending" | "failed";
  error?: string;
  payload: Record<string, unknown>;
  photos: OutboxPhoto[];
  createdAt: string;
  attempts: number;
};

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded (e.g. large photo dataURLs): keep in-memory state only.
  }
}

/** Persist a draft snapshot without touching React state (safe in effects). */
export function writeDraftStorage(d: CaptureDraft) {
  write(CAPTURE_DRAFT_KEY, d);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error("Could not read photo"));
    r.readAsDataURL(file);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, b64] = dataUrl.split(",");
  const mime = head.match(/data:(.*);base64/)?.[1] || "image/jpeg";
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

/**
 * Draft (unsent form state) + outbox (payloads that failed to submit, e.g.
 * offline) persistence. Small and explicit: no background sync engine —
 * pending items are retried manually from /captures. See
 * docs/field-data/field-capture-workflow.md for remaining offline work.
 */
export function useCaptureDraft() {
  // Lazy initializers read localStorage during first render (client-only
  // pages), so restored drafts populate the form with no load effect.
  const [draft, setDraft] = useState<CaptureDraft>(() => ({
    ...EMPTY_DRAFT,
    ...read<Partial<CaptureDraft>>(CAPTURE_DRAFT_KEY, {}),
  }));
  const [outbox, setOutboxState] = useState<OutboxItem[]>(() =>
    read<OutboxItem[]>(CAPTURE_OUTBOX_KEY, [])
  );

  const saveDraft = useCallback((patch: Partial<CaptureDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch, updatedAt: new Date().toISOString() };
      write(CAPTURE_DRAFT_KEY, next);
      return next;
    });
  }, []);

  const clearDraft = useCallback(() => {
    const fresh = { ...EMPTY_DRAFT, updatedAt: new Date().toISOString() };
    setDraft(fresh);
    write(CAPTURE_DRAFT_KEY, fresh);
  }, []);

  const persistOutbox = useCallback((items: OutboxItem[]) => {
    setOutboxState(items);
    write(CAPTURE_OUTBOX_KEY, items);
  }, []);

  const enqueue = useCallback(
    (payload: Record<string, unknown>, photos: OutboxPhoto[], error?: string) => {
      const item: OutboxItem = {
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        status: "failed",
        error,
        payload,
        photos,
        createdAt: new Date().toISOString(),
        attempts: 1,
      };
      const next = [...read<OutboxItem[]>(CAPTURE_OUTBOX_KEY, []), item];
      setOutboxState(next);
      write(CAPTURE_OUTBOX_KEY, next);
      return item;
    },
    []
  );

  const removeItem = useCallback(
    (localId: string) => {
      setOutboxState((prev) => {
        const next = prev.filter((i) => i.localId !== localId);
        write(CAPTURE_OUTBOX_KEY, next);
        return next;
      });
    },
    []
  );

  return { draft, saveDraft, clearDraft, outbox, setOutbox: persistOutbox, enqueue, removeItem };
}
