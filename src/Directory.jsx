import { t } from "./language";
import { useState } from "react";
import {
  Search,
  MapPin,
  LocateFixed,
  Plus,
  Map as MapIcon,
  ChevronRight,
} from "lucide-react";
import {
  names,
  useApp,
  Status,
  Icon,
  cat,
  addText,
  filters,
  km,
  distance,
  money,
  rating,
  ago,
  go,
  Empty,
} from "./shared";
import { MapView, colors, locate } from "./Maps";
export const published = (x) => !x.state || x.state === "Approved";
export function Card({ x, from }) {
  const { open } = useApp();
  return (
    <button className="card" onClick={() => open({ type: "detail", item: x })}>
      {x.photo && <img src={x.photo} alt="" />}
      <div className="card-content">
        <div className="between">
          <div className="actions">
            {!x.photo && <Icon {...x} />}
            <small>{x.category}</small>
          </div>
          {x.demo && <small>Demo</small>}
        </div>
        <h3>{x.title}</h3>
        {x.code && (
          <small>
            {x.code} · {ago(x.created)}
          </small>
        )}
        {x.rent && (
          <b>
            {money(x.rent)} / mo · {x.beds} bed · {x.furnishing}
          </b>
        )}
        {x.hours && (
          <b>
            {rating(x)} · {x.hours}
          </b>
        )}
        {x.kind === "announcements" && <small>{ago(x.created)}</small>}
        <p>{x.address || x.description}</p>
        <div className="actions mt-auto pt-2">
          {x.lat != null && (
            <span className="dist">
              <MapPin size={14} />
              {distance(from, x)}
            </span>
          )}
          <Status value={x.status || x.availability} />
          {!published(x) && <Status value={x.state} />}
          {x.kind === "emergency" && (
            <Status value={x.verified ? "Verified" : "Unverified"} />
          )}
          <ChevronRight size={18} className="ml-auto" />
        </div>
      </div>
    </button>
  );
}
function matches(x, q) {
  const aliases = {
    facilities: "essential places public facilities",
    rentals: "rental rooms property rent bhk",
    services: "local workers technicians",
    complaints: "reported problems issues",
    announcements: "notices",
  };
  const text = [
    x.title,
    x.category,
    x.description,
    x.code,
    x.address,
    x.kind,
    x.status,
    x.owner,
    x.coverage,
    x.furnishing,
    aliases[x.kind],
    x.category === "Grocery shop" ? "grocery store" : "",
    x.beds ? x.beds + "bhk" : "",
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every(
      (w) =>
        text.includes(w) ||
        (w.endsWith("s") && w.length > 3 && text.includes(w.slice(0, -1))),
    );
}
export function Directory({ page, params }) {
  const { area, items, manager, user, open, toast } = useApp();
  const mine = page === "mine",
    map = page === "map",
    track = page === "track",
    all = page === "search";
  const [q, setQ] = useState(params.get("q") || ""),
    [f, setF] = useState(Object.fromEntries(params)),
    [gps, setGPS] = useState(null);
  const kind = track ? "complaints" : page;
  const canAdd =
    kind === "complaints" ||
    kind === "emergency" ||
    kind === "suggestions" ||
    manager ||
    (kind === "services" && user?.role === "Service Provider") ||
    (kind === "rentals" && user?.role === "Property Owner");
  const from = gps || area;
  const geo = map || ["services", "rentals", "facilities"].includes(kind);
  let results = items.filter((x) =>
    mine
      ? x.mine &&
        ["rentals", "services", "emergency", "suggestions"].includes(x.kind)
      : track
        ? x.kind === "complaints" && x.mine
        : (map ? x.lat != null : all || x.kind === kind) &&
          ((manager && f.manage) || published(x)),
  );
  const set = (name, v) =>
    setF({
      ...f,
      [name]: v,
      ...(name === "kind" ? { category: "", status: "" } : {}),
    });
  const filter = (name, label, options) => (
    <select
      aria-label={label}
      value={f[name] || ""}
      onChange={(e) => set(name, e.target.value)}
    >
      <option value="">{t(label)}</option>
      {options.map((x) => (
        <option key={x} value={x}>
          {t(names[x] || x)}
        </option>
      ))}
    </select>
  );
  const num = (name, label) => (
    <input
      aria-label={label}
      placeholder={label}
      type="number"
      min={0}
      value={f[name] || ""}
      onChange={(e) => set(name, e.target.value)}
    />
  );
  const filtered = results.filter(
    (x) =>
      matches(x, q) &&
      (!f.kind || x.kind === f.kind) &&
      (!f.category ||
        filters[f.category]?.includes(x.category) ||
        x.category === f.category) &&
      ["status", "availability", "furnishing", "state"].every(
        (key) => !f[key] || x[key] === f[key],
      ) &&
      (!f.min || x.rent >= +f.min) &&
      (!f.max || x.rent <= +f.max) &&
      (!f.beds || x.beds === +f.beds) &&
      (!f.radius || km(x, from) <= +f.radius),
  );
  if (geo) filtered.sort((a, b) => km(a, from) - km(b, from));
  const mapped = ["rentals", "services", "facilities", "complaints"];
  const current = map || all ? f.kind : kind;
  const problem = current === "complaints";
  return (
    <div className="page">
      <div className="between flex-wrap gap-3">
        <h1>
          {f.manage && manager ? "Manage · " : ""}
          {t(names[page])}
        </h1>
        <div className="actions">
          {kind === "complaints" && (
            <button
              className="outline"
              onClick={() => go("map", { kind: "complaints" })}
            >
              <MapIcon size={17} />
              {t("Problem map")}
            </button>
          )}
          {addText[kind] && canAdd && (
            <button
              className="primary"
              onClick={() =>
                open(user ? { type: "edit", kind } : { type: "login" })
              }
            >
              <Plus size={17} />
              {t(addText[kind])}
            </button>
          )}
          {["services", "rentals"].includes(kind) && !user && (
            <button
              className="outline"
              onClick={() => open({ type: "register" })}
            >
              Register to list
            </button>
          )}
        </div>
      </div>
      <div className="filters">
        <div className="inlineSearch">
          <Search size={19} />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={
              problem
                ? t("Search by complaint ID or keyword")
                : t("Search in") + " " + area.name
            }
          />
        </div>
        {(map || all || mine) &&
          filter(
            "kind",
            "All sections",
            mine
              ? ["services", "rentals", "emergency"]
              : map
                ? mapped
                : Object.keys(addText),
          )}
        {cat[current] &&
          filter(
            "category",
            "All categories",
            current === "facilities"
              ? [...Object.keys(filters), ...cat[current]]
              : cat[current],
          )}
        {kind === "rentals" && (
          <>
            {num("min", "Min rent ₹")}
            {num("max", "Max rent ₹")}
            {num("beds", "Bedrooms")}
            {filter("furnishing", "Furnishing", [
              "Furnished",
              "Unfurnished",
              "Semi-furnished",
            ])}
            {filter("availability", "All availability", [
              "Available",
              "Occupied",
            ])}
          </>
        )}
        {problem && filter("status", "All statuses", cat.statuses)}
        {(mine ||
          (f.manage && ["services", "rentals", "emergency"].includes(kind))) &&
          filter("state", "All decisions", ["Pending", "Approved", "Rejected"])}
        {geo && (
          <>
            <button
              className="outline"
              onClick={() =>
                gps
                  ? setGPS(null)
                  : locate(setGPS, () =>
                      toast("Location unavailable. Using the area centre."),
                    )
              }
            >
              <LocateFixed size={18} />
              {gps ? "Use area centre" : t("Near me")}
            </button>
            {num("radius", "Radius km")}
          </>
        )}
        <button
          className="link"
          onClick={() => {
            setF(f.manage ? { manage: 1 } : {});
            setQ("");
            setGPS(null);
          }}
        >
          {t("Reset")}
        </button>
      </div>
      <div className="between flex-wrap gap-2 my-5">
        <small>
          {filtered.length} results in {area.name}
          {geo
            ? " · Distances from " + (gps ? "your location" : "the area centre")
            : ""}
        </small>
        {kind === "complaints" && (
          <button
            className="link"
            onClick={() =>
              track
                ? go("complaints")
                : user
                  ? go("track")
                  : open({ type: "login" })
            }
          >
            {track ? "All complaints" : t("My complaints")} →
          </button>
        )}
      </div>
      {map && (
        <>
          <MapView rows={filtered} big pin={gps} />
          <div className="actions my-5">
            {Object.entries(colors)
              .filter(
                ([key]) =>
                  !problem ||
                  ["Unresolved", "In Progress", "Resolved"].includes(key),
              )
              .map(([key, c]) => (
                <span key={key} className="legend">
                  <i style={{ background: c }} />
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </span>
              ))}
          </div>
        </>
      )}
      {kind === "emergency" && (
        <div className="note mb-5">
          Only contacts verified by an area administrator can be called here.
          Demo contacts are fictional.
        </div>
      )}
      {filtered.length ? (
        <div className="cards">
          {filtered.map((x) => (
            <Card key={x.kind + x.id} x={x} from={from} />
          ))}
        </div>
      ) : (
        <Empty>
          {track && !user
            ? "Log in to see your complaints."
            : "No matching entries in this area."}
        </Empty>
      )}
    </div>
  );
}
