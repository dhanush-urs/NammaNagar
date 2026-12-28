from datetime import datetime, timezone
import uuid
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()
C = db.Column
S = db.String
I = db.Integer


def now():
    return datetime.now(timezone.utc)


def ref(table, nullable=False):
    return C(I, db.ForeignKey(table + ".id"), nullable=nullable, index=True)


class Row:
    id = C(I, primary_key=True)
    created = C(db.DateTime(timezone=True), default=now, nullable=False)

    def data(self, *omit):
        return {
            c.name: (v.isoformat() if isinstance(v, datetime) else v)
            for c in self.__table__.columns
            if c.name not in omit
            for v in [getattr(self, c.name)]
        }


class Area(Row, db.Model):
    __tablename__ = "areas"
    name = C(S(100), unique=True, nullable=False)
    city = C(S(100), nullable=False)
    description = C(S(1200))
    lat = C(db.Float, nullable=False)
    lng = C(db.Float, nullable=False)
    state = C(S, default="Pending")
    demo = C(db.Boolean, default=False)
    requester = C(S(200))


class User(Row, db.Model):
    __tablename__ = "users"
    name = C(S(80), nullable=False)
    email = C(S(200), unique=True, nullable=False)
    password = C(S, nullable=False)
    role = C(S, nullable=False)
    active = C(db.Boolean, default=True)
    area_id = ref("areas", True)
    version = C(I, default=1)


class Admin(Row, db.Model):
    __tablename__ = "area_administrators"
    area_id = ref("areas")
    user_id = ref("users")
    __table_args__ = (db.UniqueConstraint("area_id", "user_id"),)


class Entry(Row):
    area_id = ref("areas")
    user_id = ref("users")
    title = C(S(140), nullable=False)
    category = C(S(60), nullable=False)
    description = C(S(2500), nullable=False)
    photo = C(S)
    demo = C(db.Boolean, default=False)


class Place(Entry):
    address = C(S(220), nullable=False)
    phone = C(S(22))
    lat = C(db.Float, nullable=False)
    lng = C(db.Float, nullable=False)


class Listing(Place):
    state = C(S, default="Pending")
    reason = C(S, default="")


class Rental(Listing, db.Model):
    __tablename__ = "rental_properties"
    rent = C(I, nullable=False)
    deposit = C(I, nullable=False)
    beds = C(I, nullable=False)
    furnishing = C(S, nullable=False)
    availability = C(S, nullable=False)
    owner = C(S(80), nullable=False)
    gallery = C(db.JSON, default=list)


class Service(Listing, db.Model):
    __tablename__ = "service_providers"
    hours = C(S(100), nullable=False)
    coverage = C(S(150), nullable=False)


class Facility(Place, db.Model):
    __tablename__ = "essential_facilities"


class Suggestion(Entry, db.Model):
    __tablename__ = "suggestions"
    state = C(S, default="Pending")
    reason = C(S, default="")


class Announcement(Entry, db.Model):
    __tablename__ = "announcements"


class Emergency(Entry, db.Model):
    state = C(S, default="Pending")
    __tablename__ = "emergency_contacts"
    phone = C(S(22), nullable=False)
    verified = C(db.Boolean, default=False)


class Complaint(Entry, db.Model):
    __tablename__ = "complaints"
    code = C(
        S,
        unique=True,
        nullable=False,
        default=lambda: "SN-" + uuid.uuid4().hex[:10].upper(),
    )
    lat = C(db.Float, nullable=False)
    lng = C(db.Float, nullable=False)
    status = C(S, default="Submitted")
    priority = C(S, default="Normal")
    assigned = C(S(120), default="")
    updates = db.relationship("Update", order_by="Update.id", lazy="selectin")


class Update(Row, db.Model):
    __tablename__ = "complaint_updates"
    complaint_id = ref("complaints")
    status = C(S, nullable=False)
    message = C(S(1500), nullable=False)
    photo = C(S)
    user_id = ref("users")


class Review(Row, db.Model):
    __tablename__ = "reviews"
    service_id = C(
        I,
        db.ForeignKey("service_providers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = ref("users")
    rating = C(I, nullable=False)
    message = C(S(600))
    __table_args__ = (
        db.UniqueConstraint("service_id", "user_id"),
        db.CheckConstraint("rating BETWEEN 1 AND 5"),
    )


class Notice(Row, db.Model):
    __tablename__ = "notifications"
    user_id = ref("users")
    area_id = ref("areas")
    message = C(S(2400))
    code = C(S)
    seen = C(db.Boolean, default=False)


class Activity(Row, db.Model):
    __tablename__ = "activity"
    area_id = ref("areas", True)
    action = C(S(300))


class Session(Row, db.Model):
    __tablename__ = "sessions"
    user_id = ref("users")
    token = C(S, unique=True, nullable=False)
    version = C(I, nullable=False)
    expires = C(db.DateTime(timezone=True), nullable=False)


class Attempt(Row, db.Model):
    __tablename__ = "attempts"
    client = C(S, index=True)


class ImageAsset(db.Model):
    """Store uploaded images transactionally when the web host has ephemeral disk."""

    __tablename__ = "image_assets"
    name = C(S(45), primary_key=True)
    content = C(db.LargeBinary, nullable=False)
    created = C(db.DateTime(timezone=True), default=now, nullable=False)
