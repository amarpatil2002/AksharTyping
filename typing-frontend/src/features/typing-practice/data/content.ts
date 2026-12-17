// ======================================================
// PRACTICE CONTENT (static, generated in the browser)
// Stages for the "basics" mode and word / sentence / paragraph / number
// generators for the other modes.
// ======================================================

import { getLanguage, MODE_INFO, type PracticeMode } from "./languages";

export interface PracticeStage {
  id: number;
  title: string;
  desc: string;
  text: string;
}

const S = (
  id: number,
  title: string,
  desc: string,
  text: string,
): PracticeStage => ({ id, title, desc, text });

const STAGE_PRESETS: Record<string, PracticeStage[]> = {
  english: [
    S(1, "Stage 1: Home Row Anchors", "F & J index bumps and core home-row keys", "asdf jkl; asdf jkl; fjdk slaf jkl; dad sad lad fall ask all"),
    S(2, "Stage 2: Top Row Reach", "Upward reaches to E, R, U, I, O without lifting wrists", "red fade jar fire kid lake desk read juice power quiet"),
    S(3, "Stage 3: Bottom Row Flow", "Downward reaches to C, V, N, M with clean return", "man van can name cave mind back zinc calm next"),
    S(4, "Stage 4: Shift & Capitalization", "Opposite-hand Shift key coordination", "India Delhi Mumbai Chennai Kolkata Pune Jaipur Bhopal"),
    S(5, "Stage 5: Core Office Sentences", "Rhythmic punctuation, numbers, and flow", "Consistent daily practice builds effortless speed and 98% accuracy."),
  ],
  hindi: [
    S(1, "Stage 1: Home Row (मध्य पंक्ति)", "क, र, त, प एवं ो, े, ्, ि, ु का अभ्यास", "कर पर तर पक कप करक परक तरक कतर परत कर पर"),
    S(2, "Stage 2: Top Row & Vowels (स्वर)", "ह, ग, द, ज एवं ौ, ै, ा, ी, ू मात्राएँ", "हग दज जग हद गज काम नाम राम दाम पानी रानी"),
    S(3, "Stage 3: Bottom Row & Matras", "म, न, व, ल, स एवं अनुस्वार अभ्यास", "मन वन लन सन कमल नमन वतन सरल नगर समय"),
    S(4, "Stage 4: Half-Letters (हलन्त) & Shift", "संयुक्त अक्षर और शिफ्ट कुंजी का प्रयोग", "क्यों क्या सत्य धर्म कर्म राष्ट्र विज्ञान ज्ञान"),
    S(5, "Stage 5: Core Hindi Prose (गद्यांश)", "सरकारी कार्यालय एवं परीक्षा हेतु वाक्य", "निरंतर अभ्यास से ही टायपिंग कला में गति और शुद्धता आती है।"),
  ],
  marathi: [
    S(1, "Stage 1: Home Row (मधली ओळ)", "क, र, त, प आणि मात्रांचा पायाभूत सराव", "कर पर तर पक करक परक तरक कतर परत कर"),
    S(2, "Stage 2: Top Row & Vowels (स्वर)", "ह, ग, द, ज आणि दीर्घ मात्रा सराव", "काम नाम गाव नाव पाणी राणी शाळा माळा"),
    S(3, "Stage 3: Bottom Row & ळ अक्षर", "म, न, व, ल, स आणि मराठी विशेष ळ अक्षर", "कमळ नमन वतन सरळ बाळ फळ जळ कळ"),
    S(4, "Stage 4: जोडशब्द आणि हलन्त", "जोडाक्षरे आणि शिफ्ट कळांचा अचूक वापर", "महाराष्ट्र पुणे मुंबई मराठी शिक्षण विज्ञान"),
    S(5, "Stage 5: MPSC लिपिक सराव वाक्ये", "प्रशासकीय मराठी वाक्यांचा सराव", "दररोज सराव केल्याने टायपिंग वेग आणि अचूकता वाढते."),
  ],
  bengali: [
    S(1, "Stage 1: Home Row (মধ্য সারি)", "ক, র, ত, প এবং কার-চিহ্নের প্রাথমিক অনুশীলন", "কর পর তর পক করক পরক তরক কতর পরত কর"),
    S(2, "Stage 2: Top Row & Vowels (স্বরবর্ণ)", "হ, গ, দ, জ এবং আ-কার, ই-কার, ঈ-কার", "কাজ নাম গ্রাম গান পানি রানী আলো ভালো"),
    S(3, "Stage 3: Bottom Row & Matras", "ম, ন, ব, ল, স বর্ণের অনুশীলন", "মন বন লন সন কমল নমন সরল নগর সময়"),
    S(4, "Stage 4: যুক্তাক্ষর ও হসন্ত", "হসন্ত ও শিফট কী ব্যবহার করে যুক্তাক্ষর", "বাংলা কলকাতা শিক্ষা বিজ্ঞান সত্য সুন্দর"),
    S(5, "Stage 5: Core Bengali Sentences", "ছোট বাংলা বাক্যে ছন্দময় টাইপিং", "নিয়মিত অনুশীলনে টাইপিং গতি ও নির্ভুলতা বৃদ্ধি পায়।"),
  ],
  tamil: [
    S(1, "Stage 1: Home Row (நடு வரிசை)", "க, ப, ம, த, ந, ய எழுத்துக்கள் பயிற்சி", "கப மத நய கம பத நம பய கத மய"),
    S(2, "Stage 2: Top Row & Vowels (உயிர்)", "அ, ஆ, இ, ஈ, உ, ஊ உயிரெழுத்துக்கள்", "அமா ஆடு இலை ஈட்டி உரல் ஊசி"),
    S(3, "Stage 3: Bottom Row & Consonants", "வ, ங, ல, ர, ச, ஞ வரிசை பயிற்சி", "வனம் மரம் பலம் நலம் தரம் கரம்"),
    S(4, "Stage 4: Pulli (புள்ளி) & Grantha", "மெய்யெழுத்துக்கள் மற்றும் கிரந்த எழுத்துக்கள்", "தமிழ் சென்னை மதுரை கல்வி அறிவியல்"),
    S(5, "Stage 5: TNPSC Core Sentences", "எளிய தமிழ் வாக்கியங்கள் பயிற்சி", "தொடர் பயிற்சியால் தமிழ் தட்டச்சு வேகம் கூடும்."),
  ],
  telugu: [
    S(1, "Stage 1: Home Row (మధ్య వరుస)", "క, ర, త, ప మరియు గుణింతాల సాధన", "కర పర తర పక కరక పరక తరక కతర"),
    S(2, "Stage 2: Top Row & Vowels (అచ్చులు)", "హ, గ, ద, జ మరియు దీర్ఘాలు", "కామ నామ గ్రామ గాన పాట రాణి"),
    S(3, "Stage 3: Bottom Row & Matras", "మ, న, వ, ల, స అక్షరాల సాధన", "మన వన కమల నమన సరళ నగర సమయ"),
    S(4, "Stage 4: ఒత్తులు (Halant) & Shift", "సంయుక్తాక్షరాలు మరియు షిఫ్ట్ కీ సాధన", "తెలుగు హైదరాబాద్ విద్య విజ్ఞానం సత్యం"),
    S(5, "Stage 5: Core Telugu Sentences", "చిన్న వాక్యాలతో వేగం పెంచుకోండి", "నిరంతర సాధనతో టైపింగ్ వేగం మరియు ఖచ్చితత్వం పెరుగుతుంది."),
  ],
  kannada: [
    S(1, "Stage 1: Home Row (ಮಧ್ಯ ಸಾಲು)", "ಕ, ರ, ತ, ಪ ಮತ್ತು ಮೂಲ ಅಕ್ಷರಗಳ ಅಭ್ಯಾಸ", "ಕರ ಪರ ತರ ಪಕ ಕರಕ ಪರಕ ತರಕ ಕತರ"),
    S(2, "Stage 2: Top Row & Vowels (ಸ್ವರಗಳು)", "ಹ, ಗ, ದ, ಜ ಮತ್ತು ದೀರ್ಘ ಸ್ವರಗಳು", "ಕಾಮ ನಾಮ ಗ್ರಾಮ ಗಾನ ರಾಣಿ ಶಾಲೆ"),
    S(3, "Stage 3: Bottom Row & ಳ", "ಮ, ನ, ವ, ಲ, ಸ, ಳ ಅಕ್ಷರಗಳ ಅಭ್ಯಾಸ", "ಮನ ವನ ಕಮಲ ನಮನ ಸರಳ ನಗರ ಸಮಯ"),
    S(4, "Stage 4: ಒತ್ತಕ್ಷರಗಳು (Halant)", "ಸಂಯುಕ್ತಾಕ್ಷರ ಮತ್ತು ಶಿಫ್ಟ್ ಕೀ ಬಳಕೆ", "ಕನ್ನಡ ಬೆಂಗಳೂರು ಮೈಸೂರು ವಿದ್ಯೆ ವಿಜ್ಞಾನ"),
    S(5, "Stage 5: KPSC Core Sentences", "ದೈನಂದಿನ ಕನ್ನಡ ವಾಕ್ಯಗಳ ಅಭ್ಯಾಸ", "ನಿರಂತರ ಅಭ್ಯಾಸದಿಂದ ಕನ್ನಡ ಬೆರಳಚ್ಚು ವೇಗ ಹೆಚ್ಚುತ್ತದೆ."),
  ],
  malayalam: [
    S(1, "Stage 1: Home Row (മധ്യ നിര)", "ക, ര, ത, പ അക്ഷരങ്ങളുടെ പ്രാഥമിക പരിശീലനം", "കര പര തര പക കരക പരക തരക കതര"),
    S(2, "Stage 2: Top Row & Vowels (സ്വരങ്ങൾ)", "ഹ, ഗ, ദ, ജ, ചിഹ്നങ്ങൾ എന്നിവ", "കാമ നാമ ഗ്രാമ ഗാന റാണി മാല"),
    S(3, "Stage 3: Bottom Row & Chillu", "മ, ന, വ, ല, സ, ചില്ലക്ഷരങ്ങൾ", "മന വന കമല നമന സരള നഗര സമയ"),
    S(4, "Stage 4: കൂട്ടക്ഷരങ്ങൾ (Conjuncts)", "ചന്ദ്രക്കലയും കൂട്ടക്ഷരങ്ങളും പരിശീലിക്കുക", "മലയാളം കേരളം വിദ്യാഭ്യാസം ശാസ്ത്രം സത്യം"),
    S(5, "Stage 5: Kerala PSC Core Prose", "ചെറിയ മലയാളം വാക്യങ്ങൾ ടൈപ്പ് ചെയ്യുക", "നിരന്തര പരിശീലനത്തിലൂടെ ടൈപ്പിംഗ് വേഗത കൈവരിക്കാം."),
  ],
  gujarati: [
    S(1, "Stage 1: Home Row (મધ્ય હરોળ)", "ક, ર, ત, પ અને માત્રાઓનો મહાવરો", "કર પર તર પક કરક પરક તરક કતર પરત"),
    S(2, "Stage 2: Top Row & Vowels (સ્વર)", "હ, ગ, દ, જ અને દીર્ઘ માત્રાઓ", "કામ નામ ગામ ગાન પાણી રાણી શાળા"),
    S(3, "Stage 3: Bottom Row & ળ", "મ, ન, વ, લ, સ, ળ અક્ષરોનો મહાવરો", "મન વન કમળ નમન સરળ નગર સમય"),
    S(4, "Stage 4: જોડાક્ષર અને હલંત", "જોડાક્ષરો અને શિફ્ટ કીનો ઉપયોગ", "ગુજરાતી અમદાવાદ સુરત શિક્ષણ વિજ્ઞાન"),
    S(5, "Stage 5: GSSSB Core Sentences", "નાના ગુજરાતી વાક્યોનો પ્રવાહ", "નિયમિત મહાવરાથી ટાઇપિંગ ઝડપ અને ચોકસાઈ વધે છે."),
  ],
  punjabi: [
    S(1, "Stage 1: Home Row (ਵਿਚਕਾਰਲੀ ਕਤਾਰ)", "ਕ, ਰ, ਤ, ਪ ਅਤੇ ਲਗਾਂ ਮਾਤਰਾਵਾਂ ਦਾ ਅਭਿਆਸ", "ਕਰ ਪਰ ਤਰ ਪਕ ਕਰਕ ਪਰਕ ਤਰਕ ਕਤਰ ਪਰਤ"),
    S(2, "Stage 2: Top Row & Vowels (ਸਵਰ)", "ਹ, ਗ, ਦ, ਜ ਅਤੇ ਕੰਨਾ, ਬਿਹਾਰੀ ਮਾਤਰਾ", "ਕਾਮ ਨਾਮ ਗਾਮ ਗਾਨ ਪਾਣੀ ਰਾਣੀ ਕਾਲਾ"),
    S(3, "Stage 3: Bottom Row & Bindi/Tippi", "ਮ, ਨ, ਵ, ਲ, ਸ ਅਤੇ ਬਿੰਦੀ, ਟਿੱਪੀ", "ਮਨ ਵਨ ਕਮਲ ਨਮਨ ਸਰਲ ਨਗਰ ਸਮਾਂ"),
    S(4, "Stage 4: ਅੱਧਕ ਅਤੇ ਪੈਰ ਅੱਖਰ", "ਹਲੰਤ ਅਤੇ ਸ਼ਿਫਟ ਕੁੰਜੀ ਦੀ ਵਰਤੋਂ", "ਪੰਜਾਬੀ ਅੰਮ੍ਰਿਤਸਰ ਲੁਧਿਆਣਾ ਵਿੱਦਿਆ ਵਿਗਿਆਨ"),
    S(5, "Stage 5: PSSSB Core Sentences", "ਛੋਟੇ ਪੰਜਾਬੀ ਵਾਕਾਂ ਦਾ ਤੇਜ਼ ਅਭਿਆਸ", "ਲਗਾਤਾਰ ਅਭਿਆਸ ਨਾਲ ਟਾਈਪਿੰਗ ਰਫ਼ਤਾਰ ਵਧਦੀ ਹੈ।"),
  ],
  odia: [
    S(1, "Stage 1: Home Row (ମଧ୍ୟ ଧାଡ଼ି)", "କ, ର, ତ, ପ ଓ ମାତ୍ରା ଅଭ୍ୟାସ", "କର ପର ତର ପକ କରକ ପରକ ତରକ କତର"),
    S(2, "Stage 2: Top Row & Vowels (ସ୍ୱର)", "ହ, ଗ, ଦ, ଜ ଓ ଦୀର୍ଘ ମାତ୍ରା", "କାମ ନାମ ଗ୍ରାମ ଗାନ ପାଣି ରାଣୀ ମାଳା"),
    S(3, "Stage 3: Bottom Row & ଳ", "ମ, ନ, ବ, ଲ, ସ, ଳ ଅକ୍ଷର ଅଭ୍ୟାସ", "ମନ ବନ କମଳ ନମନ ସରଳ ନଗର ସମୟ"),
    S(4, "Stage 4: ଯୁକ୍ତାକ୍ଷର ଓ ହଳନ୍ତ", "ଯୁକ୍ତାକ୍ଷର ଓ ଶିଫ୍ଟ କି ବ୍ୟବହାର", "ଓଡ଼ିଆ ଭୁବନେଶ୍ୱର କଟକ ଶିକ୍ଷା ବିଜ୍ଞାନ"),
    S(5, "Stage 5: OSSC Core Sentences", "ଛୋଟ ଓଡ଼ିଆ ବାକ୍ୟର ଅଭ୍ୟାସ", "ନିୟମିତ ଅଭ୍ୟାସ ଦ୍ୱାରା ଟାଇପିଂ ବେଗ ବଢ଼େ।"),
  ],
  santali: [
    S(1, "Stage 1: Home Row (ᱚ ᱥ ᱫ ᱜ ᱦ ᱡ ᱠ ᱞ)", "Ol Chiki core alphabetic home-row anchors", "ᱚᱞ ᱠᱚᱞ ᱫᱚᱞ ᱜᱚᱞ ᱦᱚᱞ ᱡᱚᱞ ᱥᱚᱞ ᱚᱠᱚᱞ"),
    S(2, "Stage 2: Top Row Vowels & Consonants", "ᱮ, ᱩ, ᱤ, ᱳ vowels and ᱣ, ᱨ, ᱛ, ᱭ, ᱯ", "ᱚᱛ ᱮᱛ ᱩᱛ ᱤᱛ ᱳᱛ ᱯᱚᱛ ᱨᱚᱛ ᱛᱚᱞ"),
    S(3, "Stage 3: Bottom Row Letters", "ᱪ, ᱵ, ᱱ, ᱢ and glottal/nasal modifiers", "ᱢᱚᱱ ᱵᱚᱱ ᱱᱚᱞ ᱪᱚᱞ ᱥᱟᱱᱛᱟᱲ ᱚᱞ ᱪᱤᱠᱤ"),
    S(4, "Stage 4: Shift Layer & Aspirates", "Upper layer Ol Chiki characters and numerals", "ᱟᱢ ᱟᱞᱮ ᱟᱵᱚ ᱫᱤᱥᱚᱢ ᱥᱮᱪᱮᱫ ᱥᱟᱶᱦᱮᱫ"),
    S(5, "Stage 5: Beginner Santali Sentences", "Smooth rhythmic sentences in Ol Chiki", "ᱫᱤᱱᱟᱹᱢ ᱚᱞ ᱪᱮᱫ ᱞᱮᱠᱷᱟᱱ ᱩᱥᱟᱹᱨᱟ ᱚᱞᱚᱜᱼᱟ᱾"),
  ],
  manipuri: [
    S(1, "Stage 1: Home Row (ꯑ ꯁ ꯗ ꯒ ꯍ ꯖ ꯀ ꯂ)", "Meetei Mayek home-row Iyek Ipee anchors", "ꯀꯂ ꯄꯂ ꯇꯂ ꯃꯂ ꯅꯂ ꯁꯂ ꯍꯂ ꯀꯃꯂ"),
    S(2, "Stage 2: Top Row & Cheitap", "ꯎ, ꯏ, ꯋ, ꯔ, ꯇ, ꯌ, ꯄ and vowel signs", "ꯃꯥ ꯄꯥ ꯇꯥ ꯀꯥ ꯂꯥ ꯅꯥ ꯁꯥ ꯍꯥ"),
    S(3, "Stage 3: Bottom Row & Lonsum", "ꯆ, ꯕ, ꯅ, ꯃ and final Lonsum consonants", "ꯃꯤꯠ ꯅꯥ ꯈꯨꯠ ꯄꯥꯝ ꯂꯝ ꯇꯝ ꯁꯝ"),
    S(4, "Stage 4: Shift Layer & Apun Iyek", "Conjunct joiners and aspirated consonants", "ꯃꯩꯇꯩ ꯂꯣꯟ ꯏꯝꯐꯥꯜ ꯃꯅꯤꯄꯨꯔ ꯂꯥꯏꯔꯤꯛ"),
    S(5, "Stage 5: Beginner Manipuri Sentences", "Flowing sentences in Meetei Mayek", "ꯍꯥꯟꯅꯗꯒꯤ ꯇꯝꯕꯅꯥ ꯈꯨꯠꯁꯥ ꯌꯥꯡꯍꯜꯂꯤ꯫"),
  ],
  urdu: [
    S(1, "Stage 1: Home Row (درمیانی قطار)", "ا، س، د، ف، گ، ہ، ج، ک، ل کی مشق", "کل دل سل گل حال سال مال جال"),
    S(2, "Stage 2: Top Row & Vowels", "ق، و، ع، ر، ت، ے، ی، پ حروف", "رات بات پانی رانی تارہ پیارا"),
    S(3, "Stage 3: Bottom Row Letters", "ز، ش، چ، ب، ن، م کی مشق", "من بن چمن وطن امن زمانہ"),
    S(4, "Stage 4: Shift & Diacritics (اعراب)", "ٹ، ڈ، ڑ، غ، خ اور خاص حروف", "اردو ادب تعلیم سائنس پاکستان ہندوستان"),
    S(5, "Stage 5: Beginner Urdu Sentences", "سادہ اردو جملوں کی روانی سے مشق", "مسلسل مشق سے ٹائپنگ کی رفتار بڑھتی ہے۔"),
  ],
  bilingual: [
    S(1, "Stage 1: Dual Home Row Switch", "Alternating Latin ASDF and Devanagari करपर", "asdf करपर jkl; तरपक fast सरल work काम"),
    S(2, "Stage 2: Office & Govt Terms", "Common bilingual clerical vocabulary", "File फाइल Order आदेश Report प्रतिवेदन Data आंकड़े"),
    S(3, "Stage 3: Cities & States Mix", "Indian geography in English & Hindi", "New Delhi नई दिल्ली Mumbai मुंबई Pune पुणे"),
    S(4, "Stage 4: Tech & Digital India", "Modern bilingual digital terminology", "Unicode यूनिकोड Keyboard कुंजीपटल Speed गति"),
    S(5, "Stage 5: Bilingual Sentences", "Seamless script switching in real sentences", "Digital India डिजिटल इंडिया mission builds modern skills."),
  ],
};

