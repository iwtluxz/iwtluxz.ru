import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const setup = await readFile(new URL("../supabase/setup.sql", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261208_profile_ambient_and_rankings.sql", import.meta.url), "utf8");
const appearanceMigration = await readFile(new URL("../supabase/migrations/20261208_profile_level_appearance.sql", import.meta.url), "utf8");
const alice = "967385a2-8f95-4499-97b1-8ff92d973cfe";
const bob = "967385a2-8f95-4499-97b1-8ff92d973caa";
const one = "10000000-0000-4000-8000-000000000001";
const two = "10000000-0000-4000-8000-000000000002";
const three = "10000000-0000-4000-8000-000000000003";

test("ambient settings, private visit counting, levels and calendar rankings", async t => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      create table storage.buckets(id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
      create function storage.foldername(value text) returns text[] language sql immutable as $$ select (string_to_array(value,'/'))[1:greatest(array_length(string_to_array(value,'/'),1)-1,0)] $$;
    `);
    const marker = "-- Apply after 20261117_profile_catalog_and_layout.sql. Existing profiles are not rewritten.";
    assert.ok(setup.includes(marker));
    assert.ok(setup.includes(migration));
    assert.ok(setup.endsWith(appearanceMigration));
    await db.exec(setup.slice(0, setup.lastIndexOf(marker)));
    await db.query("insert into auth.users(id,email,raw_user_meta_data) values ($1,'alice@accounts.iwtxz.ru','{\"username\":\"alice\"}'),($2,'bob@accounts.iwtxz.ru','{\"username\":\"bob\"}')", [alice, bob]);
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${alice}',false);`);
    await db.query("select public.builder_save_profile($1::jsonb)", [JSON.stringify({ nickname: "Alice", showProfileViews: false })]);
    await db.exec("select public.builder_publish_profile(); reset role;");
    const before = (await db.query("select settings from public.profile_published where username='alice'")).rows;
    await db.exec(migration); await db.exec(migration);
    await db.exec(appearanceMigration); await db.exec(appearanceMigration);
    assert.deepEqual((await db.query("select settings from public.profile_published where username='alice'")).rows, before);
    await t.test("new controls round-trip and reject non-booleans", async () => {
      await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${alice}',false);`);
      const saved = await db.query("select public.builder_save_profile($1::jsonb) value", [JSON.stringify({ nickname: "Alice", timeTheme: true, musicReactive: true })]);
      assert.equal(saved.rows[0].value.timeTheme, true);
      assert.equal(saved.rows[0].value.musicReactive, true);
      assert.equal(saved.rows[0].value.showProfileLevel, true);
      assert.equal(saved.rows[0].value.musicGlowColor, "#e1d8ff");
      assert.equal(saved.rows[0].value.profileLevelColor, "#eee8ff");
      await assert.rejects(db.query("select public.builder_save_profile($1::jsonb)", [JSON.stringify({ timeTheme: "true" })]), e => e.code === "22023");
      await db.exec("select public.builder_publish_profile(); reset role;");
      assert.equal((await db.query("select settings from public.profile_published where username='alice'")).rows[0].settings.musicReactive, true);
    });
    await t.test("level visibility and colors persist and invalid settings are rejected", async () => {
      await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${alice}',false);`);
      const saved = (await db.query("select public.builder_save_profile($1::jsonb) value", [JSON.stringify({showProfileLevel:false,musicGlowColor:"#AB12CD",profileLevelColor:"#123456"})])).rows[0].value;
      assert.equal(saved.showProfileLevel, false);
      assert.equal(saved.musicGlowColor, "#ab12cd");
      assert.equal(saved.profileLevelColor, "#123456");
      for (const invalid of [{showProfileLevel:"false"}, {musicGlowColor:"red"}, {profileLevelColor:"#zzzzzz"}]) {
        await assert.rejects(db.query("select public.builder_save_profile($1::jsonb)", [JSON.stringify(invalid)]), e => e.code === "22023");
      }
      await db.exec("select public.builder_publish_profile(); reset role;");
      assert.equal((await db.query("select settings from public.profile_published where username='alice'")).rows[0].settings.showProfileLevel, false);
    });
    await t.test("hidden counters still count, duplicate visitors do not inflate period ranks", async () => {
      await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${bob}',false);`);
      await db.query("select public.builder_save_profile($1::jsonb)", [JSON.stringify({ nickname: "Bob", showProfileViews: false })]);
      await db.exec("select public.builder_publish_profile(); reset role; select set_config('request.jwt.claim.sub','',false); set role anon;");
      const visit = async (username, visitor) => (await db.query("select public.profile_record_visit($1,$2::uuid) value", [username, visitor])).rows[0].value;
      assert.deepEqual(await visit("alice", one), { views: null, level: 1 });
      assert.deepEqual(await visit("alice", one), { views: null, level: 1 });
      await visit("alice", two); await visit("bob", three);
      assert.equal((await db.query("select public.profile_record_view('alice',$1::uuid) value", [one])).rows[0].value, null);
      await assert.rejects(db.query("select * from private.profile_ranking_visitors"), e => e.code === "42501");
      await assert.rejects(db.query("select public.builder_profile_level()"), e => e.code === "42501");
      await db.exec("reset role;");
      assert.equal(Number((await db.query("select views from private.profile_view_totals where user_id=$1", [alice])).rows[0].views), 2);
      await db.query("insert into private.profile_ranking_visitors(user_id,visit_date,visitor_id) values ($1,date_trunc('month',(now() at time zone 'Europe/Moscow'))::date,$2) on conflict do nothing", [alice, one]);
      await db.query("insert into private.profile_ranking_visitors(user_id,visit_date,visitor_id) values ($1,date_trunc('week',(now() at time zone 'Europe/Moscow'))::date,$2) on conflict do nothing", [alice, one]);
      await db.query("insert into private.profile_ranking_visitors(user_id,visit_date,visitor_id) values ($1,least(date_trunc('week',(now() at time zone 'Europe/Moscow'))::date,date_trunc('month',(now() at time zone 'Europe/Moscow'))::date)-1,$2) on conflict do nothing", [alice, three]);
      await db.exec("set role anon;");
      for (const period of ["week", "month"]) {
        const rows = (await db.query("select public.profile_leaderboard($1) value", [period])).rows[0].value;
        assert.deepEqual(rows.map(row => [row.username, row.visitors]), [["alice", 2], ["bob", 1]]);
      }
      await assert.rejects(db.query("select public.profile_leaderboard('year')"), e => e.code === "22023");
      await db.exec("reset role;");
    });
    await t.test("levels change exactly at agreed thresholds and owner visits do not count", async () => {
      for (const [total, level] of [[0, 1], [99, 1], [100, 2], [499, 2], [500, 3], [999, 3], [1000, 4], [2999, 4], [3000, 5]]) {
        await db.query("update private.profile_view_totals set views=$1 where user_id=$2", [total, alice]);
        await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${alice}',false);`);
        const result = await db.query("select public.profile_record_visit('alice',$1::uuid) value", [three]);
        assert.deepEqual(result.rows[0].value, { views: null, level });
        const progress = (await db.query("select public.builder_profile_level() value")).rows[0].value;
        assert.equal(progress.views, total);
        assert.equal(progress.level, level);
        assert.equal(progress.next, [100, 500, 1000, 3000, null][level - 1]);
        await db.exec("reset role;");
      }
      assert.equal(Number((await db.query("select views from private.profile_view_totals where user_id=$1", [alice])).rows[0].views), 3000);
    });
  } finally { await db.close(); }
});
