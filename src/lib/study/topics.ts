/**
 * 촉이의 경제교실 학습 기사 (정적 데이터, 모델 호출 없음).
 * 촉보는 뉴스 콘셉트라 개념 설명도 기사(리포트) 형식으로 쓴다.
 * 주제를 늘릴 때는 TOPICS 에 하나 추가하고, CHAPTERS 의 upcoming 에서 지우면 된다.
 */

export type Dir = "up" | "down";

/** 파급 지도의 한 칸: 무엇이 오르거나 내리는지 */
export interface Step {
  label: string;
  dir: Dir;
  /** 왜 그렇게 되는지 한 문장 */
  note: string;
}

/** 도미노처럼 이어지는 한 줄. 첫 칸이 출발점이다 */
export interface Chain {
  title: string;
  steps: Step[];
}

/**
 * 본문 그래픽. 그림은 src/app/study/[slug]/figures.tsx 에 있다.
 * ripple 은 주제의 파급 지도(ripple 데이터)를 그린다.
 */
export type FigureId = "rate-rental" | "rate-flow" | "rate-real" | "rate-thermometer" | "rate-seesaw" | "ripple";

export interface Section {
  /** 중간 제목 */
  heading: string;
  /** 본문 문단 */
  body: string[];
  figure?: FigureId;
  /** 그래픽 아래 설명 */
  caption?: string;
}

export interface Topic {
  slug: string;
  chapter: string;
  title: string;
  /** 목록 카드에 쓰는 궁금증 한 줄 */
  question: string;
  /** 카드뉴스 썸네일 배경에 크게 깔리는 기호 */
  symbol: string;
  minutes: number;
  /** 기사 제목 */
  headline: string;
  /** 부제 */
  deck: string;
  /** 첫 문단 (굵게) */
  lead: string;
  /** 촉이의 한마디 (인용 상자) */
  quote: string;
  sections: Section[];
  ripple: { up: Chain[]; down: Chain[] };
  /** 한눈에 보기 */
  summary: string[];
  /** 관련 개념 (아직 없는 주제도 이름으로 적어 둔다) */
  related: string[];
}

