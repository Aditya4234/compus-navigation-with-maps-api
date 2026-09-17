# Phase 4 Campus Survey Plan — CampusNav AI

> Controlled procedure for collecting the first set of REAL, VERIFIED campus
> observations at Maharishi University of Information Technology (MUIT), Lucknow.
> Status: PLAN READY — field execution pending authorized on-campus presence.

---

## 1. Survey categories

Capture one observation per physical feature (not per room — rooms come later).
Do not assume every category exists; skip what isn't there and note the skip.

| # | Category | What to capture | Photos |
|---|---|---|---|
| 1 | Campus entrances / gates | Each gate: name, position at the gate line | Gate front, signage, context both sides |
| 2 | Major buildings (exterior) | Main entrance point of each academic/admin block | Entrance, building sign, front elevation |
| 3 | Library | Main entrance | Entrance + sign |
| 4 | Canteen / food areas | Serving entrance | Entrance + sign + context |
| 5 | Auditorium / halls | Public entrance | Entrance + sign |
| 6 | Administrative offices | Reception entrance | Entrance + sign |
| 7 | Hostels | Main entrance of each hostel | Entrance + sign |
| 8 | Sports areas | Main access point, ground center for large fields | Access + wide context |
| 9 | Parking areas | Center of each marked zone | Wide context |
| 10 | Medical facility | Entrance | Entrance + sign |
| 11 | Security points | Booth position | Booth + context |
| 12 | ATM | Machine position | Machine + surrounding context |
| 13 | Washrooms (public blocks) | Block entrance, not interiors | Entrance only |
| 14 | Landmarks / navigation aids | Statues, fountains, distinctive trees, notice boards | Feature + context |
| 15 | Path intersections | Center of major walkway junctions | Ground-level context each direction |

Out of scope for this survey: room interiors, floor plans, department offices
above ground floor, any restricted area.

---

## 2. Per-observation procedure

1. Physically stand at the feature (gate line, door threshold, zone center).
2. Open `/capture`, tap **Use current location**, wait for a stable fix.
3. Accept Good (≤10 m) or Fair (≤25 m). If Poor: step into the open, wait,
   re-capture. Never edit coordinates to "look right".
4. Record the displayed accuracy verbatim (or leave unknown if the device
   reports none — never invent it).
5. Fill name (see §4), category, building link if known, one-line description
   (signage text, access notes).
6. Photograph per §3. Check each shot for people, documents, phone numbers —
   retake or skip.
7. Review the summary screen, submit, confirm `FIELD_CAPTURED`.

---

## 3. Photo rules

Help a future user **recognize** the place: entrance/front view, identifying
sign, surrounding context, access point. Avoid: identifiable private
individuals, personal documents, phone numbers, student/staff PII, and
security-sensitive details unless the survey lead explicitly requires them.
No public gallery is published in this phase; photos stay behind
authentication.

---

## 4. Naming conventions

- Format: `<Feature> — <Qualifier>`, e.g. `Main Gate — Sitapur Road`, `Central Library — Main Entrance`.
- Use the name written on the physical sign where one exists; note discrepancies in the description.
- Never reuse a demo-seed name to imply verification — real rows get real names from signage.

---

## 5. Metadata requirements (per observation)

Required: name, category, latitude, longitude, `source=GPS`.
Strongly desired: accuracy, `captured_at` (auto), ≥1 photo, description.
Optional: altitude, building/floor/room link, direction.

---

## 6. Accuracy assessment

The app labels fixes Good/Fair/Poor (`src/lib/fieldConfig.ts`). For the
pilot, record the raw accuracy of every accepted fix; the data-quality report
aggregates them. Fixes worse than ~25 m are accepted only with a note
explaining why (e.g. dense tree cover) and should be re-captured when possible.

---

## 7. Duplicate handling (pilot threshold)

Before verification, run the nearest-location check around each new capture.
**Pilot review threshold: 15 m** — any two candidate rows within 15 m of each
other are flagged for human review (campus features of interest are rarely
closer than this; gates/entrances/rooms inside one building are linked via
`building_id` instead of competing coordinates). Flagged pairs are resolved
only by: (a) keeping both with a note (genuinely distinct features),
(b) admin-deleting the worse one with reason, or (c) correcting metadata.
Never bulk-delete, never silently merge.

---

## 8. Review procedure

In `/review`, per observation inspect: name, description, category, coords,
accuracy, `captured_at`, source, building/floor/room, `captured_by`, photos.
Correct metadata with the correction form (status cannot change implicitly).
Reject poor photos (delete with reason). Move plausible rows to `REVIEWED`.

---

## 9. Verification procedure

Admin only, via `POST /locations/{id}/verify`, based on: physical presence
(or trusted surveyor attestation), GPS fix, photos, context, correct
hierarchy links. Verification stamps `verified_at`/`verified_by` and never
erases `captured_at`/`captured_by`/`source`/`accuracy`. Questionable rows stay
`REVIEWED` — never verify on plausibility alone.

---

## 10. Uncertain observations

Keep the row at `FIELD_CAPTURED`/`REVIEWED` with a description note stating
the doubt (e.g. "fix drifted 40 m under tree cover; needs re-capture").
Uncertainty is data — do not delete it to make reports look clean, and do
not verify it to close the queue.
