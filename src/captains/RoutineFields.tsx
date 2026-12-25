import type { ScheduledTaskSchedule } from "@t3tools/contracts";
import { useMessages } from "gt-react";

import { useClientSettings } from "../../hooks/useSettings";
import { scheduleLabel, weekdayShortLabel } from "../settings/scheduledTasksSettings.logic";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { PickList } from "./PickList";
import type { Cadence, RoutineDraft } from "./routines";

const CADENCES: ReadonlyArray<{ readonly value: Cadence; readonly label: string }> = [
  { value: "weekdays", label: "Every weekday" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Every week" },
  { value: "hourly", label: "Every few hours" },
];

/** "Weekdays at 9:00 AM", or "Every 4 hours" where the stock label counts minutes. */
export function useScheduleLabel() {
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  const m = useMessages();
  return (schedule: ScheduledTaskSchedule, timeZone?: string, runAt?: string | null): string => {
    const hours = schedule.type === "interval" ? schedule.everyMs / 3_600_000 : 0;
    if (hours >= 1 && Number.isInteger(hours)) return hours === 1 ? "Hourly" : `Every ${hours} h`;
    return scheduleLabel(schedule, timestampFormat, timeZone, runAt, m);
  };
}

const steps = (count: number, step: number) =>
  Array.from({ length: count }, (_, index) => String(index * step).padStart(2, "0"));
const HOURS = steps(24, 1).map((value) => ({ value, label: `${value} h` }));
const MINUTES = steps(12, 5);

/** A 24-hour time in two themed lists. A minute between two steps stays available. */
function TimePick(props: { readonly value: string; readonly onPick: (next: string) => void }) {
  const [hour = "09", minute = "00"] = props.value.split(":");
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();
  return (
    <div className="flex shrink-0 gap-1">
      <PickList
        className="w-19"
        label="Hour"
        value={hour}
        choices={HOURS}
        onPick={(next) => props.onPick(`${next}:${minute}`)}
      />
      <PickList
        className="w-16"
        label="Minute"
        value={minute}
        choices={minutes.map((value) => ({ value, label: value }))}
        onPick={(next) => props.onPick(`${hour}:${next}`)}
      />
    </div>
  );
}

/** `none` adds a "No routine" choice, which `value: null` stands for. */
export function RoutineFields(props: {
  readonly id: string;
  readonly value: RoutineDraft | null;
  readonly fallback: RoutineDraft;
  readonly none: boolean;
  readonly onChange: (next: RoutineDraft | null) => void;
}) {
  const { id, value, onChange } = props;
  const patch = (change: Partial<RoutineDraft>) =>
    onChange({ ...(value ?? props.fallback), ...change });
  return (
    <div className="grid gap-2">
      <div className="flex gap-2">
        <Select
          value={value?.cadence ?? "none"}
          onValueChange={(next) =>
            next === "none" ? onChange(null) : patch({ cadence: next as Cadence })
          }
        >
          <SelectTrigger id={id} className="flex-1">
            <SelectValue>
              {CADENCES.find((cadence) => cadence.value === value?.cadence)?.label ?? "No routine"}
            </SelectValue>
          </SelectTrigger>
          <SelectPopup>
            {props.none ? <SelectItem value="none">No routine</SelectItem> : null}
            {CADENCES.map((cadence) => (
              <SelectItem key={cadence.value} value={cadence.value}>
                {cadence.label}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
        {value?.cadence === "weekly" ? (
          <Select
            value={String(value.weekday)}
            onValueChange={(next) => patch({ weekday: Number(next) })}
          >
            <SelectTrigger aria-label="Day" className="w-24">
              <SelectValue>{weekdayShortLabel(value.weekday)}</SelectValue>
            </SelectTrigger>
            <SelectPopup>
              {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                <SelectItem key={day} value={String(day)}>
                  {weekdayShortLabel(day)}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        ) : null}
        {value === null ? null : value.cadence === "hourly" ? (
          <Input
            type="number"
            aria-label="Hours between runs"
            min={1}
            max={168}
            className="w-24"
            value={String(value.everyHours)}
            onChange={(event) => patch({ everyHours: Number(event.target.value) })}
          />
        ) : (
          <TimePick value={value.timeOfDay} onPick={(timeOfDay) => patch({ timeOfDay })} />
        )}
      </div>
      {value === null ? null : (
        <Textarea
          aria-label="What to do on each run"
          dir="auto"
          rows={2}
          value={value.prompt}
          onChange={(event) => patch({ prompt: event.target.value })}
        />
      )}
    </div>
  );
}

export const isRoutineValid = (draft: RoutineDraft) =>
  draft.prompt.trim().length > 0 &&
  (draft.cadence === "hourly" ? draft.everyHours >= 1 : /^\d{2}:\d{2}$/u.test(draft.timeOfDay));
