import { useState, useEffect } from "react";
import { client } from "../lib/supabase";
import { management, type Provider } from "../services/adminService";
import { message } from "../components/Account";
import type { Item } from "../data/seed";
import { CalendarClock, Download } from "lucide-react";
export const moods = ["Action", "Horror", "Chill", "Mind-Bending"];
export const empty = (kind: string): Item => ({
  kind,
  title: "",
  id: crypto.randomUUID(),
  category: kind === "Cinema" ? "Movie" : "",
  art: kind === "Blogs" ? 6 : kind === "Cinema" ? 3 : 0,
  status: kind === "Blogs" ? "Official" : undefined,
});
function localTime(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19);
}
export function Editor({
  item,
  submit,
  user = false,
}: {
  item: Item;
  submit: (i: Item) => Promise<void>;
  user?: boolean;
}) {
  const [error, set] = useState(""),
    [sending, send] = useState(false),
    [providers, load] = useState<Provider[]>([]),
    [provider, change] = useState(item.provider_id || ""),
    [fetching, wait] = useState(false),
    [info, notify] = useState("");
  const movie = item.kind === "Cinema",
    blog = item.kind === "Blogs";
  useEffect(() => {
    if (!blog && !user)
      management
        .providers()
        .then(load)
        .catch((e) => set(message(e)));
  }, [blog, user]);
  async function lookup(form: HTMLFormElement) {
    const fields = new FormData(form),
      id = String(fields.get("tmdb_id"));
    if (!/^[1-9]\d{0,8}$/.test(id))
      return notify("Enter a valid TMDB ID first.");
    wait(true);
    notify("");
    try {
      const { data, error } = await client().functions.invoke("tmdb", {
        body: { id, type: fields.get("category") === "Movie" ? "movie" : "tv" },
      });
      if (error || !data)
        return notify(
          "TMDB lookup is unavailable. Enter metadata manually or configure the tmdb function.",
        );
      if (data.error) return notify(data.error);
      for (const k of [
        "title",
        "year",
        "cover",
        "overview",
        "backdrop",
        "rating",
      ]) {
        const input = form.elements.namedItem(k) as HTMLInputElement;
        input.value = data[k] ?? "";
      }
      notify("Metadata imported. Review the fields before saving.");
    } catch {
      notify("Unable to fetch details. Manual editing is still available.");
    } finally {
      wait(false);
    }
  }
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(
          Array.from(new FormData(e.currentTarget), ([k, v]) => [
            k,
            String(v).trim(),
          ]),
        );
        if (!f.title || !f.category || (blog && !f.body))
          return set("Fill in all required fields.");
        if ([f.cover, f.backdrop].some((x) => x && !x.startsWith("https://")))
          return set("Image URLs must use HTTPS.");
        let url = f.url;
        if (!blog && !provider) {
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
        }
        if (
          provider &&
          (!providers.some((p) => p.id === provider) ||
            !f.external_id ||
            [".", ".."].includes(f.external_id))
        )
          return set("Select a provider and enter a valid content ID.");
        send(true);
        set("");
        try {
          await submit({
            ...item,
            title: f.title,
            category: f.category,
            cover: f.cover,
            body: f.body,
            mood: f.mood,
            url,
            publish_at: f.publish_at
              ? new Date(f.publish_at).toISOString()
              : null,
            provider_id: provider || null,
            external_id: provider ? f.external_id : null,
            overview: f.overview,
            backdrop: f.backdrop,
            year: Number(f.year) || null,
            rating: f.rating ? Number(f.rating) : null,
            tmdb_id: Number(f.tmdb_id) || null,
          });
        } finally {
          send(false);
        }
      }}
    >
      {movie && (
        <>
          <div className="grid grid-cols-2 gap-3">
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
                {moods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="panel stack">
            <label>
              TMDB ID (optional)
              <input
                type="number"
                min={1}
                max={999999999}
                name="tmdb_id"
                defaultValue={item.tmdb_id ?? ""}
              />
            </label>
            <button
              type="button"
              disabled={fetching}
              onClick={(e) => lookup(e.currentTarget.form!)}
            >
              <Download />
              {fetching ? "Fetching…" : "Fetch metadata"}
            </button>
            {info && <p role="status">{info}</p>}
            <p className="text-xs">
              This product uses the TMDB API but is not endorsed or certified by
              TMDB.
            </p>
          </div>
        </>
      )}
      <label>
        Title
        <input
          name="title"
          required
          maxLength={100}
          defaultValue={item.title}
        />
      </label>
      {!movie && (
        <label>
          Category
          <input
            name="category"
            required
            maxLength={50}
            defaultValue={item.category}
          />
        </label>
      )}
      <label>
        Cover image URL (optional)
        <input type="url" name="cover" defaultValue={item.cover} />
      </label>
      {movie && (
        <>
          <label>
            Backdrop URL
            <input
              type="url"
              name="backdrop"
              defaultValue={item.backdrop || ""}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Year
              <input
                type="number"
                name="year"
                min={1800}
                max={3000}
                defaultValue={item.year ?? ""}
              />
            </label>
            <label>
              Rating / 10
              <input
                type="number"
                name="rating"
                min={0}
                max={10}
                step="0.01"
                defaultValue={item.rating ?? ""}
              />
            </label>
          </div>
          <label>
            Overview
            <textarea
              name="overview"
              maxLength={8000}
              defaultValue={item.overview || ""}
            />
          </label>
        </>
      )}
      {blog ? (
        <label>
          Content
          <textarea
            name="body"
            required
            rows={6}
            maxLength={30000}
            defaultValue={item.body}
          />
        </label>
      ) : (
        <>
          <label>
            Embed provider
            <select value={provider} onChange={(e) => change(e.target.value)}>
              <option value="">Manual URL or iframe</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {provider ? (
            <label>
              Provider content ID
              <input
                required
                name="external_id"
                maxLength={150}
                pattern="[A-Za-z0-9_.:\-]+"
                defaultValue={item.external_id || ""}
              />
            </label>
          ) : (
            <label>
              HTTPS embed URL or iframe{" "}
              {!movie && "• Built-ins: snake, reaction, ttt"}
              <textarea required name="url" defaultValue={item.url} />
            </label>
          )}
        </>
      )}
      {!user && (
        <label>
          <span className="row">
            <CalendarClock />
            Publish at · local time
          </span>
          <input
            name="publish_at"
            type="datetime-local"
            step="1"
            defaultValue={localTime(item.publish_at)}
          />
          <p className="text-xs">Leave blank to publish immediately.</p>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        disabled={sending || fetching}
        aria-busy={sending}
        className="primary"
      >
        {sending ? "Saving…" : user ? "Submit for approval" : "Save content"}
      </button>
    </form>
  );
}
