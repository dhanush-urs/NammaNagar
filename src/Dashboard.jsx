import { useState, useEffect } from "react";
import { Plus, ChevronRight, Settings2 } from "lucide-react";
import {
  date,
  go,
  api,
  useApp,
  Spinner,
  Empty,
  Row,
  Status,
  names,
  More,
} from "./shared";
import { MapView } from "./Maps";
function Stats({ data: d }) {
  return (
    <>
      <div className="metrics">
        {Object.entries(d.stats).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="two dash">
        <section>
          <h3>Complaint status</h3>
          {["Pending", "In progress", "Resolved", "Rejected"].map((k, i) => (
            <div className="mt-4" key={k}>
              <div className="between">
                <small>{k}</small>
                <b>{d.stats[k]}</b>
              </div>
              <div className="bar">
                <i
                  style={{
                    width: (100 * d.stats[k]) / (d.stats.Complaints || 1) + "%",
                    background: ["#df4053", "#f59e0b", "#0aab77", "#68738b"][i],
                  }}
                />
              </div>
            </div>
          ))}
        </section>
        <section>
          <h3>Recent activity</h3>
          {d.activity.slice(0, 5).map((x) => (
            <div key={x.id} className="py-2">
              {x.action}
              <small>{date(x.created)}</small>
            </div>
          ))}
          {!d.activity.length && <Empty />}
        </section>
      </div>
    </>
  );
}
function Platform({ d }) {
  const { user, open, action, select } = useApp();
  const [filter, set] = useState("");
  return (
    <div className="two dash">
      <section>
        <h3>Area registrations</h3>
        {d.areas.map((x) => (
          <div key={x.id} className="stack py-4 border-b border-slate-200">
            <div className="between">
              <b>
                {x.name}, {x.city}
              </b>
              <Status value={x.state} />
            </div>
            <small>
              {x.requester} · {x.lat}, {x.lng}
            </small>
            <p>{x.description}</p>
            {x.state === "Approved" ? (
              <button
                className="link"
                onClick={() => select(x.id, "dashboard")}
              >
                Manage area →
              </button>
            ) : (
              <div className="actions">
                {["Approved", "Rejected"].map((s) => (
                  <button
                    key={s}
                    className="outline"
                    disabled={s === x.state}
                    onClick={() =>
                      action("super/areas/" + x.id, { state: s }, s)
                    }
                  >
                    {s === "Approved" ? "Approve" : "Reject"}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        <button className="link mt-4" onClick={() => open({ type: "request" })}>
          <Plus size={16} />
          Register area
        </button>
      </section>
      <section>
        <div className="between mb-4">
          <h3>Users & permissions</h3>
          <button
            className="link"
            onClick={() => open({ type: "permissions" })}
          >
            <Plus size={16} />
            Create user
          </button>
        </div>
        <input
          type="search"
          placeholder="Search by name or email"
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
        {d.users
          .filter((u) =>
            (u.name + " " + u.email)
              .toLowerCase()
              .includes(filter.toLowerCase()),
          )
          .map((u) => (
            <button
              className="row"
              key={u.id}
              disabled={u.id === user.id}
              onClick={() => open({ type: "permissions", item: u })}
            >
              <div className="grow">
                <b>
                  {u.name}
                  {!u.active && " · Disabled"}
                </b>
                <small>{u.email}</small>
                <small>
                  {u.role} ·{" "}
                  {d.areas.find((a) => a.id === u.area_id)?.name ||
                    "Unassigned"}
                </small>
              </div>
              {u.id !== user.id && <ChevronRight size={17} />}
            </button>
          ))}
      </section>
    </div>
  );
}
export function Dashboard({ platform }) {
  const { area, items, open, revision } = useApp();
  const [data, put] = useState(),
    [error, err] = useState();
  useEffect(() => {
    let live = true;
    api(platform ? "super" : "areas/" + area.id + "/dashboard")
      .then((r) => {
        if (live) put(r);
      })
      .catch((e) => err(e.message));
    return () => {
      live = false;
    };
  }, [revision, platform, area?.id]);
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Spinner />;
  const issues = items.filter((x) => x.kind === "complaints"),
    pending = items.filter((x) => x.state === "Pending");
  return (
    <div className="page">
      <div className="between flex-wrap gap-2 mb-6">
        <h1>
          {platform ? "Super Admin · Overview" : area.name + " Dashboard"}
        </h1>
        {!platform && (
          <button
            className="outline"
            onClick={() => open({ type: "editArea" })}
          >
            <Settings2 size={16} />
            Area information
          </button>
        )}
      </div>
      <Stats data={data} />
      {platform ? (
        <Platform d={data} />
      ) : (
        <>
          <h2 className="mt-8 mb-4">Manage area</h2>
          <div className="actions">
            {[
              "complaints",
              "rentals",
              "services",
              "facilities",
              "announcements",
              "emergency",
              "suggestions",
            ].map((k) => (
              <button
                className="outline"
                key={k}
                onClick={() => go(k, { manage: 1 })}
              >
                {names[k]}
              </button>
            ))}
          </div>
          <div className="two dash">
            <section>
              <div className="between mb-4">
                <h3>Problem map</h3>
                <More
                  page="map"
                  params={{ kind: "complaints" }}
                  text="Open map"
                />
              </div>
              <MapView rows={issues} />
              <small className="mt-2">
                Red · Unresolved　 Orange · In progress　 Green · Resolved
              </small>
            </section>
            <section>
              <h3>Awaiting approval ({pending.length})</h3>
              {pending.map((x) => (
                <Row key={x.kind + x.id} item={x} />
              ))}
              {!pending.length && <Empty>No pending listings.</Empty>}
            </section>
          </div>
          <section className="mt-5">
            <div className="between">
              <h3>Latest complaints</h3>
              <More page="complaints" />
            </div>
            {issues.slice(0, 8).map((x) => (
              <Row key={x.id} item={x} />
            ))}
          </section>
        </>
      )}
    </div>
  );
}
export function Inbox() {
  const { messages, areas, select, action } = useApp();
  return (
    <div className="page">
      <div className="between mb-4">
        <h1>Notifications</h1>
        <button
          className="link"
          onClick={() => action("inbox/read", {}, "Marked as read")}
        >
          Mark all read
        </button>
      </div>
      <section>
        {messages.length ? (
          messages.map((m) => (
            <div key={m.id} className="py-4 border-b border-slate-200">
              <small>
                {!m.seen && "● New · "}
                {date(m.created)} ·{" "}
                {areas.find((a) => a.id === m.area_id)?.name}
              </small>
              <p>{m.message}</p>
              {m.code && (
                <button
                  className="link"
                  onClick={() => select(m.area_id, "track", { q: m.code })}
                >
                  Track complaint →
                </button>
              )}
            </div>
          ))
        ) : (
          <Empty>No notifications yet.</Empty>
        )}
      </section>
    </div>
  );
}
