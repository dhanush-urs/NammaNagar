import { t } from "./language";
import { useState } from "react";
import { Phone, MessageCircle, MapPin, Trash2, PenLine } from "lucide-react";
import {
  Dialog,
  Status,
  Field,
  Submit,
  date,
  cat,
  useApp,
  money,
  rating,
} from "./shared";
import { MapView } from "./Maps";
import { Upload } from "./Forms";

function Contact({ x }) {
  const { user, open } = useApp();
  if (!user && ["services", "rentals"].includes(x.kind))
    return (
      <button className="outline" onClick={() => open({ type: "login" })}>
        Log in for contact details
      </button>
    );
  if (!x.phone) return null;
  if (x.demo) return <small>Demo contact · Calling disabled</small>;
  if (x.kind === "emergency" && !x.verified)
    return <div className="alert">Unverified number · Calling disabled</div>;
  const digits = x.phone.replace(/\D/g, "");
  return (
    <div className="actions">
      <a className="primary" href={"tel:" + x.phone}>
        <Phone size={16} />
        {t("Call now")} · {x.phone}
      </a>
      {["services", "rentals"].includes(x.kind) && (
        <a
          className="outline"
          target="_blank"
          rel="noreferrer"
          href={"https://wa.me/" + (digits.length === 10 ? "91" : "") + digits}
        >
          <MessageCircle size={18} />
          WhatsApp
        </a>
      )}
    </div>
  );
}
function Reviews({ x, path }) {
  const { user } = useApp();
  const prev = x.reviews.find((x) => x.mine);
  return (
    <>
      <h3>Reviews · {rating(x)}</h3>
      {x.reviews.map((r) => (
        <div className="note" key={r.id}>
          <b>
            {"★".repeat(r.rating)} {r.mine ? "· You" : ""}
          </b>
          <p>{r.message}</p>
        </div>
      ))}
      {user && !x.mine && x.state === "Approved" && (
        <>
          <details>
            <summary>{prev ? "Edit review" : "Leave a review"}</summary>
            <Submit path={path + "/review"} text="Save review">
              <Field
                name="rating"
                label="Rating"
                options={[5, 4, 3, 2, 1]}
                value={prev?.rating}
              />
              <Field
                name="message"
                label="Your experience"
                type="textarea"
                maxLength={600}
                value={prev?.message}
              />
            </Submit>
          </details>
          <details>
            <summary>Send enquiry</summary>
            <Submit path={path + "/enquire"} text="Send enquiry">
              <Field
                name="message"
                label="Message"
                type="textarea"
                maxLength={600}
              />
              <small>
                Your name and email will be shared with this provider for a
                reply.
              </small>
            </Submit>
          </details>
        </>
      )}
    </>
  );
}
function Proof({ src }) {
  return src ? (
    <a href={src} target="_blank" rel="noreferrer">
      <img className="proof" src={src} alt="View full photograph" />
    </a>
  ) : null;
}
function Timeline({ x, path }) {
  const { manager } = useApp();
  return (
    <>
      <h3>{t("Complaint history")}</h3>
      <div className="timeline">
        <div>
          <b>{t("Submitted")}</b>
          <small>{date(x.created)}</small>
        </div>
        {x.updates.map((r) => (
          <div key={r.id}>
            <b>{t(r.status)}</b>
            <small>{date(r.created)}</small>
            <p>{r.message}</p>
            <Proof src={r.photo} />
          </div>
        ))}
      </div>
      {manager && (
        <div className="note">
          <h3 className="mb-3">Manage complaint</h3>
          <Submit path={path + "/updates"} text="Post update">
            <Field
              name="assigned"
              label="Assigned worker or department (private)"
              value={x.assigned}
              optional
              maxLength={120}
            />
            <div className="two">
              <Field
                name="status"
                label="Status"
                options={cat.statuses}
                value={x.status}
              />
              <Field
                name="priority"
                label="Priority"
                options={cat.priorities}
                value={x.priority}
              />
            </div>
            <Field
              name="message"
              type="textarea"
              label="Public update or rejection reason"
              maxLength={1500}
            />
            <Upload label="Repair photograph (optional)" />
          </Submit>
        </div>
      )}
    </>
  );
}
export default function Detail({ x }) {
  const { manager, open, action, user } = useApp();
  const path = "areas/" + x.area_id + "/" + x.kind + "/" + x.id;
  const listing = ["rentals", "services", "suggestions"].includes(x.kind);
  const edit =
    manager ||
    (x.mine &&
      ((x.kind === "rentals" && user?.role === "Property Owner") ||
        (x.kind === "services" && user?.role === "Service Provider")));
  const [remove, ask] = useState(false);
  return (
    <Dialog title={x.title}>
      <div className="stack detail">
        <div className="actions">
          <Status value={x.category} />
          <Status value={x.status || x.availability} />
          {x.priority && <Status value={x.priority} />}
          {x.demo && <small>Demo data</small>}
          {x.kind === "emergency" && (
            <Status value={x.verified ? "Verified" : "Unverified"} />
          )}
        </div>
        {x.code && <b>{x.code}</b>}
        {x.kind === "announcements" && <small>{date(x.created)}</small>}
        <Proof src={x.photo} />
        {!!x.gallery?.length && (
          <div className="two">
            {x.gallery.map((p) => (
              <Proof key={p} src={p} />
            ))}
          </div>
        )}
        <p>{x.description}</p>
        {x.rent && (
          <div className="note">
            <h3>{money(x.rent)} / month</h3>
            <p>
              {money(x.deposit)} deposit · {x.beds} bedroom(s) · {x.furnishing}
            </p>
            {x.owner && <b>Owner · {x.owner}</b>}
          </div>
        )}
        {x.hours && (
          <p>
            Hours · {x.hours}
            <br />
            Coverage · {x.coverage}
          </p>
        )}
        {x.address && <b>{x.address}</b>}
        <Contact x={x} />
        {x.lat != null && (
          <>
            <MapView rows={[x]} single />
            <a
              className="link"
              target="_blank"
              rel="noreferrer"
              href={
                "https://www.openstreetmap.org/?mlat=" +
                x.lat +
                "&mlon=" +
                x.lng +
                "#map=18/" +
                x.lat +
                "/" +
                x.lng
              }
            >
              <MapPin size={16} />
              {x.lat.toFixed(6)}, {x.lng.toFixed(6)} ↗
            </a>
          </>
        )}
        {x.code && <Timeline x={x} path={path} />}
        {x.kind === "services" && <Reviews x={x} path={path} />}
        {x.state && edit && (
          <div className="actions">
            <b>Publication</b>
            <Status value={x.state} />
            {x.reason}
          </div>
        )}
        {manager && listing && (
          <Submit path={path + "/moderate"} text="Save decision">
            <Field
              name="state"
              label="Review listing"
              options={["Approved", "Rejected"]}
              value={x.state === "Rejected" ? "Rejected" : "Approved"}
            />
            <Field
              name="reason"
              label="Reason (required for rejection)"
              optional
              maxLength={500}
            />
          </Submit>
        )}
        {!x.code && edit && (
          <div className="actions">
            <button
              className="outline"
              onClick={() => open({ type: "edit", kind: x.kind, item: x })}
            >
              <PenLine size={16} /> Edit
            </button>
            <button
              className="danger"
              onClick={() =>
                remove
                  ? action(path, { delete: "yes" }, "Entry removed")
                  : ask(true)
              }
            >
              <Trash2 size={16} />
              {remove ? "Confirm removal" : "Remove"}
            </button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
