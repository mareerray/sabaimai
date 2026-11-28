const TIME_ZONE = "Europe/Helsinki";

const dayFormatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

// "2026-11-25" in Helsinki, for any date or timestamp
export const toHelsinkiDay = (value = new Date()) =>
    dayFormatter.format(new Date(value));

// Friendly time, e.g. for check-in lists
export function formatHelsinkiTime(value, options = {}) {
    return new Date(value).toLocaleString(undefined, {
        timeZone: TIME_ZONE,
        ...options,
    });
}

const clockFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
});

// Helsinki wall-clock time, written as a UTC number for chart axes
export function toHelsinkiChartX(value) {
    const parts = Object.fromEntries(
        clockFormatter
            .formatToParts(new Date(value))
            .filter(({ type }) => type !== "literal")
            .map(({ type, value: part }) => [type, Number(part)])
    );

    return Date.UTC(
        parts.year, parts.month - 1, parts.day,
        parts.hour, parts.minute, parts.second
    );
}