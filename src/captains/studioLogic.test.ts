import { describe, it, expect } from "vite-plus/test";
import { resetText, tone } from "./allowanceLogic";
import {
  eligible,
  profileOf,
  displayOrder,
  initial,
  alertKind,
  unchanged,
  selectionFor,
} from "./studioLogic";
import { captainGroupId, type Captain } from "./captains.logic";
import type { ModelSelection, ServerProviderModel } from "@t3tools/contracts";

function member(title: string) {
  const key = title.slice(-3);
  const thread = {
    title,
    id: key,
    group: { id: captainGroupId(key as Captain["thread"]["id"]) },
    archivedAt: null,
    deletedAt: null,
    lineage: { relationshipToParent: null, parentThreadId: null },
    runtime: null,
    latestRun: null,
  };
  return { key, role: "", thread } as unknown as Captain;
}
const director = member("Little Ecosystems | Lead developer and gameplay");
const graphics = member(
  "Little Ecosystems | Graphics, environment and animals",
);
describe("local studio", () => {
  it("shows short names and respects a manual order", () => {
    expect(profileOf(graphics, initial).alias).toBe("Graphics");
    expect(displayOrder([graphics, director], initial, [])[0]).toBe(
      director.key,
    );
    expect(displayOrder([graphics, director], initial, [graphics.key])[0]).toBe(
      graphics.key,
    );
    expect(
      profileOf(director, {
        ...initial,
        profiles: { [director.key]: { alias: "Game director" } },
      }).alias,
    ).toBe("Game director");
    expect(director.thread.title).toMatch(/Little Ecosystems/);
  });
  it("guards interrupted, stale, and active recipients", () => {
    const t = director.thread;
    const running = {
      ...t,
      runtime: { status: "running", activeRunId: "run" },
    } as unknown as typeof t;
    expect(eligible(running, "interrupt")).toBe(true);
    expect(eligible(running, "model")).toBe(false);
    expect(eligible(t, "interrupt")).toBe(false);
    expect(eligible(t, "resume")).toBe(false);
    expect(
      eligible(
        { ...t, latestRun: { status: "interrupted" } } as typeof t,
        "resume",
      ),
    ).toBe(true);
    expect(eligible({ ...t, group: null }, "broadcast")).toBe(false);
    expect(eligible({ ...t, archivedAt: "today" }, "report")).toBe(false);
    expect(unchanged(t, running)).toBe(false);
    expect(
      unchanged(
        { ...running, projectId: "other" as typeof t.projectId },
        running,
      ),
    ).toBe(false);
  });
  it("recognizes limits without treating them as normal completion", () => {
    const limited = {
      ...director.thread,
      runtime: { status: "failed", lastErrorClass: "usage_limit" },
    } as unknown as Captain["thread"];
    expect(alertKind(limited)).toBe("limited");
    expect(eligible(limited, "resume")).toBe(false);
  });
  it("preserves unrelated options and rejects unsupported reasoning", () => {
    const model = {
      slug: "demo",
      capabilities: {
        optionDescriptors: [
          {
            type: "select",
            role: "reasoning",
            id: "effort",
            options: [{ id: "high" }],
          },
        ],
      },
    } as unknown as ServerProviderModel;
    const selection = {
      model: "demo",
      instanceId: "test",
      options: [{ id: "mode", value: "standard" }],
    } as unknown as ModelSelection;
    expect(selectionFor(selection, model, "high")?.options).toEqual([
      ...selection.options!,
      { id: "effort", value: "high" },
    ]);
    expect(selectionFor(selection, model, "bad")).toBeNull();
  });
});
describe("allowance meter", () => {
  it("does not imply a reset happened or invent a date", () => {
    expect(resetText(undefined, 100)).toBe("");
    expect(resetText(99, 100)).toBe("Awaiting refresh");
    expect(resetText(7500000, 0)).toBe("2h 5m");
    expect(resetText(2 * 86400000, 0)).toBe("2d 0h");
  });
  it("changes emphasis at low and critical thresholds", () => {
    expect([0, 10, 11, 25, 26, 100].map(tone)).toEqual([
      "critical",
      "critical",
      "low",
      "low",
      "normal",
      "normal",
    ]);
  });
});
