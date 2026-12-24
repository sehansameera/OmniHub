import { checkAdmin } from "./admin-tests.mjs";
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const pg = new PGlite();
const exec = (s) => pg.exec(s);
const one = async (s) => Object.values((await pg.query(s)).rows[0])[0];
const admin = "00000000-0000-4000-8000-000000000001",
  member = "00000000-0000-4000-8000-000000000002";
try {
  await exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to anon,authenticated;
insert into auth.users values ('${admin}'),('${member}');`);
  const migration = readFileSync("supabase/admin-upgrade.sql", "utf8").trim();
  const schema = readFileSync("supabase/schema.sql", "utf8").trim();
  assert.ok(schema.endsWith(migration));
  const seed = readFileSync("supabase/seed.sql", "utf8");
  if (process.argv.includes("--upgrade")) {
    await exec(schema.slice(0, -migration.length));
    await exec(seed);
    await exec(migration);
  } else {
    await exec(schema);
    await exec(seed);
  }
  await exec(
    `insert into private.omni_admins values ('${admin}');set role anon;`,
  );
  assert.equal(await one("select count(*) from games"), 3);
  await assert.rejects(exec("select * from pending_blogs"));
  await assert.rejects(exec("select * from private.omni_admins"));
  await exec(
    "select record_open();select record_open();select * from top_scores()",
  );
  await exec(`set role authenticated;set request.jwt.claim.sub='${member}';`);
  const submit =
    "insert into pending_blogs(title,category,body) values ('Test','Gaming','Body')";
  await exec(submit);
  assert.equal(await one("select count(*) from pending_blogs"), 0);
  await assert.rejects(
    exec("insert into blogs(title,category,body) values ('x','x','x')"),
  );
  await assert.rejects(
    exec(
      "insert into pending_blogs(title,category,body,status) values ('x','x','x','Community')",
    ),
  );
  await assert.rejects(exec("select approve_blog(gen_random_uuid())"));
  await exec("delete from games;update site_settings set maintenance=true");
  assert.equal(await one("select maintenance from site_settings"), false);
  assert.equal(await one("select count(*) from games"), 3);
  await assert.rejects(
    exec(`insert into watchlist select '${admin}',id from movies limit 1`),
  );
  await exec(
    "insert into watchlist(movie_id) select id from movies limit 1;insert into watch_history(movie_id) select id from movies limit 1;insert into blog_likes(blog_id) select id from blogs limit 1;insert into leaderboards(game_id,score) select id,2 from games where url='snake'",
  );
  assert.equal(await one("select max(likes) from blogs"), 1);
  await exec("delete from blog_likes");
  assert.equal(await one("select max(likes) from blogs"), 0);
  assert.deepEqual(
    await one(
      "select points from top_scores() where game_id=(select id from games where url='snake')",
    ),
    [2],
  );
  await exec(`set request.jwt.claim.sub='${admin}'`);
  assert.equal(await one("select count(*) from watchlist"), 0);
  assert.equal(await one("select opens from daily_activity"), 2);
  await exec(
    "select approve_blog(id) from pending_blogs;update site_settings set disabled='{Arcade}'",
  );
  assert.equal(await one("select count(*) from pending_blogs"), 0);
  await exec("set role anon; set request.jwt.claim.sub=''");
  assert.equal(
    await one("select count(*) from blogs where status='Community'"),
    1,
  );
  assert.equal(await one("select count(*) from games"), 0);
  await checkAdmin({ exec, one, admin, member });
  console.log("RLS and schema checks passed");
} catch (e) {
  console.error(e.message, e.position, e.where);
  process.exitCode = 1;
} finally {
  await pg.close();
}
