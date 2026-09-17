# Photo Data Strategy — CampusNav AI

> Phase 0 — Plan for future photo collection and management. No photos are collected or implemented yet.

---

## Purpose

Photos provide visual context for campus locations. They help users:
- Confirm they are at the right building
- Recognize entrances and landmarks
- Navigate visually
- Understand facilities before visiting

---

## Photo Types

| Type | Description | Priority |
|---|---|---|
| Building Exterior | Full building from approach angle | High |
| Building Entrance | Main door/gate with signage | High |
| Gate / Entry Point | Campus main gate, security checkpoint | High |
| Indoor Corridor | Hallway view for indoor navigation | Medium |
| Room / Lab | Interior of classrooms, labs | Medium |
| Facility | Canteen, library, medical, sports | Medium |
| Signage | Directional signs, building labels | Low |
| Landmark | Notable campus features for orientation | Low |

---

## Photo Metadata

Each photo should capture:

```json
{
  "photo_id": "uuid",
  "file_path": "photos/buildings/blk-a/entrance-001.jpg",
  "location_id": 42,
  "building_id": 3,
  "floor_id": null,
  "latitude": 26.93084,
  "longitude": 80.92819,
  "altitude": null,
  "accuracy_meters": 3.5,
  "captured_at": "2026-09-16T10:30:00Z",
  "direction_degrees": 45,
  "device_info": "Samsung Galaxy S24",
  "photo_type": "BUILDING_ENTRANCE",
  "description": "Main entrance of Academic Block A from south side",
  "verification_status": "pending",
  "uploaded_by": 1,
  "created_at": "2026-09-16T10:35:00Z"
}
```

---

## Collection Workflow

```
1. Identify Location
   └── Select building/POI from admin list

2. Capture Photo
   ├── Take photo with phone camera
   ├── Ensure GPS is enabled (EXIF metadata)
   ├── Capture from recognizable angle
   └── Include signage if possible

3. Upload
   ├── Upload via admin panel or mobile app
   ├── Extract EXIF GPS + timestamp
   ├── Auto-assign location/building if nearby
   └── User adds description + direction

4. Processing
   ├── Validate GPS accuracy (reject if > 20m)
   ├── Check image quality (resolution, blur)
   ├── Generate thumbnails
   └── Store original + thumbnails

5. Verification
   ├── Admin reviews photo
   ├── Confirms location accuracy
   ├── Approves or rejects
   └── Approved photos appear on map

6. Display
   ├── Location detail page shows photos
   ├── Map marker popup shows thumbnail
   └── Navigation steps reference photos
```

---

## Storage Strategy

### Phase 1 (MVP)

- Local filesystem storage
- Path: `backend/storage/photos/`
- Organized by: `{category}/{building_code}/{photo_id}.jpg`
- Thumbnails generated on upload (200px, 600px)

### Phase 2+ (Production)

- Cloud storage: S3 / Cloudflare R2
- CDN for fast delivery
- Automatic thumbnail generation
- Image optimization (WebP conversion)

---

## Image Requirements

| Property | Requirement |
|---|---|
| Format | JPEG, PNG, WebP |
| Max size | 10 MB |
| Min resolution | 800x600 |
| Max resolution | 4000x4000 |
| GPS required | Yes (for outdoor photos) |
| Timestamp required | Yes |

---

## Privacy Considerations

- **People in photos**: Ensure no unauthorized individuals are clearly identifiable
- **Consent**: Photos uploaded by admin are assumed authorized
- **Removal**: Any person can request photo removal
- **Sensitive areas**: Security offices, medical centres may have restricted photography
- **Student photos**: Never upload student photos without explicit consent

---

## EXIF Data Extraction

On upload, extract:

```python
from PIL import Image
from PIL.ExifTags import TAGS, GPSTAGS

def extract_gps(filepath):
    img = Image.open(filepath)
    exif = img._getexif()
    # GPSLatitude, GPSLongitude, GPSLatitudeRef, GPSLongitudeRef
    # DateTimeOriginal
    # Make, Model (device info)
    return gps_data
```

---

## Photo Display Rules

1. **Location detail page**: Show all verified photos in a gallery
2. **Map marker popup**: Show first verified photo thumbnail
3. **Navigation steps**: Reference photos for key waypoints
4. **Search results**: Show thumbnail if available
5. **Admin panel**: Show all photos with verification status

---

## Verification Workflow

```
Uploaded → Pending → Admin Review
                        ├── Approve → Verified (shown publicly)
                        └── Reject → Rejected (reason recorded)

States:
- pending: Awaiting admin review
- verified: Approved and visible
- rejected: Not suitable (with reason)
- archived: Removed from display but kept
```

---

## What is NOT Implemented Yet

- [x] Photo upload endpoint (`POST /location-photos/upload`, Phase 3)
- [x] Photo storage system (local `PhotoStorage` abstraction, Phase 3)
- [x] Photo verification workflow (`POST /location-photos/{id}/verify`, Phase 3)
- [ ] EXIF extraction (photo GPS currently supplied by the capture client from its live fix)
- [ ] Thumbnail generation
- [ ] Photo gallery component (review queue shows thumbnails; public gallery pending)
- [ ] Image optimization
- [ ] Cloud storage integration (documented swap path in `photo_storage.py`)
- [ ] Photo-based location confirmation
