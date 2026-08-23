# User Manual — CampusNav

## Registration
Visit `/register`, fill name/email/password/role (STUDENT default, ADMIN for management), submit → auto-login, redirect to `/dashboard`. Duplicate email → error.

## Login
`/login` with email/password. Demo: admin@campusnav.edu/admin123. On success token stored in localStorage, axios attaches Bearer. Logout clears token.

## Search
- Global search on `/map` (top bar) and `/locations` page. Type "library", "DBMS", "Block B" → partial case-insensitive match. Category chips filter markers. Click result → card → center map → View Details / Get Directions.

## Map
Two-column desktop (sidebar + map), mobile full-screen with bottom sheet. Markers colored by category. Click marker → details card. "My Location" requests geolocation; if denied shows "Location permission is disabled..." without breaking.

## Directions
`/navigation`: type origin/destination (autocomplete from campus DB, or "My Location"), choose travel mode (WALK default), click Get Directions → calls POST /navigation/route → shows distance, duration, mode, steps, polyline on map. History saved if logged in.

## Nearby
Uses `/locations/nearby?latitude=&longitude=&radius=` with haversine. From `/map`, after allowing location, nearby results filtered by category.

## History
`/history` (auth required) lists recent navigations with origin→destination, distance/duration, timestamp, delete button.

## Admin Dashboard
`/admin` (ADMIN role only). Tabs: Overview (counts), Locations (form + map-click coordinate picker + delete), Buildings, Departments. Adding location: fill fields, click map to auto-populate lat/lng, save → instantly searchable.

## Current Location Flow
Click "My Location" / "Use my location" → browser prompt → show blue dot → usable as origin. Denied → manual selection.

## Tips
- Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` for real Google Maps; otherwise mock grid still works.
- Seed data is sample-only.
