import { t, language } from "./language";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ChevronDown,
  MapPin,
  Search,
  Bell,
  Menu,
  ArrowRight,
  Megaphone,
  MapPinned,
  UserRound,
  LogOut,
  Siren,
  TriangleAlert,
  Moon,
  Sun,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/noto-sans-kannada";
import "@fontsource-variable/noto-sans-devanagari";
import {
  Context,
  useApp,
  go,
  names,
  groups,
  filters,
  api,
  Icon,
  Row,
  Spinner,
  Empty,
  More,
} from "./shared";
import { Directory, published } from "./Directory";
import { Dashboard, Inbox } from "./Dashboard";
import Forms from "./Forms";
import "./styles.css";

function Brand() {
  return (
    <button className="brand" onClick={() => go("home")}>
      <img alt="" src="/brand.svg" />
      <span>
        Namma<span>Nagar</span>
      </span>
    </button>
  );
}
function Header({ page }) {
  const { user, open, area, manager, action, messages, mode, toggle } =
    useApp();
  const [menu, set] = useState("");
  useEffect(() => {
    const close = (e) => {
      if (e.type !== "keydown" || e.key === "Escape") set("");
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", close);
    };
  }, []);
  function trigger(k) {
    return (e) => {
      e.stopPropagation();
      set(menu === k ? "" : k);
    };
  }
  const explore = ["rentals", "services", "facilities"],
    community = ["complaints", "track", "announcements", "suggestions"];
  const link = (k) => (
    <button
      key={k}
      className={page === k ? "active" : ""}
      onClick={() => (k === "track" && !user ? open({ type: "login" }) : go(k))}
    >
      {t(names[k])}
    </button>
  );
  const report = (
    <button
      className="link"
      onClick={() =>
        open(user ? { type: "edit", kind: "complaints" } : { type: "login" })
      }
    >
      {t("Report a Problem")}
    </button>
  );
  function dropdown(title, links) {
    return (
      <div className="drop">
        <button
          className={links.includes(page) ? "active" : ""}
          aria-expanded={menu === title}
          onClick={trigger(title)}
        >
          {t(title)}
          <ChevronDown size={15} />
        </button>
        {menu === title && (
          <div className="popup">
            {links.map(link)}
            {title === "Community" && report}
          </div>
        )}
      </div>
    );
  }
  return (
    <header>
      <div className="wrap header">
        <Brand />
        <nav>
          {link("home")}
          {dropdown("Explore", explore)}
          {dropdown("Community", community)}
          {link("map")}
          <button className="urgent" onClick={() => go("emergency")}>
            <Siren size={18} />
            {t("Emergency")}
          </button>
        </nav>
        <div className="auth">
          {!user ? (
            <>
              <button
                className="outline login"
                onClick={() => open({ type: "login" })}
              >
                {t("Login")}
              </button>
              <button
                className="primary"
                onClick={() => open({ type: "register" })}
              >
                {t("Register")}
              </button>
            </>
          ) : (
            <>
              <button
                className="square relative"
                aria-label="Notifications"
                onClick={() => go("inbox")}
              >
                <Bell size={21} />
                {messages.some((m) => !m.seen) && <i className="unread" />}
              </button>
              <div className="drop">
                <button className="account" onClick={trigger("account")}>
                  <UserRound size={18} />
                  <span>{user.name.split(" ")[0]}</span>
                  <ChevronDown size={16} />
                </button>
                {menu === "account" && (
                  <div className="popup right-0">
                    <small>{user.role}</small>
                    {user.role === "Super Admin" && link("super")}
                    {manager && area && link("dashboard")}
                    {link("track")}
                    {link("mine")}
                    {link("inbox")}
                    <button onClick={() => open({ type: "areas" })}>
                      {t("Change area")}
                    </button>
                    <button
                      onClick={() =>
                        action("logout", {}, "Logged out", () => go("home"))
                      }
                    >
                      <LogOut size={16} />
                      {t("Log out")}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
          <button
            className="mobile square"
            aria-label="Menu"
            onClick={trigger("mobile")}
          >
            <Menu size={23} />
          </button>
        </div>
        {menu === "mobile" && (
          <div className="popup phoneNav">
            {["home", ...explore, ...community, "map", "emergency"].map(link)}
            {report}
            {!user && (
              <button onClick={() => open({ type: "login" })}>
                {t("Login")}
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
function Picker() {
  const { open, area } = useApp();
  return (
    <button className="picker" onClick={() => open({ type: "areas" })}>
      <MapPin size={18} strokeWidth={2.4} />
      <span>{area ? area.name + ", " + area.city : "Select area"}</span>
      <ChevronDown size={16} />
    </button>
  );
}
function HomePanel({ kind, title, icon: I, n = 3 }) {
  const { items, area } = useApp();
  const entries = items
    .filter((x) => x.kind === kind && published(x))
    .slice(0, n);
  return (
    <section className={"homePanel " + kind}>
      <div className="between">
        <h2>
          <I size={22} />
          {t(title)}
        </h2>
        <More page={kind} />
      </div>
      {entries.length ? (
        entries.map((x) => <Row key={x.id} item={x} />)
      ) : (
        <Empty />
      )}
    </section>
  );
}
function Home() {
  const { area, user, open } = useApp();
  const labels = [
    "Rental Rooms",
    "Local Services",
    "Healthcare",
    "Groceries",
    "Education",
    "Transport",
    "Report a Problem",
    "Emergency",
  ];
  const [q, query] = useState("");
  return (
    <>
      <div className="hero">
        <div className="heroCopy">
          <div className="actions">
            <Picker />
            {area.demo && <span className="sample">{t("Demo area")}</span>}
          </div>
          <h1>
            {t("Discover Everything")}
            <br />
            {t("Around Your")} <span>{t("Neighbourhood.")}</span>
          </h1>
          <p>{t("One Area. One Platform. Everything You Need.")}</p>
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              go("search", { q });
            }}
          >
            <Search size={23} />
            <input
              aria-label="Search anything in your area"
              placeholder={t("Search anything in your area")}
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <button className="primary">
              {t("Search")}
              <ArrowRight size={18} />
            </button>
          </form>
        </div>
      </div>
      <div className="between popTitle">
        <h2>{t("Popular Categories")}</h2>
        <More page="facilities" text="Explore all" />
      </div>
      <div className="categories">
        {Object.keys(groups)
          .slice(0, 8)
          .map((key, i) => (
            <button
              key={key}
              onClick={() =>
                filters[key]
                  ? go("facilities", { category: key })
                  : key === "complaints"
                    ? open(
                        user ? { type: "edit", kind: key } : { type: "login" },
                      )
                    : go(key)
              }
            >
              <Icon kind={key} size={27} />
              <span>{t(labels[i])}</span>
            </button>
          ))}
      </div>
      {area.demo && (
        <small className="sampleline">
          {t("Demo data · Fictional listings, notices and contacts")}
        </small>
      )}
      <div className="two homeGrid">
        <HomePanel
          kind="announcements"
          title="Announcements"
          icon={Megaphone}
        />
        <HomePanel
          kind="facilities"
          title="Nearby Essentials"
          icon={MapPinned}
        />
        <HomePanel
          kind="complaints"
          title="Recent Complaints"
          icon={TriangleAlert}
        />
        <HomePanel kind="emergency" title="Emergency Contacts" icon={Siren} />
      </div>
    </>
  );
}
function App() {
  const [route, routeTo] = useState(location.hash),
    [data, setData] = useState(),
    [modal, open] = useState(null),
    [msg, tell] = useState(""),
    [failure, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [mode, dark] = useState(localStorage.theme === "dark");
  const tick = useRef(0),
    timer = useRef();
  const [slug, query] = route.slice(1).split("?"),
    page = Object.hasOwn(names, slug) ? slug : "home",
    params = new URLSearchParams(query);
  function toast(m) {
    tell(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(""), 4300);
  }
  useEffect(() => {
    document.documentElement.classList.toggle("dark", mode);
    localStorage.theme = mode ? "dark" : "light";
  }, [mode]);
  function toggle() {
    dark(!mode);
  }
  async function reload(id, quiet = false) {
    const n = ++tick.current;
    if (!quiet) setBusy(true);
    try {
      const d = await api("start");
      const area =
        d.areas.find((a) => a.id === Number(id || localStorage.areaId)) ||
        d.areas.find((a) => a.id === d.user?.area_id) ||
        d.areas[0];
      const [entries, mail] = await Promise.all([
        area ? api("areas/" + area.id) : {},
        d.user ? api("inbox") : { messages: [] },
      ]);
      if (tick.current !== n) return;
      if (area) localStorage.areaId = area.id;
      setData({
        ...d,
        ...mail,
        area,
        manager: d.user?.role === "Super Admin" || d.managed.includes(area?.id),
        items: Object.values(entries).flat(),
        revision: n,
      });
      fail("");
    } catch (e) {
      if (!quiet) fail(e.message);
      else toast("Could not refresh. Check your connection.");
    } finally {
      if (tick.current === n) setBusy(false);
    }
  }
  async function action(path, body, message, done) {
    try {
      const res = await api(path, body);
      open(null);
      await reload(res.area_id);
      toast(message);
      done?.(res);
    } catch (e) {
      toast(e.message);
    }
  }
  async function select(id, next = "home", params) {
    await reload(id);
    open(null);
    go(next, params);
  }
  useEffect(() => {
    reload();
    if (location.hash === "#setup") open({ type: "setup" });
    const change = () => {
      routeTo(location.hash);
      open(location.hash === "#setup" ? { type: "setup" } : null);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden && !modal && !busy) reload(null, true);
    }, 30000);
    return () => clearInterval(id);
  }, [modal, busy]);
  if (failure)
    return (
      <Empty>
        {failure}{" "}
        <button className="link" onClick={() => reload()}>
          Retry
        </button>
      </Empty>
    );
  if (!data) return <Spinner />;
  const { user, manager, area } = data;
  const platform = user?.role === "Super Admin";
  const admin = manager && area;
  const content =
    page === "super" && platform ? (
      <Dashboard platform />
    ) : page === "inbox" && user ? (
      <Inbox />
    ) : !area ? (
      <Empty>
        <h2>No active area yet</h2>
        <button
          className="link mt-4"
          onClick={() => open({ type: user ? "request" : "register" })}
        >
          Register a new area
        </button>
      </Empty>
    ) : page === "home" ? (
      <Home />
    ) : page === "dashboard" && admin ? (
      <Dashboard />
    ) : ["dashboard", "super", "inbox", "track", "mine"].includes(page) &&
      (!user || ["dashboard", "super"].includes(page)) ? (
      <Empty>Sign in with the required account to continue.</Empty>
    ) : (
      <Directory page={page} params={params} />
    );
  return (
    <Context.Provider
      value={{
        ...data,
        open,
        modal,
        reload,
        select,
        action,
        mode,
        toggle,
        toast,
      }}
    >
      <Header page={page} />
      {busy && <div role="progressbar" className="progress" />}
      <main className="wrap">
        {(page !== "home" || user) && (
          <div className="between toolbar">
            <div className="actions">
              {(page !== "home" || !area) && <Picker />}
              {page !== "home" && area?.demo && (
                <small>Demo area · Sample data</small>
              )}
              {page === "home" && user && (
                <small>
                  {user.role} · {user.name}
                </small>
              )}
            </div>
            {user && (
              <div className="actions">
                {platform && <More page="super" text="Super Admin" />}
                {admin && <More page="dashboard" text="Dashboard" />}
                {["Property Owner", "Service Provider"].includes(user.role) && (
                  <>
                    <More page="mine" text="My listings" />
                    <More
                      page={
                        user.role === "Property Owner" ? "rentals" : "services"
                      }
                      text="Manage listings"
                    />
                  </>
                )}
                {!admin && <More page="track" text="My complaints" />}
              </div>
            )}
          </div>
        )}
        <div key={route + "-" + area?.id + "-" + user?.id}>{content}</div>
      </main>
      <footer className="wrap between">
        <Brand />
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => {
            localStorage.language = e.target.value;
            location.reload();
          }}
        >
          <option value="en">English</option>
          <option value="kn">ಕನ್ನಡ</option>
          <option value="hi">हिन्दी</option>
        </select>
        <button className="link" onClick={toggle}>
          {mode ? <Sun size={18} /> : <Moon size={18} />}
          {mode ? "Light" : "Dark"} mode
        </button>
      </footer>
      <Forms key={modal?.type} />
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </Context.Provider>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