const RATE: Topic = {
  slug: "rate",
  chapter: "돈의 값",
  title: "금리",
  question: "금리가 오르면 내 대출과 주식은 어떻게 될까?",
  symbol: "%",
  minutes: 5,
  headline: "돈의 '대여료' 금리, 오르면 무슨 일이 생기나",
  deck: "기준금리 한 번의 결정이 대출 이자부터 주가, 환율, 집값까지 흔든다. 촉보가 금리의 기본을 그림으로 정리했다.",
  lead:
    "금리는 돈을 빌린 대가로 내는 값이다. 빌린 돈에 1년 동안 몇 %를 더 얹어 갚을지 정한 비율로, 경제 뉴스에서 가장 자주 등장하는 숫자 가운데 하나다.",
  quote: "금리는 돈의 대여료예요. 대여료가 비싸지면 사람들은 돈을 덜 빌리고, 덜 쓰게 돼요.",
  sections: [
    {
      heading: "금리는 돈의 '대여료'",
      body: [
        "자전거를 빌리면 대여료를 내듯, 돈을 빌리면 이자를 낸다. 금리는 그 대여료가 원금의 몇 %인지를 나타낸다.",
        "100만 원을 연 5% 금리로 1년 동안 빌리면 갚을 돈은 105만 원이다. 금리가 3%라면 이자는 3만 원으로 줄어든다. 같은 돈을 빌려도 금리에 따라 부담이 달라지는 셈이다.",
        "반대로 은행에 돈을 맡기는 것은 은행에 돈을 빌려주는 것과 같다. 그래서 예금에도 금리, 즉 이자가 붙는다.",
      ],
      figure: "rate-rental",
      caption: "100만 원을 1년 동안 빌렸을 때 금리에 따라 달라지는 이자",
    },
    {
      heading: "기준금리는 한국은행이 정한다",
      body: [
        "뉴스에서 말하는 '금리 인상'은 대개 기준금리 이야기다. 기준금리는 한국은행 금융통화위원회가 1년에 여덟 번 회의를 열어 결정한다.",
        "시중 은행은 기준금리를 기준으로 예금 금리와 대출 금리를 정한다. 기업과 정부가 돈을 빌릴 때 발행하는 채권의 금리도 기준금리를 따라 움직인다. 이렇게 시장에서 실제로 쓰이는 금리를 시장금리라고 부른다.",
        "다만 시장금리가 기준금리를 그대로 따라가지는 않는다. 앞으로 금리가 오를 것으로 예상되면 시장금리가 먼저 오르기도 한다.",
      ],
      figure: "rate-flow",
      caption: "기준금리가 예금·대출·채권 금리로 이어지는 흐름",
    },
    {
      heading: "물가를 빼고 봐야 진짜 금리",
      body: [
        "예금 금리가 3%여도 물가가 1년에 4% 오른다면, 1년 뒤 받은 돈으로 살 수 있는 물건은 오히려 줄어든다. 금리에서 물가 상승률을 뺀 값을 실질금리라고 한다.",
        "이 경우 실질금리는 마이너스 1%다. 물가가 빠르게 오르는 시기에 예금만으로는 돈의 가치를 지키기 어렵다는 말이 나오는 이유다.",
      ],
      figure: "rate-real",
      caption: "예금 금리 3%, 물가 상승률 4%일 때 실질금리",
    },
    {
      heading: "경기가 뜨거우면 올리고, 식으면 내린다",
      body: [
        "중앙은행은 경제의 온도를 조절하듯 금리를 움직인다. 물가가 너무 빨리 오르며 경기가 과열되면 금리를 올린다. 돈을 빌리기 어렵게 만들어 시중에 도는 돈을 줄이고 물가를 식히려는 것이다.",
        "반대로 경기가 가라앉으면 금리를 내린다. 돈을 빌리기 쉽게 해 소비와 투자를 되살리려는 조치다.",
      ],
      figure: "rate-thermometer",
      caption: "경기 상황에 따른 중앙은행의 금리 조절",
    },
    {
      heading: "금리가 움직이면 따라 움직이는 것들",
      body: [
        "금리는 한 곳에서 멈추지 않고 도미노처럼 번진다. 대출 이자가 오르면 가계와 기업이 쓰는 돈이 줄고, 기업 실적과 주가에도 영향을 준다. 안전한 예금의 매력이 커지면 주식에서 돈이 빠져나가기도 한다.",
        "아래 그래픽에서 '오르면'과 '내리면'을 바꿔 가며 흐름을 따라가 볼 수 있다.",
      ],
      figure: "ripple",
      caption:
        "실제 시장은 금리 하나로만 움직이지 않는다. 경기, 해외 금리, 기업 실적이 함께 작용하고, 시장은 금리 결정을 미리 예상해 먼저 움직이기도 한다. 그래픽은 '보통 이런 방향으로 힘이 작용한다'는 뜻이다.",
    },
    {
      heading: "금리와 채권 가격은 시소처럼",
      body: [
        "채권은 정해진 이자를 주기로 약속한 차용증이다. 금리가 오르면 새로 나오는 채권이 더 높은 이자를 주기 때문에, 이자가 낮은 기존 채권은 값을 낮춰야 팔린다.",
        "그래서 금리와 채권 가격은 시소처럼 반대로 움직인다. 금리가 내리면 반대로 기존 채권의 값이 오른다.",
      ],
      figure: "rate-seesaw",
      caption: "금리가 오르면 이미 발행된 채권의 가격은 내려간다",
    },
  ],
  ripple: {
    up: [
      {
        title: "가계와 기업의 지갑",
        steps: [
          { label: "금리", dir: "up", note: "기준금리가 오르면 은행 대출 금리도 따라 오른다." },
          { label: "대출 이자", dir: "up", note: "같은 돈을 빌려도 매달 내는 이자가 늘어난다." },
          { label: "소비·투자", dir: "down", note: "이자에 돈이 나가 쓰거나 새로 투자할 여유가 줄어든다." },
          { label: "기업 실적", dir: "down", note: "물건이 덜 팔리고 이자 비용은 늘어 이익이 줄 수 있다." },
          { label: "주가", dir: "down", note: "이익이 줄 것이라는 예상에 주가는 보통 약해진다." },
        ],
      },
      {
        title: "돈이 옮겨 가는 곳",
        steps: [
          { label: "금리", dir: "up", note: "예금·채권 같은 안전한 상품의 이자가 오른다." },
          { label: "예금·채권 매력", dir: "up", note: "위험을 지지 않고도 이자를 꽤 받을 수 있다." },
          { label: "주식으로 가는 돈", dir: "down", note: "위험한 주식에 둘 이유가 줄어 돈이 빠져나가기 쉽다." },
        ],
      },
      {
        title: "환율",
        steps: [
          { label: "한국 금리", dir: "up", note: "다른 나라보다 한국 금리가 높아지면" },
          { label: "해외 자금 유입", dir: "up", note: "더 높은 이자를 찾아 해외 돈이 들어온다." },
          { label: "원화 가치", dir: "up", note: "원화를 사려는 수요가 늘어 원화 값이 오른다." },
          { label: "원/달러 환율", dir: "down", note: "1달러를 사는 데 필요한 원화가 줄어든다." },
        ],
      },
      {
        title: "집값과 물가",
        steps: [
          { label: "금리", dir: "up", note: "주택담보대출 이자가 오른다." },
          { label: "집 사려는 수요", dir: "down", note: "큰돈을 빌리기 부담스러워진다." },
          { label: "물가", dir: "down", note: "돈 쓰는 사람이 줄어 물가 상승이 느려진다. 금리를 올리는 진짜 목표다." },
        ],
      },
    ],
    down: [
      {
        title: "가계와 기업의 지갑",
        steps: [
          { label: "금리", dir: "down", note: "기준금리가 내리면 대출 금리도 따라 내린다." },
          { label: "대출 이자", dir: "down", note: "같은 돈을 빌려도 이자 부담이 줄어든다." },
          { label: "소비·투자", dir: "up", note: "여유가 생겨 쓰고 투자하는 돈이 늘어난다." },
          { label: "기업 실적", dir: "up", note: "물건이 더 팔리고 이자 비용은 줄어든다." },
          { label: "주가", dir: "up", note: "이익이 늘 것이라는 예상에 주가는 보통 힘을 받는다." },
        ],
      },
      {
        title: "돈이 옮겨 가는 곳",
        steps: [
          { label: "금리", dir: "down", note: "예금·채권 이자가 줄어든다." },
          { label: "예금·채권 매력", dir: "down", note: "안전한 곳에 둬도 받는 이자가 적다." },
          { label: "주식으로 가는 돈", dir: "up", note: "더 벌 수 있는 주식·부동산으로 돈이 옮겨 가기 쉽다." },
        ],
      },
      {
        title: "환율",
        steps: [
          { label: "한국 금리", dir: "down", note: "다른 나라보다 한국 금리가 낮아지면" },
          { label: "해외 자금 유입", dir: "down", note: "더 높은 이자를 찾아 돈이 해외로 빠져나간다." },
          { label: "원화 가치", dir: "down", note: "원화를 팔고 달러를 사려는 수요가 늘어난다." },
          { label: "원/달러 환율", dir: "up", note: "1달러를 사는 데 원화가 더 필요해진다." },
        ],
      },
      {
        title: "집값과 물가",
        steps: [
          { label: "금리", dir: "down", note: "주택담보대출 이자가 내려간다." },
          { label: "집 사려는 수요", dir: "up", note: "빌리는 부담이 줄어 집을 사려는 사람이 늘어난다." },
          { label: "물가", dir: "up", note: "돈이 많이 돌면 물가가 오를 수 있다. 그래서 금리를 너무 오래 낮게 두지 않는다." },
        ],
      },
    ],
  },
  summary: [
    "금리는 돈을 빌린 대가로 내는 값, 즉 돈의 대여료다.",
    "기준금리는 한국은행 금융통화위원회가 1년에 여덟 번 정하고, 예금·대출·채권 금리가 이를 따라간다.",
    "물가가 너무 오르면 금리를 올리고, 경기가 식으면 내린다.",
    "금리가 오르면 대출 부담이 커지고 주가·집값에는 보통 부담, 원화는 강세 쪽으로 힘이 작용한다.",
    "금리와 채권 가격은 반대로 움직인다.",
  ],
  related: ["기준금리와 한국은행", "채권", "환율", "인플레이션"],
};

