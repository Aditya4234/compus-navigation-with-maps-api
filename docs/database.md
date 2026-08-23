# Database Design — CampusNav

## ER Overview
- Building 1—N Room, 1—N Department (via building_id), 1—N Location (via building_id)
- Room 1—N Location, 1—N Department (via room_id)
- User N—1 Department, 1—N NavigationHistory
- Department 1—N User

## Tables
### users
id PK, name, email UNIQUE, password_hash, role ENUM(STUDENT,FACULTY,VISITOR,ADMIN), department_id FK, is_active, created_at, updated_at

### buildings
id PK, name, code UNIQUE, description, latitude, longitude, floors, image_url, is_active, created_at, updated_at

### rooms
id PK, building_id FK, room_number, name, floor, room_type ENUM(CLASSROOM,LABORATORY,OFFICE,SEMINAR_HALL,MEETING_ROOM,EXAMINATION_HALL,OTHER), description, capacity, latitude, longitude, created_at, updated_at

### departments
id PK, name, code UNIQUE, building_id FK, floor, room_id FK, description, contact, email, created_at, updated_at

### locations
id PK, name, slug UNIQUE, category ENUM(BUILDING,DEPARTMENT,CLASSROOM,LABORATORY,LIBRARY,HOSTEL,FOOD,PARKING,MEDICAL,SPORTS,ADMINISTRATION,EXAMINATION,OTHER), description, building_id FK, room_id FK, floor, latitude, longitude, phone, opening_hours, is_featured, is_active, created_at, updated_at
Indexes: name, category, is_active, slug

### navigation_history
id PK, user_id FK, origin_name, origin_latitude, origin_longitude, destination_name, destination_latitude, destination_longitude, travel_mode, distance, duration, created_at

## Migrations
Alembic configured (`alembic.ini`, `alembic/env.py` reads DATABASE_URL from settings). For SQLite dev, create_all is sufficient; for Postgres run `alembic revision --autogenerate` and `alembic upgrade head`.

## Seed Data
10 buildings, 7 rooms, 4 departments, 16 locations (Main Gate, CSE Dept, DBMS Lab, Library, Cafeteria, etc.), 3 users (admin/student/faculty). Coordinates sample around 28.614,77.209.
