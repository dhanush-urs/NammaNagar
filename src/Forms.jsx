import { t } from "./language";
import { useState } from "react";
import { Check, MapPin, Plus, ChevronRight } from "lucide-react";
import {
  Field,
  cat,
  useApp,
  go,
  Submit,
  addText,
  Dialog,
  Empty,
  date,
} from "./shared";
import { Location } from "./Maps";
import Detail from "./Detail";

function Password() {
  return (
    <Field
      label="Password"
      type="password"
      name="password"
      minLength={10}
      maxLength={128}
      placeholder="At least 10 characters"
    />
  );
}
function AreaOptions({ value }) {
  const { areas } = useApp();
  return (
    <Field
      label="Area"
      name="area_id"
      optional
      options={[
        { id: "", label: "No area selected" },
        ...areas.map((a) => ({ id: a.id, label: a.name + ", " + a.city })),
      ]}
      value={value}
    />
  );
}
function Account({ login }) {
  const { open, area, demo, action } = useApp();
  return (
    <Dialog title={t(login ? "Log in" : "Create an account")}>
      <Submit
        path={login ? "login" : "register"}
        text={login ? "Log in" : "Register"}
        done={() => go("home")}
      >
        {!login && (
          <>
            <Field name="name" label="Full name" maxLength={80} />
            <Field
              label="Register as"
              name="role"
              options={cat.roles.slice(0, 3)}
            />
            <AreaOptions value={area?.id} />
          </>
        )}
        <Field type="email" name="email" label="Email" />
        <Password />
      </Submit>
      <button
        className="link mt-4"
        onClick={() => open({ type: login ? "register" : "login" })}
      >
        {login ? "New here? Register" : "Already registered? Log in"}
      </button>
      {demo && login && (
        <div className="note mt-5">
          <b>Try a demo account</b>
          <div className="flex flex-wrap gap-2 mt-3">
            {["resident", "provider", "owner", "admin", "super", "admin2"].map(
              (x, i) => (
                <button
                  key={x}
                  className="outline"
                  onClick={() =>
                    action(
                      "login",
                      { email: x + "@demo.test", password: "Neighbour@123" },
                      "Logged in",
                      () => go("home"),
                    )
                  }
                >
                  {cat.roles[i] || "Jayanagar admin"}
                </button>
              ),
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
function Areas() {
  const { areas, area, select, user, open, action } = useApp(),
    [q, query] = useState("");
  const matches = areas.filter((a) =>
    (a.name + " " + a.city).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <Dialog title={t("Choose your area")}>
      <input
        autoFocus
        type="search"
        placeholder={t("Search by village, society or town")}
        value={q}
        onChange={(e) => query(e.target.value)}
      />
      {matches.map((a) => (
        <button className="row" key={a.id} onClick={() => select(a.id)}>
          <MapPin size={20} />
          <b className="grow">
            {a.name}, {a.city}
          </b>
          {a.demo && <small>Demo</small>}
          {a.id === area?.id ? <Check size={18} /> : <ChevronRight size={18} />}
        </button>
      ))}
      {!matches.length && <Empty>No matching area.</Empty>}
      {area && (
        <div className="note my-4">
          {area.description}
          {user && user.role !== "Area Admin" && user.area_id !== area.id && (
            <button
              className="link mt-2"
              onClick={() =>
                action("home", { area_id: area.id }, "Home area updated")
              }
            >
              Make {area.name} my home area
            </button>
          )}
        </div>
      )}
      <button
        className="link mt-4"
        onClick={() => open({ type: user ? "request" : "login" })}
      >
        <Plus size={18} />
        {t("Register a new area")}
      </button>
    </Dialog>
  );
}
function EditArea({ edit }) {
  const { area } = useApp();
  const x = edit ? area : {};
  return (
    <Dialog title={edit ? "Update area" : "Register a new area"}>
      <Submit
        path={edit ? "areas/" + x.id + "/edit" : "areas/request"}
        text={edit ? "Save changes" : "Request approval"}
      >
        <Field name="name" label="Area name" maxLength={100} value={x.name} />
        <Field
          name="city"
          label="City or district"
          maxLength={100}
          value={x.city}
        />
        <Field
          name="description"
          label="About the area"
          type="textarea"
          value={x.description}
          maxLength={1200}
        />
        <Location item={x} />
        {!edit && (
          <small>
            New areas are reviewed by the super admin before publication.
          </small>
        )}
      </Submit>
    </Dialog>
  );
}
function Permissions({ x = {} }) {
  return (
    <Dialog title={x.id ? "Edit permissions" : "Create user"}>
      <Submit path={"super/users/" + (x.id || 0)} text="Save user">
        {x.id ? (
          <b>
            {x.name} · {x.email}
          </b>
        ) : (
          <>
            <Field name="name" label="Full name" maxLength={80} />
            <Field name="email" type="email" label="Email" />
            <Password />
          </>
        )}
        <Field
          label="Role"
          name="role"
          options={cat.roles}
          value={x.role || "Area Admin"}
        />
        <AreaOptions value={x.area_id} />
        <Field
          name="active"
          label="Account"
          options={[
            { id: "true", label: "Active" },
            { id: "false", label: "Disabled" },
          ]}
          value={String(x.active ?? true)}
        />
        <small>
          Area administrators must have an assigned area. Changing permissions
          ends existing sessions.
        </small>
      </Submit>
    </Dialog>
  );
}
export const Upload = ({ name = "photo", label = "Photograph" }) => (
  <Field
    type="file"
    optional
    label={label}
    name={name}
    accept="image/jpeg,image/png,image/webp"
  >
    <small>JPEG, PNG or WebP, up to 6 MB.</small>
  </Field>
);
function Edit({ kind: k, item: x = {} }) {
  const { area, manager } = useApp();
  const complaint = k === "complaints",
    rent = k === "rentals",
    service = k === "services",
    facility = k === "facilities",
    contact = k === "emergency";
  const input = (name, label, props = {}) => (
    <Field name={name} label={label} value={x[name]} {...props} />
  );
  const title = x.id
    ? "Edit " + (service ? "profile" : rent ? "rental" : "entry")
    : addText[k];
  return (
    <Dialog title={t(title)}>
      <Submit
        path={"areas/" + area.id + "/" + k + "/" + (x.id || 0)}
        text={complaint ? "Submit complaint" : x.id ? "Save changes" : title}
        done={(r) => {
          if (r.code) go("track", { q: r.code });
          else if ((rent || service || k === "suggestions") && !manager)
            go("mine");
          else go(k);
        }}
      >
        <div className="note">
          {area.name}, {area.city}
          {complaint && " · " + date(Date.now())}
        </div>
        {input(
          "title",
          service
            ? "Provider name"
            : complaint
              ? "Complaint title"
              : facility || contact
                ? "Name"
                : "Title",
          { maxLength: 140 },
        )}
        {input("category", "Category", { options: cat[k] })}
        {complaint &&
          input("priority", "Priority", { options: cat.priorities })}
        {input(
          "description",
          complaint ? "Detailed description" : "Description",
          { type: "textarea", maxLength: 2500 },
        )}
        {rent && (
          <>
            <div className="two">
              {input("rent", "Rent / month (₹)", { type: "number", min: 1 })}
              {input("deposit", "Deposit (₹)", { type: "number", min: 0 })}
            </div>
            <div className="two">
              {input("beds", "Bedrooms", { type: "number", min: 1, max: 50 })}
              {input("furnishing", "Furnishing", {
                options: ["Furnished", "Unfurnished", "Semi-furnished"],
              })}
            </div>
            {input("availability", "Availability", {
              options: ["Available", "Occupied"],
            })}
            {input("owner", "Owner name", { maxLength: 80 })}
          </>
        )}
        {service && (
          <>
            {input("hours", "Working hours", { maxLength: 100 })}
            {input("coverage", "Service area", { maxLength: 150 })}
          </>
        )}
        {(rent || service || facility) &&
          input("address", "Address", { maxLength: 220 })}
        {(rent || service || facility || contact) &&
          input("phone", "Phone number" + (facility ? " (optional)" : ""), {
            type: "tel",
            optional: facility,
            maxLength: 22,
          })}
        {contact && manager && !x.demo && (
          <label className="check">
            <input
              type="checkbox"
              name="verified"
              value="yes"
              defaultChecked={x.verified}
            />
            I verified this number with the relevant authority.
          </label>
        )}
        {k === "suggestions" && (
          <small>
            An administrator reviews suggestions before publication.
          </small>
        )}
        {contact && !manager && (
          <small>
            An area administrator must review your contact before it is shared.
          </small>
        )}
        {!contact && (
          <Upload
            label={x.photo ? "Replace photograph" : "Photograph (optional)"}
          />
        )}
        {rent && (
          <details>
            <summary>Additional photographs</summary>
            <Upload name="extra1" label="Second image" />
            <Upload name="extra2" label="Third image" />
            {!!x.gallery?.length && (
              <label className="check">
                <input type="checkbox" name="clear_gallery" />
                Remove previous extra images
              </label>
            )}
            <small>Uploading new extras replaces existing extra images.</small>
          </details>
        )}
        {(complaint || facility || rent || service) && (
          <Location item={x} auto={complaint} />
        )}
        {complaint && (
          <small>
            The report, photographs and pin are public. Avoid identifying people
            or sharing personal information. Submission time is recorded
            automatically.
          </small>
        )}
        {(rent || service) && (
          <small>
            Signed-in users can see your contact details. Owner and provider
            submissions and edits require approval.
          </small>
        )}
      </Submit>
    </Dialog>
  );
}
export default function Forms() {
  const { modal: m, items } = useApp();
  if (!m) return null;
  if (m.type === "setup")
    return (
      <Dialog title="Set up NammaNagar">
        <Submit path="setup" text="Create super admin" done={() => go("super")}>
          <Field name="name" label="Full name" maxLength={80} />
          <Field name="email" type="email" label="Email" />
          <Field
            name="password"
            type="password"
            label="New password (12 or more characters)"
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
          />
          <Field
            name="setup_token"
            type="password"
            label="Owner setup token from Render"
            autoComplete="off"
          />
        </Submit>
      </Dialog>
    );
  if (["login", "register"].includes(m.type))
    return <Account login={m.type === "login"} />;
  if (m.type === "areas") return <Areas />;
  if (["request", "editArea"].includes(m.type))
    return <EditArea edit={m.type === "editArea"} />;
  if (m.type === "permissions") return <Permissions x={m.item} />;
  if (m.type === "edit") return <Edit {...m} />;
  if (m.type === "detail") {
    const x = items.find((x) => x.kind === m.item.kind && x.id === m.item.id);
    return x ? (
      <Detail x={x} />
    ) : (
      <Dialog title="Entry unavailable">
        This entry is no longer available.
      </Dialog>
    );
  }
}
