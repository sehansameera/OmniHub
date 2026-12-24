import { Count, Pill } from "../components/Cinematic";
import { useState } from "react";
import {
  dataService,
  flip,
  type DB,
  type Settings,
} from "../services/dataService";
import { client } from "../lib/supabase";
import type { Item } from "../data/seed";
export const moods = ["Action", "Horror", "Chill", "Mind-Bending"];
export const empty = (kind: string): Item => ({
  kind,
  title: "",
  id: crypto.randomUUID(),
  category: kind === "Cinema" ? "Movie" : "",
  art: kind === "Blogs" ? 6 : kind === "Cinema" ? 3 : 0,
  status: kind === "Blogs" ? "Official" : undefined,
});
export function Editor({
  item,
  submit,
  user = false,
}: {
  item: Item;
  submit: (x: Item) => Promise<void>;
  user?: boolean;
}) {
  const [error, set] = useState(""),
    [sending, send] = useState(false);
  const movie = item.kind === "Cinema",
    blog = item.kind === "Blogs";
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = Object.fromEntries(
          Array.from(new FormData(e.currentTarget), ([k, v]) => [
            k,
            String(v).trim(),
          ]),
        );
        if (Object.entries(fields).some(([k, v]) => k !== "cover" && !v))
          return set("Fill out all required fields.");
        if (fields.cover && !/^https:\/\//i.test(fields.cover))
          return set("Use an HTTPS cover URL.");
        if (!blog) {
          let url = fields.url;
          if (url.startsWith("<"))
            url =
              new DOMParser()
                .parseFromString(url, "text/html")
                .querySelector("iframe")
                ?.getAttribute("src") || "";
          if (movie || !["snake", "reaction", "ttt"].includes(url)) {
            try {
              if (new URL(url).protocol !== "https:") throw Error();
            } catch {
              return set("Enter an HTTPS embed URL or iframe.");
            }
          }
          fields.url = url;
        }
        send(true);
        try {
          await submit({ ...item, ...fields });
        } finally {
          send(false);
        }
      }}
    >
      <label>
        Title
        <input
          required
          name="title"
          maxLength={100}
          defaultValue={item.title}
        />
      </label>
      {movie ? (
        <>
          <label>
            Category
            <select name="category" defaultValue={item.category}>
              <option>Movie</option>
              <option>TV Series</option>
            </select>
          </label>
          <label>
            Mood
            <select name="mood" defaultValue={item.mood}>
              {moods.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <label>
          Category
          <input
            required
            maxLength={50}
            name="category"
            defaultValue={item.category}
          />
        </label>
      )}
      <label>
        Cover image URL (optional)
        <input type="url" name="cover" defaultValue={item.cover} />
      </label>
      {blog ? (
        <label>
          Content
          <textarea
            rows={6}
            required
            maxLength={30000}
            name="body"
            defaultValue={item.body}
          />
        </label>
      ) : (
        <label>
          HTTPS embed URL or iframe{" "}
          {movie ? "" : "• Built-ins: snake, reaction, ttt"}
          <textarea required name="url" defaultValue={item.url} />
        </label>
      )}
      {error}
      <button disabled={sending} aria-busy={sending} className="primary">
        {sending ? "Saving…" : user ? "Submit for approval" : "Save & publish"}
      </button>
    </form>
  );
}
export function Admin({
  db,
  run,
  edit,
}: {
  db: DB;
  run: (operation: () => Promise<unknown>) => Promise<boolean>;
  edit: (i: Item) => void;
}) {
  const [tab, select] = useState("Arcade");
  const save = (patch: Partial<Settings>) =>
    run(() => dataService.settingsUpdate(patch));
  const tabs = [
    "Arcade",
    "Cinema",
    "Blogs",
    "Community",
    "Pending",
    "Rejected",
  ];
  const list = (t: string) =>
    db.items.filter((i) =>
      t === "Blogs" ? i.status === "Official" : i.kind === t || i.status === t,
    );
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + i - 6);
    return {
      name: date.toLocaleDateString("en", {
        weekday: "short",
        timeZone: "UTC",
      }),
      n: db.activity[date.toISOString().slice(0, 10)] || 0,
    };
  });
  return (
    <div className="stack">
      <div className="row">
        <h2>Admin dashboard</h2>
        <button
          onClick={() =>
            run(async () => {
              const { error } = await client().auth.signOut({ scope: "local" });
              if (error) throw error;
            })
          }
        >
          Sign out
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tabs
          .filter((t) => t !== "Community")
          .slice(0, 4)
          .map((t) => (
            <div className="panel stat" key={t}>
              {t === "Blogs" ? "Official posts" : t}
              <Count value={list(t).length} />
            </div>
          ))}
      </div>
      <section className="panel">
        Content opens • Last 7 days
        <div className="flex items-end gap-2">
          {days.map((d) => (
            <div className="flex-1 text-center text-xs" key={d.name}>
              {d.n}
              <div
                className="bar"
                style={{
                  height: 4 + (d.n * 80) / Math.max(1, ...days.map((d) => d.n)),
                }}
              />
              {d.name}
            </div>
          ))}
        </div>
      </section>
      <div className="panel stack">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            save({
              banner: String(new FormData(e.currentTarget).get("banner")),
            });
          }}
        >
          <label>
            Announcement • Clear to hide
            <input
              key={db.banner}
              name="banner"
              maxLength={180}
              defaultValue={db.banner}
            />
          </label>
          <button>Save announcement</button>
        </form>
        <div className="row">
          {["Arcade", "Cinema", "Community"].map((t) => (
            <button
              className="switch"
              aria-pressed={!db.disabled.includes(t)}
              key={t}
              onClick={() => save({ disabled: flip(db.disabled, t) })}
            >
              {t} {db.disabled.includes(t) ? "off" : "on"}
            </button>
          ))}
          <button
            className="switch maintenance-toggle"
            aria-pressed={db.maintenance}
            onClick={() => save({ maintenance: !db.maintenance })}
          >
            Maintenance {db.maintenance ? "on" : "off"}
          </button>
        </div>
      </div>
      <div className="row">
        {tabs.map((t) => (
          <button
            key={t}
            className="tab"
            aria-pressed={t === tab}
            onClick={() => select(t)}
          >
            <Pill group="admin-tabs" active={t === tab} />
            {t}
            {t === "Pending" && <b className="status">{list(t).length}</b>}
          </button>
        ))}
        {tabs.indexOf(tab) < 3 && (
          <button onClick={() => edit(empty(tab))}>+ Add {tab}</button>
        )}
      </div>
      <div className="stack tab-content" key={tab}>
        {!list(tab).length && <p>Nothing here yet.</p>}
        {list(tab).map((i) => (
          <div className="panel stack" key={i.id}>
            <strong>
              {i.title} · {i.category}{" "}
              {i.status && <b className="status">{i.status}</b>}
            </strong>
            {i.body && (
              <details>
                <summary>Read post</summary>
                <p className="whitespace-pre-wrap">{i.body}</p>
                {i.cover}
              </details>
            )}
            <div className="row">
              {tabs.indexOf(tab) < 4 ? (
                <button onClick={() => edit(i)}>Edit</button>
              ) : (
                ["Community", "Rejected"]
                  .filter((s) => i.status !== s)
                  .map((status) => (
                    <button
                      key={status}
                      onClick={() => run(() => dataService.moderate(i, status))}
                    >
                      {status === "Community" ? "Approve" : "Reject"}
                    </button>
                  ))
              )}
              <button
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
      </div>
    </div>
  );
}
