export const seasonIds = ["christmas", "newyear"] as const;
export type Season = (typeof seasonIds)[number];

const custom = {
  title: "직접 정할래요",
  description: "원하는 이야기를 적어 주세요",
  image: "/storybook/custom.webp",
};
export const seasons = {
  christmas: {
    name: "우리 아이 크리스마스 동화",
    title: "크리스마스 동화",
    description:
      "아이가 했던 말 한마디가 이야기가 되고, 우리 가족이 그림 속에 나와요. 크리스마스에 아이와 함께 보세요.",
    opens: "2026-12-24T00:00:00+09:00",
    closes: "2026-12-25T20:00:00+09:00",
    columns: [
      ["1", "3", "p6"],
      ["5", "p2", "2"],
      ["6", "4", "p4"],
    ],
    choices: [
      {
        title: "산타를 만날래요",
        description: "산타 할아버지가 쉬어 가요",
        image: "/storybook/christmas/cover1.webp",
      },
      {
        title: "아기 사슴을 도울래요",
        description: "코가 빨간 사슴이 길을 잃었어요",
        image: "/storybook/christmas/cover2.webp",
      },
      {
        title: "트리에 별을 달래요",
        description: "꼭대기 별이 떨어졌어요",
        image: "/storybook/christmas/cover3.webp",
      },
      custom,
    ],
    ideas: [
      "산타 썰매를 타고 바다에 가요",
      "눈사람이랑 케이크를 만들어요",
      "곰 인형이 살아나요",
    ],
    memory: "마지막 딸기는 산타 할아버지 줄 거야",
  },
  newyear: {
    name: "우리 아이 새해 동화",
    title: "새해 동화",
    description:
      "아이가 했던 말 한마디가 이야기가 되고, 우리 가족이 그림 속에 나와요. 새해 첫날 아이와 함께 보세요.",
    opens: "2026-12-24T00:00:00+09:00",
    closes: null,
    columns: [
      ["tiger", "dad", "p6"],
      ["baby", "grandpa", "dog"],
      ["gran", "twins", "p2"],
    ],
    choices: [
      {
        title: "해님을 깨우러 갈래요",
        description: "새해 첫 해가 늦잠을 자요",
        image: "/storybook/newyear/cover1.webp",
      },
      {
        title: "호랑이랑 떡국 먹을래요",
        description: "호랑이 손님이 찾아와요",
        image: "/storybook/newyear/cover2.webp",
      },
      {
        title: "눈사람이랑 놀래요",
        description: "눈사람이 소원을 빌어요",
        image: "/storybook/newyear/cover3.webp",
      },
      custom,
    ],
    ideas: [
      "공룡이랑 세배하러 가요",
      "고래 타고 할머니 댁에 가요",
      "동생이 태어나서 형이 돼요",
    ],
    memory: "마지막 딸기는 해님 줄 거야",
  },
} as const;

export const book = {
  id: "storybook",
  // The first checkout takes new orders. The older sales page may still send
  // notices for customers who opened it, and serves as the rollback target.
  checkouts: {
    BVfkKG: "https://www.groble.im/payment/BVfkKG",
    pcum39: "https://groble.im/payment/pcum39",
  },
  price: 4900,
  consent: "storybook-2026-12-24-v3",
  family: [
    "엄마",
    "아빠",
    "언니·누나",
    "오빠·형",
    "동생",
    "할머니",
    "할아버지",
    "강아지·고양이",
  ],
  agreements: [
    "아이의 법정대리인으로서 아이 정보와 가족사진을 동화 제작과 전달에 수집·이용하는 데 동의해요",
    "사진 속 가족에게도 허락을 받았어요",
    "그림을 그리려고 사진을 해외 AI 업체에 보내는 데 동의해요",
    "이용약관과 취소·환불 안내를 읽고 동의해요",
  ],
  trust: [
    "평균 10분~1시간 이내에 영상을 보내 드려요",
    "24시간 안에 동화 영상을 못 보내 드리면 전액 환불해 드려요",
    "이름이나 가족 모습이 다르면 한 번 무료로 고쳐 드려요",
  ],
  steps: [
    "이야기를 정했어요",
    "아이의 말을 받았어요",
    "가족사진을 받았어요",
    "가족 그림을 그릴 차례예요",
  ],
} as const;

export const grobleIds: readonly string[] = Object.keys(book.checkouts);

