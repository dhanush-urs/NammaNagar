import os, re, secrets, json, math, hashlib, io
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv
from flask import Flask, Response, request, abort, g, session, send_from_directory
from werkzeug.exceptions import HTTPException
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy.exc import IntegrityError
from PIL import Image, ImageOps, UnidentifiedImageError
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
    Suggestion,
    Complaint,
    Update,
    Review,
    Notice,
    Activity,
    Session,
    Attempt,
    ImageAsset,
)

load_dotenv()
base = Path(__file__).resolve().parent
catalog = json.loads((base / "catalog.json").read_text())
roles = catalog["roles"]
kinds = dict(
    rentals=Rental,
    services=Service,
    facilities=Facility,
    complaints=Complaint,
    announcements=Announcement,
    suggestions=Suggestion,
    emergency=Emergency,
)
app = Flask(__name__, static_folder=None)
database_url = os.environ["DATABASE_URL"].replace(
    "postgresql://", "postgresql+psycopg://", 1
)
cloud = os.getenv("CLOUD_MODE") == "1"
engine_options = {
    "pool_pre_ping": True,
    "pool_size": 3,
    "max_overflow": 1,
    "pool_recycle": 300,
}
if cloud:
    if os.getenv("DEMO") == "1" or os.getenv("HTTPS") != "1":
        raise RuntimeError("Cloud deployment requires HTTPS=1 and DEMO=0.")
    engine_options["connect_args"] = {
        "sslmode": "require",
        "connect_timeout": 10,
        "prepare_threshold": None,
    }

app.config.update(
    SQLALCHEMY_DATABASE_URI=database_url,
    SECRET_KEY=os.environ["SECRET_KEY"],
    MAX_CONTENT_LENGTH=24 * 1024**2,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=os.getenv("HTTPS") == "1",
    SESSION_COOKIE_SAMESITE="Lax",
    PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
    SQLALCHEMY_ENGINE_OPTIONS=engine_options,
)
if len(app.secret_key) < 32 or app.secret_key.startswith("REPLACE_WITH_"):
    raise RuntimeError("Set a random SECRET_KEY of at least 32 characters")
db.init_app(app)
uploads = Path(os.getenv("UPLOAD_DIR", base / "uploads")).resolve()
db_photos = cloud or os.getenv("DB_PHOTOS") == "1"
if not db_photos:
    uploads.mkdir(exist_ok=True, parents=True)
demo = os.getenv("DEMO") == "1"


def check(expr, msg="Permission denied", status=403):
    if not expr:
        abort(status, description=msg)


def valid(expr, msg):
    check(expr, msg, 400)


def field(key, n=140, optional=False):
    v = request.form.get(key, "").strip()
    valid(
        (optional or v) and len(v) <= n and "\x00" not in v,
        f"Enter a valid {key.replace('_',' ')} (up to {n} characters).",
    )
    return v


def choice(key, values):
    v = field(key)
    valid(v in values, "Invalid " + key)
    return v


def number(key, lo, hi, integer=True):
    try:
        v = (int if integer else float)(field(key, 32))
    except ValueError:
        abort(400, description="Invalid " + key)
    valid(lo <= v <= hi, f"{key} must be between {lo} and {hi}.")
    return v


def position(row):
    row.lat = number("lat", -85, 85, False)
    row.lng = number("lng", -180, 180, False)


def phone(optional=False):
    p = re.sub(r"[ ()-]", "", field("phone", 22, optional))
    valid(
        (optional and not p) or re.fullmatch(r"\+?\d{3,15}", p),
        "Enter a valid phone number.",
    )
    return p


def credentials():
    email = field("email", 200).lower()
    valid(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email), "Invalid email address.")
    password = request.form.get("password", "")
    valid(10 <= len(password) <= 128, "Use 10–128 characters for your password.")
    return email, password


def photo(old=None, key="photo"):
    file = request.files.get(key)
    if not file or not file.filename:
        return old
    valid(file.stream.seek(0, 2) <= 6 * 1024**2, "Each image must be 6 MB or less.")
    file.stream.seek(0)
    try:
        with Image.open(file.stream, formats=["JPEG", "PNG", "WEBP"]) as im:
            valid(
                im.width * im.height <= 20000000, "Choose an image under 20 megapixels."
            )
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((1800, 1800))
            name = secrets.token_hex(20) + ".webp"
            target = io.BytesIO() if db_photos else uploads / name
            im.save(target, "WEBP", quality=86, exif=b"", icc_profile=None)
            if db_photos:
                db.session.add(ImageAsset(name=name, content=target.getvalue()))
            return "/media/" + name
    except (
        UnidentifiedImageError,
        ValueError,
        OSError,
        Image.DecompressionBombError,
        SyntaxError,
    ):
        abort(400, description="Upload a readable JPEG, PNG or WebP image.")


