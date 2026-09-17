# Field Capture Workflow — CampusNav AI

> Phase 3 — How real campus observations are collected, reviewed, and verified.

---

## 1. The workflow

```
GPS reading (device)
    ↓  accuracy visible, never modified
field metadata (name, category, building/floor/room, description)
    ↓
photo capture (JPEG/PNG/WebP, validated)
    ↓
submit → POST /locations/capture → FIELD_CAPTURED (+ photo upload)
    ↓
review (admin corrects metadata — status never changes implicitly)
    ↓
REVIEWED (optional intermediate step)
    ↓
admin verification → POST /locations/{id}/verify → VERIFIED
```

Only `VERIFIED` rows are authoritative. Everything else is explicitly labelled.

---

## 2. Pages

| Route | Who | What |
|---|---|---|
| `/capture` | any authenticated user | GPS fix → metadata form → photos → summary → submit |
| `/captures` | authenticated user | Your `FIELD_CAPTURED`/`REVIEWED` rows + offline outbox with Retry |
| `/review` | `ADMIN` only | Queue by status, detail inspector, metadata correction, verification buttons, photo verification |
| `/map` | public | Existing campus map (unchanged); verified locations appear as usual |

---

## 3. GPS permissions

- **Web:** browser `navigator.geolocation` with `enableHighAccuracy`. Denied/unavailable/timeout produce a plain-language explanation plus a Retry button — coordinates are never fabricated.
- **Native (Capacitor):** `@capacitor/geolocation` permission check → request → single high-accuracy fix. The `Geolocation` plugin is already declared in `capacitor.config.ts`.
- No fix, no submit: the submit button stays disabled until a real reading exists.

---

## 4. Accuracy behavior

- The device-reported `accuracy_meters` is displayed (±m) and submitted **verbatim** (or `null` when the device reports none). The client never edits it.
- UI tiers live in one place (`src/lib/fieldConfig.ts` → `GPS_ACCURACY`): Good ≤10 m, Fair ≤25 m, Poor above. These are UX labels, not scientific claims; Poor readings remain submittable with a warning.
- `captured_at` is the ISO timestamp of the fix, sent through unchanged.

---

## 5. Source / provenance

- Captures submit `source: "GPS"` by default (editable to `MANUAL` etc. where honest).
- `captured_by` records the submitting user id; `uploaded_by` records the photo uploader; `verified_by` records the verifying admin. Provenance is never rewritten — verification transitions only append stamps.

---

## 6. Photo workflow

1. Take (rear camera via `capture="environment"`) or pick JPEG/PNG/WebP (≤5 per capture, ≤8 MB each client-side).
2. Preview grid; remove before submission.
3. Submit creates the location first (`FIELD_CAPTURED`), then uploads each photo with the fix's GPS/accuracy/timestamp as photo metadata.
4. If photo upload fails after the location is stored, the location is kept and the error names the location id so photos can be retried from Review — the observation itself is never lost.
5. Files live under `backend/storage/` (gitignored) with server-generated names; metadata (not bytes) lives in `location_photos`. Photo file URLs carry only the photo id and require authentication.

---

## 7. FIELD_CAPTURED semantics

- Created exclusively by `POST /locations/capture` (schemas reject any verification fields with 422).
- Visible in `/captures` (owner) and `/review` (admin queue).
- Ordinary `PUT` edits cannot change status (verification fields are `extra="forbid"` → 422).

---

## 8. Review workflow

Reviewers see name, description, category, coordinates, accuracy, `captured_at`, source, building/floor/room ids, `captured_by`, status, and all photos. Corrections save via `PUT` with an on-screen confirmation that **status is unchanged**. Photos can be individually verified; either role (uploader or admin) rule governs deletion.

---

## 9. Verification workflow

Backend-controlled transitions via `POST /locations/{id}/verify` (admin-only, enforced server-side): `REVIEWED` (looked at, not confirmed), `VERIFIED` (stamps `verified_at`/`verified_by`), `UNVERIFIED` (clears stamps). The frontend holds no verification logic beyond calling the endpoint.

---

## 10. Offline behavior

Smaller reliable mechanism (no sync engine, by design):

- Draft form + GPS persist to `localStorage` on every change; reopening `/capture` restores them.
- `beforeunload` warns when a dirty capture/photoset would be abandoned.
- Failed submits are queued in a localStorage outbox (payload + small photo dataURLs) with `pending/failed` state, attempt counts, manual Retry, and Discard. Retry replays capture-then-photos; success removes the item.
- **Remaining work (future phase):** IndexedDB for large photo queues, background-sync/service-worker replay, server-side idempotency keys for at-least-once retries, conflict handling when a queued item was verified meanwhile.

---

## 11. Security considerations

- Capture requires authentication; verification requires `ADMIN` (both enforced server-side, never just hidden in UI).
- Uploads: magic-byte type check (declared type untrusted), 8 MB server cap (413), server-generated filenames, no storage paths in responses, orphan-file cleanup on DB failure.
- Photo bytes and metadata require authentication; deletion is uploader-or-admin.
- No GPS data is logged; no secrets in the capture path.

---

## 12. Production object-storage migration

Swap `LocalPhotoStorage` for a bucket-backed `PhotoStorage` implementation and point `PHOTO_STORAGE_DIR` at the new config (bucket/prefix). `stored_filename` becomes the object key; endpoints, schemas, and the table are unchanged. Add signed-URL file delivery and thumbnail generation at that point.

---

## 13. Real-world collection procedure (when authorized)

1. Sign in on the device; open `/capture` on campus with location services on.
2. Stand at the feature (gate, entrance, sign). Tap **Use current location**; wait for Good/Fair.
3. Name it precisely, pick category, link building/floor/room if known, describe signage.
4. Photograph the feature and its signage (avoid identifiable people).
5. Review the summary; submit; confirm `FIELD_CAPTURED`.
6. A reviewer checks `/review`, corrects metadata, verifies photos, then verifies the location.

---

## 14. Data tiers (terminology)

- **DEMO DATA** — pre-Phase-3 seed rows (`UNVERIFIED`, `MANUAL`, `DEMO DATA` in descriptions).
- **SYNTHETIC TEST DATA** — `P2/P3 Test …` rows in throwaway test databases only.
- **FIELD-CAPTURED DATA** — real device observations awaiting review.
- **REVIEWED DATA** — admin-inspected, not yet authoritative.
- **VERIFIED REAL DATA** — admin-confirmed; the only tier maps and navigation should trust.
