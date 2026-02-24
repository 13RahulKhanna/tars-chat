/**
 * Req 4: Format message timestamp.
 * - Today: time only (e.g. "2:34 PM")
 * - This year: date + time (e.g. "Feb 15, 2:34 PM")
 * - Other year: include year (e.g. "Feb 15, 2024, 2:34 PM")
 */
export function formatMessageTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  const sameYear = d.getFullYear() === now.getFullYear();
  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  if (sameDay) return time;
  const date = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  return `${date}, ${time}`;
}
