# API Documentation — CampusNav

Base URL: `http://localhost:8000/api/v1` (prod via NEXT_PUBLIC_API_URL)

## Auth
- `POST /auth/register` `{name,email,password,role}` → `{access_token,token_type,user}`
- `POST /auth/login` `{email,password}` → `{access_token,user}`
- `GET /auth/me` Header `Authorization: Bearer <token>` → UserResponse
- `POST /auth/logout` → `{success}`

## Locations
- `GET /locations?skip=&limit=&category=&building_id=&is_active=` → LocationResponse[]
- `GET /locations/search?q=&category=&building_id=` → LocationResponse[] (case-insensitive partial)
- `GET /locations/nearby?latitude=&longitude=&radius=1000&category=` → LocationResponse[] (haversine)
- `GET /locations/{id}` → LocationResponse
- `POST /locations` (ADMIN) `{name,category,description,building_id,room_id,floor,latitude,longitude,...}` → LocationResponse
- `PUT /locations/{id}` (ADMIN)
- `DELETE /locations/{id}` (ADMIN)

## Buildings
- `GET /buildings`, `GET /buildings/{id}`, `POST /buildings` (ADMIN), `PUT /buildings/{id}` (ADMIN), `DELETE /buildings/{id}` (ADMIN)

## Rooms
- `GET /rooms?building_id=`, `GET /rooms/{id}`, `POST /rooms` (ADMIN), `PUT /rooms/{id}`, `DELETE /rooms/{id}`

## Departments
- `GET /departments`, `GET /departments/{id}`, `POST /departments` (ADMIN), `PUT /departments/{id}`, `DELETE /departments/{id}`

## Navigation
- `POST /navigation/route` `{origin:{latitude,longitude}, destination:{latitude,longitude}, travel_mode:WALK|DRIVE|BICYCLE|TRANSIT, origin_name?, destination_name?}` → `{success,origin,destination,distance_meters,duration_seconds,distance_text,duration_text,travel_mode,steps[],polyline}`
- `POST /navigation/matrix` (placeholder) 
- `GET /navigation/history` (auth) → NavigationHistoryResponse[]
- `DELETE /navigation/history/{id}` (auth, own only)

## Admin
- `GET /admin/stats` (ADMIN) → `{users,buildings,departments,locations,navigation_history}`
- `GET /admin/users` (ADMIN)
- `GET /admin/analytics` (ADMIN) → `{popular_destinations, recent_navigations}`

## Errors
```json
{"detail":"..."}  // FastAPI default
// or
{"success":false,"error":{"code":"LOCATION_NOT_FOUND","message":"Campus location not found."}}
```
Status codes: 400 validation, 401 invalid token, 403 admin only, 404 not found.

## Schemas
See `backend/app/schemas/*.py` (Pydantic v2). Coordinates validated -90..90, -180..180.
