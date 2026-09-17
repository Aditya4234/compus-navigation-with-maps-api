"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { locationsAPI, locationPhotosAPI } from "@/lib/api";
import type { FieldLocation } from "@/services/locationService";
import { dataUrlToBlob, useCaptureDraft } from "@/hooks/useCaptureDraft";
import { Card, Button, PageHeader, Skeleton, EmptyState } from "@/components/ui";
import { MapPin, RefreshCw, Trash2, Camera, CloudOff } from "lucide-react";

const STATUS_STYLE: Record<string, string> = {
  FIELD_CAPTURED: "bg-blue-100 text-blue-700",
  REVIEWED: "bg-amber-100 text-amber-700",
  VERIFIED: "bg-emerald-100 text-emerald-700",
  UNVERIFIED: "bg-zinc-100 text-zinc-500",
};

export default function CapturesPage() {
  const { user } = useAuth();
  const { outbox, setOutbox, removeItem } = useCaptureDraft();
  const [mine, setMine] = useState<FieldLocation[]>([]);
  const [photoCounts, setPhotoCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const r = await locationsAPI.list({ captured_by: user.id, limit: 100 });
      const rows = ((r.data || []) as FieldLocation[]).filter((l) =>
        ["FIELD_CAPTURED", "REVIEWED"].includes(l.verification_status));
      setMine(rows);
      const counts: Record<number, number> = {};
      await Promise.all(rows.slice(0, 30).map(async (l) => {
        try {
          const pr = await locationPhotosAPI.list(l.id);
          counts[l.id] = (pr.data || []).length;
        } catch { counts[l.id] = 0; }
      }));
      setPhotoCounts(counts);
    } catch {
      setMine([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const retryItem = async (localId: string) => {
    const item = outbox.find((i) => i.localId === localId);
    if (!item) return;
    setRetrying(localId);
    try {
      const res = await locationsAPI.capture(item.payload);
      if (res.status !== 201) throw new Error(res.data?.detail || `Capture failed (${res.status})`);
      const loc = res.data;
      for (const p of item.photos) {
        const form = new FormData();
        form.append("location_id", String(loc.id));
        form.append("file", dataUrlToBlob(p.dataUrl), p.name);
        const up = await locationPhotosAPI.upload(form);
        if (up.status !== 201) throw new Error("Photo re-upload failed");
      }
      removeItem(localId);
      load();
    } catch (e: unknown) {
      setOutbox(outbox.map((i) => i.localId === localId
        ? { ...i, status: "failed" as const, attempts: i.attempts + 1, error: e instanceof Error ? e.message : String(e) }
        : i));
    } finally {
      setRetrying(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title="My Captures"
        subtitle="Your field observations awaiting review"
        action={<Link href="/capture"><Button><MapPin className="w-4 h-4 mr-1.5" />New capture</Button></Link>}
      />

      {/* Offline outbox */}
      {outbox.length > 0 && (
        <div className="mt-4">
          <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
            <CloudOff className="w-4 h-4" /> Pending uploads ({outbox.length})
          </h2>
          <div className="mt-2 space-y-2">
            {outbox.map((item) => (
              <Card key={item.localId} className="p-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{String(item.payload.name || "(unnamed)")}</div>
                  <div className="text-xs text-zinc-500">
                    {item.photos.length} photo(s) · attempt {item.attempts}
                    {item.error ? ` · ${item.error.slice(0, 80)}` : ""}
                  </div>
                </div>
                <Button size="sm" onClick={() => retryItem(item.localId)} disabled={retrying === item.localId}>
                  <RefreshCw className={`w-3.5 h-3.5 mr-1 ${retrying === item.localId ? "animate-spin" : ""}`} />Retry
                </Button>
                <button onClick={() => removeItem(item.localId)} aria-label="Discard"
                  className="p-2 rounded-lg hover:bg-red-50 text-red-500"><Trash2 className="w-4 h-4" /></button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Synced captures */}
      <div className="mt-6">
        {!user ? (
          <Card className="p-10 text-center text-sm text-zinc-600">Log in to see your captures.</Card>
        ) : loading ? (
          <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
        ) : mine.length === 0 && outbox.length === 0 ? (
          <EmptyState icon={MapPin} title="No captures yet"
            desc="Survey a campus spot with your phone GPS to create your first observation."
            action={<Link href="/capture"><Button>Start capturing</Button></Link>} />
        ) : (
          <div className="space-y-2">
            {mine.map((l) => (
              <Link key={l.id} href={`/locations/${l.id}`}>
                <Card className="p-3 hover:bg-zinc-50 transition-colors">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{l.name}</div>
                      <div className="text-xs text-zinc-500 font-mono">
                        {Number(l.latitude).toFixed(5)}, {Number(l.longitude).toFixed(5)}
                        {l.accuracy_meters != null ? ` · ±${Number(l.accuracy_meters).toFixed(0)} m` : ""}
                        {photoCounts[l.id] ? ` · ${photoCounts[l.id]} photo(s)` : ""}
                      </div>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[l.verification_status] || STATUS_STYLE.UNVERIFIED}`}>
                      {l.verification_status}
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>

      {!loading && mine.length > 0 && (
        <p className="mt-4 text-xs text-zinc-500 flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5" /> Verified locations graduate out of this list — find them on the map.
        </p>
      )}
    </div>
  );
}