/** Languages without their own preset reuse a sibling script, with their own sample as Stage 5. */
const STAGE_FALLBACK: Record<string, string> = {
  assamese: "bengali",
  bodo: "hindi",
  dogri: "hindi",
  konkani: "marathi",
  maithili: "hindi",
  nepali: "hindi",
  sanskrit: "hindi",
  kashmiri: "urdu",
  sindhi: "urdu",
};

export function getStages(languageKey: string): PracticeStage[] {
  if (STAGE_PRESETS[languageKey]) return STAGE_PRESETS[languageKey];
  const source = STAGE_PRESETS[STAGE_FALLBACK[languageKey] ?? "hindi"];
  const lang = getLanguage(languageKey);
  return source.map((stage, i) => {
    let text = stage.text;
    if (languageKey === "assamese") {
      text = text.replace(/র/g, "ৰ").replace(/ব/g, "ৱ");
    }
    if (i === source.length - 1 && lang) {
      text = lang.sample;
    }
    return { ...stage, text };
  });
}

// ------------------------------------------------------
// Extra sentence / paragraph material
// ------------------------------------------------------

const EXTRA_SENTENCES: Record<string, string[]> = {
  english: [
    "Pursuant to the administrative directive issued by the Department of Personnel and Training, all regional offices are instructed to digitize public service records and ensure timely disposal of citizen grievances within fifteen working days.",
    "Typing accurately is more valuable than typing fast, because every correction costs more time than it saves.",
    "The committee has reviewed the proposal and recommends that the pilot project be extended by six months.",
    "Please keep your wrists relaxed, your back straight, and your eyes on the screen while you type.",
    "A steady rhythm and a calm mind help candidates finish the skill test without panic.",
    "Public offices rely on clear records, timely replies, and careful verification of every document.",
  ],
  hindi: [
    "कार्मिक एवं प्रशासनिक सुधार विभाग द्वारा जारी परिपत्र के अनुसार सभी क्षेत्रीय कार्यालयों को निर्देशित किया जाता है कि वे जनसामान्य के आवेदनों का त्वरित निस्तारण सुनिश्चित करें तथा डिजिटल अभिलेखों का नियमित अद्यतन करें।",
    "सही उँगली से सही कुंजी दबाने की आदत ही तेज़ और शुद्ध टंकण की नींव है।",
    "परीक्षा में घबराए बिना शांत मन से प्रत्येक शब्द को ध्यानपूर्वक टाइप करें।",
  ],
  marathi: [
    "सामान्य प्रशासन विभागाच्या शासन निर्णयानुसार सर्व विभागीय कार्यालयांनी नागरिकांचे अर्ज विहित कालमर्यादेत निकाली काढावेत आणि सर्व अभिलेखांचे संगणकीकरण अचूकपणे पूर्ण करावे.",
    "योग्य बोटाने योग्य कळ दाबण्याची सवय हीच वेगवान आणि अचूक टंकलेखनाची पायरी आहे.",
  ],
};

