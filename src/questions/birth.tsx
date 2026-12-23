"use client";
import { useState } from "react";
import { calculateFourPillars } from "manseryeok";

// Only the computed eight characters leave this component.
export function Birth({
  saved,
  onChange,
}: {
  saved?: string;
  onChange: (value: string) => void;
}) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [unknown, setUnknown] = useState(true);
  const [changed, setChanged] = useState(false);
  const today = new Date();
  const max = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  function update(dayValue: string, clock: string, skip: boolean) {
    setChanged(true);
    setDate(dayValue);
    setTime(clock);
    setUnknown(skip);
    if (
      !dayValue ||
      dayValue < "1901-01-01" ||
      dayValue > max ||
      (!skip && !clock)
    )
      return onChange("");
    const [year, month, day] = dayValue.split("-").map(Number);
    const [hour, minute] = (skip ? "12:00" : clock).split(":").map(Number);
    try {
      const p = calculateFourPillars({ year, month, day, hour, minute });
      onChange(p.yearHanja + p.monthHanja + p.dayHanja + p.hourHanja);
    } catch {
      onChange("");
    }
  }
  return (
    <>
      {saved && !changed && (
        <p className="mb-4 text-label">
          저장한 값으로 계속하거나 생일을 다시 입력해 주세요.
        </p>
      )}
      <label className="block text-label">
        양력 생일
        <input
          className="field mt-2"
          type="date"
          min="1901-01-01"
          max={max}
          value={date}
          onChange={(e) => update(e.target.value, time, unknown)}
        />
      </label>
      {date && (date > max || date < "1901-01-01") && (
        <p className="error" role="alert">
          1901년부터 오늘까지의 날짜를 입력해 주세요.
        </p>
      )}
      <label className="mt-3 flex min-h-14 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={unknown}
          onChange={(e) => update(date, time, e.target.checked)}
        />
        태어난 시간을 몰라요
      </label>
      {!unknown && (
        <label className="block text-label">
          태어난 시간
          <input
            className="field mt-2"
            type="time"
            value={time}
            onChange={(e) => update(date, e.target.value, false)}
          />
        </label>
      )}
    </>
  );
}
