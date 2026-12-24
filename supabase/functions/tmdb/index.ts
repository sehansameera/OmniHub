// Deploy separately. The optional TMDB bearer token lives only in Edge Function secrets.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
  const reply = (body: unknown, status = 200) =>
    Response.json(body, { headers, status });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const authorization = req.headers.get("authorization");
  if (req.method !== "POST" || !authorization)
    return reply({ error: "Sign in required" }, 401);
  try {
    const auth = await fetch(
      Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/is_admin",
      {
        method: "POST",
        headers: {
          authorization,
          apikey: Deno.env.get("SUPABASE_ANON_KEY")!,
          "Content-Type": "application/json",
        },
        body: "{}",
      },
    );
    if (!auth.ok || (await auth.json()) !== true)
      return reply({ error: "Admin required" }, 403);
    const token = Deno.env.get("TMDB_READ_TOKEN");
    if (!token)
      return reply({
        error: "TMDB is not configured. Enter details manually.",
      });
    const { id, type } = await req.json();
    if (!/^[1-9]\d{0,8}$/.test(String(id)) || !["movie", "tv"].includes(type))
      return reply({ error: "Invalid TMDB request" }, 400);
    const result = await fetch(
      "https://api.themoviedb.org/3/" + type + "/" + id,
      {
        headers: { Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!result.ok)
      return reply({
        error:
          result.status === 404
            ? "Title not found. Check the ID and category."
            : "TMDB unavailable. Check your token or try again later.",
      });
    const m = await result.json();
    const image = (path: string, size: string) =>
      path ? "https://image.tmdb.org/t/p/" + size + path : "";
    return reply({
      title: m.title || m.name,
      overview: m.overview || "",
      cover: image(m.poster_path, "w500"),
      backdrop: image(m.backdrop_path, "w1280"),
      year: (m.release_date || m.first_air_date || "").slice(0, 4),
      rating: m.vote_average?.toFixed(2) ?? "",
    });
  } catch {
    return reply({ error: "Lookup unavailable. Enter details manually." });
  }
});
