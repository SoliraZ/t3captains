import { useState } from "react";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { useStudio } from "./useStudio";
import {
  ranks,
  suggested,
  profileOf,
  type Profile,
  type Studio,
} from "./studioLogic";
import type { Captain } from "./captains.logic";
import { identity } from "./teams";

async function portrait(file: File) {
  if (file.type !== "image/png" || file.size > 2_000_000) throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error();
    const size = Math.min(bitmap.width, bitmap.height);
    ctx.drawImage(
      bitmap,
      (bitmap.width - size) / 2,
      (bitmap.height - size) / 2,
      size,
      size,
      0,
      0,
      96,
      96,
    );
    return canvas.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}
export function TeamSettings({
  members,
  team,
  resetOrder,
  notes,
  note,
}: {
  members: Captain[];
  team: string;
  resetOrder: () => void;
  notes: Readonly<Record<string, string>>;
  note: (key: string, text: string) => void;
}) {
  const [p, save] = useStudio();
  const [error, warn] = useState("");
  const brand = p.brands[team] ?? { symbol: "◆", color: "#a998ff" };
  const patch = (update: Partial<Studio>) =>
    save((old) => ({ ...old, ...update }));
  const edit = (key: string, update: Profile) =>
    save((old) => ({
      ...old,
      profiles: { ...old.profiles, [key]: { ...old.profiles[key], ...update } },
    }));
  return (
    <div className="cp-stack">
      {team && (
        <div className="cp-options">
          <label>
            Project mark{" "}
            <input
              type="text"
              maxLength={3}
              value={brand.symbol}
              onChange={(e) =>
                patch({
                  brands: {
                    ...p.brands,
                    [team]: { ...brand, symbol: e.target.value },
                  },
                })
              }
            />
          </label>
          <label>
            Accent{" "}
            <input
              type="color"
              value={brand.color}
              onChange={(e) =>
                patch({
                  brands: {
                    ...p.brands,
                    [team]: { ...brand, color: e.target.value },
                  },
                })
              }
            />
          </label>
        </div>
      )}
      <p>
        Profiles are local. Names and roles here never change a thread or
        instruct its agent.
      </p>
      {members.map((c) => {
        const info = profileOf(c, p),
          key = identity(c.thread);
        return (
          <details key={c.key}>
            <summary>
              {info.alias} · {info.rank}
            </summary>
            <div className="cp-stack">
              <small>{c.thread.title}</small>
              <label>
                Display name
                <input
                  type="text"
                  value={p.profiles[c.key]?.alias ?? ""}
                  maxLength={48}
                  placeholder={suggested(c).alias}
                  onChange={(e) => edit(c.key, { alias: e.target.value })}
                />
              </label>
              <label>
                Role
                <select
                  value={info.rank}
                  onChange={(e) =>
                    edit(c.key, { rank: e.target.value as typeof info.rank })
                  }
                >
                  {ranks.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label>
                Private notes
                <Textarea
                  maxLength={16000}
                  value={notes[key] ?? ""}
                  onChange={(e) => note(key, e.target.value)}
                />
              </label>
              <div className="cp-options">
                {info.image && (
                  <img
                    src={info.image}
                    className="size-9 rounded-lg"
                    alt="Profile"
                  />
                )}
                <label className="cp-pill">
                  Choose PNG
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/png"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        edit(c.key, { image: await portrait(file) });
                        warn("");
                      } catch {
                        warn("Choose a valid PNG under 2 MB.");
                      }
                    }}
                  />
                </label>
                {info.image && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => edit(c.key, { image: "" })}
                  >
                    Use original
                  </Button>
                )}
              </div>
            </div>
          </details>
        );
      })}
      <Button type="button" variant="outline" onClick={resetOrder}>
        Reset manual order · Director first
      </Button>
      {(
        [
          ["follow", "Follow the open thread’s project"],
          ["activity", "Show current tool activity"],
          ["glow", "Animate working portraits"],
        ] as const
      ).map(([k, label]) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={p[k]}
            onChange={(e) => patch({ [k]: e.target.checked })}
          />{" "}
          {label}
        </label>
      ))}
      <h3>Notify me about</h3>
      {Object.entries({
        attention: "Questions and approvals",
        limited: "Usage limits",
        failed: "Errors",
        finished: "Completed runs",
      }).map(([k, label]) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={!!p.alerts[k]}
            onChange={(e) =>
              patch({ alerts: { ...p.alerts, [k]: e.target.checked } })
            }
          />{" "}
          {label}
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={p.desktop}
          onChange={async (e) => {
            if (!e.target.checked) {
              patch({ desktop: false });
              return;
            }
            try {
              if (
                typeof Notification !== "undefined" &&
                (await Notification.requestPermission()) === "granted"
              ) {
                patch({ desktop: true });
                warn("");
                return;
              }
            } catch {}
            warn(
              "Desktop notifications unavailable. In-app alerts still work.",
            );
          }}
        />{" "}
        Also notify on desktop while T3 is in the background
      </label>
      <p role="status">{error}</p>
    </div>
  );
}
