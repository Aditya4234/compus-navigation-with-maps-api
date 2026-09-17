# Phase 4 Data Quality Report — CampusNav AI

> Honest accounting of field data as of 2026-09-16. No statistics are
> fabricated: unmeasurable items are marked unavailable.

---

## 1. Counts

| Metric | Value |
|---|---|
| Real field captures (on-campus GPS observations) | **0 — field execution pending** |
| Reviewed (from real captures) | 0 |
| Verified (real) | 0 |
| Rejected / removed (real) | 0 |
| Remaining uncertain (real) | 0 |
| Demo seed locations (UNVERIFIED) | 20 |
| Synthetic test rows in production DB | 0 (tooling-check rows removed after validation) |
| Photos attached to real captures | 0 |

## 2. Tooling validation (synthetic, removed after)

The full pipeline was exercised against the running backend with two
clearly-labeled synthetic rows (`P4 TOOLING-CHECK …`, coords 26.0001/80.0001 —
open ocean off Somalia, impossible to mistake for campus):

- capture → `FIELD_CAPTURED` with `captured_by` stamped ✓
- photo upload (70-byte PNG) → `UNVERIFIED`, no path leakage ✓
- review-queue listing ✓ / metadata correction without status change ✓
- `REVIEWED` → `VERIFIED` with `verified_at`/`verified_by`, provenance intact ✓
- `captured_by` history filter ✓ / student self-verify → 403 ✓
- duplicate-POST retry creates distinct rows (no silent merge) ✓
- cleanup: photo + rows deleted; DB restored to 20 UNVERIFIED / 0 photos ✓

## 3. GPS accuracy

- Real fixes: unavailable (no field execution).
- Tooling accepts and preserves arbitrary non-negative accuracy verbatim
  (6.5 m round-tripped exactly in the validation run).

## 4. Duplicates (seed data, 15 m pilot threshold)

6 pairs flagged — all same-building clusters sharing demo offsets, i.e. the
threshold behaves as designed (flags co-located candidates for human review):

| Distance | Pair |
|---|---|
| 11.4 m | Computer Science Department ↔ Computer Lab 1 |
| 11.1 m | Computer Science Department ↔ Computer Lab 2 |
| 6.7 m | DBMS Laboratory ↔ Programming Laboratory |
| 13.3 m | DBMS Laboratory ↔ Fire Exit - Block B |
| 11.4 m | Sports Ground ↔ Emergency Assembly Point |
| 3.0 m | Computer Lab 1 ↔ Computer Lab 2 |

Resolution: none required — all are DEMO rows, not real observations. When
real captures arrive for these buildings, reviewers link them via
`building_id` and retire/replace the demo rows per §6.

## 5. Photos / privacy

- Real photos collected: 0. No privacy incidents (nothing collected).
- Found and fixed: 18 orphan files in `backend/storage/` from Phase 3 test
  runs (test DB discarded, files remained). Removed; tests now isolate storage
  to a temp dir (`conftest._isolated_photo_storage`). No DB rows ever
  referenced them.

## 6. Seed-vs-real mapping

Every seed row stays `UNVERIFIED`/`MANUAL` with `DEMO DATA` descriptions. No
seed row has a real counterpart yet. Rule for migration: a real capture
**replaces** a demo row only by explicit admin action (verify the capture,
then edit or delete the demo row with reason) — never by overwriting
coordinates, never by name-match promotion. Mapping table (demo → real):
empty by design; rows will be appended as verifications happen.

## 7. Upload / outbox / network

- API-level upload/delete/verify: reliable in validation run (incl. 413, 400,
  404, 422, 403 paths covered by automated tests).
- Browser outbox under real field conditions: **untested — no field execution**.
  Decision: keep localStorage mechanism; upgrade only on concrete field
  evidence (see §8).

## 8. Outbox decision: DEFER IndexedDB/background sync

No evidence of failure exists (no field run). The localStorage outbox is
adequate for pilot scale (small payloads; photos ≤2 MB queued as dataURLs).
Upgrade triggers, if observed in the field: quota errors, lost queues across
page lifecycle, or demand for background submission. Then: IndexedDB +
idempotency keys + visible sync state (Phase 5 candidate).

## 9. Field experience review (tooling-level; no device in hand)

Exercised via API + code inspection, not a real survey:
- GPS acquisition/permission paths: implemented for web + Capacitor native;
  error states are explicit, retryable, never fabricate. Acquisition *time*
  and outdoor usability: unavailable (needs device).
- Capture form: contract-complete; building/floor/room dropdowns load from
  live APIs. Risk noted: room dropdown by building only (no floor filter) —
  acceptable for pilot, Phase 5 candidate.
- Review queue: complete for the pilot (tabs, inspector, correction,
  verification, per-photo verify).
- Accidental submission risk: low — summary screen precedes submit;
  `beforeunload` guards dirty state.
