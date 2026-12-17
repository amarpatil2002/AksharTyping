// ======================================================
// PHYSICAL KEYBOARD, FINGER ZONES AND LAYOUT MAPS
// Every layout maps a physical key (event.code) to three layers:
//   n = normal, s = Shift, a = AltGr
// ======================================================

export type KeyLayer = "n" | "s" | "a";
export interface KeyMapping {
  n: string;
  s: string;
  a: string;
}
export type LayoutMap = Record<string, KeyMapping>;

export type FingerId =
  | "LP"
  | "LR"
  | "LM"
  | "LI"
  | "RI"
  | "RM"
  | "RR"
  | "RP"
  | "TH";

export interface KeyDef {
  code: string;
  qwerty: string;
  shiftQwerty: string;
  finger: FingerId;
  home?: boolean;
}

const sym = (
  code: string,
  qwerty: string,
  shiftQwerty: string,
  finger: FingerId,
): KeyDef => ({ code, qwerty, shiftQwerty, finger });

const letter = (ch: string, finger: FingerId, home?: boolean): KeyDef => ({
  code: `Key${ch}`,
  qwerty: ch,
  shiftQwerty: ch,
  finger,
  home,
});

export const KEYBOARD_ROWS: KeyDef[][] = [
  [
    sym("Backquote", "`", "~", "LP"),
    sym("Digit1", "1", "!", "LP"),
    sym("Digit2", "2", "@", "LR"),
    sym("Digit3", "3", "#", "LM"),
    sym("Digit4", "4", "$", "LI"),
    sym("Digit5", "5", "%", "LI"),
    sym("Digit6", "6", "^", "RI"),
    sym("Digit7", "7", "&", "RI"),
    sym("Digit8", "8", "*", "RM"),
    sym("Digit9", "9", "(", "RR"),
    sym("Digit0", "0", ")", "RP"),
    sym("Minus", "-", "_", "RP"),
    sym("Equal", "=", "+", "RP"),
  ],
  [
    letter("Q", "LP"),
    letter("W", "LR"),
    letter("E", "LM"),
    letter("R", "LI"),
    letter("T", "LI"),
    letter("Y", "RI"),
    letter("U", "RI"),
    letter("I", "RM"),
    letter("O", "RR"),
    letter("P", "RP"),
    sym("BracketLeft", "[", "{", "RP"),
    sym("BracketRight", "]", "}", "RP"),
    sym("Backslash", "\\", "|", "RP"),
  ],
  [
    letter("A", "LP"),
    letter("S", "LR"),
    letter("D", "LM"),
    letter("F", "LI", true),
    letter("G", "LI"),
    letter("H", "RI"),
    letter("J", "RI", true),
    letter("K", "RM"),
    letter("L", "RR"),
    sym("Semicolon", ";", ":", "RP"),
    sym("Quote", "'", '"', "RP"),
  ],
  [
    letter("Z", "LP"),
    letter("X", "LR"),
    letter("C", "LM"),
    letter("V", "LI"),
    letter("B", "LI"),
    letter("N", "RI"),
    letter("M", "RI"),
    sym("Comma", ",", "<", "RM"),
    sym("Period", ".", ">", "RR"),
    sym("Slash", "/", "?", "RP"),
  ],
];

export const ALL_KEYS: KeyDef[] = KEYBOARD_ROWS.flat();

export const FINGER_INFO: Record<
  FingerId,
  { name: string; color: string; badge: string }
> = {
  LP: { name: "Left Pinky", color: "bg-rose-50 border-rose-200 text-rose-900", badge: "bg-rose-500" },
  LR: { name: "Left Ring", color: "bg-amber-50 border-amber-200 text-amber-900", badge: "bg-amber-500" },
  LM: { name: "Left Middle", color: "bg-emerald-50 border-emerald-200 text-emerald-900", badge: "bg-emerald-500" },
  LI: { name: "Left Index", color: "bg-sky-50 border-sky-200 text-sky-900", badge: "bg-sky-500" },
  RI: { name: "Right Index", color: "bg-indigo-50 border-indigo-200 text-indigo-900", badge: "bg-indigo-500" },
  RM: { name: "Right Middle", color: "bg-violet-50 border-violet-200 text-violet-900", badge: "bg-violet-500" },
  RR: { name: "Right Ring", color: "bg-fuchsia-50 border-fuchsia-200 text-fuchsia-900", badge: "bg-fuchsia-500" },
  RP: { name: "Right Pinky", color: "bg-pink-50 border-pink-200 text-pink-900", badge: "bg-pink-500" },
  TH: { name: "Thumbs (Space)", color: "bg-slate-100 border-slate-300 text-slate-800", badge: "bg-slate-600" },
};

