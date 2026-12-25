import type { Studio } from "./studioLogic";
import type { EnvironmentThreadShell as Thread } from "@t3tools/client-runtime/state/models";
import type { Captain, SidebarPartition } from "./captains.logic";
import { LOOK_COLORS } from "./sprites";
import type { SidebarOptions } from "./sidebarOptions";

export const teamId = (t: Pick<Thread, "environmentId" | "projectId">) =>
  JSON.stringify([t.environmentId, t.projectId]);
export function teamRoster(p: SidebarPartition, team: string) {
  const members = p.captains.filter((c) => teamId(c.thread) === team);
  if (!team || !members.length) return p;
  const sections = p.sections
    .map((s) => ({
      ...s,
      captains: s.captains.filter((c) => teamId(c.thread) === team),
    }))
    .filter((s) => s.threads.length || s.captains.length);
  return { ...p, captains: members, sections };
}

export const ref = (t: Thread) => ({
  environmentId: t.environmentId,
  projectId: t.projectId,
  id: t.id,
});
export type Ref = ReturnType<typeof ref>;
export const identity = (r: Ref) =>
  JSON.stringify([r.environmentId, r.projectId, r.id]);
export function snapshot(
  captains: readonly Captain[],
  options: SidebarOptions,
  team: string,
  notes: Readonly<Record<string, string>>,
  studio?: Studio,
) {
  return {
    format: "captains-local-v1",
    ...(studio
      ? {
          appearance: {
            profiles: Object.fromEntries(
              captains
                .filter((c) => studio.profiles[c.key])
                .map((c) => [c.key, studio.profiles[c.key]!]),
            ),
            brands: Object.fromEntries(
              captains
                .map((c) => teamId(c.thread))
                .filter((k) => studio.brands[k])
                .map((k) => [k, studio.brands[k]!]),
            ),
          },
        }
      : {}),
    team,
    options,
    profiles: captains.map((c) => ({
      ...ref(c.thread),
      name: c.thread.title,
      role: c.role,
      look: c.look,
      section: c.section,
      tile: c.tile,
      notes: notes[identity(c.thread)] ?? "",
      crew: c.workers.map(ref),
    })),
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
export function parseBackup(text: string): Snapshot {
  const bad = (): never => {
    throw Error("Invalid or incompatible Captains backup.");
  };
  if (text.length > 2000000) bad();
  const b: Snapshot = JSON.parse(text);
  const str = (s: unknown, n = 512) => typeof s === "string" && s.length <= n;
  const validRef = (r: Ref) =>
    r &&
    str(r.environmentId) &&
    !!r.environmentId &&
    str(r.id) &&
    !!r.id &&
    str(r.projectId);
  if (
    b?.format !== "captains-local-v1" ||
    !str(b.team, 2048) ||
    !Array.isArray(b.profiles) ||
    b.profiles.length > 1000
  )
    bad();
  const seen = new Set<string>();
  for (const p of b.profiles) {
    if (
      !validRef(p) ||
      !str(p.name, 10000) ||
      !str(p.notes, 16000) ||
      !str(p.role, 32) ||
      typeof p.tile !== "boolean" ||
      !(p.section === null || str(p.section, 24)) ||
      !str(p.look?.name, 100) ||
      !str(p.look.color) ||
      !Object.hasOwn(LOOK_COLORS, p.look.color) ||
      !Array.isArray(p.crew)
    )
      bad();
    for (const r of [p, ...p.crew]) {
      if (!validRef(r) || seen.has(identity(r))) bad();
      seen.add(identity(r));
    }
  }
  if (b.appearance !== undefined) {
    const record = (v: unknown) =>
      v !== null && typeof v === "object" && !Array.isArray(v);
    if (
      !record(b.appearance) ||
      !record(b.appearance.profiles) ||
      !record(b.appearance.brands)
    )
      bad();
    for (const p of Object.values(b.appearance.profiles)) {
      if (
        !record(p) ||
        (p.alias !== undefined && !str(p.alias, 48)) ||
        (p.rank !== undefined &&
          !["Director", "Lead", "Developer", "Reviewer"].includes(p.rank)) ||
        (p.image !== undefined && !str(p.image, 60000)) ||
        (p.image &&
          (!/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(p.image) ||
            p.image.length > 60000))
      )
        bad();
    }
    for (const mark of Object.values(b.appearance.brands)) {
      if (
        !record(mark) ||
        !str(mark.symbol, 3) ||
        !str(mark.color, 7) ||
        !/^#[a-f0-9]{6}$/i.test(mark.color)
      )
        bad();
    }
  }
  const o = b.options;
  if (
    !o ||
    !["recent", "name", "created", "manual"].includes(o.sort) ||
    !["large", "small", "tiny", "list"].includes(o.captains) ||
    !["full", "compact", "line"].includes(o.rows) ||
    ![o.motion, o.icons, o.crews].every((v) => typeof v === "boolean") ||
    !Array.isArray(o.hiddenViews) ||
    !o.hiddenViews.every((v) => str(v, 60))
  )
    bad();
  return {
    ...b,
    options: {
      sort: o.sort,
      captains: o.captains,
      rows: o.rows,
      motion: o.motion,
      icons: o.icons,
      crews: o.crews,
      hiddenViews: o.hiddenViews,
    },
  };
}