def auth():
    check(g.user, "Please log in to continue.", 401)
    return g.user


def root():
    return g.user and g.user.role == roles[4]


def manager(a):
    return bool(root() or (g.user and g.user.role == roles[3] and a in g.managed))


def area(a):
    return Area.query.filter_by(id=a, state="Approved").first_or_404()


def save(**data):
    db.session.commit()
    return {"ok": True, **data}


def log(a, msg):
    db.session.add(Activity(area_id=a, action=msg[:300]))


def notify(uid, a, msg, code=None):
    db.session.add(Notice(user_id=uid, area_id=a, message=msg, code=code))


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


@app.before_request
def identify():
    if not request.path.startswith(("/api/", "/media/")):
        return
    g.user = None
    g.managed = []
    g.login = None
    if request.method not in ["GET", "HEAD", "OPTIONS"]:
        check(
            request.headers.get("X-Neighbourhood") == "1"
            and request.headers.get("Sec-Fetch-Site") in (None, "same-origin", "none"),
            "Invalid request origin.",
        )
    if not demo and Area.query.filter_by(demo=True).first():
        abort(503, description="Production mode requires a clean database.")
    if session.get("token"):
        row = (
            Session.query.filter_by(token=digest(session["token"]))
            .filter(Session.expires > now())
            .first()
        )
        if row:
            u = db.session.get(User, row.user_id)
            if u.active and row.version == u.version:
                g.user = u
                g.login = row
                g.managed = [x.area_id for x in Admin.query.filter_by(user_id=u.id)]


@app.after_request
def headers(r):
    if request.path.startswith(("/api/", "/media/")):
        r.headers["Cache-Control"] = "private, no-store"
    r.headers.update(
        {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
        }
    )
    return r


@app.errorhandler(HTTPException)
def error(e):
    return {"error": e.description}, e.code


@app.errorhandler(IntegrityError)
def conflict(e):
    db.session.rollback()
    return {"error": "This entry already exists or conflicts with another record."}, 409


@app.errorhandler(500)
def unexpected(e):
    db.session.rollback()
    return {"error": "Unable to complete the request. Please retry."}, 500


@app.post("/api/<mode>")
def login(mode):
    if mode == "logout":
        if g.login:
            db.session.delete(g.login)
        session.clear()
        return save()
    check(mode in ("register", "login", "setup"), "No such action", 404)
    email, password = credentials()
    # Use the last forwarded hop only on Render, behind its reverse proxy.
    client = request.remote_addr or "local"
    if os.getenv("RENDER") == "true" and request.access_route:
        client = request.access_route[-1]
    ip = digest(client)
    cutoff = now() - timedelta(minutes=10)
    Attempt.query.filter(Attempt.created < cutoff).delete()
    check(
        Attempt.query.filter_by(client=ip).count() < 25,
        "Too many attempts. Try again in ten minutes.",
        429,
    )
    db.session.add(Attempt(client=ip))
    Session.query.filter(Session.expires <= now()).delete()
    db.session.commit()
    u = User.query.filter_by(email=email).first()
    if mode == "setup":
        token = os.getenv("OWNER_SETUP_TOKEN", "")
        check(
            not demo
            and len(token) >= 32
            and secrets.compare_digest(
                token.encode(), request.form.get("setup_token", "").encode()
            ),
            "Invalid setup token.",
        )
        db.session.execute(db.text("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE"))
        check(
            not User.query.filter_by(role=roles[4]).first(),
            "The owner account already exists.",
            409,
        )
        check(not u, "Use a new email address.", 409)
        valid(
            len(password) >= 12,
            "Choose at least 12 characters for the administrator password.",
        )
        u = User(
            name=field("name", 80),
            email=email,
            password=generate_password_hash(password),
            role=roles[4],
        )
        db.session.add(u)
        db.session.flush()
        log(None, "Platform administrator initialized")
    elif mode == "register":
        check(not u, "Email is already registered.", 409)
        a = (
            area(number("area_id", 1, 2147483647))
            if request.form.get("area_id")
            else None
        )
        u = User(
            name=field("name", 80),
            role=choice("role", roles[:3]),
            email=email,
            password=generate_password_hash(password),
            area_id=a.id if a else None,
        )
        db.session.add(u)
        db.session.flush()
        log(u.area_id, "Registered a " + u.role.lower())
    else:
        check(
            u and u.active and check_password_hash(u.password, password),
            "Invalid credentials or inactive account.",
            401,
        )
    if g.login:
        db.session.delete(g.login)
    session.clear()
    session.permanent = True
    session["token"] = secrets.token_urlsafe(40)
    db.session.add(
        Session(
            user_id=u.id,
            token=digest(session["token"]),
            version=u.version,
            expires=now() + timedelta(hours=12),
        )
    )
    return save(area_id=u.area_id)