export function withChild(name: string) {
  return (
    name + ((name.charCodeAt(name.length - 1) - 0xac00) % 28 ? "이와" : "와")
  );
}
export function phoneDigits(phone: string) {
  return phone.replace(/[ -]/g, "");
}
export function validPhone(phone: string) {
  return /^010\d{8}$/.test(phoneDigits(phone));
}

// Shared, deliberately limited first pass. Ignore spacing, punctuation and
// invisible separators. Production generation requires a second review.
const blocked = [
  "폭력",
  "살인",
  "살해",
  "죽이",
  "죽여",
  "죽였",
  "죽일",
  "죽인다",
  "때리",
  "때려",
  "때린",
  "때렸",
  "폭발물",
  "총살",
  "살육",
  "죽는",
  "폭행",
  "학대",
  "총격",
  "총쏘",
  "총을쏘",
  "칼로",
  "찌르",
  "찔러",
  "피투성이",
  "고문",
  "폭탄",
  "유혈",
  "참수",
  "납치",
  "싸워서죽",
  "자살",
  "자해",
  "성적내용",
  "성적인",
  "성인물",
  "야한",
  "야동",
  "음란",
  "알몸",
  "나체",
  "벗기",
  "섹스",
  "성행위",
  "성폭력",
  "성추행",
  "강간",
  "포르노",
  "19금",
  "sex",
  "porn",
  "nude",
  "뽀로로",
  "크롱",
  "패티",
  "루피",
  "핑크퐁",
  "아기상어",
  "티니핑",
  "하츄핑",
  "꼬마버스타요",
  "로보카폴리",
  "캐치티니핑",
  "산리오",
  "헬로키티",
  "쿠로미",
  "시나모롤",
  "마이멜로디",
  "포켓몬",
  "피카츄",
  "피카추",
  "이브이",
  "파이리",
  "디즈니",
  "미키마우스",
  "미니마우스",
  "엘사",
  "겨울왕국",
  "올라프",
  "스파이더맨",
  "아이언맨",
  "배트맨",
  "슈퍼맨",
  "어벤져스",
  "헐크",
  "마블",
  "마리오",
  "도라에몽",
  "짱구",
  "토토로",
  "해리포터",
  "미니언",
  "스폰지밥",
  "위니더푸",
  "곰돌이푸",
  "라푼젤",
  "모아나",
  "스티치",
  "블루이",
  "페파피그",
  "포차코",
  "브레드이발소",
  "신비아파트",
  "마인크래프트",
  "소닉",
  "pikachu",
  "pokemon",
  "elsa",
  "frozen",
  "mickeymouse",
  "spiderman",
  "harrypotter",
  "pororo",
  "hellokitty",
  "disney",
  "doraemon",
  "superman",
  "batman",
  "mario",
  "bluey",
  "ironman",
];
export function ideaError(idea: string) {
  const clean = idea
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
  if (!clean || idea.length > 100)
    return "원하는 이야기를 100자 안으로 적어 주세요.";
  // "썰매를 타요" is an ordinary sentence. Match the name alone or with particles.
  if (
    /^타요$|타요(랑|와|는|가|의|를|하고|도|에게|처럼)/.test(clean) ||
    blocked.some((term) => clean.includes(term))
  )
    return "폭력적이거나 성적인 내용, 기존 캐릭터 이름은 빼고 다시 적어 주세요.";
}
export type Details = {
  season: Season;
  story: number;
  idea: string;
  name: string;
  age: number;
  family: string[];
  memory: string;
  email: string;
  phone: string;
};
export type Draft = Pick<
  Details,
  "season" | "name" | "story" | "memory" | "email" | "phone"
> & {
  id: string;
  photos: number;
  expires: number;
  amount: number;
  paid: boolean;
  opened: boolean;
  smsSent: boolean;
  smsFailed: boolean;
};
export type Submission = Details & {
  requestKey: string;
  version: string;
  source?: Record<string, string>;
  terms: boolean;
  guardian: boolean;
  collection: boolean;
  familyPermission: boolean;
  overseas: boolean;
  recipient?: string;
  labels: string[];
};

// Keep only short campaign codes. Drop duplicate keys, free text and click IDs.
export function attribution(params: Record<string, unknown>) {
  const result: Record<string, string> = {};
  for (const key of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
  ]) {
    const value = params[key];
    if (
      typeof value === "string" &&
      /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value)
    )
      result[key] = value;
  }
  return result;
}
export type StoryDisplay = {
  matchPhone: boolean;
  recipient?: string;
  automatic: boolean;
  pixel?: string;
  rehearsal: boolean;
  local: boolean;
};
