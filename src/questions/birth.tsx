import { age, solar, type Calendar } from "./calendar";
export type Birthday = { calendar: Calendar; value: string };
export const empty: Birthday = { calendar: "양력", value: "" };
export function birthError(b: Birthday, parent: boolean) {
  const date = solar(b.value, b.calendar);
  if (!date) return "달력에 없는 날이에요. 양력, 음력을 확인해 주세요";
  const years = age(date);
  if (years < 0) return "오늘보다 뒤의 날짜는 입력할 수 없어요.";
  if (parent && years < 14) return "만 14세 이상인 보호자만 입력할 수 있어요.";
  return "";
}
export function Birth({
  value: b,
  change,
  error,
}: {
  value: Birthday;
  change: (b: Birthday) => void;
  error: string;
}) {
  return (
    <>
      <fieldset className="flex gap-2">
        <legend className="sr-only">달력</legend>
        {(["양력", "음력", "윤달 음력"] as const).map((calendar) => (
          <label key={calendar} className="choice flex-1 justify-center">
            <input
              className="sr-only"
              name="calendar"
              type="radio"
              checked={b.calendar === calendar}
              onChange={() => change({ ...b, calendar })}
            />
            {calendar}
          </label>
        ))}
      </fieldset>
      <label className="mt-5 block">
        {b.calendar} 생일
        <input
          value={b.value}
          onChange={(e) =>
            change({
              ...b,
              value: e.target.value.replace(/\D/g, "").slice(0, 8),
            })
          }
          autoComplete="off"
          inputMode="numeric"
          className="field mt-2 tabular-nums"
          aria-invalid={!!error}
          aria-describedby="birth-help error"
          placeholder="예: 20200401"
        />
      </label>
      <p className="mt-2 text-label text-ink-sub" id="birth-help">
        연도 네 자리, 월과 일은 두 자리씩 적어 주세요. 한국 시각으로 적어
        주세요.
      </p>
    </>
  );
}
export type Time = { mode: string; clock: string; slot: string };
export const unknown: Time = { mode: "", clock: "", slot: "" };
export function minutes(time: Time) {
  if (time.mode === "대략 알아요") return Number(time.slot);
  if (time.mode === "정확히 알아요") {
    const [h, m] = time.clock.split(":").map(Number);
    return h * 60 + m;
  }
}
function display(m: number) {
  return (
    String(Math.floor(m / 60) % 24).padStart(2, "0") +
    ":" +
    String(m % 60).padStart(2, "0")
  );
}
export function BirthTime({
  value,
  change,
}: {
  value: Time;
  change: (v: Time) => void;
}) {
  return (
    <div className="space-y-3">
      {["정확히 알아요", "대략 알아요", "태어난 시간을 몰라요"].map((mode) => (
        <label className="choice" key={mode}>
          {mode}
          <input
            type="radio"
            name="mode"
            checked={value.mode === mode}
            onChange={() => change({ ...value, mode })}
          />
        </label>
      ))}
      {value.mode === "정확히 알아요" && (
        <label className="block">
          태어난 시간 (한국 시각)
          <input
            autoComplete="off"
            className="field mt-2"
            type="time"
            value={value.clock}
            onChange={(e) => change({ ...value, clock: e.target.value })}
          />
        </label>
      )}
      {value.mode === "대략 알아요" && (
        <label className="block">
          시간대 (한국 시각)
          <select
            className="field mt-2"
            value={value.slot}
            onChange={(e) => change({ ...value, slot: e.target.value })}
          >
            <option value="">두 시간 범위를 골라 주세요</option>
            {Array.from({ length: 12 }, (_, i) => {
              const t = i * 120 + 30;
              return (
                <option key={i} value={t}>
                  {display(t + 1380)} ~ {display(t + 59)}
                </option>
              );
            })}
          </select>
        </label>
      )}
    </div>
  );
}