// ------------------------------------------------------
// Map builders
// ------------------------------------------------------

const m = (n: string, s: string, a = ""): KeyMapping => ({ n, s, a });

/** Shared BIS InScript skeleton for all Indic Unicode blocks. */
function buildIndicInScript(
  base: number,
  extras: LayoutMap = {},
): LayoutMap {
  const c = (off: number) => String.fromCharCode(base + off);
  return {
    Backquote: m(c(0x4a), c(0x12), "`"),
    Digit1: m(c(0x67), "!", "1"),
    Digit2: m(c(0x68), "@", "2"),
    Digit3: m(c(0x69), "#", "3"),
    Digit4: m(c(0x6a), "₹", "4"),
    Digit5: m(c(0x6b), "%", "5"),
    Digit6: m(c(0x6c), "^", "6"),
    Digit7: m(c(0x6d), "&", "7"),
    Digit8: m(c(0x6e), "*", "8"),
    Digit9: m(c(0x6f), "(", "9"),
    Digit0: m(c(0x66), ")", "0"),
    Minus: m("-", c(0x03), "-"),
    Equal: m(c(0x43), c(0x0b), "="),
    KeyQ: m(c(0x4c), c(0x14)),
    KeyW: m(c(0x48), c(0x10)),
    KeyE: m(c(0x3e), c(0x06)),
    KeyR: m(c(0x40), c(0x08)),
    KeyT: m(c(0x42), c(0x0a)),
    KeyY: m(c(0x2c), c(0x2d)),
    KeyU: m(c(0x39), c(0x19)),
    KeyI: m(c(0x17), c(0x18)),
    KeyO: m(c(0x26), c(0x27)),
    KeyP: m(c(0x1c), c(0x1d)),
    BracketLeft: m(c(0x21), c(0x22), "["),
    BracketRight: m(c(0x3c), c(0x1e), "]"),
    Backslash: m(c(0x49), c(0x11), "\\"),
    KeyA: m(c(0x4b), c(0x13)),
    KeyS: m(c(0x47), c(0x0f)),
    KeyD: m(c(0x4d), c(0x05)),
    KeyF: m(c(0x3f), c(0x07)),
    KeyG: m(c(0x41), c(0x09)),
    KeyH: m(c(0x2a), c(0x2b)),
    KeyJ: m(c(0x30), c(0x31)),
    KeyK: m(c(0x15), c(0x16)),
    KeyL: m(c(0x24), c(0x25)),
    Semicolon: m(c(0x1a), c(0x1b), ";"),
    Quote: m(c(0x1f), c(0x20), "'"),
    KeyZ: m(c(0x46), c(0x0e)),
    KeyX: m(c(0x02), c(0x01)),
    KeyC: m(c(0x2e), c(0x23)),
    KeyV: m(c(0x28), c(0x29)),
    KeyB: m(c(0x35), c(0x34)),
    KeyN: m(c(0x32), c(0x33)),
    KeyM: m(c(0x38), c(0x36)),
    Comma: m(",", c(0x37), ","),
    Period: m(".", "।", "."),
    Slash: m(c(0x2f), "?", "/"),
    ...extras,
  };
}

export const EN_QWERTY_MAP: LayoutMap = Object.fromEntries(
  ALL_KEYS.map((k) => [
    k.code,
    m(k.qwerty.toLowerCase(), k.shiftQwerty, k.qwerty.toLowerCase()),
  ]),
);

const DVORAK_PAIRS: Record<string, [string, string]> = {
  KeyQ: ["'", '"'], KeyW: [",", "<"], KeyE: [".", ">"], KeyR: ["p", "P"], KeyT: ["y", "Y"],
  KeyY: ["f", "F"], KeyU: ["g", "G"], KeyI: ["c", "C"], KeyO: ["r", "R"], KeyP: ["l", "L"],
  KeyA: ["a", "A"], KeyS: ["o", "O"], KeyD: ["e", "E"], KeyF: ["u", "U"], KeyG: ["i", "I"],
  KeyH: ["d", "D"], KeyJ: ["h", "H"], KeyK: ["t", "T"], KeyL: ["n", "N"], Semicolon: ["s", "S"],
  KeyZ: [";", ":"], KeyX: ["q", "Q"], KeyC: ["j", "J"], KeyV: ["k", "K"], KeyB: ["x", "X"],
  KeyN: ["b", "B"], KeyM: ["m", "M"], Comma: ["w", "W"], Period: ["v", "V"], Slash: ["z", "Z"],
};

