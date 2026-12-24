// Intercept only the reserved test domain. Never send test credentials to a real project.
export async function fixture(page) {
  const games = ["Neon Snake", "Reaction Time", "Tic Tac Toe"].map(
    (title, art) => ({
      title,
      art,
      id: "g" + art,
      category: "Game",
      url: ["snake", "reaction", "ttt"][art],
    }),
  );
  const movies = [
    {
      id: "movie",
      title: "Big Buck Bunny",
      category: "Movie",
      art: 3,
      url: "https://example.invalid/embed",
      mood: "Chill",
    },
  ];
  const tables = {
    games,
    movies,
    watchlist: [],
    watch_history: [],
    blogs: [],
    pending_blogs: [],
    blog_likes: [],
    daily_activity: [],
    item_opens: [],
    admin_audit: [],
    link_reports: [],
    embed_providers: [],
  };
  const site = {
    banner_enabled: true,
    banner_link: null,
    banner: "Hello",
    maintenance: false,
    disabled: [],
  };
  let admin = false;
  await page.route("https://omni-test.supabase.invalid/**", async (route) => {
    const r = route.request(),
      path = new URL(r.url()).pathname,
      t = path.split("/").pop();
    const body = r.postData() ? r.postDataJSON() : {};
    const respond = (json) =>
      route.fulfill({ json, headers: { "access-control-allow-origin": "*" } });
    if (t === "signup") return respond({ id: "member", email: body.email });
    if (t === "logout") return respond({});
    if (t === "token") {
      admin = body.email === "admin@example.invalid";
      return respond({
        access_token: "test-auth-token",
        refresh_token: "refresh",
        expires_in: 3600,
        token_type: "bearer",
        user: { id: admin ? "admin" : "member", email: body.email },
      });
    }
    if (t === "is_admin") return respond(admin);
    if (t === "top_scores") return respond([]);
    if (t === "admin_members") return respond([]);
    if (t === "record_open" || t === "record_item_open") return respond(null);
    if (t === "site_snapshot") return respond(site);
    if (t === "site_settings") {
      if (r.method() === "PATCH") Object.assign(site, body);
      return respond(site);
    }
    if (t === "approve_blog" || t === "review_blog") {
      tables.blogs.push({
        ...tables.pending_blogs.pop(),
        title: body.edited_title,
        body: body.edited_body,
        status: "Community",
        art: 6,
      });
      return respond(null);
    }
    if (t === "leaderboards") return respond(null);
    if (t in tables) {
      if (r.method() === "GET") return respond(tables[t]);
      tables[t].push(
        t === "pending_blogs"
          ? { ...body, id: "blog", status: "Pending" }
          : t === "link_reports"
            ? { ...body, status: "Reported" }
            : body,
      );
      return respond(null);
    }
    return route.abort();
  });
}
