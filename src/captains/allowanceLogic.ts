export type Meter = {
  id: string;
  label: string;
  left: number;
  reset?: number | undefined;
  pooled?: boolean;
};
export function resetText(reset: number | undefined, now: number) {
  if (!reset || !Number.isFinite(reset)) return "";
  if (reset <= now) return "Awaiting refresh";
  const minutes = Math.ceil((reset - now) / 60000);
  if (minutes < 60) return minutes + "m";
  if (minutes < 1440)
    return Math.floor(minutes / 60) + "h " + (minutes % 60) + "m";
  return (
    Math.floor(minutes / 1440) + "d " + Math.floor((minutes % 1440) / 60) + "h"
  );
}
export const tone = (left: number) =>
  left <= 10 ? "critical" : left <= 25 ? "low" : "normal";