export const EN_DVORAK_MAP: LayoutMap = Object.fromEntries(
  ALL_KEYS.map((k) => {
    const pair = DVORAK_PAIRS[k.code];
    return [
      k.code,
      pair ? m(pair[0], pair[1], pair[0]) : m(k.qwerty.toLowerCase(), k.shiftQwerty),
    ];
  }),
);

const HI_INSCRIPT = buildIndicInScript(0x0900, {
  Digit5: m("५", "ज्ञ", "5"),
  Digit6: m("६", "त्र", "6"),
  Digit7: m("७", "क्ष", "7"),
  Digit8: m("८", "श्र", "8"),
});

const MR_INSCRIPT = buildIndicInScript(0x0900, {
  KeyN: m("ल", "ळ", "ऴ"),
  KeyJ: m("र", "ऱ", "र्"),
  Backquote: m("ॊ", "ऑ", "ॅ"),
});

const HI_REMINGTON_GAIL: LayoutMap = {
  ...HI_INSCRIPT,
  KeyQ: m("ु", "फ"), KeyW: m("ू", "ॅ"), KeyE: m("म", "म्"), KeyR: m("त", "त्"),
  KeyT: m("ज", "ज्"), KeyY: m("ल", "ल्"), KeyU: m("न", "न्"), KeyI: m("प", "प्"),
  KeyO: m("व", "व्"), KeyP: m("च", "च्"),
  KeyA: m("ं", "ा"), KeyS: m("े", "ै"), KeyD: m("क", "क्"), KeyF: m("ि", "थ्"),
  KeyG: m("ह", "ळ"), KeyH: m("ी", "भ्"), KeyJ: m("र", "श्र"), KeyK: m("ा", "ज्ञ"),
  KeyL: m("स", "स्"), Semicolon: m("य", "रू"),
  KeyZ: m("्र", "र्"), KeyX: m("ग", "ग्"), KeyC: m("ब", "ब्"), KeyV: m("अ", "ट"),
  KeyB: m("इ", "ठ"), KeyN: m("द", "छ"), KeyM: m("उ", "ड"),
};

const HI_PHONETIC: LayoutMap = {
  ...HI_INSCRIPT,
  KeyA: m("अ", "आ", "ा"), KeyS: m("स", "श", "ष"), KeyD: m("द", "ध", "ड"),
  KeyF: m("फ", "फ़", "्"), KeyG: m("ग", "घ", "ज्ञ"), KeyH: m("ह", "ः", "्"),
  KeyJ: m("ज", "झ", "ज़"), KeyK: m("क", "ख", "क़"), KeyL: m("ल", "ळ", "ॢ"),
  KeyQ: m("औ", "ौ"), KeyW: m("व", "ऊ", "ू"), KeyE: m("ए", "ऐ", "े"),
  KeyR: m("र", "ऋ", "ृ"), KeyT: m("त", "थ", "ट"), KeyY: m("य", "ञ"),
  KeyU: m("उ", "ऊ", "ु"), KeyI: m("इ", "ई", "ि"), KeyO: m("ओ", "औ", "ो"),
  KeyP: m("प", "फ"), KeyZ: m("ज़", "झ"), KeyX: m("क्ष", "ष"), KeyC: m("च", "छ"),
  KeyV: m("व", "ॐ"), KeyB: m("ब", "भ"), KeyN: m("न", "ण", "ं"), KeyM: m("म", "ं", "ँ"),
};

const BN_INSCRIPT = buildIndicInScript(0x0980, {
  KeyB: m("ব", "ভ"), KeyJ: m("র", "ড়", "ঢ়"), KeyN: m("ল", "ণ"),
});
const AS_INSCRIPT = buildIndicInScript(0x0980, {
  KeyJ: m("ৰ", "ড়", "ঢ়"), KeyB: m("ৱ", "ভ", "ব"), KeyN: m("ল", "ণ"),
});
const GU_INSCRIPT = buildIndicInScript(0x0a80);
const PA_INSCRIPT = buildIndicInScript(0x0a00, { KeyX: m("ਂ", "ੰ", "ੱ") });
const OR_INSCRIPT = buildIndicInScript(0x0b00);
const TE_INSCRIPT = buildIndicInScript(0x0c00);
const KN_INSCRIPT = buildIndicInScript(0x0c80);
const TA_INSCRIPT = buildIndicInScript(0x0b80);
const ML_INSCRIPT = buildIndicInScript(0x0d00, {
  KeyN: m("ല", "ള", "ൽ"), KeyJ: m("ര", "റ", "ർ"), KeyV: m("ന", "ണ", "ൻ"),
});

