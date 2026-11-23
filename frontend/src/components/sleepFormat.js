export const toLocalDay = (value) =>
    new Date(value).toLocaleDateString("sv-SE"); // gives YYYY-MM-DD

export function addDays(isoDate, amount) {
    const d = new Date(`${isoDate}T12:00:00`); // noon avoids clock-change issues
    d.setDate(d.getDate() + amount);
    return toLocalDay(d);
}

export function shortDate(isoDate) {
    return new Date(`${isoDate}T12:00:00`).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
    });
}

export function formatDuration(totalMinutes) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return m === 0 ? `${h} h` : `${h} h ${m} min`;
}