@app.get("/api/start")
def start():
    return dict(
        demo=demo,
        user=g.user.data("password", "version") if g.user else None,
        managed=g.managed,
        areas=[
            a.data("requester")
            for a in Area.query.filter_by(state="Approved").order_by(Area.id)
        ],
    )


@app.get("/api/inbox")
def inbox():
    return dict(
        messages=[
            n.data()
            for n in Notice.query.filter_by(user_id=auth().id)
            .order_by(Notice.id.desc())
            .limit(100)
        ]
    )


@app.post("/api/inbox/read")
def read():
    Notice.query.filter_by(user_id=auth().id).update(dict(seen=True))
    return save()


@app.post("/api/home")
def home():
    check(auth().role != roles[3])
    g.user.area_id = area(number("area_id", 1, 2147483647)).id
    return save()


def area_info(r):
    r.name = field("name", 100)
    r.city = field("city", 100)
    r.description = field("description", 1200)
    position(r)
    check(
        not Area.query.filter(
            db.func.lower(Area.name) == r.name.lower(), Area.id != r.id
        ).first(),
        "This area already exists. Include the district in the name if needed.",
        409,
    )


@app.post("/api/areas/request")
def new_area():
    u = auth()
    check(
        Area.query.filter_by(state="Pending", requester=u.email).count() < 5,
        "You already have five pending requests.",
    )
    r = Area(requester=u.email)
    area_info(r)
    db.session.add(r)
    log(None, "Area requested · " + r.name)
    return save()


@app.post("/api/areas/<int:a>/edit")
def edit_area(a):
    check(manager(a))
    area_info(area(a))
    log(a, "Area details updated")
    return save()


@app.get("/api/super")
def platform():
    check(root())
    return dict(
        areas=[r.data() for r in Area.query.order_by(Area.id)],
        users=[u.data("password", "version") for u in User.query.order_by(User.id)],
        stats=stats(),
        activity=activity(),
    )


@app.post("/api/super/areas/<int:a>")
def decide(a):
    check(root())
    r = db.get_or_404(Area, a)
    r.state = choice("state", ["Approved", "Rejected"])
    if r.requester:
        u = User.query.filter_by(email=r.requester).first()
        if u:
            notify(u.id, a, r.name + " · Area request " + r.state.lower())
    log(a, r.name + " · " + r.state)
    return save()


@app.post("/api/super/users/<int:uid>")
def permissions(uid):
    check(root() and uid != g.user.id)
    if uid:
        u = db.get_or_404(User, uid)
        u.version += 1
        Admin.query.filter_by(user_id=uid).delete()
    else:
        email, password = credentials()
        u = User(
            name=field("name", 80),
            email=email,
            password=generate_password_hash(password),
        )
        db.session.add(u)
    u.role = choice("role", roles)
    u.active = choice("active", ["true", "false"]) == "true"
    u.area_id = (
        area(number("area_id", 1, 2147483647)).id
        if request.form.get("area_id")
        else None
    )
    valid(u.role != roles[3] or u.area_id, "Select an area to manage.")
    db.session.flush()
    if u.role == roles[3]:
        db.session.add(Admin(user_id=u.id, area_id=u.area_id))
    log(None, "Permissions set for user #" + str(u.id) + " · " + u.role)
    return save()


def stats(a=None):
    def count(model, **kwargs):
        q = model.query.filter_by(**kwargs)
        return (q.filter_by(area_id=a) if a else q).count()

    return {
        "Residents": count(User, role=roles[0], active=True),
        "Areas": 1 if a else Area.query.filter_by(state="Approved").count(),
        "Rentals": count(Rental),
        "Providers": count(Service),
        "Complaints": count(Complaint),
        "Pending": sum(count(Complaint, status=s) for s in catalog["statuses"][:3]),
        "In progress": count(Complaint, status="In Progress"),
        "Resolved": count(Complaint, status="Resolved"),
        "Rejected": count(Complaint, status="Rejected"),
    }


def activity(a=None):
    q = Activity.query
    if a:
        q = q.filter_by(area_id=a)
    return [r.data() for r in q.order_by(Activity.id.desc()).limit(12)]


