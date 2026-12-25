// 「방문 분석 끄기」는 이 브라우저의 저장소에만 남긴다. 서버로 보내지 않는다.
export const measurementId = "G-RV7MJF3MGZ";
const key = "ae-visit-off";
const cookie = /^(_ga|_ga_.+|_gid|_gat.*|_clck|_clsk)$/;

export function visitsOff() {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

// gtag.js는 이 값이 true이면 아무것도 보내지 않는다. 문서를 닫을 때까지 유지한다.
export function stopGoogle() {
  (window as unknown as Record<string, boolean>)[
    "ga-disable-" + measurementId
  ] = true;
}

function clearCookies() {
  const labels = location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < labels.length - 1; i++) {
    const domain = labels.slice(i).join(".");
    domains.push("; domain=" + domain, "; domain=." + domain);
  }
  for (const pair of document.cookie.split("; ")) {
    const name = pair.split("=")[0];
    if (!cookie.test(name)) continue;
    for (const domain of domains)
      document.cookie = name + "=; max-age=0; path=/" + domain;
  }
}

export function setVisitsOff(off: boolean) {
  if (off) {
    stopGoogle();
    clearCookies();
  }
  try {
    if (off) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function onVisitsOff(stop: () => void) {
  addEventListener("storage", (e) => {
    if (e.key === key && e.newValue === "1") stop();
  });
}
