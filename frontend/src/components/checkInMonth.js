const helsinkiClock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
});

const monthAxisLabel = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
});

export function formatMonthAxisDate(value) {
    return monthAxisLabel.format(value);
}

export function getMonthlyPoints(logs, month, field) {
    const [year, monthNumber] = month.split("-").map(Number);
    const start = Date.UTC(year, monthNumber - 1, 1);
    const end = Date.UTC(year, monthNumber, 1);

    const entries = logs
        .filter((log) => log[field] != null)
        .map((log) => {
            const timestamp = new Date(log.created_at).getTime();
            if (!Number.isFinite(timestamp)) return null;

            const parts = Object.fromEntries(
                helsinkiClock.formatToParts(timestamp)
                    .filter(({ type }) => type !== "literal")
                    .map(({ type, value }) => [type, Number(value)])
            );

            return {
                ...log,
                timestamp,
                chartX: Date.UTC(
                    parts.year, parts.month - 1, parts.day,
                    parts.hour, parts.minute, parts.second
                ),
            };
        })
        .filter((entry) => entry && entry.chartX >= start && entry.chartX < end)
        .sort((a, b) => a.chartX - b.chartX || a.timestamp - b.timestamp);

    return { entries, domain: [start, end - 1] };
}