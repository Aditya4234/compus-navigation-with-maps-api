from sqlalchemy.orm import Session
from app.db.database import SessionLocal, Base, engine
from app.models.user import User, UserRole
from app.models.building import Building
from app.models.room import Room, RoomType
from app.models.department import Department
from app.models.location import Location, LocationCategory
from app.core.security import get_password_hash
import re

def slugify(name: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

# Verified MUIT Lucknow center: 26.9302879, 80.9278433 (Google Maps / latlong.net)
# Address: Sitapur Road, P.O. Maharishi Vidya Mandir, Lucknow - 226013 (IIM Road, Sitapur Bypass)
# Internal campus offsets are seeded around center and can be refined by admin via map picker.
MUIT_LAT = 26.9302879
MUIT_LNG = 80.9278433

def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Building).count() > 0:
            print("Already seeded, skipping")
            return

        # Buildings - centered on MUIT Lucknow
        buildings_data = [
            {"name": "Main Administration Block", "code": "ADM", "description": "Central administration offices — MUIT Lucknow", "latitude": MUIT_LAT + 0.00030, "longitude": MUIT_LNG + 0.00010, "floors": 3},
            {"name": "Academic Block A", "code": "BLK-A", "description": "Academic Block A — MUIT", "latitude": MUIT_LAT + 0.00055, "longitude": MUIT_LNG + 0.00035, "floors": 4},
            {"name": "Academic Block B", "code": "BLK-B", "description": "Academic Block B with labs — MUIT", "latitude": MUIT_LAT + 0.00065, "longitude": MUIT_LNG + 0.00075, "floors": 4},
            {"name": "Central Library", "code": "LIB", "description": "Central library with digital resources — MUIT", "latitude": MUIT_LAT + 0.00015, "longitude": MUIT_LNG - 0.00025, "floors": 3},
            {"name": "Science Block", "code": "SCI", "description": "Science departments and labs — MUIT", "latitude": MUIT_LAT + 0.00080, "longitude": MUIT_LNG + 0.00025, "floors": 3},
            {"name": "Engineering Block", "code": "ENG", "description": "Engineering workshops — MUIT", "latitude": MUIT_LAT + 0.00090, "longitude": MUIT_LNG + 0.00100, "floors": 4},
            {"name": "Examination Block", "code": "EXAM", "description": "Examination halls — MUIT", "latitude": MUIT_LAT - 0.00035, "longitude": MUIT_LNG + 0.00045, "floors": 2},
            {"name": "Hostel A", "code": "HSTL-A", "description": "Boys hostel A — MUIT", "latitude": MUIT_LAT - 0.00080, "longitude": MUIT_LNG - 0.00075, "floors": 4},
            {"name": "Hostel B", "code": "HSTL-B", "description": "Girls hostel B — MUIT", "latitude": MUIT_LAT - 0.00065, "longitude": MUIT_LNG - 0.00045, "floors": 4},
            {"name": "Sports Complex", "code": "SPORTS", "description": "Sports ground and facilities — MUIT", "latitude": MUIT_LAT - 0.00105, "longitude": MUIT_LNG + 0.00015, "floors": 1},
        ]
        buildings = []
        for b in buildings_data:
            building = Building(**b)
            db.add(building)
        db.commit()
        for b in db.query(Building).all():
            buildings.append(b)
        building_map = {b.code: b for b in buildings}

        rooms_data = [
            {"building_id": building_map["BLK-A"].id, "room_number": "A-101", "name": "Classroom A-101", "floor": 1, "room_type": RoomType.CLASSROOM, "capacity": 60},
            {"building_id": building_map["BLK-A"].id, "room_number": "A-204", "name": "Computer Science Department Office", "floor": 2, "room_type": RoomType.OFFICE, "capacity": 20},
            {"building_id": building_map["BLK-B"].id, "room_number": "B-204", "name": "DBMS Laboratory", "floor": 2, "room_type": RoomType.LABORATORY, "capacity": 40, "description": "Database Management Systems Lab"},
            {"building_id": building_map["BLK-B"].id, "room_number": "B-205", "name": "Programming Laboratory", "floor": 2, "room_type": RoomType.LABORATORY, "capacity": 40},
            {"building_id": building_map["LIB"].id, "room_number": "L-001", "name": "Reading Hall", "floor": 1, "room_type": RoomType.OTHER, "capacity": 200},
            {"building_id": building_map["EXAM"].id, "room_number": "E-101", "name": "Examination Hall 1", "floor": 1, "room_type": RoomType.EXAMINATION_HALL, "capacity": 150},
            {"building_id": building_map["ADM"].id, "room_number": "ADM-101", "name": "Administration Office", "floor": 1, "room_type": RoomType.OFFICE, "capacity": 30},
        ]
        for r in rooms_data:
            room = Room(**r)
            db.add(room)
        db.commit()

        dept_data = [
            {"name": "Computer Science and Engineering", "code": "CSE", "building_id": building_map["BLK-A"].id, "floor": 2, "description": "CSE Department — MUIT Lucknow", "contact": "0522-2771666", "email": "cse@muit.in"},
            {"name": "Electronics and Communication", "code": "ECE", "building_id": building_map["BLK-B"].id, "floor": 1, "description": "ECE Department — MUIT", "contact": "0522-2771667", "email": "ece@muit.in"},
            {"name": "Mechanical Engineering", "code": "ME", "building_id": building_map["ENG"].id, "floor": 1, "description": "Mechanical Dept — MUIT", "contact": "0522-2771668", "email": "me@muit.in"},
            {"name": "Civil Engineering", "code": "CE", "building_id": building_map["ENG"].id, "floor": 2, "description": "Civil Dept — MUIT", "contact": "0522-2771669", "email": "ce@muit.in"},
        ]
        for d in dept_data:
            dept = Department(**d)
            db.add(dept)
        db.commit()

        # Locations - MUIT Lucknow POIs (seed around MUIT center, admin can refine via map picker)
        locations_data = [
            {"name": "Main Gate", "category": LocationCategory.BUILDING, "description": "Main entrance of MUIT Lucknow campus", "building_id": None, "latitude": MUIT_LAT + 0.00005, "longitude": MUIT_LNG + 0.00005, "opening_hours": "06:00 - 22:00"},
            {"name": "Computer Science Department", "category": LocationCategory.DEPARTMENT, "description": "Department of Computer Science and Engineering — MUIT Lucknow", "building_id": building_map["BLK-A"].id, "floor": "Second Floor", "latitude": MUIT_LAT + 0.00055, "longitude": MUIT_LNG + 0.00040},
            {"name": "DBMS Laboratory", "category": LocationCategory.LABORATORY, "description": "Database Management Systems Laboratory, Block B — MUIT Lucknow", "building_id": building_map["BLK-B"].id, "floor": "Second Floor", "latitude": MUIT_LAT + 0.00068, "longitude": MUIT_LNG + 0.00080},
            {"name": "Programming Laboratory", "category": LocationCategory.LABORATORY, "description": "Computer Programming Lab — MUIT Lucknow", "building_id": building_map["BLK-B"].id, "floor": "Second Floor", "latitude": MUIT_LAT + 0.00072, "longitude": MUIT_LNG + 0.00085},
            {"name": "Central Library", "category": LocationCategory.LIBRARY, "description": "Central library with books, journals and digital resources — MUIT Lucknow", "building_id": building_map["LIB"].id, "latitude": MUIT_LAT + 0.00015, "longitude": MUIT_LNG - 0.00020, "phone": "0522-2771666", "opening_hours": "08:00 - 20:00", "is_featured": True},
            {"name": "Examination Hall", "category": LocationCategory.EXAMINATION, "description": "Main examination hall — MUIT Lucknow", "building_id": building_map["EXAM"].id, "latitude": MUIT_LAT - 0.00035, "longitude": MUIT_LNG + 0.00050, "is_featured": True},
            {"name": "Central Cafeteria", "category": LocationCategory.FOOD, "description": "Main cafeteria serving meals and snacks — MUIT Lucknow", "building_id": None, "latitude": MUIT_LAT + 0.00025, "longitude": MUIT_LNG - 0.00005, "phone": "0522-2771680", "opening_hours": "07:30 - 19:30", "is_featured": True},
            {"name": "Medical Centre", "category": LocationCategory.MEDICAL, "description": "Campus medical centre with emergency services — MUIT Lucknow", "building_id": None, "latitude": MUIT_LAT - 0.00010, "longitude": MUIT_LNG - 0.00045, "phone": "0522-2771690", "opening_hours": "24 Hours"},
            {"name": "Main Parking", "category": LocationCategory.PARKING, "description": "Main parking area for students and staff — MUIT Lucknow", "building_id": None, "latitude": MUIT_LAT + 0.00002, "longitude": MUIT_LNG + 0.00025},
            {"name": "Sports Ground", "category": LocationCategory.SPORTS, "description": "Main sports ground and courts — MUIT Lucknow", "building_id": building_map["SPORTS"].id, "latitude": MUIT_LAT - 0.00105, "longitude": MUIT_LNG + 0.00020},
            {"name": "Administration Office", "category": LocationCategory.ADMINISTRATION, "description": "Administrative office for student services — MUIT Lucknow", "building_id": building_map["ADM"].id, "latitude": MUIT_LAT + 0.00030, "longitude": MUIT_LNG + 0.00012, "phone": "0522-2771666", "opening_hours": "09:00 - 17:00"},
            {"name": "Auditorium", "category": LocationCategory.BUILDING, "description": "Main auditorium for events and seminars — MUIT Lucknow", "building_id": None, "latitude": MUIT_LAT + 0.00075, "longitude": MUIT_LNG + 0.00030, "is_featured": True},
            {"name": "Hostel A", "category": LocationCategory.HOSTEL, "description": "Student hostel A — MUIT Lucknow", "building_id": building_map["HSTL-A"].id, "latitude": MUIT_LAT - 0.00080, "longitude": MUIT_LNG - 0.00070},
            {"name": "Hostel B", "category": LocationCategory.HOSTEL, "description": "Student hostel B — MUIT Lucknow", "building_id": building_map["HSTL-B"].id, "latitude": MUIT_LAT - 0.00065, "longitude": MUIT_LNG - 0.00040},
            {"name": "Computer Lab 1", "category": LocationCategory.LABORATORY, "description": "General computer lab — MUIT Lucknow", "building_id": building_map["BLK-A"].id, "latitude": MUIT_LAT + 0.00050, "longitude": MUIT_LNG + 0.00030},
            {"name": "Computer Lab 2", "category": LocationCategory.LABORATORY, "description": "Advanced computer lab — MUIT Lucknow", "building_id": building_map["BLK-A"].id, "latitude": MUIT_LAT + 0.00048, "longitude": MUIT_LNG + 0.00032},
        ]
        for loc in locations_data:
            loc["slug"] = slugify(loc["name"])
            base = loc["slug"]
            cnt = 1
            while db.query(Location).filter(Location.slug == loc["slug"]).first():
                loc["slug"] = f"{base}-{cnt}"
                cnt+=1
            location = Location(**loc)
            db.add(location)
        db.commit()

        admin = User(name="Admin", email="admin@campusnav.edu", password_hash=get_password_hash("admin123"), role=UserRole.ADMIN)
        student = User(name="Student Demo", email="student@campusnav.edu", password_hash=get_password_hash("student123"), role=UserRole.STUDENT)
        faculty = User(name="Faculty Demo", email="faculty@campusnav.edu", password_hash=get_password_hash("faculty123"), role=UserRole.FACULTY)
        db.add_all([admin, student, faculty])
        db.commit()
        print("Seed completed successfully - MUIT Lucknow")
    finally:
        db.close()

if __name__ == "__main__":
    seed()
