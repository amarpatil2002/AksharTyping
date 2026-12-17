// ======================================================
// LANGUAGES + PRACTICE MODES (static data, no backend)
// English + the 22 Eighth Schedule languages + Bilingual = 24 entries.
// ======================================================

export type PracticeMode =
  | "basics"
  | "words"
  | "sentences"
  | "paragraph"
  | "numbers";

export type LanguageFamily =
  | "Devanagari"
  | "Dravidian"
  | "Eastern"
  | "Perso-Arabic"
  | "Other Indic"
  | "Latin & Bilingual";

export interface KeyboardLayoutInfo {
  id: string;
  name: string;
  tag: string;
}

interface LanguageBase {
  key: string;
  label: string;
  script: string;
  extraScripts?: string[];
  nativeName: string;
  sample: string;
  family: LanguageFamily;
  fontClass: string;
  rtl?: boolean;
  scriptNote: string;
  /** Unicode code point of the native digit zero. Undefined = ASCII digits. */
  digitBase?: number;
  layouts: KeyboardLayoutInfo[];
}

/** `native` and `note` are short aliases of nativeName / scriptNote (used by the landing page). */
export interface LanguageInfo extends LanguageBase {
  native: string;
  note: string;
}

export const MODE_INFO: Record<
  PracticeMode,
  { label: string; desc: string; defaultDuration: number }
> = {
  basics: {
    label: "Basic & Core Lessons",
    desc: "Home row, matras, conjuncts & 5 progressive stages",
    defaultDuration: 0,
  },
  words: {
    label: "Word Practice",
    desc: "Random common words to build rhythm and finger memory",
    defaultDuration: 60,
  },
  sentences: {
    label: "Sentence Practice",
    desc: "Short everyday sentences with natural punctuation flow",
    defaultDuration: 120,
  },
  paragraph: {
    label: "Paragraph Practice",
    desc: "Long official-style passages for stamina and accuracy",
    defaultDuration: 180,
  },
  numbers: {
    label: "Numbers & Codes",
    desc: "Digit rows, order numbers, dates and reference codes",
    defaultDuration: 60,
  },
};

export const MODE_ORDER: PracticeMode[] = [
  "basics",
  "words",
  "sentences",
  "paragraph",
  "numbers",
];

/** Alias used by the landing page. */
export const PRACTICE_MODES = MODE_ORDER;

export const DURATION_OPTIONS = [
  { sec: 60, label: "1 Min" },
  { sec: 120, label: "2 Mins" },
  { sec: 180, label: "3 Mins" },
  { sec: 300, label: "5 Mins" },
  { sec: 600, label: "10 Mins" },
];

export const FAMILY_FILTERS: Array<"All" | LanguageFamily> = [
  "All",
  "Devanagari",
  "Dravidian",
  "Eastern",
  "Perso-Arabic",
  "Other Indic",
  "Latin & Bilingual",
];

const lay = (id: string, name: string, tag: string): KeyboardLayoutInfo => ({
  id,
  name,
  tag,
});

