import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const setup = await readFile(new URL("../supabase/setup.sql", import.meta.url), "utf8");
const oauth = await readFile(new URL("../supabase/migrations/20261108_account_email_and_oauth.sql", import.meta.url), "utf8");
const referral = await readFile(new URL("../supabase/migrations/20261205_referral_diamonds.sql", import.meta.url), "utf8");
const background = await readFile(new URL("../supabase/migrations/20261206_referral_badge_background.sql", import.meta.url), "utf8");
const levels = await readFile(new URL("../supabase/migrations/20261207_referral_diamond_levels.sql", import.meta.url), "utf8");
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

test("referrals are awarded once only after the invited profile is complete", async () => {
  const db = new PGlite();
  const addUser = (n, name, metadata = {}, provider = "email") => db.query(
    "insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values($1,$2,$3::jsonb,$4::jsonb)",
    [id(n), provider === "email" ? `${name}@accounts.iwtxz.ru` : `${name}@example.test`, JSON.stringify({ username: name, ...metadata }), JSON.stringify({ provider })]
  );
  async function as(role, n, action) {
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [n ? id(n) : ""]);
    await db.exec(`set role ${role}`);
    try { return await action(); } finally { await db.exec("reset role"); }
  }
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz default now(), raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
      create table auth.identities(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, provider text not null, provider_id text not null, identity_data jsonb default '{}', unique(provider,provider_id));
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      create table storage.buckets(id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
      create function storage.foldername(value text) returns text[] language sql immutable as $$ select (string_to_array(value,'/'))[1:greatest(array_length(string_to_array(value,'/'),1)-1,0)] $$;
    `);
    await db.exec(setup);
    await db.exec(oauth);
    await db.exec(referral);
    await db.exec(referral);
    await db.exec(background);
    await db.exec(background);
    await addUser(1, "alice");
    const dashboard = () => db.query("select public.builder_referral_dashboard() as value");
    const code = await as("authenticated", 1, async () => (await dashboard()).rows[0].value.code);
    await addUser(2, "bob", { referral_code: code });
    await addUser(3, "charlie", { referral_code: code });
    await addUser(4, "oauthuser", {}, "google");
    await db.query("insert into auth.identities(user_id,provider,provider_id) values($1,'google','google-4')", [id(4)]);
    await as("authenticated", 4, () => db.query("select public.builder_complete_oauth_referral($1,$2)", ["oauthuser", code]));
    let result = await as("authenticated", 1, async () => (await dashboard()).rows[0].value);
    assert.equal(result.invites.length, 3);
    assert.equal(result.badges.length, 0);
    const publish = settings => db.query("insert into public.profile_published(username,user_id,settings) values('bob',$1,$2::jsonb) on conflict(username) do update set settings=excluded.settings", [id(2), JSON.stringify(settings)]);
    await publish({ avatar: "img/mainavatar.gif", description: "Hello" });
    await publish({ avatar: "https://example.test/avatar.png", description: "" });
    assert.equal((await as("authenticated", 1, async () => (await dashboard()).rows[0].value)).badges.length, 0);
    await publish({ avatar: "https://example.test/avatar.png", description: "Hello" });
    await publish({ avatar: "https://example.test/avatar.png", description: "Updated" });
    result = await as("authenticated", 1, async () => (await dashboard()).rows[0].value);
    assert.equal(result.badges.length, 1);
    assert.equal(result.badges[0].background, false);
    const badge = result.badges[0].id;
    await assert.rejects(as("authenticated", 3, () => db.query("select public.builder_referral_save_badge($1,$2,true,25,75)", [badge, "#aabbcc"])));
    const saveBackground = (background) => db.query("select public.builder_referral_save_badge_with_background($1,$2,true,25,75,$3)", [badge, "#aabbcc", background]);
    await assert.rejects(as("authenticated", 3, () => saveBackground(true)));
    await assert.rejects(as("authenticated", 1, () => saveBackground(null)));
    await assert.rejects(as("anon", null, () => saveBackground(true)));
    await as("authenticated", 1, () => saveBackground(true));
    assert.equal((await as("authenticated", 1, async () => (await dashboard()).rows[0].value)).badges[0].background, true);
    await as("authenticated", 1, () => db.query("select public.builder_referral_save_badge($1,$2,true,25,75)", [badge, "#aabbcc"]));
    await db.query("insert into public.profile_published(username,user_id,settings) values('alice',$1,'{}')", [id(1)]);
    const visible = await as("anon", null, async () => (await db.query("select public.builder_referral_public_badges('alice') as value")).rows[0].value);
    assert.deepEqual(visible, [{ color: "#aabbcc", x: 25, y: 75, background: true, inviteCount: 3 }]);
    await assert.rejects(as("anon", null, () => dashboard()));
    await db.query("insert into public.profile_published(username,user_id,settings) values('charlie',$1,$2::jsonb)", [id(3), JSON.stringify({ avatar: "https://example.test/avatar.png", description: "Ready" })]);
    await db.exec(levels);
    await db.exec(levels);
    const boundaries = await db.query("select private.referral_level_v3(n::bigint) as level from unnest(array[1,4,5,9,10,24,25]) n");
    assert.deepEqual(boundaries.rows.map(row => row.level), [1, 1, 2, 2, 3, 3, 4]);
    result = await as("authenticated", 1, async () => (await dashboard()).rows[0].value);
    assert.equal(result.badges.length, 1);
    assert.deepEqual({ id: result.badges[0].id, color: result.badges[0].color, background: result.badges[0].background, visible: result.badges[0].visible, x: result.badges[0].x, y: result.badges[0].y, earnedCount: result.badges[0].earnedCount, level: result.badges[0].level }, { id: badge, color: "#aabbcc", background: true, visible: true, x: 25, y: 75, earnedCount: 2, level: 1 });
    const otherBadge = (await db.query("select id from private.referral_diamonds_v2 where invited_id=$1", [id(3)])).rows[0].id;
    await assert.rejects(as("authenticated", 1, () => db.query("select public.builder_referral_save_badge_with_background($1,$2,true,25,75,true)", [otherBadge, "#aabbcc"])));
    await as("authenticated", 1, () => saveBackground(true));
    await db.query("insert into public.profile_published(username,user_id,settings) values('oauthuser',$1,$2::jsonb)", [id(4), JSON.stringify({ avatar: "https://example.test/avatar.png", description: "Ready" })]);
    for (const [additional, expectedCount, level] of [[2, 5, 2], [5, 10, 3], [15, 25, 4]]) {
      await db.query("insert into private.referral_diamonds_v2(owner_id,invited_username) select $1,'fixture' from generate_series(1,$2::integer)", [id(1), additional]);
      const current = await as("authenticated", 1, async () => (await dashboard()).rows[0].value);
      assert.equal(current.badges.length, 1);
      assert.equal(current.badges[0].id, badge);
      assert.equal(current.badges[0].earnedCount, expectedCount);
      assert.equal(current.badges[0].level, level);
      const publicBadges = await as("anon", null, async () => (await db.query("select public.builder_referral_public_badges('alice') as value")).rows[0].value);
      assert.equal(publicBadges.length, 1);
      assert.equal(publicBadges[0].earnedCount, expectedCount);
      assert.equal(publicBadges[0].level, level);
      assert.equal(publicBadges[0].inviteCount, 3);
    }
    await db.query("delete from auth.users where id=$1", [id(2)]);
    assert.equal((await as("authenticated", 1, async () => (await dashboard()).rows[0].value)).badges.length, 1);
    const afterDelete = (await as("anon", null, async () => (await db.query("select public.builder_referral_public_badges('alice') as value")).rows[0].value))[0];
    assert.equal(afterDelete.inviteCount, 2);
    assert.equal(afterDelete.earnedCount, 25);
    assert.equal(afterDelete.level, 4);
  } finally { await db.close(); }
});
