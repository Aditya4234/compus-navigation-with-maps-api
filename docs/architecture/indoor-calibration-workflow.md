# Indoor Calibration Workflow

## Overview

Calibration links GPS coordinates (WGS84) to canvas pixel positions on floor plan images, enabling conversion between outdoor and indoor coordinate systems.

## Prerequisites

1. Floor plan image (SVG/PNG) uploaded to the floor record
2. At least 2 calibration points with:
   - GPS coordinates (latitude, longitude)
   - Canvas coordinates (x, y pixels on the floor plan)

## Calibration Points

### What Is a Calibration Point?

A calibration point is a known location that exists in both:
- **GPS space**: Real-world WGS84 coordinates (measured with GPS receiver)
- **Canvas space**: Pixel coordinates on the floor plan image

Example: "The main entrance is at GPS 26.9305, 80.9285 and pixel position (100, 50) on the floor plan."

### Provenance Categories

| Category | Meaning |
|----------|---------|
| `MUIT_FIELD_SURVEY` | Measured on-site with GPS receiver |
| `MUIT_ADMIN_PROVIDED` | Provided by MUIT administration |
| `IMPORTED` | Imported from external source |
| `DEMO` | Test/demo data (not real) |
| `SYNTHETIC_TEST` | Generated for testing |
| `UNKNOWN` | Source not documented |

### Verification Lifecycle

```
UNVERIFIED → VERIFIED (or REJECTED)
```

Imported data remains UNVERIFIED until an admin explicitly verifies it. This preserves the IMPORT ≠ VERIFIED principle.

## Transform Types

### 2-Point Similarity Transform

When exactly 2 calibration points are provided:
- Preserves angles (rotation + uniform scale + translation)
- 4 parameters: scale_x, scale_y, rotation, translation
- Suitable for simple, undistorted floor plans

### 3+ Point Affine Transform

When 3+ calibration points are provided:
- Least-squares fitting for best accuracy
- 6 parameters: a, b, c, d, e, f
- Handles shearing and non-uniform scaling
- Residual error computed to assess fit quality

## Workflow

### Step 1: Upload Floor Plan

```
POST /api/v1/floors/{id}/import-floor-plan
```

Upload an image file (SVG, PNG, JPEG). The floor record stores:
- `floor_plan_storage_key`: Server file path
- `floor_plan_mime`: MIME type
- `floor_plan_size_bytes`: File size

### Step 2: Add Calibration Points

```
POST /api/v1/calibration/floors/{id}/points
{
    "floor_id": 1,
    "identifier": "CP1",
    "gps_latitude": 26.9305,
    "gps_longitude": 80.9285,
    "canvas_x": 100.0,
    "canvas_y": 50.0,
    "provenance": "MUIT_FIELD_SURVEY",
    "source": "GPS_RECEIVER"
}
```

### Step 3: Verify Calibration Status

```
GET /api/v1/calibration/floors/{id}/status
```

Response:
```json
{
    "floor_id": 1,
    "point_count": 2,
    "min_required": 2,
    "status": "READY",
    "transform_fitted": true,
    "residual": 0.5
}
```

Status values:
- `INCOMPLETE`: <2 points or transform failed
- `READY`: 2+ points, transform fitted, not all verified
- `VERIFIED`: 2+ points, all verified, transform fitted

### Step 4: Verify Points

```
POST /api/v1/calibration/floors/{id}/verify/{point_id}
```

### Step 5: Use Transform

GPS → Canvas:
```
POST /api/v1/calibration/floors/{id}/transform
{"gps_latitude": 26.9307, "gps_longitude": 80.9287}
→ {"canvas_x": 250.0, "canvas_y": 125.0, "residual": 0.5}
```

Canvas → GPS:
```
POST /api/v1/calibration/floors/{id}/inverse-transform
{"canvas_x": 250.0, "canvas_y": 125.0}
→ {"gps_latitude": 26.9307, "gps_longitude": 80.9287}
```

## Accuracy Considerations

- Calibration points should be spread across the floor plan (not clustered)
- GPS accuracy is typically ±3-5m with consumer receivers
- Canvas accuracy depends on floor plan resolution and measurement precision
- Residual <1.0px indicates excellent fit
- Residual >5.0px indicates poor fit — review calibration points

## API Reference

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| GET | `/calibration/floors/{id}/points` | Public | List points |
| POST | `/calibration/floors/{id}/points` | Admin | Create point |
| PUT | `/calibration/floors/{id}/points/{pid}` | Admin | Update point |
| DELETE | `/calibration/floors/{id}/points/{pid}` | Admin | Delete point |
| POST | `/calibration/floors/{id}/verify/{pid}` | Admin | Verify point |
| GET | `/calibration/floors/{id}/status` | Public | Get status |
| POST | `/calibration/floors/{id}/batch` | Admin | Batch create |
| POST | `/calibration/floors/{id}/transform` | Public | GPS→canvas |
| POST | `/calibration/floors/{id}/inverse-transform` | Public | Canvas→GPS |
