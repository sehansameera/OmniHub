import { client } from "../lib/supabase";
import type { Item } from "../data/seed";
export type Provider = { id: string; name: string; template: string };
export type Member = {
  user_id: string;
  suspended: boolean;
  submissions: number;
  scores: number;
  reports: number;
};
export type Report = {
  id: string;
  movie_id?: string;
  game_id?: string;
  status: string;
  created_at: string;
};
export type Audit = {
  id: string;
  entity: string;
  actor: string;
  action: string;
  target: string;
  label?: string;
  occurred_at: string;
};
export type Metric = {
  day: string;
  kind: string;
  item_id: string;
  opens: number;
};
export type Run = (operation: () => Promise<unknown>) => Promise<boolean>;
export const management = {
  async providers() {
    const { data } = await client()
      .from("embed_providers")
      .select("*")
      .order("name")
      .throwOnError();
    return data as Provider[];
  },
  async provider(p: Provider) {
    await client()
      .from("embed_providers")
      .upsert(p)
      .select("id")
      .single()
      .throwOnError();
  },
  async removeProvider(id: string) {
    await client()
      .from("embed_providers")
      .delete()
      .eq("id", id)
      .select("id")
      .single()
      .throwOnError();
  },
  async members(offset: number) {
    const { data } = await client()
      .rpc("admin_members")
      .range(offset, offset + 49)
      .throwOnError();
    return data as Member[];
  },
  async suspend(id: string, suspended: boolean) {
    const q = client().from("member_suspensions");
    if (suspended)
      await q
        .delete()
        .eq("user_id", id)
        .select("user_id")
        .single()
        .throwOnError();
    else await q.insert({ user_id: id }).throwOnError();
  },
  async audit(offset: number, search: string) {
    const q = client()
      .from("admin_audit")
      .select("*")
      .order("occurred_at", { ascending: false })
      .order("id");
    const term = search
      .trim()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .slice(0, 80);
    if (term)
      q.or(
        ["entity", "action", "label", "target"]
          .map((k) => k + ".ilike.*" + term + "*")
          .join(",") +
          (/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(term)
            ? ",actor.eq." + term
            : ""),
      );
    return (await q.range(offset, offset + 49).throwOnError()).data as Audit[];
  },
  async metrics() {
    const result: Metric[] = [];
    for (let from = 0; ; from += 500) {
      const { data } = await client()
        .from("item_opens")
        .select("*")
        .gte(
          "day",
          new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10),
        )
        .order("day")
        .order("kind")
        .order("item_id")
        .range(from, from + 499)
        .throwOnError();
      result.push(...(data as Metric[]));
      if (data.length < 500) return result;
    }
  },
  async reports() {
    const result: Report[] = [];
    for (let from = 0; ; from += 500) {
      const { data } = await client()
        .from("link_reports")
        .select("id,game_id,movie_id,status,created_at")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + 499)
        .throwOnError();
      result.push(...(data as Report[]));
      if (data.length < 500) return result;
    }
  },
  async resolve(i: Item, status: string) {
    await client()
      .from("link_reports")
      .update({ status })
      .eq(i.kind === "Cinema" ? "movie_id" : "game_id", i.id)
      .eq("status", "Reported")
      .throwOnError();
  },
  async report(i: Item) {
    const { error } = await client()
      .from("link_reports")
      .insert(i.kind === "Cinema" ? { movie_id: i.id } : { game_id: i.id });
    if (error && error.code !== "23505") throw error;
  },
  async review(i: Item, approve: boolean) {
    await client()
      .rpc("review_blog", {
        post_id: i.id,
        edited_title: i.title,
        edited_category: i.category,
        edited_body: i.body,
        edited_cover: i.cover || null,
        approve,
        note: i.reason || null,
      })
      .throwOnError();
  },
};
