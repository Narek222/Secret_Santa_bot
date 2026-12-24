/**
 * Smart Gift Idea Advisor.
 *
 * Generates three Armenian gift ideas tailored to a recipient's wishlist and
 * room budget while strictly respecting their anti-wishlist.
 *
 * When OPENAI_API_KEY or GEMINI_API_KEY is configured, an external LLM is
 * asked for personalized ideas (with a safe local fallback). Without an API
 * key, a deterministic keyword-based Armenian recommendation engine is used.
 */

import { logger } from "./logger";

export type BudgetTier = "low" | "medium" | "high";

export interface GiftAdvisorInput {
  wishlist?: string | null;
  antiWishlist?: string | null;
  budget?: string | null;
  recipientName?: string | null;
  /** Rotates equivalent ideas so "other options" can show a fresh mix. */
  variant?: number;
}

interface GiftCandidate {
  id: string;
  categories: readonly string[];
  matchKeywords: readonly string[];
  avoidKeywords: readonly string[];
  ideas: Record<BudgetTier, string>;
}

const GIFT_CANDIDATES: readonly GiftCandidate[] = [
  {
    id: "coffee-tea",
    categories: ["drinks"],
    matchKeywords: ["սուրճ", "թեյ", "բաժակ", "սրճ", "չայ", "coffee", "tea"],
    avoidKeywords: ["սուրճ", "թեյ", "բաժակ", "սրճաման", "չայնիկ"],
    ideas: {
      low: "Սուրճի կամ թեյի համեղ հավաքածու՝ գեղեցիկ բաժակով ☕",
      medium: "Սուրճի/թեյի նվերային հավաքածու՝ բարձրորակ ըմպելիքով և ջերմ բաժակով 🍵",
      high: "Պրեմիում սուրճի կամ թեյի հավաքածու՝ դիզայներական բաժակներով և քաղցրավենիքով 🎁",
    },
  },
  {
    id: "books",
    categories: ["books"],
    matchKeywords: ["գիրք", "գրք", "գրական", "վեպ", "ընթերց", "book", "reading", "բեսթսելեր"],
    avoidKeywords: ["գիրք", "գրք", "գրական", "վեպ", "ընթերց", "book"],
    ideas: {
      low: "Հետաքրքիր գիրք՝ ընտրված ըստ ստացողի ճաշակի 📚",
      medium: "Գրքի գեղեցիկ հրատարակություն՝ ընթերցման հարմարավետ պարագաներով 📖",
      high: "Գրքերի հատուկ հավաքածու՝ գեղեցիկ կազմերով և անհատական ընթերցանության անկյունով 📚",
    },
  },
  {
    id: "tech-gadgets",
    categories: ["tech"],
    matchKeywords: [
      "տեխնիկա",
      "տեխնոլոգիա",
      "գաջեթ",
      "հեռախոս",
      "ականջակալ",
      "լիցքավոր",
      "powerbank",
      "նոթբուք",
      "պլանշետ",
      "ժամացույց",
      "smartwatch",
      "gadget",
      "tech",
    ],
    avoidKeywords: [
      "տեխնիկա",
      "տեխնոլոգիա",
      "գաջեթ",
      "հեռախոս",
      "ականջակալ",
      "լիցքավոր",
      "նոթբուք",
      "պլանշետ",
      "ժամացույց",
      "smartwatch",
    ],
    ideas: {
      low: "Օգտակար մինի գաջեթ՝ հեռախոսի համար նախատեսված աքսեսուարով 🔌",
      medium: "Ժամանակակից տեխնիկական նվեր՝ ականջակալներով կամ լիցքավորող սարքով 🎧",
      high: "Ժամանակակից գաջեթ՝ սմարթ ժամացույցով կամ անլար ականջակալներով ⌚",
    },
  },
  {
    id: "games",
    categories: ["games"],
    matchKeywords: [
      "խաղ",
      "սեղանի",
      "պազլ",
      "խաղաքարտ",
      "շախմատ",
      "board",
      "game",
      "puzzle",
      "chess",
    ],
    avoidKeywords: ["խաղ", "սեղանի խաղ", "պազլ", "խաղաքարտ", "շախմատ", "board game", "puzzle"],
    ideas: {
      low: "Սեղանի հետաքրքիր խաղ՝ ընկերական երեկոյի համար 🎲",
      medium: "Սեղանի խաղերի հավաքածու՝ ընտանեկան ու զվարճալի երեկոների համար 🎯",
      high: "Պրեմիում սեղանի խաղ կամ խաղային հավաքածու՝ երկար ժամանցի համար 🎲",
    },
  },
  {
    id: "sport",
    categories: ["sport"],
    matchKeywords: [
      "սպորտ",
      "մարզանք",
      "ֆիթնես",
      "մարզասրահ",
      "վազք",
      "յոգա",
      "yoga",
      "fitness",
      "sport",
      "մարզաշապիկ",
    ],
    avoidKeywords: ["սպորտ", "մարզանք", "ֆիթնես", "մարզասրահ", "յոգա", "yoga", "fitness", "sport"],
    ideas: {
      low: "Սպորտային հարմարավետ մանրուք՝ շշիկով կամ սրբիչով 🏃",
      medium: "Սպորտի և մարզանքի համար օգտակար հավաքածու՝ ֆիթնես պարագաներով 🏋️",
      high: "Որակյալ սպորտային հավաքածու՝ մարզանքի համար նախատեսված պարագաներով 🧘",
    },
  },
  {
    id: "care-fragrance",
    categories: ["care"],
    matchKeywords: [
      "օծանելիք",
      "պարֆյում",
      "խնամք",
      "կոսմետիկ",
      "քսուք",
      "լոսյոն",
      "օճառ",
      "շամպուն",
      "մոմ",
      "բույր",
      "լոգանք",
      "perfume",
      "skincare",
      "cosmetic",
    ],
    avoidKeywords: [
      "օծանելիք",
      "պարֆյում",
      "խնամք",
      "կոսմետիկ",
      "քսուք",
      "լոսյոն",
      "օճառ",
      "շամպուն",
      "մոմ",
      "բույր",
      "perfume",
      "skincare",
      "cosmetic",
    ],
    ideas: {
      low: "Անուշ բուրող նվեր՝ բնական օճառով կամ լոգանքի աղերով 🧼",
      medium: "Խնամքի նվերային հավաքածու՝ բուրավետ քսուքներով ու բնական մոմով 🕯️",
      high: "Պրեմիում խնամքի հավաքածու՝ նուրբ օծանելիքով կամ բնական կոսմետիկայով 🌸",
    },
  },
  {
    id: "clothes",
    categories: ["clothes"],
    matchKeywords: [
      "հագուստ",
      "շարֆ",
      "գլխարկ",
      "ձեռնոց",
      "գուլպա",
      "վերնաշապիկ",
      "սվիտեր",
      "շապիկ",
      "բաճկոն",
      "scarf",
      "hoodie",
      "sweater",
      "clothes",
    ],
    avoidKeywords: [
      "հագուստ",
      "շարֆ",
      "գլխարկ",
      "ձեռնոց",
      "գուլպա",
      "վերնաշապիկ",
      "սվիտեր",
      "շապիկ",
      "բաճկոն",
      "clothes",
      "scarf",
    ],
    ideas: {
      low: "Ջերմ ու հարմարավետ աքսեսուար՝ շարֆով կամ գուլպաներով 🧣",
      medium: "Նորաձև հագուստի իր՝ տաք սվիտերով կամ բարձրորակ շարֆով 👕",
      high: "Որակյալ հագուստի հավաքածու՝ դիզայներական շարֆով և ջերմ վերնաշապիկով 🧥",
    },
  },
  {
    id: "sweets",
    categories: ["sweets"],
    matchKeywords: [
      "քաղցր",
      "շոկոլադ",
      "կոնֆետ",
      "մեղր",
      "չամիչ",
      "տորթ",
      "քաղցրավենիք",
      "chocolate",
      "candy",
      "sweets",
    ],
    avoidKeywords: [
      "քաղցր",
      "շոկոլադ",
      "կոնֆետ",
      "մեղր",
      "չամիչ",
      "տորթ",
      "քաղցրավենիք",
      "chocolate",
      "candy",
      "sweets",
    ],
    ideas: {
      low: "Քաղցրավենիքի փոքրիկ տուփ՝ շոկոլադով կամ կոնֆետներով 🍫",
      medium: "Շոկոլադի և քաղցրավենիքի նվերային տուփ՝ բազմազան համերով 🍬",
      high: "Պրեմիում շոկոլադի և քաղցրավենիքի հավաքածու՝ գեղեցիկ տուփով 🍰",
    },
  },
  {
    id: "cozy-home",
    categories: ["home"],
    matchKeywords: ["տուն", "հարմարավետ", "վերմակ", "բարձ", "դեկոր", "հանգիստ", "home", "cozy"],
    avoidKeywords: ["վերմակ", "բարձ", "դեկոր", "տան դեկոր", "հարմարավետություն"],
    ideas: {
      low: "Ջերմ ու հարմարավետ փոքրիկ նվեր՝ տաք վերմակով կամ բարձիկով 🧸",
      medium: "Տնային հարմարավետության հավաքածու՝ փափուկ վերմակով և բուրավետ մոմով 🏡",
      high: "Հարմարավետ տան անկյուն՝ նուրբ վերմակով, դեկորատիվ բարձով և ջերմ լույսով 🕯️",
    },
  },
  {
    id: "plants",
    categories: ["plants"],
    matchKeywords: ["բույս", "ծաղիկ", "կանաչ", "plant", "flower", "բնություն"],
    avoidKeywords: ["բույս", "ծաղիկ", "կանաչ", "plant", "flower"],
    ideas: {
      low: "Գեղեցիկ փոքրիկ բույս՝ կերամիկական ամանի մեջ 🪴",
      medium: "Խնամված սենյակային բույս՝ դիզայներական ամանով և խնամքի ուղեցույցով 🌿",
      high: "Էլեգանտ բույսերի հավաքածու՝ գեղեցիկ ամաններով ու դեկորատիվ տուփով 🪴",
    },
  },
  {
    id: "photo-memory",
    categories: ["memories"],
    matchKeywords: ["լուսանկար", "նկար", "ալբոմ", "հիշողություն", "photo", "picture", "frame"],
    avoidKeywords: ["լուսանկար", "նկար", "ալբոմ", "շրջանակ", "photo", "picture", "frame"],
    ideas: {
      low: "Փոքրիկ լուսանկարի շրջանակ՝ ջերմ հիշողության համար 🖼️",
      medium: "Անհատական լուսանկարային նվեր՝ գեղեցիկ շրջանակով կամ ալբոմով 📸",
      high: "Անհատականացված լուսանկարային հավաքածու՝ դիզայներական ալբոմով 🖼️",
    },
  },
  {
    id: "armenian-handmade",
    categories: ["handmade"],
    matchKeywords: ["ձեռագործ", "հուշանվեր", "հայկական", "արհեստ", "handmade", "ազգային"],
    avoidKeywords: ["ձեռագործ", "հուշանվեր", "հայկական", "արհեստ", "handmade"],
    ideas: {
      low: "Ձեռագործ փոքրիկ հուշանվեր՝ հայկական ջերմ նախշերով 🎁",
      medium: "Հայկական ձեռագործ հուշանվեր՝ որակյալ նյութերից և գեղեցիկ փաթեթավորմամբ 🧶",
      high: "Հայկական արհեստի նուրբ հավաքածու՝ ձեռագործ դետալներով և նվերային տուփով ✨",
    },
  },
  {
    id: "experience",
    categories: ["experience"],
    matchKeywords: ["փորձառություն", "տոմս", "կինո", "թատրոն", "ճամփորդ", "համերգ", "movie", "theatre"],
    avoidKeywords: ["տոմս", "կինո", "թատրոն", "ճամփորդ", "համերգ", "movie", "theatre"],
    ideas: {
      low: "Կինոյի կամ թատրոնի տոմսեր՝ հաճելի երեկոյի համար 🎬",
      medium: "Հաճելի փորձառություն՝ կինոյի, թատրոնի կամ համեղ ընթրիքի հրավերով 🎭",
      high: "Անմոռանալի փորձառություն՝ հատուկ երեկոյի կամ համերգի հրավերով 🎟️",
    },
  },
  {
    id: "stationery",
    categories: ["stationery"],
    matchKeywords: ["գրիչ", "նոթատետր", "պլաներ", "գրասենյակ", "օրագիր", "stationery", "notebook", "pen"],
    avoidKeywords: ["գրիչ", "նոթատետր", "պլաներ", "գրասենյակ", "օրագիր", "stationery", "notebook", "pen"],
    ideas: {
      low: "Գեղեցիկ գրիչ և նոթատետր՝ ամենօրյա գրառումների համար ✏️",
      medium: "Որակյալ գրասենյակային հավաքածու՝ նոթատետրով, գրիչներով և կազմակերպիչով 🗒️",
      high: "Պրեմիում պլաներային հավաքածու՝ կաշվե կազմով և որակյալ գրիչով 📒",
    },
  },
];

