import assert from "node:assert/strict";
export async function checkAdmin({ exec, one, admin, member }) {
  const as = (id) =>
    exec("set role authenticated;set request.jwt.claim.sub='" + id + "'");
  await as(admin);
  await exec(`update site_settings set disabled='{}', banner_link='https://example.org',banner_enabled=false;
insert into embed_providers(name,template) values('Player','https://example.org/embed/{id}');
insert into movies(title,category,mood,provider_id,external_id,publish_at) select 'Later','Movie','Chill',id,'42',now()+interval '1 day' from embed_providers;
update games set publish_at=now()+interval '1 day' where url='snake';
update blogs set publish_at=now()+interval '1 day' where status='Official';
update embed_providers set template='https://example.org/play/{id}';`);
  const movie = await one("select id from movies where title='Later'");
  assert.equal(
    await one("select url from movies where title='Later'"),
    "https://example.org/play/42",
  );
  assert.equal(await one("select count(*) from admin_members()"), 1);
  await assert.rejects(exec("delete from embed_providers"));
  await assert.rejects(exec("delete from admin_audit"));
  await assert.rejects(
    exec("insert into member_suspensions(user_id) values ('" + admin + "')"),
  );
  await exec("set role anon;set request.jwt.claim.sub=''");
  assert.equal(await one("select count(*) from movies where title='Later'"), 0);
  assert.equal(await one("select site_snapshot()->>'released'"), null);
  assert.equal(await one("select count(*) from games where url='snake'"), 0);
  assert.equal(
    await one("select count(*) from blogs where status='Official'"),
    0,
  );
  assert.equal(await one("select count(*) from leaderboards where score=2"), 0);
  await assert.rejects(exec("select * from admin_audit"));
  await assert.rejects(exec("select * from admin_members()"));
  await exec("select record_item_open('" + movie + "','Cinema')");
  await as(member);
  for (const t of [
    "admin_audit",
    "link_reports",
    "member_suspensions",
    "embed_providers",
    "item_opens",
  ])
    assert.equal(await one("select count(*) from " + t), 0);
  await assert.rejects(exec("select * from admin_members()"));
  await assert.rejects(
    exec(
      "insert into embed_providers(name,template) values('test','https://example.org/{id}')",
    ),
  );
  await assert.rejects(
    exec("insert into member_suspensions(user_id) values ('" + member + "')"),
  );
  await assert.rejects(
    exec("select review_blog(gen_random_uuid(),'a','b','c',null,true,null)"),
  );
  const report = "insert into link_reports(movie_id) values ('" + movie + "')";
  await assert.rejects(exec(report));
  await as(admin);
  assert.equal(await one("select count(*) from item_opens"), 0);
  await exec(
    "update movies set publish_at=now()-interval '1 minute' where title='Later'",
  );
  await as(member);
  assert.ok(await one("select site_snapshot()->>'released'"));
  await exec(report + ";select record_item_open('" + movie + "','Cinema')");
  await assert.rejects(exec(report));
  await exec("update link_reports set status='Fixed'");
  assert.equal(await one("select count(*) from link_reports"), 0);
  const post =
    "insert into pending_blogs(title,category,body) values ('New','Blog','Test')";
  await exec(post);
  await as(admin);
  assert.equal(await one("select status from link_reports"), "Reported");
  assert.equal(await one("select opens from item_opens"), 1);
  await exec(
    "update link_reports set status='Fixed'; select review_blog(id,'Edited','Blog','Edited body',null,false,'Needs work') from pending_blogs",
  );
  assert.equal(await one("select reason from pending_blogs"), "Needs work");
  await exec(
    "select review_blog(id,'Published','Blog','Reviewed',null,true,null) from pending_blogs",
  );
  assert.equal(
    await one("select body from blogs where title='Published'"),
    "Reviewed",
  );
  for (const op of ["REJECT", "APPROVE", "UPDATE"])
    assert.ok(
      await one(
        "select exists(select from admin_audit where action='" + op + "')",
      ),
    );
  await exec(
    "insert into member_suspensions(user_id) values ('" + member + "')",
  );
  await as(member);
  for (const s of [
    post,
    report,
    "insert into blog_likes(blog_id) select id from blogs limit 1",
    "insert into leaderboards(game_id,score) select id,1 from games where url='ttt'",
  ])
    await assert.rejects(exec(s));
  await exec("delete from member_suspensions");
  assert.equal(await one("select can_participate()"), false);
  await as(admin);
  await exec(
    "delete from member_suspensions; update site_settings set maintenance=true",
  );
  assert.equal(await one("select count(*) from movies"), 7);
  await as(member);
  assert.equal(await one("select count(*) from movies"), 0);
  await as(admin);
  await exec("update site_settings set maintenance=false");
  await as(member);
  await exec(post);
  console.log("Admin migration and isolation checks passed");
}
