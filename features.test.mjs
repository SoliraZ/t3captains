import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { manager } from "./builds.mjs";
import { execFileSync } from "node:child_process";

test("Windows installer detects the Node major with legacy argument quoting", () => {
  const script = readFileSync(new URL("./Install-Captains.ps1", import.meta.url), "utf8");
  const probe = script.match(/& \$node -p '([^']+)'/);
  assert.ok(probe, "missing Node version probe");
  const legacyArg = probe[1].replaceAll('"', "");
  const major = execFileSync(process.execPath, ["-p", legacyArg], { encoding: "utf8" });
  assert.equal(major.trim(), process.versions.node.split(".")[0]);
});

const read = (name) =>
  readFileSync(
    new URL("./src/captains/" + name + ".ts", import.meta.url),
    "utf8",
  );
const code = stripTypeScriptTypes(
  read("sprites") +
    "\n" +
    read("teams").replace('import { LOOK_COLORS } from "./sprites";', ""),
);
const { snapshot, parseBackup, teamId, teamRoster, identity } = await import(
  "data:text/javascript;base64," + Buffer.from(code).toString("base64")
);
const t = {
  environmentId: "home",
  id: "lead",
  projectId: "game",
  title: "Lead",
  secret: "must not leak",
};
const profile = {
  thread: t,
  tile: true,
  role: "Dev",
  section: null,
  look: { name: "star", color: "red" },
  workers: [{ ...t, id: "worker" }],
};
const other = {
  ...profile,
  workers: [],
  thread: { ...t, environmentId: "away" },
};
const opts = {
  sort: "name",
  crews: true,
  icons: true,
  rows: "line",
  captains: "list",
  motion: false,
  hiddenViews: [],
};
const backup = () =>
  snapshot([profile, other], opts, teamId(t), { [identity(t)]: "Remember QA" });
test("project roster separates identical project IDs across machines and retains alerts", () => {
  const p = {
    captains: [profile, other],
    working: [other.thread],
    sections: [{ captains: [other], threads: [] }],
  };
  const result = teamRoster(p, teamId(t));
  assert.deepEqual(result.captains, [profile]);
  assert.deepEqual(result.sections, []);
  assert.equal(result.working, p.working);
  assert.equal(teamRoster(p, "removed"), p);
});
test("notes, crew references and preferences round-trip without thread contents", () => {
  const b = backup();
  const text = JSON.stringify(b);
  assert.ok(!text.includes(t.secret));
  assert.deepEqual(parseBackup(text), b);
});
test("every captain size survives a backup", () => {
  for (const captains of ["large", "small", "tiny", "list"]) {
    const b = snapshot([profile], { ...opts, captains }, "", {});
    assert.deepEqual(parseBackup(JSON.stringify(b)), b);
  }
});
test("bad files, duplicate targets and unknown colours fail validation", () => {
  for (const bad of ["{", "{}", " ".repeat(2000001)])
    assert.throws(() => parseBackup(bad));
  for (const mutate of [
    (b) => b.profiles.push(b.profiles[0]),
    (b) => (b.profiles[0].look = { color: "__proto__", name: "star" }),
    (b) => (b.options = {}),
  ]) {
    const b = backup();
    mutate(b);
    assert.throws(() => parseBackup(JSON.stringify(b)));
  }
});
function fixture(ctx) {
  const root = mkdtempSync(join(tmpdir(), "captains test "));
  ctx.after(() => rmSync(root, { recursive: true, force: true }));
  const m = manager(root),
    web = join(root, "web");
  mkdirSync(web);
  writeFileSync(
    join(web, "index.html"),
    '<script type="module" src="/main.js"></script>',
  );
  const stage = (v) => {
    writeFileSync(join(web, "main.js"), v);
    m.stage(web, v, "source");
  };
  const current = () => readFileSync(join(root, "active/main.js"), "utf8");
  return { m, stage, current, root, web };
}
test("stage does not activate, exact version enforced, rollback preserves three builds", (ctx) => {
  const { m, stage, current } = fixture(ctx);
  for (const version of ["1", "2", "3", "4", "5"]) {
    stage(version);
    m.activate(version);
  }
  stage("6");
  assert.equal(current(), "5");
  assert.throws(() => m.activate("7"));
  assert.equal(current(), "5");
  for (const version of ["4", "3", "2"]) {
    m.activate("", true);
    assert.equal(current(), version);
  }
  assert.throws(() => m.activate("", true));
  assert.equal(current(), "2");
});
test("invalid build or damaged staged release never replaces active files", (ctx) => {
  const { m, stage, current, root, web } = fixture(ctx);
  assert.throws(() => m.stage(web, "0", "empty"));
  stage("1");
  m.activate("1");
  stage("2");
  writeFileSync(
    join(root, "releases", m.read().pending, "web/main.js"),
    "corrupt",
  );
  assert.throws(() => m.activate("2"));
  assert.equal(current(), "1");
});
test("user changes to the managed directory block replacement", (ctx) => {
  const { m, stage, root } = fixture(ctx);
  stage("1");
  m.activate("1");
  stage("2");
  writeFileSync(join(root, "active/custom.txt"), "keep");
  assert.throws(() => m.activate("2"));
  assert.equal(readFileSync(join(root, "active/custom.txt"), "utf8"), "keep");
});
test("local aliases and marks round-trip, foreign avatar URLs never load", () => {
  const team = teamId(t);
  const b = snapshot(
    [{ ...profile, key: "lead" }],
    opts,
    team,
    {},
    {
      profiles: {
        lead: {
          rank: "Director",
          alias: "Lead",
          image: "data:image/png;base64,QQ==",
        },
        other: { alias: "Hidden" },
      },
      brands: { [team]: { symbol: "LE", color: "#928aff" } },
    },
  );
  assert.deepEqual(parseBackup(JSON.stringify(b)), b);
  assert.equal(b.appearance.profiles.other, undefined);
  b.appearance.profiles.lead.image = "https://invalid.example/tracker";
  assert.throws(() => parseBackup(JSON.stringify(b)));
});