const TA_TAMIL99: LayoutMap = {
  ...buildIndicInScript(0x0b80),
  KeyQ: m("ஆ", "ஸ"), KeyW: m("ஈ", "ஷ"), KeyE: m("ஊ", "ஜ"), KeyR: m("ஐ", "ஹ"),
  KeyT: m("ஏ", "க்ஷ"), KeyY: m("ள", "ஸ்ரீ"), KeyU: m("ற", "ற"), KeyI: m("ன", "ன"),
  KeyO: m("ட", "ட"), KeyP: m("ண", "ண"),
  KeyA: m("அ", "௹"), KeyS: m("இ", "௺"), KeyD: m("உ", "௸"), KeyF: m("்", "ஃ"),
  KeyG: m("எ", "எ"), KeyH: m("க", "க"), KeyJ: m("ப", "ப"), KeyK: m("ம", "ம"),
  KeyL: m("த", "த"), Semicolon: m("ந", "ந"), Quote: m("ய", "ய"),
  KeyZ: m("ஔ", "ஔ"), KeyX: m("ஓ", "ஓ"), KeyC: m("ொ", "ொ"), KeyV: m("வ", "வ"),
  KeyB: m("ங", "ங"), KeyN: m("ல", "ல"), KeyM: m("ர", "ர"),
  Comma: m("ச", "ச"), Period: m("ஞ", "ஞ"),
};

const KN_NUDI: LayoutMap = {
  ...KN_INSCRIPT,
  KeyA: m("ಅ", "ಆ"), KeyS: m("ಸ", "ಶ", "ಷ"), KeyD: m("ದ", "ಧ", "ಡ"), KeyF: m("್", "ಫ"),
  KeyG: m("ಗ", "ಘ"), KeyH: m("ಹ", "ಃ"), KeyJ: m("ಜ", "ಝ"), KeyK: m("ಕ", "ಖ"),
  KeyL: m("ಲ", "ಳ"), KeyR: m("ರ", "ಋ", "ಱ"), KeyT: m("ತ", "ಥ", "ಟ"), KeyY: m("ಯ", "ಐ"),
  KeyU: m("ಉ", "ಊ", "ು"), KeyI: m("ಇ", "ಈ", "ಿ"), KeyO: m("ಒ", "ಓ", "ೊ"), KeyP: m("ಪ", "ಫ"),
  KeyM: m("ಮ", "ಂ"), KeyN: m("ನ", "ಣ"), KeyV: m("ವ", "ವ"), KeyB: m("ಬ", "ಭ"),
};

const SAT_INSCRIPT: LayoutMap = {
  ...EN_QWERTY_MAP,
  KeyA: m("ᱚ", "ᱟ", "᱑"), KeyS: m("ᱥ", "ṣ", "᱒"), KeyD: m("ᱫ", "ᱰ", "᱓"),
  KeyF: m("ᱝ", "ᱸ", "᱔"), KeyG: m("ᱜ", "ᱡ", "᱕"), KeyH: m("ᱦ", "ᱷ", "᱖"),
  KeyJ: m("ᱡ", "ᱧ", "᱗"), KeyK: m("ᱠ", "ᱠᱷ", "᱘"), KeyL: m("ᱞ", "ᱞ", "᱙"),
  KeyQ: m("ᱧ", "ᱸ"), KeyW: m("ᱣ", "ᱶ"), KeyE: m("ᱮ", "ᱮ"), KeyR: m("ᱨ", "ᱲ"),
  KeyT: m("ᱛ", "ᱴ"), KeyY: m("ᱭ", "ᱭ"), KeyU: m("ᱩ", "ᱩ"), KeyI: m("ᱤ", "ᱤ"),
  KeyO: m("ᱳ", "ᱳ"), KeyP: m("ᱯ", "ᱯᱷ"),
  KeyZ: m("ᱽ", "ᱹ"), KeyX: m("ᱻ", "ᱼ"), KeyC: m("ᱪ", "ᱪᱷ"), KeyV: m("ᱶ", "ᱵ"),
  KeyB: m("ᱵ", "ᱵᱷ"), KeyN: m("ᱱ", "ᱬ"), KeyM: m("ᱢ", "ᱢ"),
  Period: m("᱾", "᱿", "."),
};

