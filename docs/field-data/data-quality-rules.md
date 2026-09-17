# Data Quality Rules

## Coordinate Validation

| Rule | Severity | Description |
|------|----------|-------------|
| Zero coordinates | ERROR | latitude=0, longitude=0 indicates uncollected GPS data |
| Out-of-bounds latitude | ERROR | Latitude must be between -90 and 90 |
| Out-of-bounds longitude | ERROR | Longitude must be between -180 and 180 |
| Off-campus coordinates | WARNING | Coordinates outside MUIT campus bounding box (26.92-26.95, 80.91-80.95) |

## Accuracy Validation

| Rule | Severity | Description |
|------|----------|-------------|
| Negative accuracy | ERROR | accuracy_meters must be >= 0 |
| Null accuracy | WARNING | Missing accuracy metadata — cannot assess data reliability |
| Low accuracy (>50m) | WARNING | GPS reading may be unreliable for campus navigation |
| High accuracy (<1m) | INFO | Survey-grade or RTK GPS reading |

## Duplicate Detection

| Rule | Severity | Description |
|------|----------|-------------|
| Name duplicate | WARNING | Two or more active locations share the same name |
| Spatial duplicate (<5m) | WARNING | Two or more active locations within 5 meters of each other |
| Exact coordinate match | ERROR | Two locations at identical coordinates |

## Relationship Integrity

| Rule | Severity | Description |
|------|----------|-------------|
| Orphan node | WARNING | NavigationNode with no connected NavigationEdge |
| Invalid FK ref | ERROR | NavigationEdge references non-existent node ID |
| Self-loop edge | ERROR | NavigationEdge where from_node_id == to_node_id |
| Zero/negative distance | ERROR | NavigationEdge with distance <= 0 |
| Unmapped location | WARNING | Active Location has no matching NavigationNode within 10m |

## Graph Connectivity

| Rule | Severity | Description |
|------|----------|-------------|
| Disconnected components | WARNING | Navigation graph has >1 connected component |
| Missing bridge nodes | WARNING | Building has no connected indoor/outdoor transition node |

## Verification Status Rules

| Status | Meaning | Source Constraint |
|--------|---------|-------------------|
| UNVERIFIED | Default for new records | Any source |
| FIELD_CAPTURED | Collected by field surveyor | GPS only |
| REVIEWED | Manually reviewed by admin | Any source |
| VERIFIED | Confirmed accurate | GPS with accuracy < 25m |
| REJECTED | Flagged as incorrect | Any source |

## Automated Enforcement

The `app/services/data_quality.py` module enforces these rules via `run_data_quality_audit()`, called by:
- `GET /api/v1/admin/quality-dashboard` (admin endpoint)
- `GET /api/v1/graph/validate` (graph validation)
