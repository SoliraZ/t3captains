import { useState, type ReactNode } from "react";
import { Clock3, ChevronDown, Activity } from "lucide-react";
import { resetText, tone, type Meter } from "./allowanceLogic";
import "./allowance.css";

type Account = {
  id: string;
  name: string;
  icon: ReactNode;
  meters: Meter[];
  notice?: string | undefined;
  checked?: string | undefined;
};
export function Allowance({
  accounts,
  active,
  now,
  link,
  details,
}: {
  accounts: Account[];
  active: string | null;
  now: number;
  link: ReactNode;
  details: (id: string) => ReactNode;
}) {
  const [chosen, select] = useState<string | null>(null);
  const [expanded, expand] = useState(false);
  const account =
    accounts.find((a) => a.id === (chosen ?? active)) ?? accounts[0];
  const all = account?.meters ?? [];
  const age = account?.checked ? now - Date.parse(account.checked) : 0;
  return (
    <section className="cp-usage" aria-label="Provider allowances">
      <div className="cp-heading">
        <Activity size={14} /> Usage <span>{link}</span>
      </div>
      {account ? (
        <div className="cp-surface">
          <div className="cp-providers" aria-label="Providers">
            {accounts.map((a) => (
              <button
                type="button"
                key={a.id}
                aria-pressed={account === a}
                aria-label={a.name}
                title={a.name}
                onClick={() => {
                  select(a.id);
                  expand(false);
                }}
              >
                {a.icon}
                {(account === a || accounts.length <= 2) && (
                  <span>{a.name}</span>
                )}
              </button>
            ))}
          </div>
          {account.notice && <p role="status">{account.notice}</p>}
          {age > 15 * 60000 && (
            <p>Last checked {new Date(account.checked!).toLocaleString()}</p>
          )}
          {(expanded ? all : all.slice(0, 2)).map((row, i) => {
            const expired = row.reset != null && row.reset <= now;
            const when = resetText(row.reset, now);
            const pct = Math.min(100, Math.max(0, row.left));
            return (
              <div
                key={row.id}
                className="cp-meter"
                data-tone={expired ? "expired" : tone(pct)}
                data-alt={i % 2}
              >
                <div className="cp-numbers">
                  <span title={row.label}>{row.label}</span>
                  {expired ? (
                    <small>Updating</small>
                  ) : (
                    <strong>
                      {Number(pct.toFixed(1))}% <small>left</small>
                    </strong>
                  )}
                </div>
                <div
                  className="cp-track"
                  {...(!expired
                    ? {
                        role: "meter",
                        "aria-label": row.label + " remaining",
                        "aria-valuenow": pct,
                        "aria-valuemin": 0,
                        "aria-valuemax": 100,
                      }
                    : {})}
                >
                  {!expired && <div style={{ width: pct + "%" }} />}
                </div>
                {when && (
                  <div
                    className="cp-reset"
                    title={new Date(row.reset!).toLocaleString()}
                  >
                    <Clock3 size={11} />
                    {!expired &&
                      (row.pooled ? "Next refill in " : "Resets in ")}
                    {when}
                    {!expired && (
                      <time dateTime={new Date(row.reset!).toISOString()}>
                        {new Date(row.reset!).toLocaleTimeString(undefined, {
                          ...(row.reset! - now >= 86400000
                            ? { weekday: "short" }
                            : {}),
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {!all.length && !account.notice && (
            <p>No limits reported for this provider.</p>
          )}
          <button
            type="button"
            className="cp-detail"
            onClick={() => expand(!expanded)}
            aria-expanded={expanded}
          >
            {expanded
              ? "Show less"
              : all.length > 2
                ? "View " + (all.length - 2) + " more & details"
                : "Account details"}
            <ChevronDown
              size={13}
              style={{ transform: expanded ? "rotate(180deg)" : undefined }}
            />
          </button>
          {expanded && <div className="cp-native">{details(account.id)}</div>}
        </div>
      ) : (
        <p>No connected providers.</p>
      )}
    </section>
  );
}
