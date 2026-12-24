// 도안 15종. 서버(빌드)와 브라우저에서 같이 쓴다. 결과는 A4 비율 SVG 문자열.
type Sheet = [
  title: string,
  description: string,
  draw: (seed?: number) => string,
];
export function drawSheets(
  slug: string,
  name = "",
  seeds: Record<number, number> = {},
) {
  const titleStyle =
      'style="font-family:var(--font-paperlogy),sans-serif" font-weight="600" fill="var(--color-ink)"',
    bodyStyle = 'fill="var(--color-ink-sub)"';
  const esc = (s: string | number) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
    );

  const raw = () => name.trim().slice(0, 8);
  const childName = () => {
    const n = raw();
    if (!n) return "우리 아이";
    const c = n.charCodeAt(n.length - 1) - 44032;
    return esc(n) + (c >= 0 && c < 11172 && c % 28 ? "이" : "");
  };
  let uid = 0;
  const im = (k: string) => "/library/" + k + ".jpg";
  const face = (k: string, x: number, y: number, s: number) => {
    const id = "c" + ++uid;
    return `<clipPath id="${id}"><circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s / 2}"/></clipPath><image href="${im(k)}" x="${x}" y="${y}" width="${s}" height="${s}" clip-path="url(#${id})"/>`;
  };
  const t = (
    x: number,
    y: number,
    s: number,
    txt: string | number,
    a = "start",
    extra = "",
  ) =>
    `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${a}" ${titleStyle} ${extra}>${txt}</text>`;
  const n = (
    x: number,
    y: number,
    s: number,
    txt: string | number,
    a = "start",
  ) =>
    `<text x="${x}" y="${y}" font-size="${s}" text-anchor="${a}" ${bodyStyle}>${txt}</text>`;
  const page = (title: string, sub: string, body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 794 1123" role="img" aria-label="${title}"><rect width="794" height="1123" fill="var(--color-paper)"/>${t(64, 98, Math.min(36, 655 / [...title.replace(/&[^;]+;/g, "_")].length), title)}${n(64, 134, 19, sub)}${body}${n(730, 1088, 15, "애피소드 aepisod.com", "end")}</svg>`;
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    r = 12,
    fill = "none",
  ) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="var(--color-ink)" stroke-width="2"/>`;
  const ln = (x1: number, y1: number, x2: number, y2: number, d = "") =>
    `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="var(--color-line-strong)" stroke-width="1.5" ${d && `stroke-dasharray="${d}"`} fill="none"/>`;
  const T = ["sky", "mint", "butter", "apricot", "pink", "lilac"].map(
    (color) => "var(--color-tint-" + color + ")",
  );
  const C = [
    "gap",
    "eul",
    "byeong",
    "jeong",
    "mu",
    "gi",
    "gyeong",
    "sin",
    "im",
    "gye",
  ];
  // 칭찬스티커판
  const chart =
    (goal: string, count: number, ch: string, tint: number) => () => {
      const cols = 5,
        rows = count / 5,
        s = rows > 4 ? 92 : 116,
        gx = (794 - 128 - cols * s) / (cols - 1),
        y0 = 250,
        gy = rows > 4 ? 16 : rows > 2 ? 44 : 36;
      let b =
        `<rect x="48" y="166" width="698" height="700" rx="28" fill="${T[tint]}"/>` +
        (rows == 2
          ? `<rect x="84" y="500" width="626" height="334" rx="20" fill="var(--color-paper)"/>` +
            t(108, 540, 22, "해낸 모습을 그려요")
          : "");
      for (let i = 0; i < count; i++) {
        const r = Math.floor(i / cols),
          c = r % 2 ? cols - 1 - (i % cols) : i % cols,
          x = 64 + 20 + c * (s + gx - 10),
          y = y0 - 50 + r * (s + gy);
        b +=
          `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s / 2 - 4}" fill="var(--color-paper)" stroke="var(--color-ink)" stroke-width="2" ${i == count - 1 ? "" : 'stroke-dasharray="5 6"'}/>` +
          (i == count - 1
            ? face(ch, x + 8, y + 8, s - 16)
            : t(
                x + s / 2,
                y + s / 2 + 8,
                24,
                i + 1,
                "middle",
                'opacity=".35"',
              ));
      }
      return page(
        childName() + "의 " + (goal || "칭찬") + " 스티커판",
        goal
          ? "한 번 해낼 때마다 스티커를 하나 붙여요."
          : "약속을 적고, 지킬 때마다 스티커를 하나 붙여요.",
        b +
          t(64, 922, 24, "우리 약속") +
          (goal
            ? t(190, 922, 24, esc(CH_TEXT[goal]))
            : ln(190, 926, 730, 926)) +
          t(64, 984, 24, "다 모으면") +
          ln(190, 988, 730, 988) +
          n(64, 1040, 18, "시작한 날") +
          n(200, 1040, 18, "월") +
          n(270, 1040, 18, "일"),
      );
    };
  const CH_TEXT: Record<string, string> = {
    양치: "자기 전에 이를 닦아요",
    "혼자 자기": "내 이불에서 잠들어요",
    "골고루 먹기": "새로운 반찬을 한 입 먹어요",
    정리: "놀고 나서 장난감을 제자리에 둬요",
    "혼자 옷 입기": "내 손으로 옷을 입어요",
  };
  // 계획표
  const clock =
    (title: string, sub: string, extra = "") =>
    () => {
      const cx = 397,
        cy = 500,
        R = 290;
      let b = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="var(--color-paper)" stroke="var(--color-ink)" stroke-width="3"/>`;
      for (let i = 0; i < 24; i++) {
        const a = ((i / 24) * 2 - 0.5) * Math.PI,
          k = i % 6 == 0 ? 22 : 11;
        b +=
          `<path d="M${cx + (R - k) * Math.cos(a)} ${cy + (R - k) * Math.sin(a)}L${cx + R * Math.cos(a)} ${cy + R * Math.sin(a)}" stroke="var(--color-ink)" stroke-width="${i % 6 ? 1.5 : 3}"/>` +
          t(
            cx + (R + 24) * Math.cos(a),
            cy + (R + 24) * Math.sin(a) + 7,
            i % 6 ? 17 : 23,
            i,
            "middle",
          );
      }
      return page(
        childName() + "의 " + title,
        sub,
        b +
          face("byeong", cx - 45, cy - 45, 90) +
          n(64, 858, 18, "가운데에서 바깥 숫자까지 선을 그어 시간을 나눠요.") +
          (extra ||
            t(64, 915, 24, "꼭 하고 싶은 것") +
              [0, 1, 2]
                .map((i) => ln(64, 960 + i * 44, 730, 960 + i * 44))
                .join("")),
      );
    };
  const routine = () => {
    const L: [string, string[]][] = [
      [
        "아침",
        ["일어나서 물 마시기", "세수하고 이 닦기", "옷 입기", "아침 먹기"],
      ],
      ["다녀와서", ["손 씻기", "가방 제자리에 두기", "놀기"]],
      ["저녁", ["저녁 먹기", "장난감 정리하기", "이 닦기", "책 읽고 자기"]],
    ];
    let y = 172,
      b = "";
    L.forEach(([h, a], i) => {
      const H = 64 + a.length * 56;
      b +=
        `<rect x="48" y="${y}" width="698" height="${H}" rx="24" fill="${T[[2, 1, 5][i]]}"/>` +
        t(76, y + 46, 26, h) +
        face(["byeong", "eul", "jeong"][i], 640, y + 14, 78);
      a.forEach((x, j) => {
        b +=
          `<rect x="76" y="${y + 70 + j * 56}" width="40" height="40" rx="10" fill="var(--color-paper)" stroke="var(--color-ink)" stroke-width="2"/>` +
          t(134, y + 98 + j * 56, 23, x);
      });
      y += H + 14;
    });
    return page(
      childName() + "의 하루",
      "한 일에 동그라미나 스티커로 표시해요.",
      b,
    );
  };
  const week = (title: string, rows: string[], sub: string) => () => {
    const d = ["월", "화", "수", "목", "금", "토", "일"],
      x0 = rows.some((row) => row.length > 4) ? 166 : 150,
      w = (746 - x0) / 7,
      h = rows.length > 6 ? 92 : 118;
    let b = "";
    d.forEach((x, i) => (b += t(x0 + w * i + w / 2, 196, 22, x, "middle")));
    rows.forEach((r, j) => {
      const y = 216 + j * h;
      b +=
        `<rect x="48" y="${y}" width="698" height="${h - 8}" rx="14" fill="${T[j % 6]}"/>` +
        t(66, y + h / 2 + 4, 19, r);
      d.forEach(
        (_, i) =>
          (b += `<rect x="${x0 + w * i + 5}" y="${y + 8}" width="${w - 10}" height="${h - 24}" rx="9" fill="var(--color-paper)"/>`),
      );
    });
    return page(childName() + "의 " + title, sub, b);
  };
  const month = () => {
    const d = ["일", "월", "화", "수", "목", "금", "토"],
      w = 698 / 7,
      h = 128;
    let b = ln(64, 196, 116, 196) + t(122, 192, 28, "월");
    d.forEach((x, i) => (b += t(48 + w * i + w / 2, 240, 20, x, "middle")));
    for (let r = 0; r < 6; r++)
      for (let c = 0; c < 7; c++)
        b += `<rect x="${48 + w * c + 2}" y="${256 + r * h * 0.92}" width="${w - 4}" height="${h * 0.92 - 4}" rx="8" fill="none" stroke="var(--color-line-strong)" stroke-width="1.5"/>`;
    return page(
      childName() + "의 방학 달력",
      "날짜를 적고 약속과 하고 싶은 일을 그려 넣어요.",
      b + t(64, 1026, 22, "방학 약속") + ln(180, 1030, 730, 1030),
    );
  };
  const goals = () => {
    let b = "";
    [
      "가 보고 싶은 데",
      "읽고 싶은 책",
      "배우고 싶은 것",
      "혼자 해 볼 일",
      "같이 놀 친구",
      "매일 할 일 하나",
    ].forEach((x, i) => {
      const X = 48 + (i % 2) * 357,
        Y = 170 + Math.floor(i / 2) * 285;
      b +=
        `<rect x="${X}" y="${Y}" width="341" height="265" rx="24" fill="${T[i]}"/>` +
        t(X + 22, Y + 44, 23, x) +
        `<rect x="${X + 18}" y="${Y + 62}" width="305" height="184" rx="14" fill="var(--color-paper)"/>`;
    });
    return page(
      childName() + "의 방학 계획",
      "글로 적어도 좋고 그림으로 그려도 좋아요.",
      b,
    );
  };
  // 미로
  const mazeWalls = (w: number, h: number, s: number) => {
    const R = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const o = Array.from({ length: h }, () =>
      Array.from({ length: w }, () => [1, 1]),
    );
    const v = new Set(["0,0"]),
      q = [[0, 0]];
    while (q.length) {
      const [x, y] = q[q.length - 1],
        m = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
          .map(([a, b]) => [x + a, y + b])
          .filter(
            ([a, b]) =>
              a >= 0 && b >= 0 && a < w && b < h && !v.has(a + "," + b),
          );
      if (!m.length) {
        q.pop();
        continue;
      }
      const [a, b] = m[Math.floor(R() * m.length)];
      if (a > x) o[y][x][0] = 0;
      if (a < x) o[y][a][0] = 0;
      if (b > y) o[y][x][1] = 0;
      if (b < y) o[b][x][1] = 0;
      v.add(a + "," + b);
      q.push([a, b]);
    }
    return o;
  };
  const maze =
    (w: number, h: number, seed: number, a: string, z: string, sub: string) =>
    (s2?: number) => {
      const o = mazeWalls(w, h, s2 || seed),
        c = Math.min(620 / w, 740 / h),
        W = c * w,
        H = c * h,
        X = (794 - W) / 2,
        Y = 236;
      let d = `M${X + c} ${Y}H${X + W}V${Y + H}M${X + W - c} ${Y + H}H${X}V${Y}`;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (o[y][x][0] && x < w - 1)
            d += `M${X + c * (x + 1)} ${Y + c * y}v${c}`;
          if (o[y][x][1] && y < h - 1)
            d += `M${X + c * x} ${Y + c * (y + 1)}h${c}`;
        }
      return page(
        childName() + "의 미로찾기",
        sub,
        face(a, X + c / 2 - 38, 152, 76) +
          `<path d="${d}" fill="none" stroke="var(--color-ink)" stroke-width="4.5" stroke-linecap="round"/>` +
          face(z, X + W - c / 2 - 38, Y + H + 8, 76),
      );
    };
  // 그림 도안
  const pic = (k: string, title: string, sub: string, items?: string[]) => () =>
    page(
      childName() + "의 " + title,
      sub,
      `<image href="${im(k)}" x="77" y="160" width="640" height="${items ? 800 : 840}" preserveAspectRatio="xMidYMid meet"/>` +
        (items || [])
          .map(
            (x, i) =>
              `<circle cx="${100 + i * 132}" cy="1010" r="13" fill="none" stroke="var(--color-ink)" stroke-width="2.5"/>` +
              t(122 + i * 132, 1018, 23, x),
          )
          .join(""),
    );
  // 선긋기
  const S: Record<string, (y: number) => string> = {
    직선: (y) => `M176 ${y}H618`,
    물결: (y) => {
      let d = `M176 ${y}`;
      for (let i = 0; i < 4; i++) d += `q55.25 ${i % 2 ? 88 : -88} 110.5 0`;
      return d;
    },
    언덕: (y) => {
      let d = `M176 ${y + 30}`;
      for (let i = 0; i < 4; i++) d += `q55.25 -120 110.5 0`;
      return d;
    },
    뾰족산: (y) => {
      let d = `M176 ${y + 34}`;
      for (let i = 0; i < 4; i++) d += `l55.25 -68l55.25 68`;
      return d;
    },
    성벽: (y) => {
      let d = `M176 ${y + 30}`;
      for (let i = 0; i < 4; i++) d += `h27.6v-60h55.3v60h27.6`;
      return d;
    },
    동글동글: (y) => {
      const p = [];
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * 8 * Math.PI;
        p.push(
          (176 + (442 * i) / 240 - 44 * Math.sin(a)).toFixed(1) +
            " " +
            (y + 42 * Math.cos(a)).toFixed(1),
        );
      }
      return "M" + p.join("L");
    },
  };
  const line = (k: string, o: number) => () => {
    let b = "";
    for (let r = 0; r < 5; r++) {
      const y = 245 + r * 178,
        p = [C[(r * 2 + o) % 10], C[(r * 2 + o + 5) % 10]],
        d = S[k](y),
        m = d.match(/M([\d.]+) ([\d.]+)/)!;
      b +=
        face(p[0], 54, y - 52, 104) +
        face(p[1], 636, y - 52, 104) +
        `<path d="${d}" fill="none" stroke="var(--color-line-strong)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 13"/><circle cx="${m[1]}" cy="${m[2]}" r="8" fill="var(--color-ink)"/>`;
    }
    return page(
      childName() + "의 선긋기",
      "검은 점에서 출발해 친구에게 가요. " + k,
      b,
    );
  };
  // 따라쓰기
  const cell = (
    x: number,
    y: number,
    s: number,
    ch: string | number,
    tr: boolean,
  ) =>
    `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="10" fill="none" stroke="var(--color-line-strong)" stroke-width="1.5"/><path d="M${x + s / 2} ${y + 6}v${s - 12}M${x + 6} ${y + s / 2}h${s - 12}" stroke="var(--color-line)" stroke-width="1.2" stroke-dasharray="4 5"/>` +
    (ch
      ? `<text x="${x + s / 2}" y="${y + s * 0.77}" font-size="${s * (String(ch).length > 1 ? 0.65 : 0.78)}" text-anchor="middle"  font-weight="500" ${tr ? 'fill="var(--color-line)" stroke="var(--color-line-strong)" stroke-width="1" stroke-dasharray="3 3"' : 'fill="var(--color-ink)"'}>${esc(ch)}</text>`
      : "");
  const trace =
    (
      title: string,
      sub: string,
      chars: string[],
      cols: number,
      solid = 1,
      tracec = 2,
    ) =>
    () => {
      const s = Math.min(682 / cols, 860 / chars.length - 8),
        x0 = (794 - cols * (s + 6)) / 2;
      let b = "";
      chars.forEach((c, r) => {
        for (let i = 0; i < cols; i++)
          b += cell(
            x0 + i * (s + 6),
            168 + r * (s + 8),
            s,
            i < solid ? c : i < solid + tracec ? c : "",
            i >= solid,
          );
      });
      return page(childName() + "의 " + title, sub, b);
    };
  const nameTrace = () => {
    const a = [...(raw() || "하루")].slice(0, 8),
      s = Math.min(150, 660 / a.length - 8),
      w = a.length * (s + 8),
      rows = Math.min(6, Math.floor(870 / (s + 14)));
    let b = "";
    for (let r = 0; r < rows; r++)
      a.forEach(
        (c, i) =>
          (b += cell(
            (794 - w) / 2 + i * (s + 8),
            168 + r * (s + 14),
            s,
            r < 4 ? c : "",
            r > 0,
          )),
      );
    return page(
      childName() + "의 이름 쓰기",
      "맨 위 글자를 보고, 아래에 따라 써요.",
      b,
    );
  };
  const numTrace = (from: number, to: number) => () => {
    let b = "";
    for (let v = from, r = 0; v <= to; v++, r++) {
      const y = 162 + r * 89;
      for (let i = 0; i < 5; i++)
        b += cell(400 + i * 68, y + 6, 62, i < 3 ? v : "", i > 0);
      for (let k = 0; k < v; k++)
        b += `<circle cx="${70 + (k % 10) * 24}" cy="${y + 24 + Math.floor(k / 10) * 28}" r="9" fill="${T[r % 6]}" stroke="var(--color-ink)" stroke-width="1.5"/>`;
      b += t(350, y + 50, 34, v, "middle");
    }
    return page(
      childName() + "의 숫자 쓰기",
      "동그라미를 세어 보고 숫자를 따라 써요.",
      b,
    );
  };
  const abc = (s: string) => () => {
    let b = "";
    [...s].forEach((c, i) => {
      const X = 60 + (i % 2) * 345,
        Y = 164 + Math.floor(i / 2) * 128;
      b +=
        t(X + 26, Y + 72, 46, c, "middle") +
        t(X + 26, Y + 104, 24, c.toLowerCase(), "middle");
      [c, c, c.toLowerCase(), c.toLowerCase()].forEach(
        (q, j) => (b += cell(X + 62 + j * 64, Y + 30, 58, q, true)),
      );
    });
    return page(
      childName() + "의 알파벳 쓰기",
      "큰 글자와 작은 글자를 따라 써요.",
      b,
    );
  };
  // 받아쓰기
  const dict = (lv: string, list: string[]) => () => {
    let b = "";
    for (let i = 0; i < 10; i++) {
      const y = 184 + i * 66;
      b +=
        t(66, y + 34, 22, i + 1) +
        `<rect x="100" y="${y}" width="630" height="50" rx="10" fill="none" stroke="var(--color-line-strong)" stroke-width="1.5"/>`;
    }
    b +=
      `<path d="M48 862H746" stroke="var(--color-line-strong)" stroke-width="1.5" stroke-dasharray="6 6"/>` +
      n(64, 888, 15, "여기를 접거나 잘라서 불러 주는 사람이 보세요.");
    list.forEach(
      (x, i) =>
        (b += n(
          64 + (i % 2) * 345,
          920 + Math.floor(i / 2) * 30,
          18,
          i + 1 + ". " + x,
        )),
    );
    return page(childName() + "의 받아쓰기", lv, b);
  };
  // 독서
  const logPic = () =>
    page(
      childName() + "의 그림 독서록",
      "읽은 책을 떠올리며 그려요.",
      t(64, 194, 24, "책 제목") +
        ln(160, 200, 730, 200) +
        t(64, 248, 24, "읽은 날") +
        ln(160, 254, 420, 254) +
        box(64, 284, 666, 470, 20) +
        n(84, 316, 17, "가장 좋았던 장면") +
        t(64, 810, 24, "어떤 마음이 들었나요?") +
        ["jeong", "byeong", "gye", "mu", "sin"]
          .map(
            (c, i) =>
              face(c, 64 + i * 138, 832, 96) +
              n(
                112 + i * 138,
                952,
                17,
                ["따뜻해요", "신나요", "슬퍼요", "무서워요", "궁금해요"][i],
                "middle",
              ),
          )
          .join("") +
        t(64, 1010, 24, "한마디") +
        ln(160, 1016, 730, 1016),
    );
  const logLine = () =>
    page(
      childName() + "의 한 줄 독서록",
      "책 한 권에 한 줄이면 돼요.",
      [0, 1, 2, 3]
        .map((i) => {
          const y = 166 + i * 222;
          return (
            `<rect x="48" y="${y}" width="698" height="206" rx="22" fill="${T[i]}"/>` +
            t(72, y + 44, 21, "제목") +
            ln(130, y + 50, 500, y + 50) +
            t(524, y + 44, 21, "날짜") +
            ln(582, y + 50, 720, y + 50) +
            t(72, y + 96, 21, "가장 기억나는 것") +
            ln(72, y + 142, 720, y + 142) +
            ln(72, y + 182, 720, y + 182)
          );
        })
        .join(""),
    );
  const logList = () =>
    page(
      childName() + "의 책 목록",
      "스무 권을 읽으면 스스로 크게 칭찬해 줘요.",
      t(74, 190, 20, "번호") +
        t(150, 190, 20, "책 제목") +
        t(560, 190, 20, "읽은 날") +
        t(672, 190, 20, "재미") +
        Array.from({ length: 20 }, (_, i) => {
          const y = 206 + i * 42;
          return (
            t(92, y + 28, 19, i + 1, "middle") +
            `<path d="M64 ${y + 40}H730" stroke="var(--color-line)" stroke-width="1.5"/>` +
            [0, 1, 2]
              .map(
                (k) =>
                  `<circle cx="${676 + k * 22}" cy="${y + 21}" r="8" fill="none" stroke="var(--color-ink)" stroke-width="1.5"/>`,
              )
              .join("")
          );
        }).join(""),
    );
  // 구구단
  const gugu = (blank: number) => () => {
    let b = "";
    for (let i = 0; i < 8; i++) {
      const X = 48 + (i % 4) * 176,
        Y = 170 + Math.floor(i / 4) * 440,
        d = i + 2;
      b +=
        `<rect x="${X}" y="${Y}" width="166" height="422" rx="20" fill="${T[i % 6]}"/>` +
        t(X + 83, Y + 42, 26, d + "단", "middle");
      for (let k = 1; k < 10; k++)
        b += t(
          X + 20,
          Y + 82 + (k - 1) * 38,
          21,
          `${d} × ${k} = ${blank ? "" : d * k}`,
        );
    }
    return page(
      childName() + "의 구구단" + (blank ? " 채우기" : "표"),
      blank
        ? "빈칸에 답을 써 보세요."
        : "소리 내어 읽고, 아는 단에 동그라미해요.",
      b,
    );
  };
  // 이름표
  const tags = (cols: number, rows: number, s: number) => () => {
    const w = 698 / cols,
      h = 880 / rows,
      nm = esc(raw() || "이름");
    let b = "";
    for (let i = 0; i < cols * rows; i++) {
      const X = 48 + (i % cols) * w,
        Y = 164 + Math.floor(i / cols) * h,
        k = Math.min(h - 24, 64);
      b +=
        `<rect x="${X + 4}" y="${Y + 4}" width="${w - 8}" height="${h - 8}" rx="14" fill="${T[i % 6]}" stroke="var(--color-line-strong)" stroke-width="1" stroke-dasharray="4 4"/>` +
        face(C[i % 10], X + 14, Y + (h - k) / 2, k) +
        t(
          X + 14 + k + (w - 28 - k) / 2,
          Y + h / 2 + s / 3,
          Math.min(s, (w - 40 - k) / Math.max(2, [...raw()].length)),
          nm,
          "middle",
        );
    }
    return page(
      "이름표",
      "점선을 따라 잘라 쓰세요. 스티커 용지에 뽑으면 바로 붙여요.",
      b,
    );
  };
  // 감정카드
  const E = [
    ["기뻐요", "smile", "eye"],
    ["신나요", "open", "happy"],
    ["고마워요", "smile", "happy"],
    ["뿌듯해요", "side", "happy"],
    ["편안해요", "smile", "closed"],
    ["궁금해요", "o", "eye"],
    ["슬퍼요", "sad", "tear"],
    ["화나요", "sad", "angry"],
    ["무서워요", "wave", "wide"],
    ["부끄러워요", "small", "blush"],
    ["속상해요", "sad", "down"],
    ["심심해요", "flat", "half"],
  ] as const;
  const emo = (o: number) => () => {
    let b = "";
    E.slice(o, o + 6).forEach(([nm, m, e], i) => {
      const X = 48 + (i % 2) * 357,
        Y = 164 + Math.floor(i / 2) * 298,
        cx = X + 170,
        cy = Y + 122,
        K =
          'stroke="var(--color-ink)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"';
      b += `<rect x="${X}" y="${Y}" width="341" height="284" rx="26" fill="${T[(i + o / 2) % 6]}"/><circle cx="${cx}" cy="${cy}" r="88" fill="var(--color-paper)"/>`;
      const ex = [cx - 32, cx + 32];
      b += ex
        .map(
          (x, s) =>
            ({
              eye: `<circle cx="${x}" cy="${cy - 14}" r="8" fill="var(--color-ink)"/>`,
              happy: `<path d="M${x - 13} ${cy - 9}q13 -18 26 0" ${K}/>`,
              closed: `<path d="M${x - 13} ${cy - 14}q13 14 26 0" ${K}/>`,
              wide: `<circle cx="${x}" cy="${cy - 16}" r="14" ${K}/><circle cx="${x}" cy="${cy - 16}" r="4" fill="var(--color-ink)"/>`,
              half: `<path d="M${x - 13} ${cy - 16}h26" ${K}/><circle cx="${x}" cy="${cy - 9}" r="6" fill="var(--color-ink)"/>`,
              down: `<circle cx="${x}" cy="${cy - 8}" r="8" fill="var(--color-ink)"/><path d="M${x - 14} ${cy + (s ? -34 : -28)}L${x + 14} ${cy + (s ? -28 : -34)}" ${K}/>`,
              angry: `<circle cx="${x}" cy="${cy - 10}" r="8" fill="var(--color-ink)"/><path d="M${x - 14} ${cy + (s ? -26 : -38)}L${x + 14} ${cy + (s ? -38 : -26)}" ${K}/>`,
              tear: `<circle cx="${x}" cy="${cy - 14}" r="8" fill="var(--color-ink)"/>${s ? `<path d="M${x + 4} ${cy + 4}q12 20 0 24q-12 -4 0 -24" fill="var(--color-tint-sky)"/>` : ""}`,
              blush: `<circle cx="${x}" cy="${cy - 14}" r="8" fill="var(--color-ink)"/><ellipse cx="${x + (s ? 16 : -16)}" cy="${cy + 10}" rx="15" ry="9" fill="var(--color-tint-pink)"/>`,
            })[e],
        )
        .join("");
      b += {
        smile: `<path d="M${cx - 24} ${cy + 20}q24 26 48 0" ${K}/>`,
        open: `<path d="M${cx - 26} ${cy + 16}h52q-4 36 -26 36t-26 -36z" stroke="var(--color-ink)" stroke-width="6" stroke-linejoin="round" fill="var(--color-tint-pink)"/>`,
        side: `<path d="M${cx - 20} ${cy + 28}q26 12 44 -10" ${K}/>`,
        flat: `<path d="M${cx - 18} ${cy + 30}h36" ${K}/>`,
        o: `<circle cx="${cx}" cy="${cy + 32}" r="10" ${K}/>`,
        sad: `<path d="M${cx - 22} ${cy + 40}q22 -24 44 0" ${K}/>`,
        wave: `<path d="M${cx - 30} ${cy + 32}q10 -14 20 0t20 0t20 0" ${K}/>`,
        small: `<path d="M${cx - 9} ${cy + 30}q9 9 18 0" ${K}/>`,
      }[m];
      b += t(cx, Y + 256, 30, nm, "middle");
    });
    return page(
      "감정카드",
      o
        ? "카드 모양대로 잘라 쓰세요. 둘째 장"
        : "카드 모양대로 잘라 쓰세요. 첫째 장",
      b,
    );
  };
  const templates: Record<string, Sheet[]> = {
    "sticker-chart": [
      ["양치 스티커판", "20칸", chart("양치", 20, "gye", 0)],
      ["혼자 자기 스티커판", "10칸", chart("혼자 자기", 10, "jeong", 5)],
      ["골고루 먹기 스티커판", "20칸", chart("골고루 먹기", 20, "gi", 1)],
      ["정리 스티커판", "20칸", chart("정리", 20, "mu", 2)],
      ["혼자 옷 입기 스티커판", "10칸", chart("혼자 옷 입기", 10, "eul", 4)],
      ["약속을 직접 적는 스티커판", "30칸", chart("", 30, "byeong", 3)],
    ],
    "daily-planner": [
      ["하루 약속표", "유치원생", routine],
      [
        "동그라미 생활계획표",
        "초등학생",
        clock("생활계획표", "하루 24시간을 나눠 봐요."),
      ],
      [
        "일주일 계획표",
        "유치원생, 초등학생",
        week(
          "일주일",
          ["아침", "낮", "저녁", "운동", "책 읽기", "자는 시간"],
          "하는 일을 적거나 스티커를 붙여요.",
        ),
      ],
    ],
    "vacation-planner": [
      ["방학에 하고 싶은 일", "글이나 그림으로", goals],
      [
        "방학 동그라미 계획표",
        "하루 24시간",
        clock("방학 계획표", "방학 동안의 하루를 나눠 봐요."),
      ],
      ["방학 달력", "한 달", month],
      [
        "방학 한 주 점검표",
        "월요일부터 일요일",
        week(
          "방학 한 주",
          ["일어난 시간", "책 읽기", "집안일 돕기", "몸 움직이기", "잠든 시간"],
          "한 일에 동그라미를 그려요.",
        ),
      ],
    ],
    maze: [
      [
        "쉬운 미로 1",
        "4세부터",
        maze(7, 9, 11, "gye", "eul", "물방울이 새싹을 만나러 가요."),
      ],
      [
        "쉬운 미로 2",
        "4세부터",
        maze(8, 10, 5, "byeong", "gi", "해님이 꽃을 보러 가요."),
      ],
      [
        "보통 미로 1",
        "5세부터",
        maze(11, 14, 22, "im", "mu", "파도가 산을 만나러 가요."),
      ],
      [
        "보통 미로 2",
        "6세부터",
        maze(13, 16, 77, "eul", "byeong", "새싹이 해님을 만나러 가요."),
      ],
      [
        "긴 미로 1",
        "6세부터",
        maze(16, 20, 35, "jeong", "sin", "촛불이 보석을 찾으러 가요."),
      ],
      [
        "긴 미로 2",
        "7세부터",
        maze(20, 25, 91, "gyeong", "gap", "바위가 나무를 만나러 가요."),
      ],
    ],
    "hidden-pictures": [
      [
        "새싹이 사는 숲",
        "5가지 찾기",
        pic(
          "hide_forest",
          "숨은그림찾기",
          "다섯 가지가 숨어 있어요. 찾으면 색칠해요.",
          ["연필", "우산", "양말", "숟가락", "물고기"],
        ),
      ],
      [
        "고래가 사는 바다",
        "5가지 찾기",
        pic(
          "hide_sea",
          "숨은그림찾기",
          "다섯 가지가 숨어 있어요. 찾으면 색칠해요.",
          ["열쇠", "컵", "빗", "모자", "바나나"],
        ),
      ],
      [
        "눈 내린 언덕",
        "5가지 찾기",
        pic(
          "hide_snow",
          "숨은그림찾기",
          "다섯 가지가 숨어 있어요. 찾으면 색칠해요.",
          ["칫솔", "가위", "책", "당근", "종"],
        ),
      ],
    ],
    coloring: [
      [
        "공룡 색칠",
        "엄마 공룡과 아기 공룡",
        pic("dino", "색칠공부", "좋아하는 색으로 칠해요."),
      ],
      [
        "공주 색칠",
        "꽃에 물 주는 공주",
        pic("princess", "색칠공부", "좋아하는 색으로 칠해요."),
      ],
      [
        "동물 색칠",
        "강아지, 고양이, 토끼",
        pic("animals", "색칠공부", "좋아하는 색으로 칠해요."),
      ],
      [
        "자동차 색칠",
        "소방차와 버스",
        pic("cars", "색칠공부", "좋아하는 색으로 칠해요."),
      ],
      [
        "겨울 색칠",
        "눈사람 만들기",
        pic("winter", "색칠공부", "좋아하는 색으로 칠해요."),
      ],
    ],
    "line-tracing": [
      ["직선 따라 긋기", "4세부터", line("직선", 9)],
      ["물결 따라 긋기", "4세부터", line("물결", 2)],
      ["언덕 따라 긋기", "4세부터", line("언덕", 4)],
      ["뾰족산 따라 긋기", "5세부터", line("뾰족산", 1)],
      ["성벽 따라 긋기", "5세부터", line("성벽", 6)],
      ["동글동글 따라 긋기", "6세부터", line("동글동글", 3)],
    ],
    "hangul-tracing": [
      ["내 이름 쓰기", "이름을 넣으면 바뀌어요", nameTrace],
      [
        "자음 쓰기 1",
        "ㄱ부터 ㅅ",
        trace(
          "자음 쓰기",
          "진한 글자를 보고 따라 써요.",
          [..."ㄱㄴㄷㄹㅁㅂㅅ"],
          6,
        ),
      ],
      [
        "자음 쓰기 2",
        "ㅇ부터 ㅎ",
        trace(
          "자음 쓰기",
          "진한 글자를 보고 따라 써요.",
          [..."ㅇㅈㅊㅋㅌㅍㅎ"],
          6,
        ),
      ],
      [
        "모음 쓰기",
        "ㅏ부터 ㅣ",
        trace(
          "모음 쓰기",
          "진한 글자를 보고 따라 써요.",
          [..."ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ"],
          7,
        ),
      ],
      [
        "가나다 쓰기 1",
        "가부터 사",
        trace(
          "가나다 쓰기",
          "소리 내어 읽고 따라 써요.",
          [..."가나다라마바사"],
          6,
        ),
      ],
      [
        "가나다 쓰기 2",
        "아부터 하",
        trace(
          "가나다 쓰기",
          "소리 내어 읽고 따라 써요.",
          [..."아자차카타파하"],
          6,
        ),
      ],
    ],
    "number-tracing": [
      ["숫자 1부터 10", "세면서 쓰기", numTrace(1, 10)],
      ["숫자 11부터 20", "세면서 쓰기", numTrace(11, 20)],
    ],
    "alphabet-tracing": [
      ["알파벳 A부터 N", "대문자와 소문자", abc("ABCDEFGHIJKLMN")],
      ["알파벳 O부터 Z", "대문자와 소문자", abc("OPQRSTUVWXYZ")],
    ],
    dictation: [
      [
        "받아쓰기 1단계",
        "받침 없는 말",
        dict("1단계 받침 없는 말", [
          "나무",
          "오이",
          "다리미",
          "우리 아기",
          "파도 소리",
          "너무 커요",
          "바나나 우유",
          "머리가 기다",
          "토끼가 뛰어요",
          "아빠가 자요",
        ]),
      ],
      [
        "받아쓰기 2단계",
        "쉬운 받침",
        dict("2단계 쉬운 받침", [
          "달님",
          "연필 한 자루",
          "눈이 와요",
          "강아지 밥",
          "손을 씻어요",
          "문을 닫아요",
          "산에 올라요",
          "물을 마셔요",
          "친구와 놀아요",
          "선생님, 안녕하세요",
        ]),
      ],
      [
        "받아쓰기 3단계",
        "겹받침과 헷갈리는 말",
        dict("3단계 겹받침과 헷갈리는 말", [
          "책을 읽어요",
          "하늘이 맑아요",
          "의자에 앉아요",
          "키가 작지 않아요",
          "값이 비싸요",
          "괜찮아, 고마워",
          "흙을 밟았어요",
          "꽃잎이 떨어져요",
          "왜 그랬어?",
          "내일 또 만나",
        ]),
      ],
    ],
    "reading-log": [
      ["그림 독서록", "글씨가 서툰 아이", logPic],
      ["한 줄 독서록", "초등 1학년부터", logLine],
      ["책 목록", "스무 권", logList],
    ],
    "multiplication-table": [
      ["구구단표", "2단부터 9단", gugu(0)],
      ["구구단 채우기", "빈칸에 답 쓰기", gugu(1)],
    ],
    "name-tags": [
      ["작은 이름표", "27개, 연필과 색연필", tags(3, 9, 30)],
      ["큰 이름표", "10개, 공책과 가방", tags(2, 5, 50)],
    ],
    "emotion-cards": [
      ["감정카드 첫째 장", "기쁜 마음과 궁금한 마음 6장", emo(0)],
      ["감정카드 둘째 장", "힘든 마음 6장", emo(6)],
    ],
  };
  return templates[slug].map(([title, description, draw], index) => ({
    title,
    description,
    svg: draw(seeds[index]),
  }));
}