const GENERIC_FALLBACK_IDEAS: readonly string[] = [
  "Ջերմ շնորհավորական բացիկ՝ անձնական մաղթանքով 🎉",
  "Փոքրիկ անակնկալ՝ ընտրված սիրով և ուշադրությամբ 🎁",
  "Հաճելի մանրուք՝ գեղեցիկ փաթեթավորված և ջերմ մաղթանքով ✨",
  "Անհատական նվեր՝ հիմնված ստացողի հետաքրքրությունների վրա 🎯",
  "Փոքրիկ ջերմ անակնկալ, որը կուրախացնի ստացողին 🎈",
];

function tokenize(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }
  return value
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 3);
}

function wordsOverlap(first: string, second: string): boolean {
  if (first === second) {
    return true;
  }
  const shortest = Math.min(first.length, second.length);
  if (shortest < 4) {
    return false;
  }
  return first.startsWith(second) || second.startsWith(first);
}

function violatesAntiWishlist(text: string, antiTokens: readonly string[]): boolean {
  if (antiTokens.length === 0) {
    return false;
  }
  const textTokens = tokenize(text);
  if (textTokens.length === 0) {
    return false;
  }
  return antiTokens.some((antiToken) =>
    textTokens.some((word) => wordsOverlap(word, antiToken)),
  );
}

