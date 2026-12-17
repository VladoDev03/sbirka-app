export const HangoutFields = () => (
  <>
    <label className="block">Where<input name="location" required maxLength={200} /></label>
    <label className="block">When<input name="dateTime" type="datetime-local" required /></label>
    <label className="block">Notes (optional)<input name="description" maxLength={1000} /></label>
  </>
);

export const readHangout = (f: FormData) => ({
  location: String(f.get("location")),
  dateTime: new Date(String(f.get("dateTime"))).toISOString(),
  description: String(f.get("description")) || undefined,
});

export const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