export const TOPICS: Topic[] = [RATE];

export const topicBySlug = (slug: string) => TOPICS.find((t) => t.slug === slug) ?? null;

/** 단원 순서와 아직 준비 중인 주제 */
export const CHAPTERS: { name: string; desc: string; upcoming: { title: string; question: string; symbol: string }[] }[] = [
  {
    name: "돈의 값",
    desc: "돈을 빌리고 맡길 때 붙는 값",
    upcoming: [
      { title: "기준금리와 한국은행", question: "누가, 왜 금리를 정할까?", symbol: "₩" },
      { title: "예금과 대출", question: "은행은 어떻게 돈을 벌까?", symbol: "⇄" },
      { title: "채권", question: "나라와 회사는 어떻게 돈을 빌릴까?", symbol: "B" },
    ],
  },
  {
    name: "물가와 환율",
    desc: "내 돈의 가치를 흔드는 것들",
    upcoming: [
      { title: "인플레이션", question: "왜 짜장면 값은 계속 오를까?", symbol: "↑" },
      { title: "환율", question: "달러가 비싸지면 누가 웃고 누가 울까?", symbol: "$" },
    ],
  },
  {
    name: "경기",
    desc: "나라 경제의 체온",
    upcoming: [
      { title: "GDP", question: "나라 경제의 크기는 어떻게 잴까?", symbol: "Σ" },
      { title: "경기 순환과 침체", question: "경제에도 계절이 있을까?", symbol: "∿" },
    ],
  },
  {
    name: "주식 기초",
    desc: "촉보를 읽기 위한 기본기",
    upcoming: [
      { title: "주식이란", question: "주식을 사면 회사의 무엇을 갖게 될까?", symbol: "¼" },
      { title: "시가총액", question: "회사의 몸값은 어떻게 매길까?", symbol: "×" },
      { title: "PER·PBR", question: "이 주식, 비싼 걸까 싼 걸까?", symbol: "÷" },
      { title: "ETF", question: "여러 주식을 한 번에 사는 방법은?", symbol: "+" },
    ],
  },
  {
    name: "차트 읽기",
    desc: "촉보 화면에 나오는 지표들",
    upcoming: [
      { title: "캔들 차트", question: "빨간 막대, 파란 막대는 무슨 뜻일까?", symbol: "↕" },
      { title: "거래량", question: "차트 아래 막대는 왜 봐야 할까?", symbol: "▮" },
      { title: "이동평균선", question: "20일선, 60일선은 무엇을 말해 줄까?", symbol: "~" },
      { title: "RSI", question: "과열과 침체는 어떻게 알까?", symbol: "°" },
    ],
  },
  {
    name: "내 돈 관리",
    desc: "계좌와 세금, 모르면 손해 보는 것들",
    upcoming: [
      { title: "주식 계좌 고르기", question: "일반·ISA·연금저축·IRP, 나에게 맞는 계좌는?", symbol: "#" },
      { title: "연말정산", question: "13월의 월급, 어떻게 챙길까?", symbol: "13" },
      { title: "주식과 세금", question: "주식으로 번 돈에도 세금이 붙을까?", symbol: "=" },
    ],
  },
];
