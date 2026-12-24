import { client } from "../lib/supabase";
import type { Item } from "../data/seed";
export type Settings = {
  banner: string;
  banner_enabled: boolean;
  banner_link: string | null;
  maintenance: boolean;
  disabled: string[];
};
export type DB = Settings & {
  released?: string | null;
  admin: boolean;
  items: Item[];
  saved: string[];
  history: string[];
  liked: string[];
  activity: Record<string, number>;
  scores: Record<string, number[]>;
};
export const initial: DB = {
  admin: false,
  items: [],
  banner: "",
  banner_enabled: true,
  banner_link: null,
  disabled: [],
  maintenance: false,
  saved: [],
  history: [],
  liked: [],
  activity: {},
  scores: {},
};
export function flip(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
}
type Table = "games" | "movies" | "blogs" | "pending_blogs";
function table(i: Item): Table {
  if (i.kind === "Arcade") return "games";
  if (i.kind === "Cinema") return "movies";
  return ["Pending", "Rejected"].includes(i.status || "")
    ? "pending_blogs"
    : "blogs";
}
async function rows(t: Table, kind: string) {
  const result: Item[] = [];
  for (let from = 0; ; from += 100) {
    const { data } = await client()
      .from(t)
      .select("*")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + 99)
      .throwOnError();
    for (const r of data)
      result.push({
        ...r,
        kind,
        art: r.art ?? 6,
        cover: r.cover || undefined,
      } as Item);
    if (data.length < 100) return result;
  }
}
async function ids(t: "watch_history" | "watchlist" | "blog_likes") {
  const key = t === "blog_likes" ? "blog_id" : "movie_id",
    out: string[] = [];
  for (let from = 0; ; from += 500) {
    const q = client().from(t).select(key);
    if (t === "watch_history") q.order("watched_at", { ascending: false });
    const { data } = await q
      .order(key)
      .range(from, from + 499)
      .throwOnError();
    out.push(...data.map((x) => String((x as Record<string, unknown>)[key])));
    if (data.length < 500) return out;
  }
}
async function settings() {
  const { data } = await client().rpc("site_snapshot").throwOnError();
  return data as Settings & { released: string | null };
}
async function scores() {
  const { data } = await client().rpc("top_scores").throwOnError();
  return Object.fromEntries(
    data.map((x: { game_id: string; points: number[] }) => [
      x.game_id,
      x.points,
    ]),
  ) as DB["scores"];
}
export const dataService = {
  settings,
  scores,
  async load(signedIn: boolean): Promise<DB> {
    const s = client();
    const admin =
      signedIn && (await s.rpc("is_admin").throwOnError()).data === true;
    const [
      config,
      games,
      movies,
      blogs,
      pending,
      saved,
      history,
      liked,
      ranking,
      stats,
    ] = await Promise.all([
      settings(),
      rows("games", "Arcade"),
      rows("movies", "Cinema"),
      rows("blogs", "Blogs"),
      admin ? rows("pending_blogs", "Blogs") : [],
      signedIn ? ids("watchlist") : [],
      signedIn ? ids("watch_history") : [],
      signedIn ? ids("blog_likes") : [],
      scores(),
      admin
        ? s
            .from("daily_activity")
            .select("*")
            .order("day", { ascending: false })
            .limit(7)
            .throwOnError()
        : null,
    ]);
    return {
      ...config,
      admin,
      items: [...games, ...movies, ...blogs, ...pending],
      saved,
      history,
      liked,
      scores: ranking,
      activity: Object.fromEntries(
        (stats?.data || []).map((x) => [x.day, x.opens]),
      ),
    };
  },
  async settingsUpdate(p: Partial<Settings>) {
    await client()
      .from("site_settings")
      .update(p)
      .eq("id", 1)
      .select("id")
      .single()
      .throwOnError();
  },
  async publish(i: Item) {
    const t = table(i);
    const fields = {
      title: i.title,
      category: i.category,
      cover: i.cover || null,
    };
    if (t === "pending_blogs") {
      await client()
        .from(t)
        .insert({ ...fields, body: i.body })
        .throwOnError();
      return;
    }
    const embed = {
      provider_id: i.provider_id || null,
      external_id: i.external_id || null,
      ...(!i.provider_id ? { url: i.url } : {}),
    };
    const extra =
      t === "blogs"
        ? { body: i.body, status: i.status }
        : t === "games"
          ? embed
          : {
              ...embed,
              mood: i.mood,
              overview: i.overview || null,
              year: i.year || null,
              rating: i.rating ?? null,
              backdrop: i.backdrop || null,
              tmdb_id: i.tmdb_id || null,
            };
    await client()
      .from(t)
      .upsert({
        ...fields,
        ...extra,
        publish_at: i.publish_at || null,
        id: i.id,
        art: i.art,
      })
      .select("id")
      .single()
      .throwOnError();
  },
  async remove(i: Item) {
    await client()
      .from(table(i))
      .delete()
      .eq("id", i.id)
      .select("id")
      .single()
      .throwOnError();
  },
  async toggle(t: "watchlist" | "blog_likes", id: string, remove: boolean) {
    const key = t === "watchlist" ? "movie_id" : "blog_id",
      q = client().from(t);
    if (remove) await q.delete().eq(key, id).throwOnError();
    else
      await q
        .insert(t === "watchlist" ? { movie_id: id } : { blog_id: id })
        .throwOnError();
  },
  async record(i: Item, userId?: string) {
    const s = client();
    await Promise.all([
      (i.kind === "Tools"
        ? s.rpc("record_open")
        : s.rpc("record_item_open", { content_id: i.id, section: i.kind })
      ).throwOnError(),
      userId && i.kind === "Cinema"
        ? s
            .from("watch_history")
            .upsert({
              user_id: userId,
              movie_id: i.id,
              watched_at: new Date().toISOString(),
            })
            .throwOnError()
        : null,
    ]);
  },
  async score(game_id: string, score: number) {
    await client()
      .from("leaderboards")
      .insert({ game_id, score })
      .throwOnError();
  },
};