function candidateSearchText(candidate: GiftCandidate): string {
  return [
    ...candidate.matchKeywords,
    ...candidate.avoidKeywords,
    candidate.ideas.low,
    candidate.ideas.medium,
    candidate.ideas.high,
  ].join(" ");
}

function scoreCandidate(candidate: GiftCandidate, wishlist: string, wishlistTokens: readonly string[]): number {
  let score = 0;
  for (const keyword of candidate.matchKeywords) {
    const normalizedKeyword = keyword.toLowerCase();
    if (wishlist.includes(normalizedKeyword)) {
      score += normalizedKeyword.length >= 5 ? 2 : 1;
    } else if (wishlistTokens.some((token) => wordsOverlap(token, normalizedKeyword))) {
      score += 1;
    }
  }
  return score;
}

function rotate<T>(items: readonly T[], offset: number): T[] {
  if (items.length === 0) {
    return [];
  }
  const normalized = ((Math.trunc(offset) % items.length) + items.length) % items.length;
  return [...items.slice(normalized), ...items.slice(0, normalized)];
}

function pickWithDiversity(
  pool: readonly GiftCandidate[],
  tier: BudgetTier,
  antiTokens: readonly string[],
  count: number,
): string[] {
  const selectedIdeas: string[] = [];
  const selectedIds = new Set<string>();
  const usedCategories = new Set<string>();

  const tryPick = (candidate: GiftCandidate, enforceDiversity: boolean): void => {
    if (selectedIdeas.length >= count || selectedIds.has(candidate.id)) {
      return;
    }
    const idea = candidate.ideas[tier];
    if (violatesAntiWishlist(idea, antiTokens)) {
      return;
    }
    const primaryCategory = candidate.categories[0] ?? candidate.id;
    if (enforceDiversity && usedCategories.has(primaryCategory)) {
      return;
    }
    if (selectedIdeas.some((existing) => existing.toLowerCase() === idea.toLowerCase())) {
      return;
    }
    selectedIdeas.push(idea);
    selectedIds.add(candidate.id);
    usedCategories.add(primaryCategory);
  };

  for (const candidate of pool) {
    tryPick(candidate, true);
  }
  for (const candidate of pool) {
    tryPick(candidate, false);
  }

  return selectedIdeas;
}

