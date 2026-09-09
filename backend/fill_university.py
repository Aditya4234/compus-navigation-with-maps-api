"""
Fill complete MUIT data: Canteens, All Rooms, Faculty
Run: cd backend && python3 fill_university.py
"""
from app.db.database import SessionLocal
from app.models.building import Building
from app.models.room import Room, RoomType
from app.models.indoor import Person, PersonType, Floor
from app.models.location import Location, LocationCategory
from app.models.department import Department
import re

MUIT_LAT = 26.9302879
MUIT_LNG = 80.9278433

def slugify(s): return re.sub(r'[^a-z0-9]+','-', s.lower()).strip('-')

db = SessionLocal()
try:
    buildings = {b.code: b for b in db.query(Building).all()}
    depts = {d.code: d for d in db.query(Department).all()}
    floors = db.query(Floor).all()
    def floor_id(code, num):
        for f in floors:
            if f.building_id==buildings[code].id and f.floor_number==num:
                return f.id
        return None

    # 1. CANTEENS (FOOD locations) - add 4 more
    canteens = [
        {"name":"Hostel A Mess","category":LocationCategory.FOOD,"description":"Mess for Hostel A - Breakfast/Lunch/Dinner","building_id":buildings["HSTL-A"].id,"latitude":MUIT_LAT-0.00078,"longitude":MUIT_LNG-0.00068,"opening_hours":"07:00 - 21:00","phone":"0522-2771681"},
        {"name":"Hostel B Mess","category":LocationCategory.FOOD,"description":"Mess for Hostel B","building_id":buildings["HSTL-B"].id,"latitude":MUIT_LAT-0.00063,"longitude":MUIT_LNG-0.00038,"opening_hours":"07:00 - 21:00"},
        {"name":"Food Court Block B","category":LocationCategory.FOOD,"description":"Snacks & fast food near Block B","building_id":buildings["BLK-B"].id,"latitude":MUIT_LAT+0.00060,"longitude":MUIT_LNG+0.00090,"opening_hours":"08:00 - 18:00"},
        {"name":"Library Cafeteria","category":LocationCategory.FOOD,"description":"Cafeteria near Library","building_id":buildings["LIB"].id,"latitude":MUIT_LAT+0.00018,"longitude":MUIT_LNG-0.00015,"opening_hours":"09:00 - 17:00"},
    ]
    added_canteen=0
    for c in canteens:
        if not db.query(Location).filter(Location.name==c["name"]).first():
            c["slug"]=slugify(c["name"])
            base=c["slug"]; cnt=1
            while db.query(Location).filter(Location.slug==c["slug"]).first():
                c["slug"]=f"{base}-{cnt}"; cnt+=1
            db.add(Location(**c)); added_canteen+=1
    db.commit()
    print(f"Added {added_canteen} canteens")

    # 2. ALL ROOMS - bulk 40 rooms across buildings
    rooms_data = [
        # BLK-A (Academic A)
        (buildings["BLK-A"].id, "A-102", "Classroom A-102", 1, RoomType.CLASSROOM, 60),
        (buildings["BLK-A"].id, "A-103", "Classroom A-103", 1, RoomType.CLASSROOM, 60),
        (buildings["BLK-A"].id, "A-201", "Seminar Hall A-201", 2, RoomType.SEMINAR_HALL, 120),
        (buildings["BLK-A"].id, "A-202", "Faculty Room CSE", 2, RoomType.FACULTY_ROOM, 15),
        (buildings["BLK-A"].id, "A-203", "HOD CSE Office", 2, RoomType.HOD_OFFICE, 5),
        (buildings["BLK-A"].id, "A-301", "Classroom A-301", 3, RoomType.CLASSROOM, 60),
        (buildings["BLK-A"].id, "A-302", "Computer Lab 3", 3, RoomType.COMPUTER_LAB, 40),
        # BLK-B
        (buildings["BLK-B"].id, "B-101", "Electronics Lab", 1, RoomType.ELECTRONICS_LAB, 30),
        (buildings["BLK-B"].id, "B-102", "Physics Lab", 1, RoomType.PHYSICS_LAB, 30),
        (buildings["BLK-B"].id, "B-201", "AI Lab", 2, RoomType.COMPUTER_LAB, 40),
        (buildings["BLK-B"].id, "B-202", "Data Science Lab", 2, RoomType.COMPUTER_LAB, 40),
        (buildings["BLK-B"].id, "B-203", "Faculty Room ECE", 2, RoomType.FACULTY_ROOM, 15),
        (buildings["BLK-B"].id, "B-301", "Research Lab", 3, RoomType.LABORATORY, 25),
        # Library
        (buildings["LIB"].id, "L-101", "Digital Library", 1, RoomType.LIBRARY, 80),
        (buildings["LIB"].id, "L-201", "Reference Section", 2, RoomType.LIBRARY, 100),
        (buildings["LIB"].id, "L-202", "Faculty Reading Room", 2, RoomType.FACULTY_ROOM, 20),
        # ADM
        (buildings["ADM"].id, "ADM-102", "Dean Office", 1, RoomType.DEAN_OFFICE, 10),
        (buildings["ADM"].id, "ADM-201", "Registrar Office", 2, RoomType.OFFICE, 15),
        (buildings["ADM"].id, "ADM-202", "Meeting Room", 2, RoomType.MEETING_ROOM, 20),
        # SCI
        (buildings["SCI"].id, "SCI-101", "Chemistry Lab", 1, RoomType.CHEMISTRY_LAB, 30),
        (buildings["SCI"].id, "SCI-102", "Biology Lab", 1, RoomType.BIOLOGY_LAB, 30),
        (buildings["SCI"].id, "SCI-201", "Biotech Lab", 2, RoomType.BIOLOGY_LAB, 25),
        # ENG
        (buildings["ENG"].id, "ENG-101", "Mechanical Workshop", 1, RoomType.MECHANICAL_LAB, 40),
        (buildings["ENG"].id, "ENG-201", "Civil Lab", 2, RoomType.CIVIL_LAB, 30),
        (buildings["ENG"].id, "ENG-301", "Drawing Hall", 3, RoomType.CLASSROOM, 60),
        # EXAM
        (buildings["EXAM"].id, "E-102", "Examination Hall 2", 1, RoomType.EXAMINATION_HALL, 150),
        (buildings["EXAM"].id, "E-201", "Control Room", 2, RoomType.OFFICE, 10),
        # Hostels
        (buildings["HSTL-A"].id, "HA-101", "Warden Office A", 1, RoomType.OFFICE, 10),
        (buildings["HSTL-B"].id, "HB-101", "Warden Office B", 1, RoomType.OFFICE, 10),
        # Sports
        (buildings["SPORTS"].id, "SP-01", "Gym", 1, RoomType.OTHER, 50),
    ]
    added_rooms=0
    for b_id, rnum, rname, floor, rtype, cap in rooms_data:
        if not db.query(Room).filter(Room.room_number==rnum).first():
            # find floor_id
            fid=None
            for f in floors:
                if f.building_id==b_id and f.floor_number==(floor-1 if floor>0 else 0):
                    fid=f.id; break
            db.add(Room(building_id=b_id, room_number=rnum, name=rname, floor=floor, floor_id=fid, room_type=rtype, capacity=cap))
            added_rooms+=1
    db.commit()
    print(f"Added {added_rooms} rooms")

    # 3. FACULTY (Person) - 15 teachers
    # need room map
    rooms = {r.room_number: r for r in db.query(Room).all()}
    faculty_data = [
        {"name":"Dr. Ashok Kumar","designation":"HOD CSE","person_type":PersonType.FACULTY,"department_id":depts["CSE"].id,"building_id":buildings["BLK-A"].id,"floor_id":floor_id("BLK-A",2),"room_id": rooms.get("A-203").id if rooms.get("A-203") else None,"email":"ashok.kumar@muit.in","phone":"0522-2771666","is_public":True,"description":"Head CSE"},
        {"name":"Dr. Priya Sharma","designation":"Asst Professor CSE","person_type":PersonType.FACULTY,"department_id":depts["CSE"].id,"building_id":buildings["BLK-A"].id,"floor_id":floor_id("BLK-A",2),"room_id": rooms.get("A-202").id if rooms.get("A-202") else None,"email":"priya.sharma@muit.in","is_public":True},
        {"name":"Dr. Neha Gupta","designation":"Professor AIML","person_type":PersonType.FACULTY,"department_id":depts["AIML"].id,"building_id":buildings["BLK-B"].id,"floor_id":floor_id("BLK-B",2),"room_id": rooms.get("B-201").id if rooms.get("B-201") else None,"email":"neha.gupta@muit.in","is_public":True},
        {"name":"Prof. Rajiv Singh","designation":"Professor ECE","person_type":PersonType.FACULTY,"department_id":depts["ECE"].id,"building_id":buildings["BLK-B"].id,"floor_id":floor_id("BLK-B",2),"email":"rajiv.singh@muit.in","is_public":True},
        {"name":"Dr. Sunil Verma","designation":"HOD ECE","person_type":PersonType.FACULTY,"department_id":depts["ECE"].id,"building_id":buildings["BLK-B"].id,"floor_id":floor_id("BLK-B",2),"email":"sunil.verma@muit.in","is_public":True},
        {"name":"Dr. Kavita Singh","designation":"Professor Biotechnology","person_type":PersonType.FACULTY,"department_id":depts["BT"].id,"building_id":buildings["SCI"].id,"floor_id":floor_id("SCI",1),"email":"kavita.singh@muit.in","is_public":True},
        {"name":"Dr. Manoj Kumar","designation":"HOD ME","person_type":PersonType.FACULTY,"department_id":depts["ME"].id,"building_id":buildings["ENG"].id,"floor_id":floor_id("ENG",1),"email":"manoj.kumar@muit.in","is_public":True},
        {"name":"Dr. Anjali Patel","designation":"Professor CE","person_type":PersonType.FACULTY,"department_id":depts["CE"].id,"building_id":buildings["ENG"].id,"floor_id":floor_id("ENG",2),"email":"anjali.patel@muit.in","is_public":True},
        {"name":"Dr. Ramesh Yadav","designation":"Librarian","person_type":PersonType.FACULTY,"building_id":buildings["LIB"].id,"floor_id":floor_id("LIB",1),"room_id": rooms.get("L-101").id if rooms.get("L-101") else None,"email":"ramesh.yadav@muit.in","is_public":True},
        {"name":"Dr. Suman Mishra","designation":"Dean MSET","person_type":PersonType.FACULTY,"building_id":buildings["ADM"].id,"floor_id":floor_id("ADM",1),"room_id": rooms.get("ADM-102").id if rooms.get("ADM-102") else None,"email":"suman.mishra@muit.in","is_public":True},
        {"name":"Prof. Amit Verma","designation":"Registrar","person_type":PersonType.STAFF,"building_id":buildings["ADM"].id,"floor_id":floor_id("ADM",2),"email":"amit.verma@muit.in","is_public":True},
        {"name":"Dr. Pooja Agarwal","designation":"Professor DS","person_type":PersonType.FACULTY,"department_id":depts["DS"].id,"building_id":buildings["BLK-B"].id,"floor_id":floor_id("BLK-B",2),"email":"pooja.agarwal@muit.in","is_public":True},
        {"name":"Dr. Vikash Singh","designation":"Warden Hostel A","person_type":PersonType.STAFF,"building_id":buildings["HSTL-A"].id,"floor_id":floor_id("HSTL-A",0),"email":"vikash.singh@muit.in","is_public":True},
        {"name":"Dr. Rekha Sharma","designation":"Warden Hostel B","person_type":PersonType.STAFF,"building_id":buildings["HSTL-B"].id,"floor_id":floor_id("HSTL-B",0),"email":"rekha.sharma@muit.in","is_public":True},
        {"name":"Mr. Anil Kumar","designation":"Sports Officer","person_type":PersonType.STAFF,"building_id":buildings["SPORTS"].id,"floor_id":floor_id("SPORTS",0),"email":"anil.kumar@muit.in","is_public":True},
    ]
    added_fac=0
    for fd in faculty_data:
        # check duplicate by email
        if fd.get("email") and db.query(Person).filter(Person.email==fd["email"]).first():
            continue
        if db.query(Person).filter(Person.name==fd["name"]).first():
            continue
        db.add(Person(**fd)); added_fac+=1
    db.commit()
    print(f"Added {added_fac} faculty/staff")

    print("Done - Total:", db.query(Location).count(), "locations", db.query(Room).count(), "rooms", db.query(Person).count(), "people")
finally:
    db.close()
