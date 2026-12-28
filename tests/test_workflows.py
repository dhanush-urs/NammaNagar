"""Integration tests using an isolated, disposable PostgreSQL schema."""

import io, os, uuid, tempfile
from pathlib import Path
import pytest
from PIL import Image
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url


@pytest.fixture(scope="module")
def site():
    load_dotenv()
    url = make_url(os.environ["DATABASE_URL"])
    assert url.drivername == "postgresql+psycopg"
    engine = create_engine(url)
    schema = "sn_test_" + uuid.uuid4().hex
    with engine.begin() as conn:
        conn.execute(text("CREATE SCHEMA " + schema))
    try:
        with tempfile.TemporaryDirectory() as tmp, pytest.MonkeyPatch.context() as patch:
            patch.setenv(
                "DATABASE_URL",
                url.update_query_dict(
                    {"options": "-csearch_path=" + schema}
                ).render_as_string(hide_password=False),
            )
            patch.setenv("UPLOAD_DIR", tmp)
            patch.setenv("DEMO", "1")
            patch.setenv("HTTPS", "0")
            from app import app, db
            from seed import seed

            app.config.update(TESTING=True)
            with app.app_context():
                db.create_all()
                seed()
            yield app
            with app.app_context():
                db.engine.dispose()
    finally:
        with engine.begin() as conn:
            conn.execute(text("DROP SCHEMA " + schema + " CASCADE"))
        engine.dispose()


def post(c, path, data, status=200):
    r = c.post("/api/" + path, data=data, headers={"X-Neighbourhood": "1"})
    assert r.status_code == status, (path, r.status_code, r.json)
    return r.json


def sign(site, role):
    c = site.test_client()
    post(c, "login", {"email": role + "@demo.test", "password": "Neighbour@123"})
    return c


def photo():
    im = Image.new("RGB", (32, 32), "red")
    buf = io.BytesIO()
    im.save(buf, "PNG")
    buf.seek(0)
    return buf, "image.png"


def items(c, k, a=1):
    return c.get("/api/areas/" + str(a)).json[k]


def test_login_roles_and_logout(site):
    c = site.test_client()
    assert c.post("/api/register").status_code == 403
    d = dict(
        email="visitor@example.org",
        password="Neighbour@123",
        role="Super Admin",
        name="Visitor",
        area_id=1,
    )
    post(c, "register", d, 400)
    post(c, "register", dict(d, role="Resident"))
    assert c.get("/api/start").json["user"]["role"] == "Resident"
    assert c.get("/api/super").status_code == 403
    post(c, "home", dict(area_id=2))
    assert c.get("/api/start").json["user"]["area_id"] == 2
    post(c, "logout", {})
    assert not c.get("/api/start").json["user"]
    post(c, "login", dict(d, password="InvalidPassword"), 401)


def test_area_boundaries(site):
    c = sign(site, "admin")
    assert c.get("/api/areas/1/dashboard").status_code == 200
    assert c.get("/api/areas/2/dashboard").status_code == 403
    assert all(x["area_id"] == 2 for x in items(c, "facilities", 2))
    post(c, "areas/2/edit", {}, 403)
    post(c, "areas/2/facilities/0", {}, 403)
    assert "phone" not in items(site.test_client(), "services")[0]
    assert "owner" not in items(site.test_client(), "rentals")[0]
    assert c.get("/api/areas/9899").status_code == 404


def test_complaint_lifecycle(site):
    c, admin, other = [sign(site, r) for r in ("resident", "admin", "admin2")]
    d = dict(
        title="Lighting test",
        category="Broken streetlights",
        description="Street lamp out",
        lat=12.331,
        lng=76.624,
        priority="Urgent",
    )
    prefix = "areas/1/complaints/"
    post(c, prefix + "0", dict(d, lat=101), 400)
    post(c, prefix + "0", dict(d, photo=(io.BytesIO(b"bad"), "bad.png")), 400)
    result = post(c, prefix + "0", dict(d, photo=photo()))
    path = prefix + str(result["id"])
    assert result["code"].startswith("SN-")
    assert post(c, prefix + "0", d, 409)["duplicate"] == result["code"]
    assert c.get(items(c, "complaints")[0]["photo"]).mimetype == "image/webp"
    post(c, path, d, 403)
    post(c, path + "/updates", {}, 403)
    post(other, path + "/updates", {}, 403)
    post(other, path.replace("/1/", "/2/") + "/updates", {}, 404)
    update = dict(assigned="Electrical team", priority="High", status="Rejected")
    post(admin, path + "/updates", update, 400)
    for status in ["Pending", "Under Review", "In Progress", "Resolved"]:
        info = dict(update, status=status, message="Work " + status)
        if status == "Resolved":
            info["photo"] = photo()
        post(admin, path + "/updates", info)
    x = items(c, "complaints")[0]
    assert x["mine"] and "assigned" not in x and len(x["updates"]) == 4
    assert c.get(x["updates"][-1]["photo"]).status_code == 200
    assert items(admin, "complaints")[0]["assigned"] == "Electrical team"
    assert "Resolved" in c.get("/api/inbox").json["messages"][0]["message"]
    post(c, "inbox/read", {})
    assert c.get("/api/inbox").json["messages"][0]["seen"]


