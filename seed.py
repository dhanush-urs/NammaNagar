"""Fictional directory data. No sample telephone link should dial out."""

from datetime import timedelta
from werkzeug.security import generate_password_hash
from models import (
    db,
    now,
    Area,
    User,
    Admin,
    Rental,
    Service,
    Facility,
    Emergency,
    Announcement,
    Complaint,
    Update,
    Review,
    Activity,
)


def seed():
    def make(model, **kw):
        r = model(**kw)
        db.session.add(r)
        db.session.flush()
        return r

    a = make(
        Area,
        name="Vijayanagar",
        city="Mysuru",
        state="Approved",
        lat=12.334,
        lng=76.619,
        description="A residential neighbourhood in western Mysuru. All directory information here is for demonstration.",
        demo=True,
    )
    b = make(
        Area,
        name="Jayanagar",
        city="Bengaluru",
        state="Approved",
        lat=12.9299,
        lng=77.5835,
        description="A second sample neighbourhood for testing area boundaries.",
        demo=True,
    )

    def user(handle, name, role, ar=a):
        return make(
            User,
            name=name,
            email=handle + "@demo.test",
            password=generate_password_hash("Neighbour@123"),
            role=role,
            area_id=ar.id,
        )

    res = user("resident", "Ananya Rao", "Resident")
    owner = user("owner", "Meera Kumar", "Property Owner")
    pro = user("provider", "Arun Das", "Service Provider")
    admin = user("admin", "Kiran Prasad", "Area Admin")
    second = user("admin2", "Priya Shah", "Area Admin", b)
    user("super", "Platform Admin", "Super Admin")
    for area, staff in [(a, admin), (b, second)]:
        make(Admin, user_id=staff.id, area_id=area.id)

    def row(model, title, cat, desc, staff=admin, ar=a, p=None, age=0, **kw):
        return make(
            model,
            title=title,
            category=cat,
            description=desc,
            user_id=staff.id,
            area_id=ar.id,
            demo=True,
            photo=f"/p{p}.webp" if p != None else None,
            created=now() - timedelta(hours=age),
            **kw,
        )

    def point(i):
        import math

        return dict(
            lat=a.lat + (0.003 + i * 0.00045) * math.cos(i * 2.4),
            lng=a.lng + (0.003 + i * 0.00045) * math.sin(i * 2.4),
        )

    def place(i):
        return dict(
            **point(i),
            phone="0000000000",
            address=f"{i+1}th Cross, Vijayanagar".replace("1th", "1st")
            .replace("2th", "2nd")
            .replace("3th", "3rd"),
        )

    row(
        Announcement,
        "Community garden opening",
        "Local event",
        "Meet at the south entrance of the garden at 9 am on Saturday.",
        second,
        b,
    )
    row(
        Facility,
        "South End Community Park",
        "Park",
        "Walking path and children’s play space.",
        second,
        b,
        address="South End Road",
        lat=b.lat,
        lng=b.lng,
    )
    for i, (title, cat) in reversed(
        list(
            enumerate(
                [
                    ("Green Valley Hospital", "Hospital"),
                    ("Fresh Mart", "Grocery shop"),
                    ("Sunrise Public School", "School"),
                    ("Central Park", "Park"),
                    ("Ring Road bus stop", "Bus stop"),
                    ("Blue Leaf Pharmacy", "Medical store"),
                    ("Willow Clinic", "Clinic"),
                    ("Market Square ATM", "ATM"),
                    ("Lakeview Café", "Restaurant"),
                ]
            )
        )
    ):
        row(
            Facility,
            title,
            cat,
            cat + " serving this neighbourhood.",
            p=i if i < 3 else None,
            **place(i),
        )
    for i, (title, cat, rent, beds) in enumerate(
        [
            ("Quiet single room near the park", "Single room", 5500, 1),
            ("Independent house with garden", "House", 18000, 3),
            ("Sunny two-bedroom apartment", "Apartment", 12500, 2),
        ]
    ):
        row(
            Rental,
            title,
            cat,
            "Close to the bus stop, with good natural light and a separate entrance.",
            owner,
            p=5 - i,
            state="Approved",
            rent=rent,
            beds=beds,
            deposit=rent * 3,
            owner=owner.name,
            furnishing=["Furnished", "Unfurnished", "Semi-furnished"][i],
            availability="Available",
            **place(9 + i),
        )
    for i, (name, cat) in enumerate(
        [("Arun Das", "Electrician"), ("Naveen Raj", "Plumber")]
    ):
        s = row(
            Service,
            name,
            cat,
            "Home repairs, installations and maintenance. Call to arrange a visit.",
            pro,
            p=6 + i,
            state="Approved",
            coverage="Vijayanagar and surrounding streets",
            hours="Mon–Sat, 9 am–6 pm",
            **place(12 + i),
        )
        make(
            Review,
            service_id=s.id,
            user_id=res.id,
            rating=5 - i,
            message="Arrived on time and explained the repair.",
        )
    for i, (title, cat, msg) in enumerate(
        [
            (
                "Streetlight outside the park",
                "Broken streetlights",
                "The light near the west gate is out.",
            ),
            (
                "Leaking pipe on 4th Cross",
                "Water leakage",
                "Water is flowing across the pavement.",
            ),
            (
                "Pothole near the bus stop",
                "Potholes",
                "A large pothole is blocking one lane near the main junction.",
            ),
        ]
    ):
        status = ["Resolved", "In Progress", "Submitted"][i]
        c = row(
            Complaint,
            title,
            cat,
            msg,
            res,
            p=8 if i == 2 else None,
            status=status,
            age=72 - i * 30,
            **point(14 + i),
        )
        if i < 2:
            make(
                Update,
                user_id=admin.id,
                complaint_id=c.id,
                status=status,
                message=[
                    "Lamp replaced and tested.",
                    "Water maintenance team is on site.",
                ][i],
            )
        make(Activity, area_id=a.id, action=status + " · " + title)
    for title, cat, msg, age in [
        (
            "Weekend community clean-up",
            "Community meeting",
            "Join your neighbours at the park on Saturday at 8 am. Gloves and bags will be provided.",
            48,
        ),
        (
            "Road repairs on 2nd Main",
            "Road repair",
            "Please use 4th Cross during resurfacing work on Friday morning.",
            25,
        ),
        (
            "Scheduled power outage",
            "Electricity shutdown",
            "Power will be interrupted in the 2nd Stage on Wednesday from 10 am to 1 pm for line maintenance.",
            5,
        ),
        (
            "Water supply interruption",
            "Water supply",
            "Maintenance on the main line will affect water supply tomorrow from 9 am to 12 pm. Please plan accordingly.",
            2,
        ),
    ]:
        row(Announcement, title, cat, msg, age=age)
    for c in [
        "Police",
        "Ambulance",
        "Fire department",
        "Hospital",
        "Emergency medical services",
        "Electricity",
        "Water supply",
    ]:
        row(
            Emergency,
            c + " desk",
            c,
            "Demonstration only. No real contact number provided.",
            phone="0000000000",
            state="Approved",
        )
    db.session.commit()
