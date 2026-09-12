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
        from app.models.indoor import Campus, Floor, Zone, NavigationNode, NavigationEdge, Person, Timetable, ExamSchedule
        from sqlalchemy import text
        already = db.query(Building).count() > 0
        if already:
            print("Base already seeded, checking indoor seed...")
        else:
            print("Seeding base MUIT data...")

        if not already:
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
            buildings = db.query(Building).all()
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
        else:
            buildings = db.query(Building).all()
            building_map = {b.code: b for b in buildings}

        # Ensure users exist (if already seeded, skip)
        from app.db.database import ensure_schema
        ensure_schema()
        demo_users = [
            {"name": "Admin", "username": "admin", "email": "admin@muit.in", "password": "admin123", "role": UserRole.ADMIN},
            {"name": "Student Demo", "username": "student", "email": "student@muit.in", "password": "student123", "role": UserRole.STUDENT},
            {"name": "Faculty Demo", "username": "faculty", "email": "faculty@muit.in", "password": "faculty123", "role": UserRole.FACULTY},
        ]
        for du in demo_users:
            existing = db.query(User).filter(User.email == du["email"]).first()
            if existing is None:
                db.add(User(name=du["name"], username=du["username"], email=du["email"], password_hash=get_password_hash(du["password"]), role=du["role"]))
            elif not existing.username:
                existing.username = du["username"]
        db.commit()

        # Refresh building map for indoor seeding
        buildings = db.query(Building).all()
        building_map = {b.code: b for b in buildings}
        for b in buildings:
            if b.code not in building_map:
                building_map[b.code]=b

        # --- Campus ---
        from app.models.indoor import Campus, Floor, Zone, NavigationNode, NavigationEdge, Person, Timetable, ExamSchedule
        from app.models.school import School
        campus = db.query(Campus).filter(Campus.code=="MUIT").first()
        if not campus:
            campus = Campus(name="Maharishi University of Information Technology", code="MUIT", description="MUIT Lucknow main campus — indoor+outdoor navigation", latitude=MUIT_LAT, longitude=MUIT_LNG, address="Sitapur Road, P.O. Maharishi Vidya Mandir, Lucknow - 226013")
            db.add(campus); db.commit(); db.refresh(campus)
        # Update buildings with campus_id if missing
        for b in buildings:
            if not getattr(b, 'campus_id', None):
                b.campus_id = campus.id
        db.commit()

        # --- Schools (MUIT official taxonomy, Task 3) DEMO — VERIFY WITH MUIT ADMINISTRATION ---
        if db.query(School).count()==0:
            schools_data=[
                {"name":"Maharishi School of Engineering & Technology","code":"MSET","description":"Engineering & Technology — DEMO, verify building assignment via Admin","dean_name":"Dr. TBD"},
                {"name":"Maharishi School of Sciences","code":"MSS","description":"Sciences — DEMO","dean_name":"Dr. TBD"},
                {"name":"Maharishi School of Business Management","code":"MSBM","description":"Business Management — DEMO"},
                {"name":"Maharishi School of Pharmaceutical Sciences","code":"MSPS","description":"Pharmaceutical Sciences — DEMO"},
                {"name":"Maharishi School of Humanities","code":"MSH","description":"Humanities — DEMO"},
                {"name":"Maharishi School of Agriculture","code":"MSA","description":"Agriculture — DEMO"},
                {"name":"Maharishi School of Science of Consciousness","code":"MSSC","description":"Science of Consciousness — DEMO"},
                {"name":"Maharishi School of Law","code":"MSL","description":"Law — DEMO"},
            ]
            for s in schools_data:
                db.add(School(**s))
            db.commit()
            print(f"Seeded {len(schools_data)} schools (DEMO)")
            # Link existing departments to schools
            school_map={s.code: s for s in db.query(School).all()}
            for dept in db.query(Department).all():
                if not dept.school_id:
                    if dept.code in ["CSE","IT","ECE","ME","CE"] or "Engineering" in dept.name or "Computer" in dept.name:
                        dept.school_id=school_map["MSET"].id
                    elif dept.code in ["PHY","CHE","MAT"] or any(x in dept.name for x in ["Physics","Chemistry","Mathematics","Botany","Zoology","Biotechnology"]):
                        dept.school_id=school_map["MSS"].id
                    else:
                        dept.school_id=school_map["MSET"].id
            db.commit()
            # Add additional DEMO departments for full taxonomy (without unverified building claim)
            extra_depts=[
                {"name":"Artificial Intelligence & Machine Learning","code":"AIML","school_code":"MSET","building_code":"BLK-B","description":"AI & ML — DEMO, location pending verification"},
                {"name":"Data Science","code":"DS","school_code":"MSET","building_code":"BLK-B","description":"Data Science — DEMO"},
                {"name":"Biotechnology","code":"BT","school_code":"MSS","building_code":"SCI","description":"Biotechnology — DEMO"},
                {"name":"Microbiology","code":"MB","school_code":"MSS","building_code":"SCI","description":"Microbiology — DEMO"},
            ]
            for ed in extra_depts:
                if not db.query(Department).filter(Department.code==ed["code"]).first():
                    b = building_map.get(ed["building_code"])
                    s = school_map.get(ed["school_code"])
                    db.add(Department(name=ed["name"], code=ed["code"], school_id=s.id if s else None, building_id=b.id if b else None, description=ed["description"]))
            db.commit()
            # Data safety: mark unverified building descriptions as DEMO
            for b in buildings:
                if b.description and "DEMO" not in b.description and "pending verification" not in b.description.lower():
                    b.description = b.description + " — DEMO DATA — VERIFY WITH MUIT ADMINISTRATION (Admin can assign verified Building/Floor/Room via Campus Builder)"
            db.commit()
            # Emergency locations (if not already seeded)
            if not db.query(Location).filter(Location.name=="Security Office").first():
                emergency_locs=[
                    {"name":"Security Office","category":LocationCategory.ADMINISTRATION,"description":"Campus security — emergency assistance — DEMO","latitude":MUIT_LAT+0.00012,"longitude":MUIT_LNG+0.00008,"opening_hours":"24 Hours"},
                    {"name":"Emergency Assembly Point","category":LocationCategory.BUILDING,"description":"Emergency assembly — open ground near Sports Complex — DEMO","building_id": building_map["SPORTS"].id if building_map.get("SPORTS") else None,"latitude":MUIT_LAT-0.00110,"longitude":MUIT_LNG+0.00010},
                    {"name":"Fire Exit - Block B","category":LocationCategory.BUILDING,"description":"Fire exit — Block B ground floor — DEMO","building_id": building_map["BLK-B"].id,"latitude":MUIT_LAT+0.00060,"longitude":MUIT_LNG+0.00070},
                ]
                for loc in emergency_locs:
                    loc["slug"]=slugify(loc["name"])
                    base=loc["slug"]; cnt=1
                    while db.query(Location).filter(Location.slug==loc["slug"]).first():
                        loc["slug"]=f"{base}-{cnt}"; cnt+=1
                    db.add(Location(**loc))
                db.commit()
                print("Seeded emergency locations (DEMO)")

        # --- Floors per building ---
        if db.query(Floor).count()==0:
            floor_defs=[]
            for code, b in building_map.items():
                max_f = b.floors if b.floors else 3
                # create floors 0..max_f-1 (ground =0)
                for fn in range(max_f):
                    name_map={0:"Ground Floor",1:"First Floor",2:"Second Floor",3:"Third Floor",4:"Fourth Floor"}
                    fname=name_map.get(fn, f"Floor {fn}")
                    floor_defs.append({"building_id":b.id,"floor_number":fn,"floor_name": fname, "width":1000,"height":600,"description":f"{b.name} {fname}"})
            for fd in floor_defs:
                db.add(Floor(**fd))
            db.commit()
            print(f"Seeded {len(floor_defs)} floors")
        # Refresh floors lookup
        floors = db.query(Floor).all()
        def floor_id(code, num):
            for f in floors:
                if f.building_id==building_map[code].id and f.floor_number==num:
                    return f.id
            return None

        # --- Zones ---
        if db.query(Zone).count()==0:
            zone_defs=[]
            # Create CSE zone on Block A Floor 2 etc.
            if floor_id("BLK-A",2):
                zone_defs.append({"floor_id": floor_id("BLK-A",2), "name":"Computer Science Zone","zone_type":"DEPARTMENT","x":100,"y":80,"width":600,"height":400,"description":"CSE Zone Block A Floor 2"})
            if floor_id("BLK-B",2):
                zone_defs.append({"floor_id": floor_id("BLK-B",2), "name":"DBMS Lab Zone","zone_type":"LABORATORY","x":120,"y":80,"width":500,"height":380,"description":"DBMS Lab zone"})
            if floor_id("BLK-A",1):
                zone_defs.append({"floor_id": floor_id("BLK-A",1), "name":"Classroom Zone","zone_type":"CLASSROOM","x":80,"y":80,"width":700,"height":400})
            if floor_id("ADM",1):
                zone_defs.append({"floor_id": floor_id("ADM",1), "name":"Administration Zone","zone_type":"ADMINISTRATION","x":100,"y":100,"width":600,"height":300})
            for zd in zone_defs:
                db.add(Zone(**zd))
            db.commit()
            print(f"Seeded {len(zone_defs)} zones")

        # Update rooms with indoor coords and floor_id/zone if missing
        rooms = db.query(Room).all()
        room_map={r.room_number:r for r in rooms}
        for r in rooms:
            if not r.floor_id:
                target = None
                for f in floors:
                    if f.building_id==r.building_id and f.floor_number==(r.floor-1 if r.floor>0 else 0):
                        target=f.id
                        break
                if target: r.floor_id=target
            # set x,y approximate per room type
            if not r.x:
                import random
                random.seed(r.id)
                r.x = 200 + (r.id*70)%600
                r.y = 150 + (r.id*40)%300
                r.width=120; r.height=80
        db.commit()
        # Refresh zones
        zones=db.query(Zone).all()
        zone_map={(z.floor_id,z.name):z for z in zones}
        # assign zone_id to rooms where possible
        for r in rooms:
            if not r.zone_id and r.floor_id:
                for z in zones:
                    if z.floor_id==r.floor_id:
                        r.zone_id=z.id; break
        db.commit()

        # --- Navigation Graph ---
        if db.query(NavigationNode).count()==0:
            # Helper to create nodes/edges for Block A and B to demonstrate multi-floor and outdoor transition example per spec:
            # A-101 (floor1) -> A Corridor -> A Entrance -> campus path -> B Entrance -> elevator -> Floor2 -> B Corridor -> B-204
            nodes_to_add=[]
            edges_to_add=[]
            # Block A Floor1 (ground? Actually A-101 is floor 1)
            bA = building_map["BLK-A"]
            bB = building_map["BLK-B"]
            fA1 = floor_id("BLK-A",1)  # floor number1 = first floor (contains A-101? spec says A-101 on Floor1)
            fA0 = floor_id("BLK-A",0)
            fB2 = floor_id("BLK-B",2)
            fB1 = floor_id("BLK-B",1)
            fB0 = floor_id("BLK-B",0)
            # For simplicity use existing floor numbers: A-101 floor 1 -> floor_id for floor_number 0 or1 ambiguous; we use what exists
            # Let's query actual floor for A-101
            # Build nodes list manually with coordinates
            def nid(): return None
            # Create nodes with x,y within 1000x600 canvas
            # Block A - Floor1 nodes
            a101_room = room_map.get("A-101")
            a204_room = room_map.get("A-204")
            b204_room = room_map.get("B-204")
            # Ensure nodes
            n_A101 = NavigationNode(building_id=bA.id, floor_id=fA1 or floor_id("BLK-A",0), room_id=a101_room.id if a101_room else None, x=250, y=200, node_type="ROOM_ENTRANCE", name="A-101 Entrance", is_accessible=True, description="Classroom A-101 entrance")
            n_A_corr = NavigationNode(building_id=bA.id, floor_id=n_A101.floor_id, x=400, y=200, node_type="CORRIDOR_INTERSECTION", name="A Corridor", is_accessible=True)
            n_A_entr = NavigationNode(building_id=bA.id, floor_id=fA0 or n_A101.floor_id, x=500, y=500, latitude=bA.latitude, longitude=bA.longitude, node_type="ENTRANCE", name="Block A Entrance", is_accessible=True, description="Main entrance Block A")
            n_A_stairs = NavigationNode(building_id=bA.id, floor_id=n_A101.floor_id, x=600, y=200, node_type="STAIRS", name="A Stairs F1", is_accessible=False)
            n_A_elev = NavigationNode(building_id=bA.id, floor_id=n_A101.floor_id, x=650, y=250, node_type="ELEVATOR", name="A Elevator F1", is_accessible=True)
            # Block A Floor2 nodes
            fA2 = floor_id("BLK-A",2)
            n_A2_corr = NavigationNode(building_id=bA.id, floor_id=fA2, x=400, y=200, node_type="CORRIDOR", name="A Corridor F2", is_accessible=True)
            n_A2_stairs = NavigationNode(building_id=bA.id, floor_id=fA2, x=600, y=200, node_type="STAIRS", name="A Stairs F2", is_accessible=False)
            n_A2_elev = NavigationNode(building_id=bA.id, floor_id=fA2, x=650, y=250, node_type="ELEVATOR", name="A Elevator F2", is_accessible=True)
            if a204_room:
                n_A204 = NavigationNode(building_id=bA.id, floor_id=fA2, room_id=a204_room.id, x=250, y=200, node_type="ROOM_ENTRANCE", name="A-204 Entrance", is_accessible=True, description="CSE Dept Office")
            else:
                n_A204 = NavigationNode(building_id=bA.id, floor_id=fA2, x=250, y=200, node_type="ROOM_ENTRANCE", name="A-204 Entrance")
            # Block B Floor2 nodes
            b204_room = room_map.get("B-204")
            b205_room = room_map.get("B-205")
            fB2_actual = floor_id("BLK-B",2) or floor_id("BLK-B",1)
            n_B204 = NavigationNode(building_id=bB.id, floor_id=fB2_actual, room_id=b204_room.id if b204_room else None, x=250, y=200, node_type="ROOM_ENTRANCE", name="B-204 DBMS Lab Entrance", is_accessible=True)
            n_B_corr = NavigationNode(building_id=bB.id, floor_id=fB2_actual, x=400, y=200, node_type="CORRIDOR_INTERSECTION", name="B Corridor", is_accessible=True)
            n_B_elev = NavigationNode(building_id=bB.id, floor_id=fB2_actual, x=650, y=250, node_type="ELEVATOR", name="B Elevator F2", is_accessible=True)
            n_B_stairs = NavigationNode(building_id=bB.id, floor_id=fB2_actual, x=600, y=200, node_type="STAIRS", name="B Stairs F2", is_accessible=False)
            n_B_entr = NavigationNode(building_id=bB.id, floor_id=fB0, x=500, y=500, latitude=bB.latitude, longitude=bB.longitude, node_type="ENTRANCE", name="Block B Entrance", is_accessible=True)
            n_B_elev_F1 = NavigationNode(building_id=bB.id, floor_id=fB1 or fB0, x=650, y=250, node_type="ELEVATOR", name="B Elevator F1", is_accessible=True)
            n_B_stairs_F1 = NavigationNode(building_id=bB.id, floor_id=fB1 or fB0, x=600, y=200, node_type="STAIRS", name="B Stairs F1", is_accessible=False)
            if b205_room:
                n_B205 = NavigationNode(building_id=bB.id, floor_id=fB2_actual, room_id=b205_room.id, x=280, y=350, node_type="ROOM_ENTRANCE", name="B-205 Programming Lab Entrance", is_accessible=True)
            else:
                n_B205 = None
            # Library and Exam entrance nodes
            lib = building_map.get("LIB")
            exam = building_map.get("EXAM")
            n_lib_entr = None
            if lib:
                fLib = floor_id("LIB",0)
                n_lib_entr = NavigationNode(building_id=lib.id, floor_id=fLib, x=500, y=500, latitude=lib.latitude, longitude=lib.longitude, node_type="ENTRANCE", name="Library Entrance", is_accessible=True)
            # Collect
            all_nodes = [n_A101, n_A_corr, n_A_entr, n_A_stairs, n_A_elev, n_A2_corr, n_A2_stairs, n_A2_elev, n_A204, n_B204, n_B_corr, n_B_elev, n_B_stairs, n_B_entr, n_B_elev_F1, n_B_stairs_F1]
            if n_B205: all_nodes.append(n_B205)
            if n_lib_entr: all_nodes.append(n_lib_entr)
            for n in all_nodes:
                if n: db.add(n)
            db.commit()
            for n in all_nodes:
                if n: db.refresh(n)
            # Map name->id for edges
            nm={n.name:n.id for n in all_nodes if n}
            def add_edge(fr, to, dist, edge_type="WALKING", accessible=True, floor_change=False):
                e1=NavigationEdge(from_node_id=fr, to_node_id=to, distance=dist, accessible=accessible, floor_change=floor_change, estimated_time=dist/1.4, edge_type=edge_type)
                e2=NavigationEdge(from_node_id=to, to_node_id=fr, distance=dist, accessible=accessible, floor_change=floor_change, estimated_time=dist/1.4, edge_type=edge_type)
                db.add(e1); db.add(e2)
            # A Floor1 internal
            add_edge(nm["A-101 Entrance"], nm["A Corridor"], 15, "CORRIDOR", True, False)
            add_edge(nm["A Corridor"], nm["Block A Entrance"], 40, "CORRIDOR", True, False)
            add_edge(nm["A Corridor"], nm["A Stairs F1"], 20, "CORRIDOR", False, False)
            add_edge(nm["A Corridor"], nm["A Elevator F1"], 25, "CORRIDOR", True, False)
            # Vertical connectors
            add_edge(nm["A Stairs F1"], nm["A Stairs F2"], 6, "STAIRS", False, True)
            add_edge(nm["A Elevator F1"], nm["A Elevator F2"], 6, "ELEVATOR", True, True)
            # A Floor2 internal
            add_edge(nm["A Corridor F2"], nm["A-204 Entrance"], 15, "CORRIDOR", True, False)
            add_edge(nm["A Corridor F2"], nm["A Stairs F2"], 20, "CORRIDOR", False, False)
            add_edge(nm["A Corridor F2"], nm["A Elevator F2"], 25, "CORRIDOR", True, False)
            # B building internal
            add_edge(nm["B-204 DBMS Lab Entrance"], nm["B Corridor"], 15, "CORRIDOR", True, False)
            if n_B205:
                add_edge(nm["B-205 Programming Lab Entrance"], nm["B Corridor"], 18, "CORRIDOR", True, False)
            add_edge(nm["B Corridor"], nm["B Elevator F2"], 25, "CORRIDOR", True, False)
            add_edge(nm["B Corridor"], nm["B Stairs F2"], 20, "CORRIDOR", False, False)
            add_edge(nm["B Elevator F2"], nm["B Elevator F1"], 6, "ELEVATOR", True, True)
            add_edge(nm["B Stairs F2"], nm["B Stairs F1"], 6, "STAIRS", False, True)
            add_edge(nm["B Elevator F1"], nm["Block B Entrance"], 40, "CORRIDOR", True, False)
            add_edge(nm["B Stairs F1"], nm["Block B Entrance"], 35, "CORRIDOR", False, False)
            # Note: Outdoor between A and B entrances is handled via haversine fallback, no direct edge needed
            db.commit()
            print(f"Seeded {len(all_nodes)} navigation nodes and edges")

        # --- People ---
        if db.query(Person).count()==0:
            bA=building_map["BLK-A"]; bB=building_map["BLK-B"]
            rA204=room_map.get("A-204"); rB204=room_map.get("B-204")
            fA2=floor_id("BLK-A",2)
            fB2=floor_id("BLK-B",2)
            people_data=[
                {"name":"Dr. Ashok Kumar","person_type":"FACULTY","department_id": db.query(Department).filter(Department.code=="CSE").first().id if db.query(Department).filter(Department.code=="CSE").first() else None,"building_id":bA.id,"floor_id":fA2,"room_id":rA204.id if rA204 else None,"seat_label":"Desk 04","email":"ashok.kumar@muit.in","phone":"0522-2771666","is_public":True,"description":"Head of CSE Department, Block B Floor 2"},
                {"name":"Dr. Priya Sharma","person_type":"FACULTY","building_id":bB.id,"floor_id":fB2,"room_id":rB204.id if rB204 else None,"seat_label":"Desk 02","email":"priya.sharma@muit.in","is_public":True,"description":"DBMS Lab in-charge"},
                {"name":"Prof. Rajiv Singh","person_type":"FACULTY","building_id":bA.id,"floor_id":fA2,"room_id":rA204.id if rA204 else None,"seat_label":"Desk 01","is_public":False,"description":"Private office - requires permission"},
                {"name":"Amit Verma","person_type":"STAFF","building_id": building_map["ADM"].id,"floor_id": floor_id("ADM",1),"is_public":True, "description":"Administration Office"},
            ]
            for pd in people_data:
                if pd.get("department_id")==None:
                    # keep None is ok
                    pass
                db.add(Person(**pd))
            db.commit()
            print(f"Seeded {len(people_data)} people")

        # --- Timetable & Exams ---
        if db.query(Timetable).count()==0:
            stu=db.query(User).filter(User.email.in_(["student@muit.in","student@campusnav.edu"])).first()
            b204=room_map.get("B-204"); b101=room_map.get("A-101")
            tt=[
                {"user_id": stu.id if stu else None,"day_of_week":"Monday","start_time":"09:00","end_time":"10:00","subject":"DBMS Lecture","room_id": b204.id if b204 else None,"building_id": building_map["BLK-B"].id},
                {"user_id": stu.id if stu else None,"day_of_week":"Monday","start_time":"11:00","end_time":"12:00","subject":"Data Structures","room_id": b101.id if b101 else None,"building_id": building_map["BLK-A"].id},
                {"user_id": stu.id if stu else None,"day_of_week":"Tuesday","start_time":"10:00","end_time":"11:00","subject":"AI Lab","room_id": b204.id if b204 else None,"building_id": building_map["BLK-B"].id},
            ]
            for t in tt:
                db.add(Timetable(**t))
            db.commit()
        if db.query(ExamSchedule).count()==0:
            exam_room=room_map.get("E-101")
            db.add(ExamSchedule(subject="Database Management Systems", date="2026-06-10", start_time="09:30", room_id=exam_room.id if exam_room else None, building_id=building_map["EXAM"].id, description="Examination Hall - MUIT"))
            db.add(ExamSchedule(subject="Operating Systems", date="2026-06-12", start_time="09:30", room_id=exam_room.id if exam_room else None, building_id=building_map["EXAM"].id, description="Examination Hall"))
            db.commit()

        print("Seed completed successfully - MUIT Lucknow Indoor+Outdoor")
    finally:
        db.close()

if __name__ == "__main__":
    seed()
