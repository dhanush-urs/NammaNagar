import { t } from "./language";
import { createContext, useContext, useState, useRef, useEffect } from "react";
import {
  X,
  LoaderCircle,
  ArrowRight,
  ChevronRight,
  MapPin,
  HeartPulse,
  ShoppingBasket,
  GraduationCap,
  House,
  Wrench,
  BusFront,
  Store,
  Hospital,
  Megaphone,
  Droplets,
  Zap,
  Construction,
  Users,
  TriangleAlert,
  TreePine,
  Siren,
  MapPinned,
  Trash2,
  Lightbulb,
  Building2,
} from "lucide-react";
import cat from "../catalog.json";
export { cat };
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export const names = {
  suggestions: "Community Suggestions",
  home: "Home",
  rentals: "Find Rental Rooms",
  services: "Find Local Services",
  facilities: "Explore Your Area",
  complaints: "Community Complaints",
  announcements: "Announcements",
  emergency: "Emergency Contacts",
  map: "Area Map",
  search: "Search results",
  dashboard: "Area Dashboard",
  super: "Super Admin",
  track: "Track Complaints",
  mine: "My Listings",
  inbox: "Notifications",
};
export const addText = {
  suggestions: "Share suggestion",
  rentals: "Add rental",
  services: "Add service profile",
  facilities: "Add facility",
  complaints: "Report a Problem",
  announcements: "Publish announcement",
  emergency: "Add contact",
};
export const groups = {
  rentals: [House, "blue"],
  services: [Wrench, "green"],
  Healthcare: [HeartPulse, "rose"],
  Groceries: [ShoppingBasket, "amber"],
  Education: [GraduationCap, "purple"],
  Transport: [BusFront, "cyan"],
  complaints: [TriangleAlert, "orange"],
  emergency: [Siren, "red"],
  announcements: [Megaphone, "blue"],
  facilities: [MapPinned, "green"],
};
export const filters = {
  Healthcare: ["Hospital", "Clinic", "Medical store"],
  Groceries: ["Grocery shop", "Supermarket"],
  Education: ["School", "College"],
  Transport: ["Bus stop", "Railway station"],
};
const variants = {
  "Water supply": [Droplets, "blue"],
  "Water leakage": [Droplets, "blue"],
  "Electricity shutdown": [Zap, "amber"],
  "Road repair": [Construction, "orange"],
  Potholes: [Construction, "orange"],
  "Community meeting": [Users, "purple"],
  "Garbage collection": [Trash2, "green"],
  "Broken streetlights": [Lightbulb, "amber"],
  Hospital: [Hospital, "rose"],
  Park: [TreePine, "green"],
  School: [GraduationCap, "purple"],
  "Grocery shop": [Store, "amber"],
};
export function Icon({ kind, category, size = 22 }) {
  const [I, c] = variants[category] || groups[kind] || [Building2, "blue"];
  return (
    <span className={"ico " + c}>
      <I size={size} />
    </span>
  );
}
export const date = (t) =>
  new Date(t).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function ago(t) {
  let m = Math.floor((Date.now() - Date.parse(t)) / 60000);
  return m < 1
    ? "Just now"
    : m < 60
      ? m + " min ago"
      : m < 1440
        ? Math.floor(m / 60) + "h ago"
        : Math.floor(m / 1440) + "d ago";
}
export const money = (n) => "₹" + n.toLocaleString("en-IN");
export function km(a, b) {
  let rad = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
          Math.cos(a.lat * rad) *
            Math.cos(b.lat * rad) *
            Math.sin(((a.lng - b.lng) * rad) / 2) ** 2,
      ),
    )
  );
}
export const distance = (a, b) => km(a, b).toFixed(1) + " km";
export function rating(x) {
  return x.reviews.length
    ? "★ " +
        (
          x.reviews.reduce((s, v) => s + v.rating, 0) / x.reviews.length
        ).toFixed(1) +
        " (" +
        x.reviews.length +
        ")"
    : "No ratings yet";
}
export async function api(path, data) {
  const res = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "X-Neighbourhood": "1" },
          body: data instanceof FormData ? data : new URLSearchParams(data),
        }
      : {},
  );
  const json = await res
    .json()
    .catch(() => ({ error: "Service unavailable. Please retry." }));
  if (!res.ok) throw Object.assign(new Error(json.error), json);
  return json;
}
export function go(page, params = {}) {
  const target = "#" + page + "?" + new URLSearchParams(params);
  if (location.hash === target) window.dispatchEvent(new Event("hashchange"));
  else location.hash = target;
}
export function Status({ value }) {
  if (!value) return null;
  return (
    <span
      className={
        "badge " +
        (["Available", "Resolved", "Approved", "Verified"].includes(value)
          ? "green"
          : ["Submitted", "Rejected", "Urgent", "Unverified"].includes(value)
            ? "red"
            : ["In Progress", "Pending", "Occupied", "High"].includes(value)
              ? "amber"
              : "blue")
      }
    >
      {t(value)}
    </span>
  );
}
export function Empty({ children = "No entries yet in this area." }) {
  return <div className="empty">{children}</div>;
}
export function Spinner() {
  return (
    <div className="empty flex justify-center gap-2">
      <LoaderCircle className="animate-spin" /> Loading…
    </div>
  );
}
export function More({ page, text = "View all", params }) {
  return (
    <button className="link" onClick={() => go(page, params)}>
      {t(text)}
      <ArrowRight size={16} />
    </button>
  );
}
export function Field({
  label,
  name,
  type = "text",
  options,
  value,
  optional,
  children,
  ...props
}) {
  const common = {
    name,
    required: !optional,
    defaultValue: value ?? "",
    ...props,
  };
  return (
    <label>
      {t(label)}
      {options ? (
        <select {...common}>
          {options.map((o) => (
            <option key={o.id ?? o} value={o.id ?? o}>
              {o.label ?? t(o)}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea rows={3} {...common} />
      ) : (
        <input type={type} {...common} />
      )}
      {children}
    </label>
  );
}
export function Submit({ path, children, text, done, stay = false }) {
  const { reload, open, toast } = useApp();
  const [error, err] = useState(null),
    [loading, busy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (loading) return;
        const fd = new FormData(e.currentTarget);
        busy(true);
        err(null);
        try {
          const out = await api(path, fd);
          await reload(out.area_id);
          if (!stay) open(null);
          toast(
            out.code
              ? "Complaint submitted · " + out.code
              : out.state === "Pending"
                ? "Submitted for approval"
                : "Saved successfully",
          );
          done?.(out, fd);
        } catch (e) {
          err(e);
        } finally {
          busy(false);
        }
      }}
    >
      {children}
      {error && (
        <div role="alert" className="alert">
          {error.message}
          {error.duplicate && (
            <label className="check">
              <input type="checkbox" required value="yes" name="distinct" />
              This is a different issue. Submit separately.
            </label>
          )}
        </div>
      )}
      <button className="primary" disabled={loading}>
        {loading ? "Saving…" : t(text)}
      </button>
    </form>
  );
}
export function Dialog({ title, children }) {
  const { open } = useApp();
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={() => open(null)}
      onMouseDown={(e) => {
        if (e.target === ref.current) open(null);
      }}
    >
      <div className="dialog-inner">
        <div className="between mb-5">
          <h2>{title}</h2>
          <button
            className="square"
            onClick={() => open(null)}
            aria-label="Close"
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Row({ item: x, from }) {
  const { area, open } = useApp();
  return (
    <button className="row" onClick={() => open({ type: "detail", item: x })}>
      {x.photo ? <img src={x.photo} alt="" /> : <Icon {...x} />}
      <div className="grow min-w-0">
        <b>{x.title}</b>
        <small>
          {x.kind === "announcements"
            ? x.description
            : x.code
              ? x.code + " · " + ago(x.created)
              : x.category + (x.rent ? " · " + money(x.rent) + "/mo" : "")}
        </small>
      </div>
      {x.status ? (
        <Status value={x.status} />
      ) : x.lat != null ? (
        <span className="dist">
          <MapPin size={14} />
          {distance(x, from || area)}
        </span>
      ) : x.kind === "announcements" ? (
        <small>{ago(x.created)}</small>
      ) : null}
      <ChevronRight className="chev" size={17} />
    </button>
  );
}
