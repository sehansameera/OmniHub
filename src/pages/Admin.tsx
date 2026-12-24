import { useState } from "react";
import {
  ChartColumn,
  Clapperboard,
  Gamepad2,
  Newspaper,
  Users,
  Inbox,
  Archive,
  Link2,
  Settings2,
  History,
  MessagesSquare,
  LogOut,
  ShieldCheck,
  ArrowUpRight,
  Clock3,
} from "lucide-react";
import { Count, Pill } from "../components/Cinematic";
import { client } from "../lib/supabase";
import {
  management as api,
  type Run,
  type Metric,
} from "../services/adminService";
import { dataService, type DB } from "../services/dataService";
import type { Item } from "../data/seed";
import { Settings, Health, Log, Resource, type PanelProps } from "./Management";
import { empty } from "./Editor";
import "./admin.css";
const sections = [
  ["Overview", ChartColumn],
  ["Cinema", Clapperboard],
  ["Arcade", Gamepad2],
  ["Blogs", Newspaper],
  ["Community", MessagesSquare],
  ["Pending", Inbox],
  ["Rejected", Archive],
  ["Reports", Link2],
  ["Members", Users],
  ["Audit log", History],
  ["Settings", Settings2],
] as const;
const list = (db: DB, t: string) =>
  db.items.filter((i) =>
    t === "Blogs" ? i.status === "Official" : i.kind === t || i.status === t,
  );