const EXTRA_WORDS_ENGLISH =
  "about after again board clerk copy data date draft email enter file form grant letter minute notice order paper post queue record report review scale sheet sign table total unit value verify water world yearly".split(
    " ",
  );

// ------------------------------------------------------
// Seeded randomness (so "Try again" gives new text)
// ------------------------------------------------------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rnd: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Repeats shuffled units until the text has at least `minChars` characters. */
function fillToLength(
  units: string[],
  minChars: number,
  rnd: () => number,
  keepOrder = false,
): string {
  const out: string[] = [];
  let length = 0;
  let round = 0;
  while (length < minChars && round < 50) {
    const batch = keepOrder && round === 0 ? units : shuffle(units, rnd);
    for (const unit of batch) {
      out.push(unit);
      length += unit.length + 1;
      if (length >= minChars) break;
    }
    round++;
  }
  return out.join(" ");
}

function randomNumbers(language: string, minChars: number, rnd: () => number) {
  const base = getLanguage(language)?.digitBase;
  const digit = (d: number) =>
    base ? String.fromCodePoint(base + d) : String(d);
  const groups: string[] = [];
  let length = 0;
  while (length < minChars) {
    const size = 3 + Math.floor(rnd() * 4);
    let group = "";
    for (let i = 0; i < size; i++) group += digit(Math.floor(rnd() * 10));
    if (rnd() < 0.25 && groups.length > 0) group = `${groups.pop()}-${group}`;
    groups.push(group);
    length += group.length + 1;
  }
  return groups.join(" ");
}

