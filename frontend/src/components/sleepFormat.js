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