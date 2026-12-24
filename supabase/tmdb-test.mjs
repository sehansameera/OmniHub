// Test the Edge Function handler with isolated Auth and TMDB HTTP stubs.
import assert from "node:assert/strict";
let handler,
  token = "",
  admin = false,
  calls = 0;
globalThis.Deno = {
  env: { get: (key) => (key === "TMDB_READ_TOKEN" ? token : "local") },
  serve: (fn) => {
    handler = fn;
  },
};
globalThis.fetch = async (url, opts) => {
  if (url.endsWith("/rpc/is_admin")) {
    assert.equal(opts.headers.authorization, "Bearer user");
    return Response.json(admin);
  }
  assert.equal(url, "https://api.themoviedb.org/3/movie/42");
  assert.equal(opts.headers.Authorization, "Bearer server-token");
  calls++;
  return Response.json({
    title: "Example",
    overview: "Preview",
    release_date: "2025-01-01",
    vote_average: 8.33,
    poster_path: "/example.jpg",
    backdrop_path: "/wide.jpg",
  });
};
await import("./functions/tmdb/index.ts");
const request = () =>
  handler(
    new Request("https://example.invalid", {
      method: "POST",
      headers: { authorization: "Bearer user" },
      body: JSON.stringify({ id: "42", type: "movie" }),
    }),
  );
assert.equal((await request()).status, 403);
admin = true;
assert.match((await (await request()).json()).error, /not configured/);
assert.equal(calls, 0);
token = "server-token";
const data = await (await request()).json();
assert.equal(data.year, "2025");
assert.equal(data.title, "Example");
assert.equal(data.rating, "8.33");
assert.ok(data.backdrop.endsWith("wide.jpg"));
assert.equal(calls, 1);
console.log("TMDB handler checks passed");
