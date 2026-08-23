# Software Requirements Specification — CampusNav

## 1. Introduction
CampusNav helps students/faculty/visitors navigate large campuses with custom indoor data + Google Maps.

## 2. Problem Statement
Static campus maps lack search, realtime directions, ETA, current location, and campus-specific data (labs, rooms). Need centralized Campus DB + Maps + Search + Navigation.

## 3. Objectives
- Interactive map with categorized markers
- Search (exact/partial/case-insensitive, category/building filters)
- Directions with distance/duration/steps
- Current location & nearby search
- Admin CRUD with map coordinate picker
- Secure auth & RBAC

## 4. Scope
Web responsive app: Next.js frontend, FastAPI backend, PostgreSQL, Google Maps. Mobile bottom-sheet map.

## 5. Functional Requirements
- FR1 Auth: register/login/JWT/me, roles STUDENT/FACULTY/VISITOR/ADMIN
- FR2 Buildings/Rooms/Departments/Locations CRUD (ADMIN only)
- FR3 Map: markers, zoom/pan, current location, route polyline
- FR4 Search & autocomplete, category filtering
- FR5 Navigation: origin/destination/travel_mode → Routes API → distance/duration/steps
- FR6 History: store & list per user
- FR7 Admin dashboard stats/analytics

## 6. Non-Functional Requirements
- Responsive, pagination/debounced search/lazy loading
- Indexed DB, Pydantic validation, error handling
- Secrets via env, CORS, bcrypt, JWT expiry, SQL injection protection via ORM
- Fallback Haversine if Google API unavailable

## 7. Users & Use Cases
Actors: Student, Faculty, Visitor, Admin. Use cases: Search library, Get directions Main Gate→Library, Use my location, Admin add location via map click.

## 8. Constraints
Need Google Maps API key (billing). Without it, demo mock map + Haversine still works.