/** Parses the room budget into a simple price tier (defaults to medium). */
export function parseBudgetTier(budget: string | null | undefined): BudgetTier {
  if (!budget) {
    return "medium";
  }
  const numbers = (budget.match(/\d[\d,.\s]*/g) ?? [])
    .map((chunk) => Number(chunk.replace(/[,\s]/g, "")))
    .filter((value) => Number.isFinite(value) && value > 0);
  if (numbers.length === 0) {
    return "medium";
  }
  const upperBound = Math.max(...numbers);
  if (upperBound <= 3000) {
    return "low";
  }
  if (upperBound <= 15000) {
    return "medium";
  }
  return "high";
}

/**
 * Local keyword-based Armenian recommendation engine. Always returns three
 * ideas that do not violate the anti-wishlist.
 */
export function getLocalGiftIdeas(input: GiftAdvisorInput): string[] {
  const tier = parseBudgetTier(input.budget);
  const antiTokens = tokenize(input.antiWishlist);
  const wishlist = (input.wishlist ?? "").toLowerCase();
  const wishlistTokens = tokenize(input.wishlist);
  const variant = input.variant ?? 0;

  const safeCandidates = GIFT_CANDIDATES.filter(
    (candidate) => !violatesAntiWishlist(candidateSearchText(candidate), antiTokens),
  );

  const scored = safeCandidates
    .map((candidate, index) => ({
      candidate,
      index,
      score: scoreCandidate(candidate, wishlist, wishlistTokens),
    }))
    .sort((first, second) => second.score - first.score || first.index - second.index);

  const matched = scored.filter((entry) => entry.score > 0).map((entry) => entry.candidate);
  const general = scored.filter((entry) => entry.score === 0).map((entry) => entry.candidate);

  const pool = [
    ...rotate(matched, variant),
    ...rotate(general, variant),
  ];

  const ideas = pickWithDiversity(pool, tier, antiTokens, 3);

  if (ideas.length < 3) {
    for (const fallbackIdea of rotate(GENERIC_FALLBACK_IDEAS, variant)) {
      if (ideas.length >= 3) {
        break;
      }
      if (violatesAntiWishlist(fallbackIdea, antiTokens)) {
        continue;
      }
      if (ideas.some((existing) => existing.toLowerCase() === fallbackIdea.toLowerCase())) {
        continue;
      }
      ideas.push(fallbackIdea);
    }
  }

  // Last-resort neutral ideas keep the advisor useful even with a huge anti-wishlist.
  const neutralIdeas = [
    "Ջերմ մաղթանքով փոքրիկ անակնկալ 🎁",
    "Հոգատար ուշադրության նշան՝ գեղեցիկ փաթեթավորմամբ ✨",
    "Անակնկալ նվեր՝ ընտրված սիրով 🎉",
  ];
  for (const neutral of neutralIdeas) {
    if (ideas.length >= 3) {
      break;
    }
    if (ideas.includes(neutral)) {
      continue;
    }
    if (!violatesAntiWishlist(neutral, antiTokens)) {
      ideas.push(neutral);
    }
  }
  for (const neutral of neutralIdeas) {
    if (ideas.length >= 3) {
      break;
    }
    if (!ideas.includes(neutral)) {
      ideas.push(neutral);
    }
  }

  return ideas.slice(0, 3);
}