// ------------------------------------------------------
// Public generator
// ------------------------------------------------------

export interface BuiltPractice {
  text: string;
  title: string;
  subtitle: string;
}

export function buildPracticeText(opts: {
  language: string;
  mode: PracticeMode;
  stage?: number;
  durationSeconds?: number;
  seed?: number;
}): BuiltPractice {
  const { language, mode, stage = 1, seed = 1 } = opts;
  const rnd = mulberry32(seed * 7919 + language.length * 131 + mode.length);
  const stages = getStages(language);
  const info = MODE_INFO[mode];
  const lang = getLanguage(language);
  // Untimed sessions use a one-minute sized passage.
  const minutes = Math.max(1, (opts.durationSeconds || 60) / 60);

  if (mode === "basics") {
    const idx = Math.min(Math.max(stage, 1), stages.length) - 1;
    const current = stages[idx];
    return { text: current.text, title: current.title, subtitle: current.desc };
  }

  const sample = lang?.sample ?? "";
  const stage5 = stages[stages.length - 1].text;
  const sentencePool = Array.from(
    new Set(
      [...(EXTRA_SENTENCES[language] ?? []), sample, stage5].filter(Boolean),
    ),
  );

  if (mode === "words") {
    const wordPool = Array.from(
      new Set(
        stages
          .slice(0, 4)
          .flatMap((s) => s.text.split(/\s+/))
          .concat(language === "english" ? EXTRA_WORDS_ENGLISH : [])
          .filter(Boolean),
      ),
    );
    const text = fillToLength(wordPool, Math.min(1800, 180 * minutes), rnd);
    return { text, title: info.label, subtitle: "Random common words from the core lessons" };
  }

  if (mode === "sentences") {
    const short = sentencePool.filter((s) => s.length <= 160);
    const text = fillToLength(short.length ? short : sentencePool, Math.min(1800, 220 * minutes), rnd);
    return { text, title: info.label, subtitle: "Short sentences with natural punctuation" };
  }

  if (mode === "paragraph") {
    const text = fillToLength(sentencePool, Math.min(2400, 260 * minutes), rnd, true);
    return { text, title: info.label, subtitle: "Continuous official-style passage" };
  }

  const text = randomNumbers(language, Math.min(1500, 160 * minutes), rnd);
  return { text, title: info.label, subtitle: "Digits and reference-style codes" };
}

/** Builds a recovery drill out of the characters a learner missed. */
export function buildRecoveryDrill(chars: string[]): string {
  const pool = chars.filter(Boolean).slice(0, 8);
  if (pool.length === 0) return "";
  const words: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = pool[i % pool.length];
    const b = pool[(i + 1) % pool.length];
    words.push(`${a}${b}`, `${b}${a}`, `${a}${a}`);
  }
  return words.join(" ");
}
