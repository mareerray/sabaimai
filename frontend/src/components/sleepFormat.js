import { toHelsinkiDay } from "./helsinkiTime";

export const toLocalDay = toHelsinkiDay;

export function addDays(isoDate, amount) {
    const d = new Date(`${isoDate}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + amount);
    return d.toISOString().slice(0, 10);
}

export function shortDate(isoDate) {
    return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
    });
}

export function formatDuration(totalMinutes) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function getDayList(month, days) {
    if (month) {
        const [year, monthNumber] = month.split("-").map(Number);
        const count = new Date(year, monthNumber, 0).getDate();
        return Array.from(
            { length: count },
            (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`
        );
    }

    const today = toLocalDay(new Date());
    return Array.from({ length: days }, (_, i) => addDays(today, -(days - 1 - i)));
}