/**
 * A capture screen chooses a date, not an instant. Normalising that date to
 * midnight UTC is what makes the natural key
 * `(organization, template, player, recorded_at)` behave as "one response per
 * athlete per session": resubmitting Tuesday corrects Tuesday instead of
 * writing a second row. It must never be derived from the current time.
 */
export function toRecordedAt(dateInputValue: string): string {
  return `${dateInputValue}T00:00:00.000Z`;
}

/** Today in the `yyyy-mm-dd` shape an `input[type=date]` expects. */
export function todayAsDateInput(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
