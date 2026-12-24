import {
  calculateFourPillars,
  isValidSolarDate,
  lunarToSolar,
  type SolarDate,
} from "manseryeok";
import { characters, talents } from "@/products/story";

export type Calendar = "양력" | "음력" | "윤달 음력";
export function solar(
  value: string,
  calendar: Calendar,
): SolarDate | undefined {
  if (!/^\d{8}$/.test(value)) return;
  const year = Number(value.slice(0, 4)),
    month = Number(value.slice(4, 6)),
    day = Number(value.slice(6));
  if (year < 1901 || year > 2100) return;
  try {
    if (calendar !== "양력")
      return lunarToSolar(year, month, day, calendar === "윤달 음력");
    if (isValidSolarDate(year, month, day)) return { year, month, day };
  } catch {
    return;
  }
}
export function age(date: SolarDate, today = new Date()) {
  const now = new Date(+today + 9 * 3600000);
  return (
    now.getUTCFullYear() -
    date.year -
    Number(
      (now.getUTCMonth() + 1) * 100 + now.getUTCDate() <
        date.month * 100 + date.day,
    )
  );
}
const offsetFormat = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Seoul",
  timeZoneName: "longOffset",
});
function offset(instant: number) {
  const zone = offsetFormat
    .formatToParts(instant)
    .find((p) => p.type === "timeZoneName")!.value;
  const [hours, minutes] = zone.slice(4).split(":").map(Number);
  return hours * 60 + minutes;
}
function parts(date: Date) {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
  };
}
const stems = "갑을병정무기경신임계",
  branches = "자축인묘진사오미신유술해";
// Civil clock -> standard calendar day, absolute instant for terms, UTC+08:30 for hours.
export function pillars(date: SolarDate, minutes?: number) {
  const { year, month, day } = date;
  const clock = Date.UTC(year, month - 1, day, 0, minutes ?? 720);
  const standard =
    (clock >= Date.UTC(1954, 2, 21) && clock < Date.UTC(1961, 7, 10)) ||
    (clock >= Date.UTC(1908, 3, 1) && clock < Date.UTC(1912, 0, 1))
      ? 510
      : 540;
  const zone = offset(clock - standard * 60000);
  const dst = zone === standard + 60 ? 60 : 0;
  const actual = clock - (standard + dst) * 60000;
  const dayClock = new Date(clock - dst * 60000);
  const kst = actual + 540 * 60000;
  // KASI, issue #16 (2019 대설 and 2022 입동 both one minute earlier).
  const correction =
    kst === Date.UTC(2019, 11, 7, 19, 18) ||
    kst === Date.UTC(2022, 10, 7, 19, 45)
      ? 60000
      : 0;
  const term = calculateFourPillars(parts(new Date(kst + correction)));
  const daily = standard === 540 ? term : calculateFourPillars(parts(dayClock));
  const local = new Date(actual + 510 * 60000);
  const branch = Math.floor((local.getUTCHours() + 1) / 2) % 12;
  const stem =
    stems.indexOf(daily.dayString[0]) +
    Number(
      local.getUTCHours() === 23 &&
        local.getUTCDate() === dayClock.getUTCDate(),
    );
  return {
    year: term.yearString,
    month: term.monthString,
    day: daily.dayString,
    hour:
      minutes === undefined
        ? ""
        : stems[(stem * 2 + branch) % 10] + branches[branch],
  };
}
export function cast(date: SolarDate, minutes?: number) {
  const chart = pillars(date, minutes);
  return characters.find((c) => c.stem === chart.day[0])!.id;
}
const additions: Record<string, string> = {
  blocks: "self",
  drawing: "express",
  pretend: "express",
  books: "learn",
  outdoor: "self",
  nature: "learn",
  rules: "lead",
  collect: "practical",
  alone: "learn",
  together: "lead",
  showing: "express",
  moving: "self",
  asking: "learn",
};
const tie = ["express", "learn", "self", "practical", "lead"];
export function rank(chart: ReturnType<typeof pillars>, answers: string[]) {
  const day = Math.floor(stems.indexOf(chart.day[0]) / 2);
  const of = (pair: string, index: number) => {
    const element =
      index === 0
        ? Math.floor(stems.indexOf(pair[0]) / 2)
        : ["인묘", "사오", "진술축미", "신유", "해자"].findIndex((s) =>
            s.includes(pair[1]),
          );
    return talents[(element + 5 - day) % 5];
  };
  const month = of(chart.month, 1);
  const all = [
    of(chart.year, 0),
    of(chart.year, 1),
    of(chart.month, 0),
    month,
    month,
    of(chart.day, 1),
  ];
  if (chart.hour) all.push(of(chart.hour, 0), of(chart.hour, 1));
  const votes = answers.map((k) => additions[k]);
  const scores = Object.fromEntries(
    talents.map((k) => [
      k,
      {
        points: [...all, ...votes].filter((t) => t === k).length,
        votes: votes.filter((t) => t === k).length,
      },
    ]),
  );
  return [...tie].sort(
    (a, b) =>
      scores[b].points - scores[a].points ||
      Number(b === month) - Number(a === month) ||
      scores[b].votes - scores[a].votes,
  );
}