@app.get("/api/areas/<int:a>/dashboard")
def dashboard(a):
    check(manager(a))
    area(a)
    return dict(stats=stats(a), activity=activity(a))


@app.get("/api/areas/<int:a>")
def directory(a):
    area(a)
    results = {}
    reviews = {}
    for rev in (
        Review.query.join(Service)
        .filter(Service.area_id == a, Service.state == "Approved")
        .order_by(Review.id.desc())
    ):
        reviews.setdefault(rev.service_id, []).append(
            dict(**rev.data("user_id"), mine=bool(g.user and rev.user_id == g.user.id))
        )
    for kind, model in kinds.items():
        items = []
        for row in model.query.filter_by(area_id=a).order_by(model.id.desc()):
            mine = bool(g.user and g.user.id == row.user_id)
            obj = row.data("user_id")
            obj.update(kind=kind, mine=mine)
            if kind in ("rentals", "services", "suggestions"):
                if not (mine or manager(a)):
                    if row.state != "Approved":
                        continue
                    obj.pop("reason")
                if not g.user:
                    obj.pop("phone", None)
                    obj.pop("owner", None)
            if (
                kind == "emergency"
                and row.state != "Approved"
                and not (manager(a) or mine)
            ):
                continue
            if kind == "services":
                obj["reviews"] = reviews.get(row.id, [])
            if kind == "complaints":
                obj["updates"] = [r.data("user_id") for r in row.updates]
                if not manager(a):
                    obj.pop("assigned")
            items.append(obj)
        results[kind] = items
    return results


def model_for(kind):
    check(kind in kinds, "Unknown category", 404)
    return kinds[kind]


def get_row(a, kind, ident):
    area(a)
    return model_for(kind).query.filter_by(area_id=a, id=ident).first_or_404()


@app.post("/api/areas/<int:a>/<kind>/<int:ident>")
def write(a, kind, ident):
    u = auth()
    area(a)
    model = model_for(kind)
    r = get_row(a, kind, ident) if ident else model(area_id=a, user_id=u.id)
    managing = manager(a)
    if kind in ("services", "rentals"):
        required = roles[1 if kind == "services" else 2]
        check(managing or (u.role == required and r.user_id == u.id))
    elif kind == "complaints":
        check(not ident, "Complaint reports cannot be overwritten.")
    elif kind in ("emergency", "suggestions"):
        check(managing or not ident)
    else:
        check(managing)
    if request.form.get("delete") == "yes":
        check(ident and kind != "complaints")
        db.session.delete(r)
        log(a, "Removed · " + r.title)
        return save()
    r.title = field("title")
    r.category = choice("category", catalog[kind])
    r.description = field("description", 2500)
    if kind in ("facilities", "services", "rentals"):
        r.phone = phone(kind == "facilities")
        r.address = field("address", 220)
    if kind in ("facilities", "services", "rentals", "complaints"):
        position(r)
    if kind == "rentals":
        r.owner = field("owner", 80)
        r.rent = number("rent", 1, 100000000)
        r.deposit = number("deposit", 0, 100000000)
        r.beds = number("beds", 1, 50)
        r.furnishing = choice(
            "furnishing", ["Furnished", "Unfurnished", "Semi-furnished"]
        )
        r.availability = choice("availability", ["Available", "Occupied"])
    if kind == "services":
        r.hours = field("hours", 100)
        r.coverage = field("coverage", 150)
    if kind in ("services", "rentals"):
        r.state = r.state if managing and ident else "Pending"
        r.reason = ""
    if kind == "emergency":
        r.phone = phone()
        r.verified = managing and request.form.get("verified") == "yes" and not r.demo
        r.state = "Approved" if managing else "Pending"
    if kind == "complaints":
        r.priority = choice("priority", catalog["priorities"])
        # Compare active reports of this category within approximately 60 metres.
        for other in Complaint.query.filter_by(area_id=a, category=r.category).filter(
            Complaint.status.notin_(["Resolved", "Rejected"])
        ):
            if (
                math.hypot(
                    r.lat - other.lat,
                    (r.lng - other.lng) * math.cos(math.radians(r.lat)),
                )
                * 111320
                < 60
                and request.form.get("distinct") != "yes"
            ):
                return (
                    dict(
                        error="Possible duplicate nearby · "
                        + other.code
                        + " · "
                        + other.title,
                        duplicate=other.code,
                    ),
                    409,
                )
    if kind != "emergency":
        r.photo = photo(r.photo)
    if kind == "rentals":
        if (
            request.files.get("extra1")
            or request.files.get("extra2")
            or request.form.get("clear_gallery")
        ):
            r.gallery = [p for p in (photo(key="extra1"), photo(key="extra2")) if p]
    db.session.add(r)
    db.session.flush()
    log(a, ("Updated" if ident else "Added") + " " + kind + " · " + r.title)
    if kind == "complaints":
        notify(u.id, a, r.code + " · Submitted", r.code)
    return save(id=r.id, code=getattr(r, "code", None), state=getattr(r, "state", None))