def test_rental_moderation(site):
    owner, admin, res = [sign(site, r) for r in ("owner", "admin", "resident")]
    d = dict(
        title="Test home",
        category="House",
        description="A house",
        address="1 Main",
        phone="0000000000",
        lat=12.33,
        lng=76.62,
        owner="Owner",
        beds=2,
        rent=5000,
        deposit=10000,
        furnishing="Furnished",
        availability="Available",
    )
    prefix = "areas/1/rentals/"
    post(res, prefix + "0", d, 403)
    out = post(owner, prefix + "0", dict(d, photo=photo(), extra1=photo()))
    path = prefix + str(out["id"])
    assert out["state"] == "Pending"
    r = items(owner, "rentals")[0]
    assert res.get(r["photo"]).status_code == 403
    assert owner.get(r["gallery"][0]).status_code == 200
    assert items(res, "rentals")[0]["id"] != out["id"]
    post(owner, path + "/moderate", {"state": "Approved"}, 403)
    post(admin, path + "/moderate", {"state": "Approved"})
    assert res.get(r["photo"]).status_code == 200
    assert items(res, "rentals")[0]["id"] == out["id"]
    post(owner, path, dict(d, availability="Occupied"))
    assert items(owner, "rentals")[0]["state"] == "Pending"
    post(admin, path + "/moderate", {"state": "Rejected", "reason": "Confirm location"})
    assert items(owner, "rentals")[0]["reason"] == "Confirm location"
    post(owner, path, {"delete": "yes"})
    assert owner.get(r["photo"]).status_code == 404


def test_providers_reviews_and_enquiries(site):
    provider, admin, res = [sign(site, r) for r in ("provider", "admin", "resident")]
    d = dict(
        title="Test worker",
        category="Plumber",
        description="Repair service",
        address="1 Main",
        phone="0000000000",
        lat=12.33,
        lng=76.62,
        hours="9–5",
        coverage="City centre",
    )
    prefix = "areas/1/services/"
    out = post(provider, prefix + "0", d)
    path = prefix + str(out["id"])
    post(res, path + "/review", dict(message="Hello", rating=5), 403)
    post(admin, path + "/moderate", dict(state="Approved"))
    post(provider, path + "/review", dict(message="Hello", rating=5), 403)
    for score in (4, 5):
        post(res, path + "/review", dict(message="Excellent", rating=score))
    assert len(items(res, "services")[0]["reviews"]) == 1
    post(res, path + "/enquire", dict(message="Please call me"))
    assert "Please call me" in provider.get("/api/inbox").json["messages"][0]["message"]
    post(provider, path, dict(delete="yes"))


def test_emergency_and_notices(site):
    res, admin = sign(site, "resident"), sign(site, "admin")
    d = dict(
        title="Demo desk",
        category="Police",
        description="Test",
        phone="0000000000",
        verified="yes",
    )
    result = post(res, "areas/1/emergency/0", d)
    assert not items(res, "emergency")[0]["verified"]
    assert items(site.test_client(), "emergency")[0]["id"] != result["id"]
    post(admin, "areas/1/emergency/" + str(result["id"]), d)
    assert items(site.test_client(), "emergency")[0]["verified"]
    for kind, category in [("facilities", "Park"), ("announcements", "Local event")]:
        data = dict(d, category=category, address="1 Main", lat=12.33, lng=76.62)
        path = "areas/1/" + kind + "/"
        post(res, path + "0", data, 403)
        result = post(admin, path + "0", data)
        assert items(res, kind)[0]["id"] == result["id"]
        post(admin, path + str(result["id"]), dict(delete="yes"))


def test_area_and_permissions(site):
    res, root = sign(site, "resident"), sign(site, "super")
    d = dict(name="North Zone", city="Mysuru", description="Test", lat=12.33, lng=76.62)
    post(res, "areas/request", d)
    data = root.get("/api/super").json
    a = data["areas"][-1]
    assert a["state"] == "Pending"
    assert len(res.get("/api/start").json["areas"]) == 2
    post(root, "super/areas/" + str(a["id"]), dict(state="Approved"))
    assert len(res.get("/api/start").json["areas"]) == 3
    d = dict(
        role="Area Admin",
        name="New Admin",
        area_id=a["id"],
        active="true",
        email="north@demo.test",
        password="Neighbour@123",
    )
    post(root, "super/users/0", d)
    new = sign(site, "north")
    assert new.get(f"/api/areas/{a['id']}/dashboard").status_code == 200
    assert new.get("/api/areas/1/dashboard").status_code == 403
    uid = new.get("/api/start").json["user"]["id"]
    post(root, "super/users/" + str(uid), dict(d, active="false"))
    assert new.get("/api/start").json["user"] is None


def test_suggestions(site):
    c, admin = sign(site, "resident"), sign(site, "admin")
    d = dict(
        title="Shaded benches",
        description="Place benches at the bus stop",
        category="Public space",
    )
    item = post(c, "areas/1/suggestions/0", d)
    assert item["state"] == "Pending"
    guest = site.test_client()
    assert not items(guest, "suggestions")
    post(
        admin,
        "areas/1/suggestions/" + str(item["id"]) + "/moderate",
        dict(state="Approved"),
    )
    assert items(guest, "suggestions")[0]["title"] == "Shaded benches"


def test_owner_setup(site, monkeypatch):
    import app as server

    c = site.test_client()
    data = dict(
        name="Founder",
        email="founder@example.org",
        password="FirstPassword@123",
        setup_token="x" * 48,
    )
    post(c, "setup", data, 403)
    monkeypatch.setattr(server, "demo", False)
    monkeypatch.setenv("OWNER_SETUP_TOKEN", data["setup_token"])
    with site.app_context():
        server.db.session.query(server.Area).update(dict(demo=False))
        server.db.session.commit()
    post(c, "setup", dict(data, setup_token="wrong"), 403)
    post(c, "setup", data, 409)
    assert c.get("/healthz").status_code == 200
