import { t } from "./language";
import { useEffect, useState, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed } from "lucide-react";
import { useApp, filters } from "./shared";
export const colors = {
  rentals: "#2864ec",
  services: "#884ad8",
  Healthcare: "#dd3277",
  Groceries: "#bc7905",
  Education: "#0891b2",
  facilities: "#0b927d",
  Unresolved: "#df3446",
  "In Progress": "#ed800e",
  Resolved: "#119756",
};
export function markerType(x) {
  if (x.status)
    return ["In Progress", "Resolved"].includes(x.status)
      ? x.status
      : "Unresolved";
  return (
    Object.keys(filters).find(
      (k) => k !== "Transport" && filters[k].includes(x.category),
    ) || x.kind
  );
}
export function locate(success, fail) {
  if (!navigator.geolocation) return fail();
  navigator.geolocation.getCurrentPosition(
    (p) => success({ lat: p.coords.latitude, lng: p.coords.longitude }),
    fail,
    { timeout: 9000, enableHighAccuracy: true },
  );
}
export function MapView({
  rows = [],
  pin,
  choose,
  big = false,
  single = false,
}) {
  const { area, open } = useApp(),
    ref = useRef(),
    hold = useRef(),
    [offline, setOffline] = useState(false);
  const center = area || { lat: 12.33, lng: 76.62 };
  useEffect(() => {
    const map = L.map(ref.current, { scrollWheelZoom: big }).setView(
      pin || center,
      single ? 17 : 14,
    );
    hold.current = map;
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    ).addTo(map);
    tiles.on("tileerror", () => setOffline(true));
    if (choose) map.on("click", (e) => choose(e.latlng.wrap()));
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, [area?.id]);
  useEffect(() => {
    const map = hold.current;
    const layer = L.layerGroup().addTo(map);
    if (pin) {
      L.circleMarker(pin, {
        color: "white",
        weight: 3,
        fillColor: "#1461f3",
        fillOpacity: 1,
        radius: 10,
      }).addTo(layer);
      map.panTo(pin);
    }
    const places = new Map();
    for (const row of rows) {
      const key = row.lat.toFixed(6) + "," + row.lng.toFixed(6);
      if (!places.has(key)) places.set(key, []);
      places.get(key).push(row);
    }
    places.forEach((entries) => {
      // Surface an unresolved problem first if several reports share a pin.
      const x =
        entries.find((e) => markerType(e) === "Unresolved") ||
        entries.find((e) => markerType(e) === "In Progress") ||
        entries[0];
      const count =
        entries.length > 1 ? "<span>" + entries.length + "</span>" : "";
      const icon = L.divIcon({
        html:
          '<i style="background:' + colors[markerType(x)] + '"></i>' + count,
        className: "marker",
        iconSize: [26, 26],
        iconAnchor: [13, 26],
      });
      const marker = L.marker([x.lat, x.lng], { icon, title: x.title }).addTo(
        layer,
      );
      const pop = document.createElement("div");
      entries.forEach((x) => {
        const b = document.createElement("b");
        b.textContent = x.title;
        pop.append(b);
        const p = document.createElement("p");
        p.textContent = [x.category, x.status || x.address].join(" · ");
        pop.append(p);
        if (!single) {
          let btn = document.createElement("button");
          btn.textContent = "View details →";
          btn.className = "link";
          btn.onclick = () => open({ type: "detail", item: x });
          pop.append(btn);
        }
      });
      marker.bindPopup(pop, { maxHeight: 180, offset: [0, -20] });
    });
    if (rows.length)
      map.fitBounds(
        rows.map((x) => [x.lat, x.lng]),
        { maxZoom: single ? 17 : 16, padding: [36, 36], animate: false },
      );
    else if (!pin) map.setView(center, 14);
    return () => layer.remove();
  }, [JSON.stringify(rows), pin?.lat, pin?.lng]);
  return (
    <div>
      <div className={big ? "map big" : "map"} ref={ref} />
      {offline && (
        <small>
          Some map tiles could not load. Check your connection to OpenStreetMap.
        </small>
      )}
    </div>
  );
}
export function Location({ item, auto }) {
  const [point, set] = useState(
      item?.lat != null ? { lat: item.lat, lng: item.lng } : null,
    ),
    [message, say] = useState("Select a point on the map."),
    sequence = useRef(0);
  function gps() {
    const id = ++sequence.current;
    say("Locating…");
    locate(
      (p) => {
        if (id === sequence.current) {
          set(p);
          say("GPS located. Adjust the pin if needed.");
        }
      },
      () => {
        if (id === sequence.current)
          say("GPS unavailable. Tap the map or enter coordinates.");
      },
    );
  }
  function change(p) {
    sequence.current++;
    say("Manual location selected.");
    set(p);
  }
  useEffect(() => {
    if (auto) gps();
  }, []);
  return (
    <div className="stack">
      <div className="between">
        <b>{t("Location")}</b>
        <button className="link" type="button" onClick={gps}>
          <LocateFixed size={18} />
          {t("Use my GPS")}
        </button>
      </div>
      <small>{message}</small>
      <MapView
        pin={
          point &&
          point.lat !== "" &&
          point.lng !== "" &&
          Math.abs(point.lat) <= 85 &&
          Math.abs(point.lng) <= 180
            ? { lat: +point.lat, lng: +point.lng }
            : null
        }
        choose={(p) => change({ lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) })}
      />
      <div className="two">
        {["lat", "lng"].map((key, i) => (
          <label key={key}>
            {t(i ? "Longitude" : "Latitude")}
            <input
              type="number"
              min={i ? -180 : -85}
              max={i ? 180 : 85}
              step="any"
              required
              name={key}
              value={point?.[key] ?? ""}
              onChange={(e) =>
                change({
                  ...{ lat: "", lng: "" },
                  ...point,
                  [key]: e.target.value,
                })
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}
