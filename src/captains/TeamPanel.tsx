import { useState } from "react";
import * as Schema from "effect/Schema";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Textarea } from "../ui/textarea";
import type { CaptainSidebarProps } from "./CaptainSidebar";
import { captainGroupId, isOwnRow, type Captain } from "./captains.logic";
import {
  identity,
  teamId,
  snapshot,
  parseBackup,
  type Snapshot,
} from "./teams";
import { useSidebarOptions } from "./sidebarOptions";
import type { useCaptainActions } from "./useCaptainActions";

const Notes = Schema.Record(Schema.String, Schema.String);
const empty: typeof Notes.Type = {};
type Props = Pick<CaptainSidebarProps, "threads" | "projectOf"> & {
  captains: readonly Captain[];
  team: string;
  select: (id: string) => void;
  machineOf: (id: Captain["thread"]["environmentId"]) => string | undefined;
  promote: ReturnType<typeof useCaptainActions>["promote"];
};
export function TeamPanel({
  captains,
  team,
  threads,
  select,
  projectOf,
  machineOf,
  promote,
}: Props) {
  const { options, changeOptions } = useSidebarOptions();
  const [notes, setNotes] = useLocalStorage(
    "t3code:captains:notes:v1",
    empty,
    Notes,
  );
  const [open, setOpen] = useState(false);
  const [backup, setBackup] = useState<Snapshot | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const teams = new Map(
    captains.map(({ thread: t }) => [
      teamId(t),
      [projectOf(t)?.title ?? "No project", machineOf(t.environmentId)]
        .filter(Boolean)
        .join(" · "),
    ]),
  );
  function download() {
    try {
      const text = JSON.stringify(
        snapshot(captains, options, team, notes),
        null,
        2,
      );
      parseBackup(text);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      link.download =
        "captains-" + new Date().toISOString().replaceAll(":", "-") + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setStatus("Export requested. Check Downloads before closing.");
    } catch {
      setStatus("Could not export. Check the profile data and backup size.");
    }
  }
  const index = new Map((backup ? threads : []).map((t) => [identity(t), t]));
  const plan =
    backup?.profiles.map((p) => {
      const thread = index.get(identity(p));
      const eligible =
        thread &&
        isOwnRow(thread) &&
        (!thread.group || thread.group.id === captainGroupId(thread.id));
      return { p, thread: eligible ? thread : null };
    }) ?? [];
  async function restore() {
    if (!backup || busy) return;
    setBusy(true);
    let done = 0,
      skipped = 0;
    try {
      for (const { thread, p } of plan) {
        if (!thread) {
          skipped++;
          continue;
        }
        const ok = await promote(
          thread,
          {
            name: thread.title,
            role: p.role,
            look: p.look,
            section: p.section,
            tile: p.tile,
          },
          { job: null, machine: "", project: null },
        );
        if (!ok) {
          skipped++;
          continue;
        }
        done++;
      }
      setNotes((current) => ({
        ...current,
        ...Object.fromEntries(
          backup.profiles.map((p) => [identity(p), p.notes]),
        ),
      }));
      changeOptions(backup.options);
      select(backup.team);
      setStatus(
        "Restored " +
          done +
          " profiles. Skipped " +
          skipped +
          ". Crew links are listed for manual review.",
      );
      setBackup(null);
    } catch {
      setStatus(
        "Restore interrupted after " +
          done +
          " profiles. Check the sidebar before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="captains-team">
      <select
        aria-label="Captain team"
        value={team}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">All teams</option>
        {[...teams].map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => {
          setStatus("");
          setBackup(null);
          setOpen(true);
        }}
      >
        Backup
      </button>
      {open ? (
        <Dialog
          open
          onOpenChange={(v) => {
            if (!busy) setOpen(v);
          }}
        >
          <DialogPopup className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Teams and recovery</DialogTitle>
              <DialogDescription>
                Export all loaded captains, their project and active crew
                references, local notes and display settings. Files are plain
                text. Chats, credentials and model sessions are excluded.
              </DialogDescription>
            </DialogHeader>
            <DialogPanel className="grid gap-3 text-sm">
              <fieldset disabled={busy} className="grid gap-3">
                <Button type="button" onClick={download}>
                  Export {captains.length} profiles
                </Button>
                <label>
                  Preview backup
                  <input
                    className="block w-full"
                    type="file"
                    accept=".json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      setBackup(null);
                      setStatus("");
                      if (!file) return;
                      setBusy(true);
                      try {
                        if (file.size > 8000000) throw Error();
                        setBackup(parseBackup(await file.text()));
                      } catch {
                        setStatus(
                          "Invalid, oversized or incompatible file. No changes made.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
                {backup ? (
                  <>
                    <p>
                      Restore display settings and notes, regroup matching
                      threads, apply pinning and turn off auto-settle for
                      restored captains. No prompts will be sent. Unavailable or
                      differently grouped threads are skipped.
                    </p>
                    {plan.map(({ p, thread }) => (
                      <details key={identity(p)}>
                        <summary>
                          {thread ? "Restore" : "Skip"} · {p.name} · {p.role}
                        </summary>
                        <p className="break-all">
                          {p.environmentId} / {p.projectId} / {p.id}
                        </p>
                        <p>{p.notes}</p>
                        {p.crew.map((r) => (
                          <p className="break-all" key={identity(r)}>
                            Crew ·{" "}
                            {index.get(identity(r))?.title ?? identity(r)}
                          </p>
                        ))}
                      </details>
                    ))}
                    <Button type="button" onClick={() => void restore()}>
                      Restore {plan.filter((row) => row.thread).length} matching
                      profiles and settings
                    </Button>
                  </>
                ) : null}
                <p role="status">{status}</p>
                <details>
                  <summary>Local role notes</summary>
                  {captains.map((c) => {
                    const key = identity(c.thread);
                    return (
                      <label key={key}>
                        {c.thread.title}
                        <Textarea
                          maxLength={16000}
                          value={notes[key] ?? ""}
                          onChange={(e) => {
                            const text = e.target.value;
                            setNotes((prev) => ({ ...prev, [key]: text }));
                          }}
                        />
                      </label>
                    );
                  })}
                </details>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Close
                </Button>
              </fieldset>
            </DialogPanel>
          </DialogPopup>
        </Dialog>
      ) : null}
    </div>
  );
}
