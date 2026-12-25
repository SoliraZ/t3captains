import { cn } from "~/lib/utils";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";

export type Choice = { readonly value: string; readonly label: string };

/** T3 Code's own menu, so every Captains list follows the active theme. */
export function PickList({
  label,
  value,
  choices,
  onPick,
  fallback,
  className,
}: {
  readonly label: string;
  readonly value: string;
  readonly choices: readonly Choice[];
  readonly onPick: (value: string) => void;
  /** Shown when the value is no longer one of the choices. */
  readonly fallback?: string;
  readonly className?: string;
}) {
  const shown = choices.find((choice) => choice.value === value)?.label ?? fallback ?? value;
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next !== null) onPick(next);
      }}
    >
      <SelectTrigger aria-label={label} title={shown} className={cn("min-w-0", className)}>
        <SelectValue>{shown}</SelectValue>
      </SelectTrigger>
      <SelectPopup alignItemWithTrigger={false} className="max-w-80">
        {choices.map((choice) => (
          <SelectItem key={choice.value} value={choice.value}>
            <span className="block truncate" title={choice.label}>
              {choice.label}
            </span>
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}
