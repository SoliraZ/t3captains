import { useEffect, useRef } from "react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useThreadVisibleTurnItems } from "../../state/entities";
import { toastManager } from "../ui/toast";
import { type Captain, doingNow, threadKeyOf } from "./captains.logic";
import { teamId } from "./teams";
import { alertKind, profileOf, type Studio } from "./studioLogic";
import type { CaptainSidebarProps } from "./CaptainSidebar";

export function LiveActivity({ captain }: { captain: Captain }) {
  const t = captain.thread;
  const last = useThreadVisibleTurnItems(
    scopeThreadRef(t.environmentId, t.id),
  ).at(-1);
  const label =
    last &&
    last.item.runId === t.runtime?.activeRunId &&
    last.item.completedAt === null
      ? doingNow(last.item)
      : null;
  return <span title={label ?? undefined}>{label ?? "Working"}</span>;
}
const labels = {
  limited: "Usage limit reached",
  attention: "Needs your input",
  failed: "Run failed",
  finished: "Run finished",
};
export function useStudioSidebar(props: CaptainSidebarProps, prefs: Studio) {
  const lastRoute = useRef<string | null>(null);
  const previous = useRef(new Map<string, string>());
  const sent = useRef(new Set<string>());
  useEffect(() => {
    const key = props.routeThreadKey;
    if (!key) {
      lastRoute.current = null;
      return;
    }
    if (lastRoute.current === key) return;
    const t = props.threads.find((t) => threadKeyOf(t) === key);
    if (!t) return;
    lastRoute.current = key;
    if (!prefs.follow) return;
    const team = teamId(t);
    const target = props.partition.captains.some(
      (c) => teamId(c.thread) === team,
    )
      ? team
      : "";
    if (target !== props.arranged.team) props.arranged.setTeam(target);
  }, [props, prefs.follow]);
  useEffect(() => {
    const next = new Map<string, string>();
    for (const c of props.partition.captains) {
      const t = c.thread;
      const kind = alertKind(t);
      const fingerprint = JSON.stringify([
        c.key,
        kind,
        t.latestRun?.runId,
        t.runtime?.lastErrorSource,
      ]);
      next.set(c.key, fingerprint);
      if (
        !kind ||
        !prefs.alerts[kind] ||
        !previous.current.has(c.key) ||
        previous.current.get(c.key) === fingerprint ||
        sent.current.has(fingerprint)
      )
        continue;
      sent.current.add(fingerprint);
      if (sent.current.size > 300)
        sent.current.delete(sent.current.values().next().value!);
      const title = [
        props.projectOf(t)?.title,
        profileOf(c, prefs).alias,
        labels[kind],
      ]
        .filter(Boolean)
        .join(" · ");
      toastManager.add({ type: kind === "failed" ? "error" : "info", title });
      if (
        prefs.desktop &&
        document.hidden &&
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(title, { tag: fingerprint });
        } catch {
          /* Desktop notifications are optional. */
        }
      }
    }
    previous.current = next;
  }, [props, prefs]);
}