function buildLlmPrompt(input: GiftAdvisorInput): string {
  const wishlist = input.wishlist?.trim() || "not provided";
  const antiWishlist = input.antiWishlist?.trim() || "none";
  const budget = input.budget?.trim() || "not specified";
  const recipient = input.recipientName?.trim() || "the recipient";

  return [
    "You are a thoughtful gift advisor for a Secret Santa game in Armenia.",
    "Recommend exactly 3 gift ideas for the recipient.",
    `Recipient: ${recipient}`,
    `Recipient wishlist: ${wishlist}`,
    `Recipient anti-wishlist (STRICTLY FORBIDDEN - never suggest, mention or hint at these): ${antiWishlist}`,
    `Room budget: ${budget}`,
    "",
    "Rules:",
    "- Write ALL gift ideas in natural Armenian (Հայերեն).",
    "- Respect the budget: suggest realistic gifts for that price range.",
    "- Strictly avoid every anti-wishlist item.",
    "- Return exactly 3 numbered lines in the form '1. ...', '2. ...', '3. ...'.",
    "- Keep each idea under 110 characters.",
    "- Do not add introductions, explanations or extra lines.",
  ].join("\n");
}

async function requestOpenAiIdeas(prompt: string, apiKey: string): Promise<string | null> {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: "You are a helpful gift advisor. Always answer in natural Armenian with exactly 3 numbered gift ideas.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 350,
    }),
    signal: AbortSignal.timeout(9000),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`OpenAI request failed with HTTP ${response.status}`);
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function requestGeminiIdeas(prompt: string, apiKey: string): Promise<string | null> {
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 350 },
    }),
    signal: AbortSignal.timeout(9000),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Gemini request failed with HTTP ${response.status}`);
  }
  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return (
    data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("\n")
      .trim() || null
  );
}

function cleanIdeaLine(line: string): string {
  return line
    .replace(/^\s*(?:\d+\s*[.)\]:-]|[-*•–—])\s*/u, "")
    .replace(/^\*\*(.*)\*\*$/u, "$1")
    .replace(/^["'«»]+|["'«»]+$/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseLlmIdeas(raw: string): string[] {
  const cleaned = raw.replace(/```[a-zA-Z]*\s*/g, "").replace(/```/g, "").trim();
  if (!cleaned) {
    return [];
  }
  let lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 1) {
    lines = cleaned
      .split(/(?=\d+\s*[.)]\s*)/u)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  const numberedLines = lines.filter((line) => /^\s*\d+\s*[.)\]:-]/u.test(line));
  const sourceLines = numberedLines.length >= 3 ? numberedLines : lines;

  const ideas: string[] = [];
  for (const line of sourceLines) {
    const idea = cleanIdeaLine(line);
    if (idea.length < 3) {
      continue;
    }
    if (ideas.some((existing) => existing.toLowerCase() === idea.toLowerCase())) {
      continue;
    }
    ideas.push(idea);
    if (ideas.length >= 3) {
      break;
    }
  }
  return ideas;
}

/**
 * Generates three Armenian gift ideas for a recipient. Uses OpenAI or Gemini
 * when configured, and seamlessly falls back to the local recommendation
 * engine on missing keys, API failures, or unsafe/empty model output.
 */
export async function generateGiftIdeas(input: GiftAdvisorInput): Promise<string[]> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const antiTokens = tokenize(input.antiWishlist);

  const providers: Array<{ name: string; run: (prompt: string) => Promise<string | null> }> = [];
  if (openAiKey) {
    providers.push({ name: "OpenAI", run: (prompt) => requestOpenAiIdeas(prompt, openAiKey) });
  }
  if (geminiKey) {
    providers.push({ name: "Gemini", run: (prompt) => requestGeminiIdeas(prompt, geminiKey) });
  }

  if (providers.length > 0) {
    const prompt = buildLlmPrompt(input);
    const localIdeas = getLocalGiftIdeas(input);

    for (const provider of providers) {
      try {
        const raw = await provider.run(prompt);
        if (!raw) {
          continue;
        }
        const safeModelIdeas = parseLlmIdeas(raw).filter(
          (idea) => !violatesAntiWishlist(idea, antiTokens),
        );
        if (safeModelIdeas.length === 0) {
          continue;
        }
        const combined = [...safeModelIdeas];
        for (const fallbackIdea of localIdeas) {
          if (combined.length >= 3) {
            break;
          }
          if (!combined.some((existing) => existing.toLowerCase() === fallbackIdea.toLowerCase())) {
            combined.push(fallbackIdea);
          }
        }
        if (combined.length >= 3) {
          return combined.slice(0, 3);
        }
      } catch (error) {
        logger.warn(`Gift advisor ${provider.name} request failed, trying next option`, {
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return localIdeas;
  }

  return getLocalGiftIdeas(input);
}
