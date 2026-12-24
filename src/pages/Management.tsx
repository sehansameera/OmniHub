import { useEffect, useState, type ReactNode } from "react";
import { Download, ExternalLink, Check, PenLine } from "lucide-react";
import type { Item } from "../data/seed";
import { dataService, flip, type DB } from "../services/dataService";
import {
  management as api,
  type Run,
  type Provider,
} from "../services/adminService";
import { message } from "../components/Account";
export type PanelProps = { db: DB; run: Run; edit: (i: Item) => void };

export function Resource<T>({
  request,
  children,
}: {
  request: () => Promise<T>;
  children: (v: T) => ReactNode;
}) {
  const [result, set] = useState<T>(),
    [error, fail] = useState(""),
    [retry, reload] = useState(0);
  useEffect(() => {
    let live = true;
    fail("");
    request()
      .then((x) => {
        if (live) set(x);
      })
      .catch((e) => {
        if (live) fail(message(e));
      });
    return () => {
      live = false;
    };
  }, [request, retry]);
  if (error)
    return (
      <button role="alert" onClick={() => reload(retry + 1)}>
        {error} · Retry
      </button>
    );
  return result === undefined ? <p>Loading…</p> : <>{children(result)}</>;
}
function Export({ name, value }: { name: string; value: unknown }) {
  return (
    <button
      onClick={() => {
        const a = document.createElement("a"),
          url = URL.createObjectURL(
            new Blob([JSON.stringify(value, null, 2)], {
              type: "application/json",
            }),
          );
        a.href = url;
        a.download =
          "omnihub-" +
          name +
          "-" +
          new Date().toISOString().slice(0, 10) +
          ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}
    >
      <Download />
      {name}
    </button>
  );
}
function ProviderForm({ p, run }: { p?: Provider; run: Run }) {
  return (
    <form
      className="provider"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          f = new FormData(form);
        if (p && !confirm("Apply this provider to all linked titles?")) return;
        const ok = await run(() =>
          api.provider({
            id: p?.id || crypto.randomUUID(),
            name: String(f.get("provider")).trim(),
            template: String(f.get("template")).trim(),
          }),
        );
        if (ok && !p) form.reset();
      }}
    >
      <label>
        Provider name
        <input required maxLength={60} name="provider" defaultValue={p?.name} />
      </label>
      <label>
        HTTPS template
        <input
          required
          name="template"
          maxLength={1800}
          placeholder="https://provider.com/embed/{id}"
          defaultValue={p?.template}
        />
      </label>
      <div className="row">
        <button>{p ? "Update" : "Add provider"}</button>
        {p && (
          <button
            type="button"
            onClick={() => {
              if (confirm("Remove this unused provider?"))
                run(() => api.removeProvider(p.id));
            }}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}
export function Settings({ db, run }: PanelProps) {
  const { banner, banner_link, banner_enabled, maintenance, disabled } = db;
  const [saved, set] = useState(false);
  return (
    <div className="stack">
      <section className="panel stack">
        <h3>Site controls</h3>
        <div className="row">
          {["Arcade", "Cinema", "Community"].map((t) => (
            <button
              className="switch"
              key={t}
              aria-pressed={!disabled.includes(t)}
              onClick={() =>
                run(() =>
                  dataService.settingsUpdate({ disabled: flip(disabled, t) }),
                )
              }
            >
              {t} {disabled.includes(t) ? "off" : "on"}
            </button>
          ))}
          <button
            className="switch maintenance-toggle"
            aria-pressed={maintenance}
            onClick={() =>
              run(() =>
                dataService.settingsUpdate({ maintenance: !maintenance }),
              )
            }
          >
            Maintenance {maintenance ? "on" : "off"}
          </button>
        </div>
        <p>During maintenance, administrators can still inspect the site.</p>
      </section>
      <form
        className="panel stack"
        key={JSON.stringify([banner, banner_link, banner_enabled])}
        onChange={() => set(false)}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          set(
            await run(() =>
              dataService.settingsUpdate({
                banner: String(f.get("banner")).trim(),
                banner_link: String(f.get("link")).trim() || null,
                banner_enabled: f.has("enabled"),
              }),
            ),
          );
        }}
      >
        <h3>Announcement</h3>
        <label className="inline-check">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={banner_enabled}
          />
          Show banner
        </label>
        <label>
          Message
          <input name="banner" maxLength={180} defaultValue={banner} />
        </label>
        <label>
          Link (optional)
          <input
            type="url"
            pattern="https://.+"
            name="link"
            defaultValue={banner_link || ""}
          />
        </label>
        <button className="primary">
          {saved ? "Saved" : "Save announcement"}
        </button>
      </form>
      <Resource request={() => api.providers()}>
        {(providers) => (
          <>
            <section className="panel stack">
              <h3>Embed providers</h3>
              <p>
                Use one {"{id}"} after the host. Updating a template changes
                every linked embed. Manual links stay unchanged.
              </p>
              {providers.map((p) => (
                <ProviderForm
                  key={p.id + p.template + p.name}
                  run={run}
                  p={p}
                />
              ))}
              <ProviderForm run={run} />
            </section>
            <section className="panel stack">
              <h3>JSON backups</h3>
              <div className="row">
                {["Cinema", "Arcade", "Blogs"].map((kind, j) => (
                  <Export
                    key={kind}
                    name={["Movies", "Games", "Articles"][j]}
                    value={db.items.filter(
                      (i) =>
                        i.kind === kind &&
                        !["Pending", "Rejected"].includes(i.status || ""),
                    )}
                  />
                ))}
                <Export
                  name="Settings"
                  value={{
                    banner,
                    banner_link,
                    banner_enabled,
                    maintenance,
                    disabled,
                    providers,
                  }}
                />
              </div>
            </section>
          </>
        )}
      </Resource>
    </div>
  );
}
export function Health({ db, edit, run }: PanelProps) {
  const [status, set] = useState("All");
  return (
    <Resource request={() => api.reports()}>
      {(reports) => {
        const byItem = new Map<string, typeof reports>();
        for (const report of reports) {
          const id = report.game_id || report.movie_id!;
          if (!byItem.has(id)) byItem.set(id, []);
          byItem.get(id)!.push(report);
        }
        const items = db.items
          .filter((i) => i.url?.startsWith("https://"))
          .map((i) => {
            const history = byItem.get(i.id) || [],
              n = history.filter((r) => r.status === "Reported").length;
            return {
              i,
              n,
              state: n ? "Reported" : history[0]?.status || "Working",
            };
          })
          .filter((x) => status === "All" || status === x.state)
          .sort((a, b) => b.n - a.n);
        return (
          <>
            <div className="row">
              {["All", "Reported", "Working", "Fixed"].map((s) => (
                <button
                  key={s}
                  aria-pressed={s === status}
                  className={s === status ? "primary" : ""}
                  onClick={() => set(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <p>
              Working means no unresolved reports. Playback is not automatically
              tested.
            </p>
            {!items.length && <p>No matching links.</p>}
            {items.map(({ i, n, state }) => (
              <div key={i.id} className="panel stack">
                <div className="row">
                  <b className={"status " + state}>
                    {state} {n || ""}
                  </b>
                  <strong>{i.title}</strong>
                </div>
                <a
                  className="row"
                  target="_blank"
                  rel="noreferrer"
                  href={i.url}
                >
                  <ExternalLink />
                  {i.url}
                </a>
                <div className="row">
                  <button onClick={() => edit(i)}>
                    <PenLine />
                    Edit link
                  </button>
                  {n > 0 && (
                    <>
                      <button
                        onClick={() => run(() => api.resolve(i, "Fixed"))}
                      >
                        <Check />
                        Mark fixed
                      </button>
                      <button
                        onClick={() => run(() => api.resolve(i, "Working"))}
                      >
                        Dismiss
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </>
        );
      }}
    </Resource>
  );
}
export function Log({ members, run, db }: PanelProps & { members: boolean }) {
  const [page, set] = useState(0),
    [term, search] = useState("");
  const pager = (count: number) => (
    <div className="row">
      <button disabled={!page} onClick={() => set(page - 1)}>
        Previous
      </button>
      Page {page + 1}
      <button disabled={count < 50} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  );
  if (members)
    return (
      <Resource key={page} request={() => api.members(page * 50)}>
        {(users) => (
          <>
            <p>
              Suspension blocks new posts, likes, reports and scores. Personal
              watchlists and viewing history stay private.
            </p>
            {users.map((u) => (
              <div key={u.user_id} className="panel stack">
                <div className="row">
                  <b className={"status " + (!u.suspended ? "Working" : "")}>
                    {u.suspended ? "Suspended" : "Active"}
                  </b>
                  <code>{u.user_id}</code>
                </div>
                <p>
                  {u.submissions} in moderation · {u.scores} scores ·{" "}
                  {u.reports} reports
                </p>
                {db.items
                  .filter((i) => i.author_id === u.user_id)
                  .map((i) => (
                    <details key={i.id}>
                      <summary>
                        {i.title} · {i.status}
                      </summary>
                      {i.body}
                    </details>
                  ))}
                <button
                  onClick={() => {
                    if (
                      u.suspended ||
                      confirm("Suspend contributions from this account?")
                    )
                      run(() => api.suspend(u.user_id, u.suspended));
                  }}
                >
                  {u.suspended ? "Restore access" : "Suspend contributions"}
                </button>
              </div>
            ))}
            {pager(users.length)}
          </>
        )}
      </Resource>
    );
  return (
    <>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          set(0);
          search(String(new FormData(e.currentTarget).get("q")));
        }}
      >
        <input
          className="flex-1"
          name="q"
          placeholder="Action, table, title or UUID"
        />
        <button>Search audit log</button>
      </form>
      <Resource
        key={term + ":" + page}
        request={() => api.audit(page * 50, term)}
      >
        {(rows) => (
          <>
            {!rows.length && <p>No matching events.</p>}
            {rows.map((r) => (
              <div className="panel" key={r.id}>
                <div className="row">
                  <b className="status">{r.action}</b>
                  <strong>
                    {r.entity} · {r.label || r.target}
                  </strong>
                </div>
                <p>
                  {new Date(r.occurred_at).toLocaleString()} · Admin {r.actor}
                </p>
                <p>Record {r.target}</p>
              </div>
            ))}
            {pager(rows.length)}
          </>
        )}
      </Resource>
    </>
  );
}