@app.post("/api/areas/<int:a>/<kind>/<int:ident>/moderate")
def moderate(a, kind, ident):
    check(manager(a) and kind in ["services", "rentals", "suggestions"])
    r = get_row(a, kind, ident)
    r.state = choice("state", ["Approved", "Rejected"])
    r.reason = field("reason", 500, r.state == "Approved")
    notify(r.user_id, a, r.title + " · " + r.state + " " + r.reason)
    log(a, r.state + " · " + r.title)
    return save()


@app.post("/api/areas/<int:a>/complaints/<int:ident>/updates")
def update(a, ident):
    check(manager(a))
    c = get_row(a, "complaints", ident)
    c.status = choice("status", catalog["statuses"])
    c.assigned = field("assigned", 120, True)
    c.priority = choice("priority", catalog["priorities"])
    message = field("message", 1500)
    db.session.add(
        Update(
            user_id=g.user.id,
            complaint_id=ident,
            status=c.status,
            message=message,
            photo=photo(),
        )
    )
    notify(c.user_id, a, c.code + " · " + c.status + " · " + message, c.code)
    log(a, c.code + " · " + c.status)
    return save()


@app.post(
    "/api/areas/<int:a>/services/<int:ident>/review", defaults={"action": "review"}
)
@app.post(
    "/api/areas/<int:a>/services/<int:ident>/enquire", defaults={"action": "enquire"}
)
def contact(a, ident, action):
    u = auth()
    s = get_row(a, "services", ident)
    check(s.state == "Approved" and s.user_id != u.id)
    message = field("message", 600)
    if action == "review":
        rev = Review.query.filter_by(user_id=u.id, service_id=s.id).first() or Review(
            user_id=u.id, service_id=ident
        )
        rev.message = message
        rev.rating = number("rating", 1, 5)
        db.session.add(rev)
    elif action == "enquire":
        notify(
            s.user_id, a, f"Enquiry for {s.title} from {u.name} ({u.email}) · {message}"
        )
    else:
        abort(404)
    return save()


def deliver_image(name):
    if db_photos:
        img = db.get_or_404(ImageAsset, name)
        return Response(img.content, mimetype="image/webp")
    return send_from_directory(uploads, name)


@app.get("/healthz")
def health():
    db.session.execute(db.select(Area.id).limit(1))
    return {"status": "ok"}


@app.get("/media/<name>")
def media(name):
    check(re.fullmatch("[a-f0-9]{40}\\.webp", name), "Not found", 404)
    path = "/media/" + name
    for model in (Rental, Service, Facility, Complaint, Announcement, Suggestion):
        match = model.photo == path
        if model is Rental:
            match = db.or_(match, db.cast(Rental.gallery, db.String).contains(path))
        parent = model.query.filter(match).first()
        if parent:
            area(parent.area_id)
            if model in (Rental, Service, Suggestion) and parent.state != "Approved":
                check(manager(parent.area_id) or g.user and parent.user_id == g.user.id)
            return deliver_image(name)
    issue = Complaint.query.join(Update).filter(Update.photo == path).first_or_404()
    area(issue.area_id)
    return deliver_image(name)


@app.get("/")
@app.get("/<path:name>")
def site(name="index.html"):
    return send_from_directory(base / "dist", name)


@app.cli.command("init-db")
def initialize():
    if cloud:
        raise RuntimeError("Use the private schema migration in cloud mode.")
    db.create_all()
    if not demo and Area.query.filter_by(demo=True).first():
        raise RuntimeError("This is a demo database. Use a fresh production database.")
    if demo:
        from seed import seed

        if not Area.query.first() and not User.query.first():
            seed()
    elif not User.query.filter_by(role=roles[4]).first():
        import click

        email = click.prompt("Initial super admin email").strip().lower()
        password = click.prompt(
            "Initial password (min. 12 characters)",
            hide_input=True,
            confirmation_prompt=True,
        )
        if len(password) < 12 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
            raise click.ClickException("Check email and password length.")
        db.session.add(
            User(
                name="Platform administrator",
                email=email,
                password=generate_password_hash(password),
                role=roles[4],
            )
        )
        db.session.commit()
    print("Database ready.")
