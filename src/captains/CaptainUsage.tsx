import { useAtomValue } from "@effect/atom-react";
import { resolveProvidersForCwd } from "@t3tools/client-runtime/providerSkills";
import { remainingPercent } from "@t3tools/shared/usageLimits";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";
import { Link } from "@tanstack/react-router";
import { useMessages } from "gt-react";
import { ArrowUpRight } from "lucide-react";
import type { ComponentProps } from "react";
import { useNowMinute } from "../../hooks/useNowMinute";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../../state/server";
import { ProviderInstanceIcon } from "../chat/ProviderInstanceIcon";
import { ThreadDetailsUsage } from "../chat/ThreadDetailsUsage";
import {
  resolveThreadDetailsLimits,
  resolveThreadHttpQuotas,
  nextPoolReset,
} from "../chat/ThreadDetailsUsage.logic";
import { providerClients } from "../settings/providerDriverMeta";
import {
  readUsagePagePreferences,
  saveUsagePagePreferences,
} from "../usage/usagePagePreferences";
import { Allowance } from "./Allowance";
import type { Meter } from "./allowanceLogic";

export function CaptainUsage(props: ComponentProps<typeof ThreadDetailsUsage>) {
  const { environmentId, cwd, model, sources, providerInstanceId } = props;
  const providers = resolveProvidersForCwd(
    useAtomValue(serverEnvironment.providersValueAtom(environmentId)) ??
      EMPTY_SERVER_PROVIDERS,
    cwd,
  );
  const now = Date.parse(useNowMinute() + ":00Z");
  const m = useMessages();
  const accounts = providers.flatMap((provider) => {
    const id = provider.instanceId;
    const current = id === providerInstanceId;
    const report = resolveThreadDetailsLimits(
      id,
      current ? model : null,
      providers,
      sources,
      now,
    );
    const extras = resolveThreadHttpQuotas(id, sources);
    if (!current && !report && !extras.length) return [];
    const limits = report?.kind === "instance" ? report.limits : undefined;
    const notice = limits ? limitsNotice(limits, m) : null;
    const windows =
      report?.kind === "pool"
        ? report.windows
        : notice && limits?.unavailable?.reason !== "probeFailed"
          ? []
          : (limits?.windows ?? []);
    const meters: Meter[] = windows.map((w) => {
      const pooled = "members" in w;
      return {
        id: w.kind + ":" + w.id,
        label:
          !pooled &&
          w.kind === "session" &&
          w.windowDurationMins === 300 &&
          /^session$/i.test(w.label)
            ? "5-hour session"
            : w.label,
        pooled,
        left: pooled ? w.remainingPercent : remainingPercent(w),
        reset: pooled
          ? nextPoolReset(w, now)?.at
          : w.resetsAt
            ? Date.parse(w.resetsAt)
            : undefined,
      };
    });
    for (const { key, accountLabel, window: w } of extras)
      meters.push({
        id: key,
        label: [accountLabel, w.label].filter(Boolean).join(" · "),
        left: remainingPercent(w),
        reset: w.resetsAt ? Date.parse(w.resetsAt) : undefined,
      });
    const name =
      provider.displayName?.trim() ||
      providerClients.get(provider.driver)?.label ||
      provider.driver;
    return [
      {
        id,
        name,
        meters,
        checked: limits?.checkedAt,
        notice: limits?.needsUsageAccess
          ? "Open account details to allow access."
          : limits?.unavailable?.reason === "probeFailed" && meters.length
            ? "Refresh failed · last reported limits"
            : (notice ?? undefined),
        icon: (
          <ProviderInstanceIcon
            driverKind={provider.driver}
            displayName={name}
            iconClassName="size-4"
          />
        ),
      },
    ];
  });
  return (
    <Allowance
      key={JSON.stringify([environmentId, providerInstanceId])}
      active={providerInstanceId}
      accounts={accounts}
      now={now}
      link={
        <Link
          to="/usage"
          onClick={() =>
            saveUsagePagePreferences({
              ...readUsagePagePreferences(),
              metric: "limits",
            })
          }
        >
          All usage <ArrowUpRight size={13} />
        </Link>
      }
      details={(id) => {
        const selected = providers.find((p) => p.instanceId === id);
        return selected ? (
          <ThreadDetailsUsage
            {...props}
            providerInstanceId={selected.instanceId}
            model={id === providerInstanceId ? model : null}
          />
        ) : null;
      }}
    />
  );
}