const MNI_INSCRIPT: LayoutMap = {
  ...EN_QWERTY_MAP,
  KeyA: m("ꯑ", "ꯥ"), KeyS: m("ꯁ", "ꯪ"), KeyD: m("ꯗ", "ꯙ"), KeyF: m("ꯤ", "ꯩ"),
  KeyG: m("ꯒ", "ꯘ"), KeyH: m("ꯍ", "ꯢ"), KeyJ: m("ꯖ", "ꯓ"), KeyK: m("ꯀ", "ꯈ"),
  KeyL: m("ꯂ", "ꯜ"), KeyQ: m("ꯧ", "ꫫ"), KeyW: m("ꯋ", "꯭"), KeyE: m("ꯦ", "ꯩ"),
  KeyR: m("ꯔ", "ꯔ"), KeyT: m("ꯇ", "ꯊ"), KeyY: m("ꯌ", "ꯌ"), KeyU: m("ꯎ", "ꯨ"),
  KeyI: m("ꯏ", "ꯤ"), KeyO: m("ꯣ", "ꯧ"), KeyP: m("ꯄ", "ꯐ"), KeyN: m("ꯅ", "ꯟ"),
  KeyM: m("ꯃ", "ꯝ"), KeyB: m("ꯕ", "ꯚ"), KeyC: m("ꯆ", "ꯆ"),
  Period: m("꯫", "꫰", "."),
};

const UR_PHONETIC: LayoutMap = {
  ...EN_QWERTY_MAP,
  KeyA: m("ا", "آ", "أ"), KeyS: m("س", "ص", "ث"), KeyD: m("د", "ڈ", "ذ"), KeyF: m("ف", "ٖ"),
  KeyG: m("گ", "غ", "ڳ"), KeyH: m("ہ", "ھ", "ح"), KeyJ: m("ج", "ض", "ڄ"), KeyK: m("ک", "خ", "ق"),
  KeyL: m("ل", "لؕ"), KeyQ: m("ق", "ْ"), KeyW: m("و", "ؤ", "ۄ"), KeyE: m("ع", "ؑ", "ٔ"),
  KeyR: m("ر", "ڑ"), KeyT: m("ت", "ٹ", "ط"), KeyY: m("ے", "ئ", "ی"), KeyU: m("ء", "ُ", "ۆ"),
  KeyI: m("ی", "ِ", "ؠ"), KeyO: m("ہ", "ۃ", "ۆ"), KeyP: m("پ", "ُ"),
  KeyZ: m("ز", "ذ", "ظ"), KeyX: m("ش", "ژ"), KeyC: m("چ", "ث"), KeyV: m("ط", "ظ"),
  KeyB: m("ب", "ٻ"), KeyN: m("ن", "ں", "ڻ"), KeyM: m("م", "٘"),
  Comma: m("،", "؛", ","), Period: m("۔", "؟", "."),
};

export function getLayoutMap(layoutId: string, languageKey: string): LayoutMap {
  switch (layoutId) {
    case "en_qwerty": return EN_QWERTY_MAP;
    case "en_dvorak": return EN_DVORAK_MAP;
    case "hi_inscript":
    case "bi_dual": return HI_INSCRIPT;
    case "mr_inscript": return MR_INSCRIPT;
    case "hi_remington_gail":
    case "hi_remington_cbi":
    case "hi_krutidev":
    case "np_traditional": return HI_REMINGTON_GAIL;
    case "hi_phonetic":
    case "or_phonetic":
    case "te_phonetic":
    case "ml_mozhi":
    case "gu_phonetic": return HI_PHONETIC;
    case "bn_inscript":
    case "bn_probhat":
    case "bn_avro":
    case "bn_bijoy": return BN_INSCRIPT;
    case "as_inscript": return AS_INSCRIPT;
    case "or_inscript": return OR_INSCRIPT;
    case "gu_inscript": return GU_INSCRIPT;
    case "pa_inscript":
    case "pa_asees": return PA_INSCRIPT;
    case "ta_tamil99":
    case "ta_bamini": return TA_TAMIL99;
    case "ta_inscript": return TA_INSCRIPT;
    case "te_inscript": return TE_INSCRIPT;
    case "kn_nudi": return KN_NUDI;
    case "kn_inscript": return KN_INSCRIPT;
    case "ml_inscript": return ML_INSCRIPT;
    case "sat_inscript": return SAT_INSCRIPT;
    case "mni_inscript": return MNI_INSCRIPT;
    case "ur_phonetic":
    case "ur_inscript":
    case "ks_inscript":
    case "sd_inscript": return UR_PHONETIC;
    default:
      return languageKey === "english" ? EN_QWERTY_MAP : HI_INSCRIPT;
  }
}
