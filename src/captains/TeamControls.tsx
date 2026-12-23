import { useAtomValue } from "@effect/atom-react";
import { useRef, useState } from "react";
import * as S from "effect/Schema";
import type { ModelSelection } from "@t3tools/contracts";
import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import { providerInstanceEntriesFor } from "../../providerInstances";
import { providersIgnoringCheckedAtAtom } from "../../state/server";
import { useEnvironmentSettings } from "../../hooks/useSettings";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import type { Captain } from "./captains.logic";
import {
  eligible,
  commands,
  effortFor,
  prompts,
  selectionFor,
  type Action,
  profileOf,
} from "./studioLogic";
import type { useCaptainActions } from "./useCaptainActions";
import { useStudio } from "./useStudio";
export type Runner = ReturnType<typeof useCaptainActions>["sendTeamAction"];
type Plan = {
  action: Action;
  text: string;
  targets: Captain[];
  selection?: ModelSelection;
};
type Props = {
  members: Captain[];
  run: Runner;
  busy: boolean;
  lock: (value: boolean) => void;
};
const presets = S.Array(S.Struct({ model: S.String, effort: S.String }));
function ModelControls({
  captain,
  review,
}: {
  captain: Captain;
  review: (plan: Plan) => void;
}) {
  const t = captain.thread;
  const current = t.modelSelection;
  const settings = useEnvironmentSettings(t.environmentId);
  const providers = useAtomValue(
    providersIgnoringCheckedAtAtom(t.environmentId),
  );
  const entry = providerInstanceEntriesFor(
    providers,
    settings,
    t.projectId,
  ).find(
    (e) => e.enabled && e.isAvailable && e.instanceId === current.instanceId,
  );
  const [slug, pick] = useState(current.model);
  const model = entry?.models.find((m) => m.slug === slug);
  const descriptor = effortFor(model);
  const [level, setLevel] = useState<string | null>(null);
  const effort =
    level ??
    String(current.options?.find((o) => o.id === descriptor?.id)?.value ?? "");
  const [saved, save] = useLocalStorage(
    "t3code:captains:presets:" +
      JSON.stringify([t.environmentId, current.instanceId]),
    [],
    presets,
  );
  if (!entry) return <p>Provider unavailable. Reconnect in T3 first.</p>;
  const selection = model
    ? selectionFor(
        current,
        model,
        effort,
        entry.models.find((m) => m.slug === current.model),
      )
    : null;
  return (
    <div className="cp-stack">
      <p>
        Current provider · {entry.displayName}. Only idle captains can change
        models. A model change can affect how the provider continues the
        session.
      </p>
      {saved.length > 0 && (
        <div className="cp-options">
          {saved.map((p) => (
            <button
              type="button"
              className="cp-pill"
              key={JSON.stringify(p)}
              onClick={() => {
                pick(p.model);
                setLevel(p.effort);
              }}
            >
              {p.model} · {p.effort || "Default"}
            </button>
          ))}
        </div>
      )}
      <label>
        Model
        <select
          value={slug}
          onChange={(e) => {
            pick(e.target.value);
            setLevel("");
          }}
        >
          {!model && (
            <option value={slug} disabled>
              {slug} unavailable
            </option>
          )}
          {entry.models.map((m) => (
            <option key={m.slug} value={m.slug}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      {descriptor?.type === "select" ? (
        <label>
          Reasoning
          <select value={effort} onChange={(e) => setLevel(e.target.value)}>
            <option value="">Provider default</option>
            {descriptor.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>No adjustable reasoning levels reported for this model.</p>
      )}
      <div className="cp-options">
        <Button
          type="button"
          variant="outline"
          disabled={!selection}
          onClick={() =>
            save((prev) =>
              [
                { model: slug, effort },
                ...prev.filter((p) => p.model !== slug || p.effort !== effort),
              ].slice(0, 6),
            )
          }
        >
          Save preset
        </Button>
        <Button
          type="button"
          disabled={!selection || !eligible(t, "model")}
          onClick={() =>
            selection &&
            review({
              action: "model",
              targets: [captain],
              selection,
              text:
                current.model +
                " → " +
                slug +
                " · " +
                (effort || "Default reasoning"),
            })
          }
        >
          Review model change
        </Button>
      </div>
    </div>
  );
}
export function TeamControls({ members, run, busy, lock }: Props) {
  const [studio] = useStudio();
  const [action, choose] = useState<Action>("report");
  const [message, setMessage] = useState("");
  const [selected, set] = useState<string[]>([]);
  const [plan, review] = useState<Plan | null>(null);
  const [result, report] = useState("");
  const sending = useRef(false);
  const available = members.filter((c) => eligible(c.thread, action));
  const targets = available.filter((c) => selected.includes(c.key));
  const chosen = members.find((c) => selected.includes(c.key));
  const text =
    action === "broadcast"
      ? message.trim()
      : action === "interrupt"
        ? "This stops the current run immediately. Partial edits may remain. Resume sends a new request in the same thread."
        : action === "model"
          ? ""
          : prompts[action];
  async function execute() {
    if (!plan || sending.current) return;
    sending.current = true;
    lock(true);
    const results: string[] = [];
    try {
      for (const c of plan.targets) {
        let ok = false;
        try {
          ok = await run(c.thread, plan.action, plan.text, plan.selection);
        } catch {
          /* A partial failure must never resubmit other recipients. */
        }
        results.push(
          profileOf(c, studio).alias +
            (ok ? " · accepted" : " · skipped or failed"),
        );
      }
      report(results.join(" / "));
      review(null);
      set([]);
      setMessage("");
    } finally {
      lock(false);
      sending.current = false;
    }
  }
  if (plan)
    return (
      <div className="cp-stack">
        <h3>Confirm · {commands[plan.action]}</h3>
        {plan.targets.map((c) => (
          <p key={c.key}>
            {c.thread.title} · {c.thread.id}
          </p>
        ))}
        <div className="cp-review">{plan.text}</div>
        {plan.action === "finish" && (
          <p>
            Sends guidance to the running agent. It cannot enforce a stop or
            cancel queued work.
          </p>
        )}
        {!["model", "interrupt"].includes(plan.action) && (
          <p>
            Uses your provider allowance. Progress requests and team messages
            queue behind active work.
          </p>
        )}
        <div className="cp-options">
          <Button
            type="button"
            disabled={busy}
            variant="outline"
            onClick={() => review(null)}
          >
            Back
          </Button>
          <Button
            type="button"
            disabled={busy}
            variant={plan.action === "interrupt" ? "destructive" : "default"}
            onClick={() => void execute()}
          >
            {busy ? "Applying…" : "Confirm for " + plan.targets.length}
          </Button>
        </div>
      </div>
    );
  return (
    <div className="cp-stack">
      <label>
        Team action
        <select
          value={action}
          onChange={(e) => {
            choose(e.target.value as Action);
            set([]);
            report("");
          }}
        >
          {Object.entries(commands).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {members.map((c) => {
        const disabled = action !== "model" && !eligible(c.thread, action);
        return (
          <label className="cp-recipient" key={c.key} title={c.thread.title}>
            <input
              type={action === "model" ? "radio" : "checkbox"}
              name="recipients"
              disabled={disabled}
              checked={selected.includes(c.key)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? action === "model"
                      ? [c.key]
                      : [...selected, c.key]
                    : selected.filter((k) => k !== c.key),
                )
              }
            />
            <span>{profileOf(c, studio).alias}</span>
            <small>{resolveThreadListStatus(c.thread)}</small>
          </label>
        );
      })}
      {action === "model" ? (
        chosen && (
          <ModelControls
            key={chosen.key + JSON.stringify(chosen.thread.modelSelection)}
            captain={chosen}
            review={review}
          />
        )
      ) : (
        <>
          {action === "broadcast" ? (
            <Textarea
              placeholder="Message for the selected captains"
              maxLength={8000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          ) : (
            <p>{text}</p>
          )}
          <div className="cp-options">
            <Button
              type="button"
              variant="outline"
              onClick={() => set(available.map((c) => c.key))}
            >
              Select eligible
            </Button>
            <Button
              type="button"
              disabled={!targets.length || !text}
              onClick={() => review({ action, targets, text })}
            >
              Review · {targets.length}
            </Button>
          </div>
        </>
      )}
      <p role="status">{result}</p>
    </div>
  );
}