function Charts({ db, metrics }: { db: DB; metrics: Metric[] }) {
  const totals = new Map<string, number>();
  for (const m of metrics)
    totals.set(m.item_id, (totals.get(m.item_id) || 0) + Number(m.opens));
  const top = db.items
    .filter((i) => totals.has(i.id))
    .sort((a, b) => totals.get(b.id)! - totals.get(a.id)!)
    .slice(0, 5);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.now() - (6 - i) * 86400000),
      day = date.toISOString().slice(0, 10);
    return {
      day,
      name: date.toLocaleDateString("en", {
        weekday: "short",
        timeZone: "UTC",
      }),
      n: Number(db.activity[day] || 0),
    };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <div className="insights">
      <section className="panel stack">
        <div className="row justify-between">
          <h3>Daily opens</h3>
          <b className="status">7 days · UTC</b>
        </div>
        <Count value={days.reduce((sum, d) => sum + d.n, 0)} />
        <div className="daily">
          {days.map((d) => (
            <div key={d.day} title={d.day}>
              <strong>
                {d.n.toLocaleString("en", { notation: "compact" })}
              </strong>
              <div className="bar" style={{ height: 4 + (112 * d.n) / max }} />
              {d.name}
            </div>
          ))}
        </div>
        <div className="row">
          {["Cinema", "Arcade", "Blogs"].map((k) => (
            <span key={k}>
              {k === "Blogs" ? "Official" : k} ·{" "}
              {list(db, k).reduce((sum, i) => sum + (totals.get(i.id) || 0), 0)}
            </span>
          ))}
        </div>
      </section>
      <section className="panel stack">
        <h3>Most opened</h3>
        <p>Last seven days · All media</p>
        {!top.length && <p>Individual titles appear after their first open.</p>}
        {top.map((i, index) => (
          <div className="rank" key={i.id}>
            <b>0{index + 1}</b>
            <div>
              {i.title}
              <p>{i.kind}</p>
            </div>
            <strong>{totals.get(i.id)}</strong>
          </div>
        ))}
      </section>
    </div>
  );
}
function Overview({ db, select }: { db: DB; select: (s: string) => void }) {
  const releases = db.items
    .filter((i) => i.publish_at && Date.parse(i.publish_at) > Date.now())
    .sort((a, b) => Date.parse(a.publish_at!) - Date.parse(b.publish_at!));
  return (
    <>
      <div className="stats">
        {sections.slice(1, 4).map(([t, Icon]) => (
          <button className="panel stat" key={t} onClick={() => select(t)}>
            <div className="row">
              <Icon />
              {t === "Blogs" ? "Official articles" : t}
            </div>
            <Count value={list(db, t).length} />
          </button>
        ))}
        <button
          className="panel stat pending-stat"
          onClick={() => select("Pending")}
        >
          <div className="row">
            <Inbox />
            Awaiting review
          </div>
          <Count value={list(db, "Pending").length} />
        </button>
      </div>
      <Resource request={() => api.metrics()}>
        {(metrics) => <Charts db={db} metrics={metrics} />}
      </Resource>
      <section className="panel stack">
        <h3>
          <Clock3 />
          Upcoming releases
        </h3>
        {!releases.length && <p>No scheduled releases.</p>}
        {releases.slice(0, 6).map((i) => (
          <button
            className="row justify-between"
            key={i.id}
            onClick={() =>
              select(i.status === "Community" ? "Community" : i.kind)
            }
          >
            {i.title}
            <time>{new Date(i.publish_at!).toLocaleString()}</time>
            <ArrowUpRight />
          </button>
        ))}
      </section>
    </>
  );
}
function Review({ item, run }: { item: Item; run: Run }) {
  const [draft, set] = useState(item);
  function field(k: "title" | "body" | "category" | "cover" | "reason") {
    return {
      value: draft[k] || "",
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => set({ ...draft, [k]: e.target.value }),
    };
  }
  const valid = !!(
    draft.title.trim() &&
    draft.category.trim() &&
    draft.body?.trim() &&
    (!draft.cover || /^https:\/\/\S+$/.test(draft.cover))
  );
  return (
    <div className="stack">
      <div className="insights">
        <div className="stack">
          <label>
            Title
            <input maxLength={100} {...field("title")} />
          </label>
          <label>
            Category
            <input maxLength={50} {...field("category")} />
          </label>
          <label>
            Cover URL
            <input maxLength={2048} type="url" {...field("cover")} />
          </label>
          <label>
            Article
            <textarea
              aria-label="Article"
              rows={6}
              maxLength={30000}
              {...field("body")}
            />
          </label>
        </div>
        <article className="preview panel stack">
          <b className="status">Live preview</b>
          {draft.cover && /^https:\/\/\S+$/.test(draft.cover) && (
            <img
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              src={draft.cover}
            />
          )}
          <h3>{draft.title}</h3>
          <p>{draft.category}</p>
          <div className="whitespace-pre-wrap">{draft.body}</div>
        </article>
      </div>
      <label>
        Rejection reason (optional, admin only)
        <input maxLength={500} {...field("reason")} />
      </label>
      {!valid && (
        <p role="alert">
          Enter a title, category, article and a valid HTTPS cover URL if
          supplied.
        </p>
      )}
      <div className="row">
        <button
          disabled={!valid}
          className="primary"
          onClick={() => run(() => api.review(draft, true))}
        >
          Approve
        </button>
        <button
          disabled={!valid}
          onClick={() => run(() => api.review(draft, false))}
        >
          Reject
        </button>
      </div>
    </div>
  );
}
function Catalog({ tab, db, edit, run }: PanelProps & { tab: string }) {
  const [query, set] = useState(""),
    [limit, more] = useState(12);
  const items = list(db, tab).filter((i) =>
    (i.title + " " + i.category + " " + (i.author_id || ""))
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const queue = tab === "Pending" || tab === "Rejected";
  return (
    <>
      <div className="row">
        <input
          className="flex-1"
          placeholder="Find a title or category"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        {["Arcade", "Blogs", "Cinema"].includes(tab) && (
          <button className="primary" onClick={() => edit(empty(tab))}>
            + Add{" "}
            {tab === "Cinema" ? "movie" : tab === "Arcade" ? "game" : "article"}
          </button>
        )}
      </div>
      {!items.length && <p>Nothing here yet.</p>}
      {items.slice(0, limit).map((i) => (
        <div key={i.id} className="panel stack">
          <div className="row justify-between">
            <div>
              <h3>{i.title}</h3>
              <p>
                {i.category} {queue && i.author_id}
              </p>
            </div>
            {i.publish_at && Date.parse(i.publish_at) > Date.now() ? (
              <b className="status">
                Scheduled · {new Date(i.publish_at).toLocaleString()}
              </b>
            ) : (
              <b className={"status " + (queue ? "" : "Working")}>
                {i.status || "Published"}
              </b>
            )}
          </div>
          {queue ? (
            <Review item={i} run={run} />
          ) : (
            i.body && (
              <details>
                <summary>Read post</summary>
                <p className="whitespace-pre-wrap">{i.body}</p>
              </details>
            )
          )}
          <div className="row">
            {!queue && <button onClick={() => edit(i)}>Edit</button>}
            <button
              className="danger"
              onClick={() => {
                if (confirm("Delete " + i.title + "?"))
                  run(() => dataService.remove(i));
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
      {limit < items.length && (
        <button onClick={() => more(limit + 12)}>Load more</button>
      )}
    </>
  );
}
export function Admin(props: PanelProps) {
  const [tab, select] = useState("Overview");
  const { db, run } = props;
  return (
    <div className="console">
      <aside className="panel">
        <h3>
          <ShieldCheck />
          Admin
        </h3>
        <div className="sections">
          {sections.map(([name, Icon]) => (
            <button
              key={name}
              className="tab"
              aria-pressed={tab === name}
              onClick={() => select(name)}
            >
              <Pill group="admin-tabs" active={tab === name} />
              <Icon />
              {name}
              {name === "Pending" && (
                <b className="status">{list(db, name).length}</b>
              )}
            </button>
          ))}
        </div>
      </aside>
      <div className="stack workspace">
        <div className="row justify-between">
          <h2>{tab}</h2>
          <button
            onClick={() =>
              run(async () => {
                const { error } = await client().auth.signOut({
                  scope: "local",
                });
                if (error) throw error;
              })
            }
          >
            <LogOut />
            Sign out
          </button>
        </div>
        {db.maintenance && (
          <p className="status">
            Maintenance is active · Administrators can preview the site
          </p>
        )}
        <div className="stack tab-content" key={tab}>
          {tab === "Overview" ? (
            <Overview db={db} select={select} />
          ) : tab === "Reports" ? (
            <Health {...props} />
          ) : tab === "Settings" ? (
            <Settings {...props} />
          ) : tab === "Members" || tab === "Audit log" ? (
            <Log {...props} members={tab === "Members"} />
          ) : (
            <Catalog {...props} tab={tab} />
          )}
        </div>
      </div>
    </div>
  );
}
