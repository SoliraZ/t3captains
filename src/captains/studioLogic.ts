import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import type { ServerProviderModel, ModelSelection } from "@t3tools/contracts";
import * as S from "effect/Schema";
import { type Captain, isOwnRow, captainGroupId } from "./captains.logic";
type Thread = Captain["thread"];
export const ranks = ["Director", "Lead", "Developer", "Reviewer"] as const;
export const Profile = S.Struct({
  alias: S.optionalKey(S.String),
  rank: S.optionalKey(S.Literals(ranks)),
  image: S.optionalKey(S.String),
});
export const Brand = S.Struct({ symbol: S.String, color: S.String });
export const Studio = S.Struct({
  profiles: S.Record(S.String, Profile),
  brands: S.Record(S.String, Brand),
  follow: S.Boolean,
  activity: S.Boolean,
  glow: S.Boolean,
  alerts: S.Record(S.String, S.Boolean),
  desktop: S.Boolean,
});
export type Studio = typeof Studio.Type;
export type Profile = typeof Profile.Type;
export const initial: Studio = {
  profiles: {},
  brands: {},
  follow: true,
  activity: true,
  glow: true,
  alerts: { attention: true, failed: true, limited: true, finished: false },
  desktop: false,
};
export function suggested(c: Captain) {
  const raw =
    c.thread.title
      .split(/\s*\|\s*/)
      .at(-1)
      ?.trim() || c.thread.title;
  const text = raw + " " + c.role;
  const director = /\bdirector\b|\blead dev(?:eloper)?\b/i.test(text);
  const rank = director
    ? "Director"
    : /\blead\b/i.test(text)
      ? "Lead"
      : /\breview(er)?\b/i.test(text)
        ? "Reviewer"
        : "Developer";
  const alias = director
    ? "Director"
    : /^graphics\b/i.test(raw)
      ? "Graphics"
      : /^ecology\b/i.test(raw)
        ? "Ecology"
        : raw;
  return { alias, rank } as const;
}
export function profileOf(c: Captain, p: Studio) {
  const fallback = suggested(c),
    custom = p.profiles[c.key];
  return {
    alias: custom?.alias?.trim() || fallback.alias,
    rank: custom?.rank ?? fallback.rank,
    image: custom?.image,
  };
}
export function displayOrder(
  captains: readonly Captain[],
  studio: Studio,
  saved: readonly string[],
) {
  const index = new Map(saved.map((k, i) => [k, i]));
  const score = (c: Captain) =>
    index.get(c.key) ?? saved.length + ranks.indexOf(profileOf(c, studio).rank);
  return captains.toSorted((a, b) => score(a) - score(b)).map((c) => c.key);
}
export function alertKind(t: Thread) {
  const status = resolveThreadListStatus(t);
  if (status === "failed" || status === "limited") return status;
  if (["approval", "action", "input", "request"].includes(status))
    return "attention";
  if (status === "ready" && t.latestRun?.status === "completed")
    return "finished";
  return null;
}
export const commands = {
  interrupt: "Interrupt current run",
  resume: "Resume interrupted work",
  finish: "Finish current task only",
  report: "Request progress",
  broadcast: "Send team message",
  model: "Apply model and reasoning",
};
export type Action = keyof typeof commands;
export const prompts = {
  finish:
    "Finish only the current task, verify it, report the outcome and stop. Do not start new tasks or delegate more work.",
  report:
    "Give me a brief status update on the current assignment, what is verified, any blockers and what remains. Do not start new work for this report.",
  resume:
    "Continue your interrupted assignment in this thread. Check existing progress first, avoid duplicating work, and keep the original scope.",
};
export function eligible(t: Thread, action: Action) {
  if (
    !isOwnRow(t) ||
    t.group?.id !== captainGroupId(t.id) ||
    t.remoteWorking ||
    t.workflowRun ||
    t.handoff
  )
    return false;
  const status = resolveThreadListStatus(t);
  const running =
    status === "working" &&
    t.runtime?.status === "running" &&
    !!t.runtime.activeRunId;
  const ready =
    status === "ready" &&
    !t.runtime?.activeRunId &&
    !t.pendingBackgroundTasks?.length &&
    !t.runningSubagentCount;
  switch (action) {
    case "interrupt":
    case "finish":
      return running;
    case "resume":
      return ready && t.latestRun?.status === "interrupted";
    case "model":
      return ready;
    default:
      return running || ready;
  }
}
export function unchanged(t: Thread, old: Thread) {
  return (
    t.environmentId === old.environmentId &&
    t.projectId === old.projectId &&
    t.id === old.id &&
    t.latestRun?.runId === old.latestRun?.runId &&
    t.runtime?.activeRunId === old.runtime?.activeRunId &&
    t.runtime?.status === old.runtime?.status &&
    t.group?.name === old.group?.name &&
    t.title === old.title &&
    JSON.stringify(t.modelSelection) === JSON.stringify(old.modelSelection)
  );
}
export function effortFor(model: ServerProviderModel | undefined) {
  return model?.capabilities?.optionDescriptors?.find(
    (d) =>
      d.type === "select" &&
      d.role !== "mode" &&
      (d.role === "reasoning" ||
        /^(reasoning[_-]?effort|effort|thinking[_-]?level)$/i.test(d.id)),
  );
}
export function selectionFor(
  current: ModelSelection,
  model: ServerProviderModel,
  effort: string,
  previousModel?: ServerProviderModel,
) {
  const descriptor = effortFor(model);
  const options = (current.options ?? []).filter(
    (opt) =>
      opt.id !== descriptor?.id && opt.id !== effortFor(previousModel)?.id,
  );
  if (effort) {
    if (
      descriptor?.type !== "select" ||
      !descriptor.options.some((o) => o.id === effort)
    )
      return null;
    options.push({ id: descriptor.id, value: effort });
  }
  return { ...current, model: model.slug, options };
}