const RAW_LANGUAGES: LanguageBase[] = [
  {
    key: "english",
    label: "English",
    script: "Latin",
    nativeName: "English",
    sample: "The quick brown fox jumps over the lazy dog.",
    family: "Latin & Bilingual",
    fontClass: "font-sans",
    scriptNote:
      "Standard 1:1 ASCII character mapping with opposite-hand Shift discipline.",
    layouts: [
      lay("en_qwerty", "Standard QWERTY (India/US)", "SSC / Banking"),
      lay("en_dvorak", "Dvorak Simplified", "Ergonomic"),
    ],
  },
  {
    key: "assamese",
    label: "Assamese",
    script: "Bengali",
    nativeName: "অসমীয়া",
    sample: "নিয়মীয়া অভ্যাসে টাইপিং দক্ষতা বঢ়ায়।",
    family: "Eastern",
    fontClass: "font-bengali",
    digitBase: 0x09e6,
    scriptNote:
      "Includes Assamese-exclusive glyphs ৰ (Ra, U+09F0) on 'J' and ৱ (Wa, U+09F1) on 'B'.",
    layouts: [
      lay("as_inscript", "Assamese InScript (ৰ/ৱ)", "APSC Govt"),
      lay("bn_probhat", "Ramdhenu / Probhat", "Popular"),
    ],
  },
  {
    key: "bengali",
    label: "Bengali",
    script: "Bengali",
    nativeName: "বাংলা",
    sample: "নিয়মিত অনুশীলনে টাইপিং গতি বৃদ্ধি পায়।",
    family: "Eastern",
    fontClass: "font-bengali",
    digitBase: 0x09e6,
    scriptNote:
      "Supports WBPSC InScript, Probhat, Avro Phonetic, and Bijoy Bayanno key positions.",
    layouts: [
      lay("bn_inscript", "Bengali InScript", "WBPSC Std"),
      lay("bn_probhat", "Probhat Layout", "Popular"),
      lay("bn_avro", "Avro Phonetic Map", "Beginner"),
      lay("bn_bijoy", "Bijoy Bayanno Map", "Legacy"),
    ],
  },
  {
    key: "bodo",
    label: "Bodo",
    script: "Devanagari",
    nativeName: "बड़ो",
    sample: "थाखो बायदियै फोरोंथाय लानाया मोजां।",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote:
      "BIS Devanagari InScript supporting Bodo high-back unrounded vowels and tones.",
    layouts: [
      lay("hi_inscript", "Bodo InScript", "BIS Standard"),
      lay("hi_phonetic", "Bodo Phonetic", "Beginner"),
    ],
  },
  {
    key: "dogri",
    label: "Dogri",
    script: "Devanagari",
    nativeName: "डोगरी",
    sample: "रोज़ अभ्यास करने कन्नै गति बधदी ऐ।",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote:
      "BIS Devanagari InScript with Nukta consonants (क़, ख़, ग़, ज़, फ़).",
    layouts: [
      lay("hi_inscript", "Dogri InScript", "BIS Standard"),
      lay("hi_phonetic", "Dogri Phonetic", "Beginner"),
    ],
  },
  {
    key: "gujarati",
    label: "Gujarati",
    script: "Gujarati",
    nativeName: "ગુજરાતી",
    sample: "નિયમિત મહાવરાથી ટાઇપિંગ ઝડપ વધે છે.",
    family: "Other Indic",
    fontClass: "font-gujarati",
    digitBase: 0x0ae6,
    scriptNote: "Shruti Unicode InScript standard for GPSC/GSSSB clerical exams.",
    layouts: [
      lay("gu_inscript", "Gujarati InScript (Shruti)", "GPSC / GSSSB"),
      lay("gu_phonetic", "Gujarati Phonetic", "Beginner"),
    ],
  },
  {
    key: "hindi",
    label: "Hindi",
    script: "Devanagari",
    nativeName: "हिन्दी",
    sample: "निरंतर अभ्यास से ही टायपिंग कौशल में निखार आता है।",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote:
      "InScript types Consonant → Matra (क + ि = कि); Remington/Kruti Dev types short 'i' matra before consonant.",
    layouts: [
      lay("hi_inscript", "InScript (Mangal)", "Govt Std"),
      lay("hi_remington_gail", "Remington GAIL", "SSC / CPCT"),
      lay("hi_remington_cbi", "Remington CBI", "Typewriter"),
      lay("hi_krutidev", "Kruti Dev 010 (Unicode Map)", "State Exam"),
      lay("hi_phonetic", "Bolnagari Phonetic", "Beginner"),
    ],
  },
  {
    key: "kannada",
    label: "Kannada",
    script: "Kannada",
    nativeName: "ಕನ್ನಡ",
    sample: "ನಿರಂತರ ಅಭ್ಯಾಸದಿಂದ ಬೆರಳಚ್ಚು ವೇಗ ಹೆಚ್ಚುತ್ತದೆ.",
    family: "Dravidian",
    fontClass: "font-kannada",
    digitBase: 0x0ce6,
    scriptNote:
      "Nudi/KGP (mandatory for Karnataka PSC) uses 'F' as the ottakshara subscript key.",
    layouts: [
      lay("kn_nudi", "Nudi / KGP (Karnataka Std)", "KPSC Exam"),
      lay("kn_inscript", "Kannada InScript", "BIS Standard"),
    ],
  },
  {
    key: "kashmiri",
    label: "Kashmiri",
    script: "Perso-Arabic",
    nativeName: "کٲشُر",
    sample: "مشق کرنہٕ سٟتؠ چھُ ٹائپنگ تیز گژھان۔",
    family: "Perso-Arabic",
    fontClass: "font-urdu",
    rtl: true,
    scriptNote:
      "RTL Perso-Arabic script with Kashmiri vowel diacritics (ۆ, ۄ, ؠ) accessible on Shift/AltGr.",
    layouts: [
      lay("ks_inscript", "Kashmiri Perso-Arabic", "JKSSB Official"),
      lay("ur_phonetic", "Kashmiri Phonetic", "Beginner"),
    ],
  },
  {
    key: "konkani",
    label: "Konkani",
    script: "Devanagari",
    nativeName: "कोंकणी",
    sample: "सदांच सराव केल्यार टायपिंग सोपें जाता.",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote: "Uses Devanagari InScript with ळ and nasal Chandrabindu vowels.",
    layouts: [
      lay("mr_inscript", "Konkani InScript", "Goa Govt"),
      lay("hi_phonetic", "Konkani Phonetic", "Beginner"),
    ],
  },
  {
    key: "maithili",
    label: "Maithili",
    script: "Devanagari",
    nativeName: "मैथिली",
    sample: "नियमित अभ्यास सँ गति आ शुद्धता बढ़ैत अछि।",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote:
      "BIS Devanagari InScript layout with Chandrabindu (ँ) and Nukta extensions.",
    layouts: [
      lay("hi_inscript", "Maithili InScript", "BIS Standard"),
      lay("hi_phonetic", "Maithili Phonetic", "Beginner"),
    ],
  },
  {
    key: "malayalam",
    label: "Malayalam",
    script: "Malayalam",
    nativeName: "മലയാളം",
    sample: "നിരന്തര പരിശീലനത്തിലൂടെ വേഗത കൈവരിക്കാം.",
    family: "Dravidian",
    fontClass: "font-malayalam",
    digitBase: 0x0d66,
    scriptNote:
      "Includes Chillu letters (ൺ, ൻ, ർ, ൽ, ൾ) via AltGr keys and Chandrakkala (്) conjuncts.",
    layouts: [
      lay("ml_inscript", "Malayalam InScript (Chillu)", "Kerala PSC"),
      lay("ml_mozhi", "Mozhi Phonetic", "Beginner"),
    ],
  },
  {
    key: "manipuri",
    label: "Manipuri (Meitei)",
    script: "Meetei Mayek",
    nativeName: "ꯃꯩꯇꯩ ꯂꯣꯟ",
    sample: "ꯍꯥꯟꯅꯗꯒꯤ ꯇꯝꯕꯅꯥ ꯈꯨꯠꯁꯥ ꯌꯥꯡꯍꯜꯂꯤ꯫",
    family: "Other Indic",
    fontClass: "font-meetei",
    scriptNote:
      "BIS Meetei Mayek layout separating Iyek Ipee consonants, Cheitap vowels, and Lonsum finals.",
    layouts: [lay("mni_inscript", "Meetei Mayek InScript", "BIS Standard")],
  },
  {
    key: "marathi",
    label: "Marathi",
    script: "Devanagari",
    nativeName: "मराठी",
    sample: "दररोज सरावाने टायपिंग वेग आणि अचूकता वाढते.",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote:
      "Includes dedicated Marathi glyphs: ळ (U+0933), eyelash ऱ (U+0931), and Chandra ॅ.",
    layouts: [
      lay("mr_inscript", "Marathi InScript (ळ/ऱ)", "MPSC Official"),
      lay("hi_remington_gail", "Remington GAIL Marathi", "Typewriter"),
      lay("hi_krutidev", "Kruti Dev / Akruti Map", "Legacy"),
      lay("hi_phonetic", "Marathi Phonetic", "Beginner"),
    ],
  },
  {
    key: "nepali",
    label: "Nepali",
    script: "Devanagari",
    nativeName: "नेपाली",
    sample: "निरन्तर अभ्यासले सफलता दिलाउँछ।",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote:
      "Supports Unicode InScript as well as Preeti/Traditional typewriter mapping.",
    layouts: [
      lay("hi_inscript", "Nepali InScript", "Unicode Std"),
      lay("np_traditional", "Nepali Traditional (Preeti Map)", "Legacy"),
    ],
  },
  {
    key: "odia",
    label: "Odia",
    script: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    sample: "ନିୟମିତ ଅଭ୍ୟାସ ଦ୍ୱାରା ଟାଇପିଂ ବେଗ ବଢ଼େ।",
    family: "Eastern",
    fontClass: "font-odia",
    digitBase: 0x0b66,
    scriptNote:
      "BIS Odia InScript with split vowel signs (େ + ା = ୋ) and ଳ (U+0B33).",
    layouts: [
      lay("or_inscript", "Odia InScript", "OSSC Govt"),
      lay("or_phonetic", "Odia Phonetic", "Beginner"),
    ],
  },
  {
    key: "punjabi",
    label: "Punjabi",
    script: "Gurmukhi",
    nativeName: "ਪੰਜਾਬੀ",
    sample: "ਲਗਾਤਾਰ ਅਭਿਆਸ ਨਾਲ ਟਾਈਪਿੰਗ ਰਫ਼ਤਾਰ ਵਧਦੀ ਹੈ।",
    family: "Other Indic",
    fontClass: "font-gurmukhi",
    digitBase: 0x0a66,
    scriptNote:
      "Raavi font Gurmukhi InScript with Bindi (ਂ), Tippi (ੰ), and Addak (ੱ) mapped on 'X'.",
    layouts: [
      lay("pa_inscript", "Gurmukhi InScript (Raavi)", "PSSSB Official"),
      lay("pa_asees", "Asees / Joy Unicode Map", "Traditional"),
    ],
  },
  {
    key: "sanskrit",
    label: "Sanskrit",
    script: "Devanagari",
    nativeName: "संस्कृतम्",
    sample: "विद्या ददाति विनयं विनयाद् याति पात्रताम्।",
    family: "Devanagari",
    fontClass: "font-devanagari",
    digitBase: 0x0966,
    scriptNote:
      "Supports Vedic & classical signs including Avagraha (ऽ), Visarga (ः), and vocalic ॠ/ऌ.",
    layouts: [
      lay("hi_inscript", "Devanagari InScript (Vedic)", "Standard"),
      lay("hi_phonetic", "ITRANS / Harvard-Kyoto", "Academic"),
    ],
  },
  {
    key: "santali",
    label: "Santali",
    script: "Ol Chiki",
    nativeName: "ᱥᱟᱱᱛᱟᱲᱤ",
    sample: "ᱫᱤᱱᱟᱹᱢ ᱚᱞ ᱪᱮᱫ ᱞᱮᱠᱷᱟᱱ ᱩᱥᱟᱹᱨᱟ ᱚᱞᱚᱜᱼᱟ᱾",
    family: "Other Indic",
    fontClass: "font-olchiki",
    scriptNote:
      "Ol Chiki is a true alphabetic script (no matras or half-letters), ideal for fast touch typing.",
    layouts: [lay("sat_inscript", "Ol Chiki InScript", "Alphabetic Std")],
  },
  {
    key: "sindhi",
    label: "Sindhi",
    script: "Perso-Arabic",
    nativeName: "سنڌي",
    sample: "مسلسل مشق سان ٽائيپنگ جي رفتار وڌي ٿي.",
    family: "Perso-Arabic",
    fontClass: "font-urdu",
    rtl: true,
    scriptNote:
      "RTL Perso-Arabic script supporting Sindhi implosive letters (ٻ, ڄ, ڏ, ڳ) on AltGr.",
    layouts: [
      lay("sd_inscript", "Sindhi Perso-Arabic", "Official"),
      lay("ur_phonetic", "Sindhi Phonetic", "Beginner"),
    ],
  },
  {
    key: "tamil",
    label: "Tamil",
    script: "Tamil",
    nativeName: "தமிழ்",
    sample: "தொடர் பயிற்சியால் தட்டச்சு வேகம் கூடும்.",
    family: "Dravidian",
    fontClass: "font-tamil",
    digitBase: 0x0be6,
    scriptNote:
      "Tamil99 places all vowels on the left hand and consonants on the right hand with auto-pulli (்).",
    layouts: [
      lay("ta_tamil99", "Tamil99 (TNPSC Official)", "Official"),
      lay("ta_inscript", "Tamil InScript", "BIS Standard"),
      lay("ta_bamini", "Bamini Typewriter", "Legacy"),
    ],
  },
  {
    key: "telugu",
    label: "Telugu",
    script: "Telugu",
    nativeName: "తెలుగు",
    sample: "నిరంతర సాధనతో టైపింగ్ వేగం పెరుగుతుంది.",
    family: "Dravidian",
    fontClass: "font-telugu",
    digitBase: 0x0c66,
    scriptNote:
      "Uses Virama/Halant (్ on 'D') to form subscript ottulu consonants cleanly.",
    layouts: [
      lay("te_inscript", "Telugu InScript", "TSPSC / APPSC"),
      lay("te_phonetic", "RTS / Lekhini Phonetic", "Beginner"),
    ],
  },
  {
    key: "urdu",
    label: "Urdu",
    script: "Perso-Arabic",
    nativeName: "اردو",
    sample: "مسلسل مشق سے ٹائپنگ کی رفتار بڑھتی ہے۔",
    family: "Perso-Arabic",
    fontClass: "font-urdu",
    rtl: true,
    scriptNote:
      "Right-to-Left (RTL) text box with phonetic QWERTY sound alignment (InPage standard).",
    layouts: [
      lay("ur_phonetic", "Urdu Phonetic (InPage)", "Most Popular"),
      lay("ur_inscript", "Urdu CRULP / InScript", "Official"),
    ],
  },
  {
    key: "bilingual",
    label: "Bilingual",
    script: "Latin",
    extraScripts: ["Devanagari"],
    nativeName: "English + हिन्दी",
    sample: "Digital India डिजिटल इंडिया mission 2026.",
    family: "Latin & Bilingual",
    fontClass: "font-devanagari",
    scriptNote:
      "Automatically switches between QWERTY and Devanagari InScript based on the character being typed.",
    layouts: [
      lay("bi_dual", "Dual Auto-Switch (QWERTY + InScript)", "Smart Mode"),
    ],
  },
];

export const LANGUAGES: LanguageInfo[] = RAW_LANGUAGES.map((l) => ({
  ...l,
  native: l.nativeName,
  note: l.scriptNote,
}));

const BY_KEY: Record<string, LanguageInfo> = Object.fromEntries(
  LANGUAGES.map((l) => [l.key, l]),
);

export function getLanguage(key?: string | null): LanguageInfo | undefined {
  return key ? BY_KEY[key] : undefined;
}

/** Maps free text such as "HINDI" or "Marathi (Kruti Dev)" to a practice language. */
export function findLanguage(value?: string | null): LanguageInfo | undefined {
  if (!value) return undefined;
  const norm = value.toLowerCase().replace(/[^a-z\s]/g, " ").trim();
  if (BY_KEY[norm.replace(/\s+/g, "")]) return BY_KEY[norm.replace(/\s+/g, "")];
  const first = norm.split(/\s+/)[0];
  return BY_KEY[first];
}

export function isPracticeMode(value?: string | null): value is PracticeMode {
  return !!value && value in MODE_INFO;
}

export function getLayout(
  lang: LanguageInfo,
  layoutId?: string | null,
): KeyboardLayoutInfo {
  return lang.layouts.find((l) => l.id === layoutId) ?? lang.layouts[0];
}
