import { test } from "node:test";
import assert from "node:assert/strict";
import { getSolarTerm } from "manseryeok";
import { getGapjaAt } from "@fullstackfamily/manseryeok";
import { age, solar, pillars, rank } from "../src/questions/calendar";
import { writeFileSync, mkdirSync } from "node:fs";

test("설, 입춘, 윤달, 윤년, 자시와 한국 서머타임", () => {
  const day = solar("20200229", "양력")!;
  assert.deepEqual(solar("20200401", "윤달 음력"), {
    year: 2020,
    month: 5,
    day: 23,
  });
  assert.equal(solar("20210401", "윤달 음력"), undefined);
  assert.equal(solar("20210229", "양력"), undefined);
  assert.equal(age(day, new Date("2024-02-28T15:00Z")), 4);
  assert.equal(
    pillars(solar("20200124", "양력")!).year,
    pillars(solar("20200125", "양력")!).year,
  );
  const around = (date: string, t: number) =>
    [t - 1, t].map((m) => pillars(solar(date, "양력")!, m));
  for (const [date, t] of [
    ["20191207", 1158],
    ["20221107", 1185],
    ["20210203", 1439],
  ] as const) {
    const [a, b] = around(date, t);
    assert.notEqual(a.month, b.month);
    if (date === "20210203") assert.notEqual(a.year, b.year);
  }
  const times = [1409, 1410, 1439].map((m) => pillars(day, m));
  const next = [0, 89, 90].map((m) =>
    pillars({ year: 2020, month: 3, day: 1 }, m),
  );
  assert.deepEqual(
    [...times, ...next].map((v) => v.hour[1]),
    [..."해자자자자축"],
  );
  assert.equal(times[0].day, times[2].day);
  assert.notEqual(times[2].day, next[0].day);
  assert.equal(times[2].hour, next[0].hour);
  assert.equal(pillars(day).hour, "");
  for (const year of [1955, 1987, 1988]) {
    const last = pillars({ year, month: 7, day: 4 });
    const midnight = pillars({ year, month: 7, day: 5 }, 10);
    assert.equal(last.day, midnight.day);
    assert.equal(midnight.hour[1], year === 1955 ? "자" : "해");
  }
});
test("월지 가중치, 답과 동점 순서", () => {
  const sample = { year: "갑인", month: "병자", day: "갑신", hour: "" };
  assert.deepEqual(rank(sample, []), [
    "learn",
    "self",
    "express",
    "lead",
    "practical",
  ]);
  assert.deepEqual(rank(sample, ["drawing", "collect", "moving"]), [
    "self",
    "learn",
    "express",
    "practical",
    "lead",
  ]);
  assert.equal(
    rank({ ...sample, hour: "병오" }, ["pretend", "drawing", "showing"])[0],
    "express",
  );
});
test("2019~2023 매일, 1950~2005 매월 표본 및 절입 전후 교차 검산", () => {
  let days = 0,
    terms = 0;
  const differences: string[] = [];
  const compare = (date: Date, boundary: boolean) => {
    const y = date.getUTCFullYear(),
      m = date.getUTCMonth() + 1,
      d = date.getUTCDate(),
      h = date.getUTCHours(),
      min = date.getUTCMinutes();
    const a = pillars({ year: y, month: m, day: d }, 60 * h + min);
    const b = getGapjaAt(y, m, d, h, min, { clock: "korea-legal" });
    const left = boundary ? a.year + a.month : a.day,
      right = boundary ? b.yearPillar + b.monthPillar : b.dayPillar;
    if (left !== right)
      differences.push(
        date.toISOString().slice(0, 16) + " " + left + " / " + right,
      );
    if (boundary) terms++;
    else days++;
  };
  for (let y = 1950; y <= 2023; y++) {
    if (y > 2005 && y < 2019) continue;
    for (let m = 0; m < 12; m++) {
      for (
        let d = 1;
        d <= (y < 2019 ? 1 : new Date(Date.UTC(y, m + 1, 0)).getUTCDate());
        d++
      )
        compare(new Date(Date.UTC(y, m, d, 12)), false);
      const instant = getSolarTerm(y, m * 2).date;
      const zone = new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Seoul",
        timeZoneName: "longOffset",
      })
        .formatToParts(instant)
        .find((p) => p.type === "timeZoneName")!.value;
      const [h, min] = zone.slice(4).split(":").map(Number);
      const kst = +instant + (h * 60 + min) * 60000;
      for (const delta of [-1, 0, 1])
        compare(new Date(kst + delta * 60000), true);
    }
  }
  const report = [
    "일주 " +
      days +
      "건, 연월주 " +
      terms +
      "건, 차이 " +
      differences.length +
      "건",
    "한국 시계  적용값 / 검산값",
    ...differences,
  ].join("\n");
  mkdirSync(".local", { recursive: true });
  writeFileSync(".local/calendar.txt", report);
  assert.equal(days, 2498);
  assert.equal(terms, 2196);
  assert.deepEqual(differences, [
    "1954-12-07T23:58 갑오병자 / 갑오을해",
    "1962-03-06T10:29 임인계묘 / 임인임인",
    "1972-08-07T19:28 임자무신 / 임자정미",
    "1975-04-05T19:01 을묘기묘 / 을묘경진",
    "1980-03-05T19:16 경신기묘 / 경신무인",
    "1981-11-07T21:08 신유기해 / 신유무술",
    "1988-10-08T11:44 무진신유 / 무진임술",
    "1990-11-08T01:23 경오병술 / 경오정해",
    "2001-03-05T21:32 신사신묘 / 신사경인",
  ]);
});
