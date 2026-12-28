"""Run against a disposable demo instance. Creates a public report and service."""

from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os, uuid

BASE = os.getenv("APP_URL", "http://127.0.0.1:8000")
asset = Path(__file__).resolve().parents[1] / "public" / "p8.webp"
unique = uuid.uuid4().hex[:6]
issue = "Road surface " + unique
worker = "Service " + unique


def run():
    with sync_playwright() as p:
        options = {}
        if os.environ.get("TEST_BROWSER"):
            options["executable_path"] = os.environ["TEST_BROWSER"]
        browser = p.chromium.launch(**options)
        errors = []

        def page(size=1366, gps=False):
            context = browser.new_context(
                viewport={"width": size, "height": 850},
                geolocation={"latitude": 12.332, "longitude": 76.619},
                permissions=["geolocation"] if gps else [],
            )
            pg = context.new_page()
            pg.set_default_timeout(5500)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            # This suite tests Leaflet controls without generating traffic on public tile servers.
            pg.route("https://tile.openstreetmap.org/**", lambda r: r.abort())
            pg.goto(BASE)
            pg.locator(".hero").wait_for()
            return pg

        def text(pg, label):
            return pg.get_by_text(label, exact=True).first

        def click(pg, label):
            text(pg, label).click()

        def fill(pg, name, val):
            pg.locator('[name="' + name + '"]').fill(val)

        def login(pg, role):
            click(pg, "Login")
            click(pg, role)
            pg.locator(".account").wait_for()

        def submit(pg):
            pg.locator("dialog form button.primary").last.click()
            pg.locator("dialog").wait_for(state="hidden")

        pg = page()
        pg.locator(".search input").fill("grocery stores")
        pg.locator(".search button").click()
        expect(pg.locator(".card")).to_have_count(1)
        click(pg, "Fresh Mart")
        pg.locator("dialog .map").wait_for()
        pg.keyboard.press("Escape")
        pg.locator(".picker").click()
        click(pg, "Jayanagar, Bengaluru")
        text(pg, "Community garden opening").wait_for()
        assert pg.get_by_text("Fresh Mart").count() == 0
        pg.locator(".picker").click()
        click(pg, "Vijayanagar, Mysuru")
        text(pg, "Green Valley Hospital").wait_for()
        click(pg, "Rental Rooms")
        pg.get_by_placeholder("Max rent ₹").fill("6000")
        expect(pg.locator(".card")).to_have_count(1)
        click(pg, "Area Map")
        pg.get_by_label("All sections").select_option("complaints")
        assert pg.locator(".marker").count() >= 3
        pg.locator(".marker").first.click()
        click(pg, "View details →")
        pg.locator("dialog").wait_for()
        print("PASS search, area selection, rental filters and map popups")
        res = page(390, True)
        login(res, "Resident")
        click(res, "Report a Problem")
        fill(res, "title", issue)
        fill(res, "description", "A crack has appeared under the traffic signal.")
        res.locator("input[type=file]").set_input_files(asset)
        expect(res.locator("[name=lat]")).to_have_value("12.332")
        if res.locator("[name=distinct]").count():
            res.locator("[name=distinct]").check()
        res.locator("dialog button.primary").click()
        res.wait_for_timeout(450)
        if res.locator("[name=distinct]").count():
            res.locator("[name=distinct]").check()
            submit(res)
        text(res, issue).wait_for()
        code = res.locator(".card-content small").nth(1).inner_text().split(" · ")[0]
        assert code.startswith("SN-")
        admin = page()
        login(admin, "Area Admin")
        click(admin, "Dashboard")
        click(admin, issue)
        fill(admin, "assigned", "Roads team")
        admin.locator("select[name=status]").select_option("Resolved")
        fill(admin, "message", "Repairs complete.")
        admin.locator("input[type=file]").set_input_files(asset)
        submit(admin)
        res.reload()
        click(res, issue)
        text(res, "Repairs complete.").wait_for()
        expect(res.locator(".proof")).to_have_count(2)
        assert not res.locator("[name=assigned]").count()
        res.keyboard.press("Escape")
        res.get_by_label("Notifications").click()
        res.get_by_text(code + " · Resolved").wait_for()
        print("PASS mobile GPS, photographs, resolution and inbox")
        pro = page()
        login(pro, "Service Provider")
        click(pro, "Local Services")
        click(pro, "Add service profile")
        for k, v in dict(
            title=worker,
            description="A local worker",
            hours="Mon to Sat",
            coverage="Vijayanagar",
            address="Main Road",
            phone="0000000000",
        ).items():
            fill(pro, k, v)
        pro.locator("dialog .map").click(position={"x": 210, "y": 115})
        submit(pro)
        text(pro, worker).wait_for()
        admin.reload()
        click(admin, worker)
        submit(admin)
        res.goto(BASE + "/#services")
        res.reload()
        click(res, worker)
        click(res, "Leave a review")
        res.locator("details[open] textarea").fill("Good service")
        res.locator("details[open] button.primary").click()
        res.locator("dialog").wait_for(state="hidden")
        print("PASS manual location, service moderation and review")
        root = page()
        login(root, "Super Admin")
        root.locator(".toolbar").get_by_text("Super Admin", exact=True).click()
        text(root, "Users & permissions").wait_for()
        click(root, "Create user")
        root.locator("[name=role]").wait_for()
        root.keyboard.press("Escape")
        print("PASS super admin and user management dialog")
        owner = page()
        login(owner, "Property Owner")
        click(owner, "Rental Rooms")
        click(owner, "Add rental")
        title = "Studio " + unique
        for key, val in dict(
            title=title,
            description="Rental test",
            address="12 Main",
            rent="4000",
            deposit="5000",
            beds="1",
            owner="Owner",
            phone="0000000000",
        ).items():
            fill(owner, key, val)
        owner.locator("[name=photo]").set_input_files(asset)
        owner.locator("dialog .map").click(position={"x": 140, "y": 130})
        submit(owner)
        click(owner, title)
        click(owner, "Edit")
        owner.locator("[name=availability]").select_option("Occupied")
        submit(owner)
        click(owner, title)
        click(owner, "Remove")
        click(owner, "Confirm removal")
        text(owner, title).wait_for(state="hidden")
        print("PASS owner add, mark occupied and delete")
        visitor = page(375)
        click(visitor, "Register")
        fill(visitor, "name", "New resident")
        fill(visitor, "email", unique + "@example.test")
        fill(visitor, "password", "Anewpassword!123")
        submit(visitor)
        visitor.locator(".picker").click()
        click(visitor, "Register a new area")
        fill(visitor, "name", "North " + unique)
        fill(visitor, "city", "Mysuru")
        fill(visitor, "description", "Test area")
        visitor.locator("dialog .map").click(position={"x": 150, "y": 130})
        submit(visitor)
        root.reload()
        text(root, "North " + unique + ", Mysuru").wait_for()
        click(root, "Approve")
        root.locator("button").filter(has_text="Approve").first.wait_for(state="hidden")
        print("PASS area registration and super admin approval")
        visitor.locator(".account").click()
        click(visitor, "Log out")
        visitor.locator(".login").wait_for()
        for code, word in [("kn", "ಜನಪ್ರಿಯ ವಿಭಾಗಗಳು"), ("hi", "लोकप्रिय श्रेणियाँ")]:
            visitor.locator("footer select").select_option(code)
            text(visitor, word).wait_for()
            assert visitor.evaluate("document.body.scrollWidth<=window.innerWidth")
        print("PASS Kannada and Hindi mobile home")
        assert not errors, errors
        print("PASS mobile registration and logout, no JavaScript errors")
        browser.close()


if __name__ == "__main__":
    run()
