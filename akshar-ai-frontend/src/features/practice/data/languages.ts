import type { PracticeLanguage } from "../types/practice.types";
export const ENGLISH_LANGUAGE: PracticeLanguage = {code:"english",name:"English",nativeName:"English",script:"Latin",direction:"ltr",sample:"Regular practice improves typing speed, accuracy, focus and confidence.",keyboardNote:"Standard QWERTY keyboard."};
// India's 22 constitutionally scheduled languages. Starter passages require native-speaker review before formal publication.
export const PRACTICE_LANGUAGES: PracticeLanguage[] = [
{code:"assamese",name:"Assamese",nativeName:"অসমীয়া",script:"Eastern Nagari",direction:"ltr",sample:"শিক্ষাই মানুহৰ জীৱন সমৃদ্ধ কৰে। নিয়মীয়া অনুশীলনে দক্ষতা বৃদ্ধি কৰে।",keyboardNote:"Use an Assamese-compatible input method."},
{code:"bengali",name:"Bengali",nativeName:"বাংলা",script:"Eastern Nagari",direction:"ltr",sample:"নিয়মিত অনুশীলন করলে লেখার গতি ও নির্ভুলতা বাড়ে।",keyboardNote:"Use a Bengali keyboard or phonetic input."},
{code:"bodo",name:"Bodo",nativeName:"बड़ो",script:"Devanagari",direction:"ltr",sample:"गोजोनायाव सोलोंनाय आरो सोलोंथाइआ जौगानायनि थाखाय गोनां।",keyboardNote:"Use a Bodo-compatible Devanagari input method."},
{code:"dogri",name:"Dogri",nativeName:"डोगरी",script:"Devanagari",direction:"ltr",sample:"नियमित अभ्यास कन्नै लिखने दी गति ते शुद्धता बधदी ऐ।",keyboardNote:"Use a Dogri-compatible Devanagari input method."},
{code:"gujarati",name:"Gujarati",nativeName:"ગુજરાતી",script:"Gujarati",direction:"ltr",sample:"નિયમિત અભ્યાસથી લખવાની ઝડપ અને ચોકસાઈ વધે છે.",keyboardNote:"Use a Gujarati keyboard or phonetic input."},
{code:"hindi",name:"Hindi",nativeName:"हिन्दी",script:"Devanagari",direction:"ltr",sample:"नियमित अभ्यास से टाइपिंग की गति और शुद्धता दोनों बढ़ती हैं।",keyboardNote:"Choose Devanagari InScript or Hindi phonetic input."},
{code:"kannada",name:"Kannada",nativeName:"ಕನ್ನಡ",script:"Kannada",direction:"ltr",sample:"ನಿಯಮಿತ ಅಭ್ಯಾಸದಿಂದ ಬರೆಯುವ ವೇಗ ಮತ್ತು ನಿಖರತೆ ಹೆಚ್ಚುತ್ತದೆ.",keyboardNote:"Use a Kannada keyboard or transliteration input."},
{code:"kashmiri",name:"Kashmiri",nativeName:"कॉशुर",script:"Perso-Arabic / Devanagari",direction:"rtl",sample:"تعلیم انسانہِ زندگی منز نَوٕ روشنی پیدا کران چھِ۔",keyboardNote:"Select the Kashmiri script and keyboard variant supported by your device."},
{code:"konkani",name:"Konkani",nativeName:"कोंकणी",script:"Devanagari (also other scripts)",direction:"ltr",sample:"नियमित सराव केल्यार बरें टंकलेखन शिकपाक मदत जाता.",keyboardNote:"Konkani uses multiple scripts; select the required script."},
{code:"maithili",name:"Maithili",nativeName:"मैथिली",script:"Devanagari",direction:"ltr",sample:"नियमित अभ्याससँ लिखबाक गति आ शुद्धता दुनू बढ़ैत अछि।",keyboardNote:"Use a Maithili-compatible Devanagari input method."},
{code:"malayalam",name:"Malayalam",nativeName:"മലയാളം",script:"Malayalam",direction:"ltr",sample:"സ്ഥിരമായ പരിശീലനം ടൈപ്പിംഗ് വേഗവും കൃത്യതയും മെച്ചപ്പെടുത്തുന്നു.",keyboardNote:"Use a Malayalam keyboard or transliteration input."},
{code:"manipuri",name:"Manipuri (Meitei)",nativeName:"ꯃꯩꯇꯩꯂꯣꯟ",script:"Meitei Mayek",direction:"ltr",sample:"ꯂꯃꯥꯏ ꯁꯤꯟꯗꯕꯅ ꯏꯕ ꯁꯥꯡꯂꯕ ꯃꯣꯏꯡ ꯄꯤꯔꯤ꯫",keyboardNote:"Use a Meitei Mayek keyboard and compatible font."},
{code:"marathi",name:"Marathi",nativeName:"मराठी",script:"Devanagari",direction:"ltr",sample:"दररोज सराव केल्याने टंकलेखनाचा वेग आणि अचूकता वाढते.",keyboardNote:"Choose Marathi InScript or Marathi phonetic input."},
{code:"nepali",name:"Nepali",nativeName:"नेपाली",script:"Devanagari",direction:"ltr",sample:"नियमित अभ्यासले लेखन गति र शुद्धता दुवै बढाउँछ।",keyboardNote:"Use a Nepali-compatible Devanagari input method."},
{code:"odia",name:"Odia",nativeName:"ଓଡ଼ିଆ",script:"Odia",direction:"ltr",sample:"ନିୟମିତ ଅଭ୍ୟାସ ଦ୍ୱାରା ଟାଇପିଂର ଗତି ଓ ଶୁଦ୍ଧତା ବଢ଼େ।",keyboardNote:"Use an Odia keyboard or transliteration input."},
{code:"punjabi",name:"Punjabi",nativeName:"ਪੰਜਾਬੀ",script:"Gurmukhi",direction:"ltr",sample:"ਨਿਯਮਿਤ ਅਭਿਆਸ ਨਾਲ ਲਿਖਣ ਦੀ ਗਤੀ ਅਤੇ ਸ਼ੁੱਧਤਾ ਵਧਦੀ ਹੈ।",keyboardNote:"Use a Gurmukhi keyboard or Punjabi phonetic input."},
{code:"sanskrit",name:"Sanskrit",nativeName:"संस्कृतम्",script:"Devanagari",direction:"ltr",sample:"नियमितः अभ्यासः लेखनवेगं शुद्धतां च वर्धयति।",keyboardNote:"Use a Devanagari input method."},
{code:"santali",name:"Santali",nativeName:"ᱥᱟᱱᱛᱟᱲᱤ",script:"Ol Chiki",direction:"ltr",sample:"ᱥᱮᱪᱮᱫ ᱟᱨ ᱨᱚᱲ ᱥᱟᱹᱜᱩᱱ ᱡᱤᱣᱤ ᱨᱮ ᱜᱚᱲᱚ ᱮᱫᱟᱭ᱾",keyboardNote:"Use an Ol Chiki keyboard and compatible font."},
{code:"sindhi",name:"Sindhi",nativeName:"سنڌي",script:"Perso-Arabic / Devanagari",direction:"rtl",sample:"روزانو مشق ڪرڻ سان لکڻ جي رفتار ۽ درستگي وڌي ٿي۔",keyboardNote:"Select the Sindhi script and matching keyboard layout."},
{code:"tamil",name:"Tamil",nativeName:"தமிழ்",script:"Tamil",direction:"ltr",sample:"தொடர்ந்து பயிற்சி செய்வதால் தட்டச்சு வேகமும் துல்லியமும் மேம்படும்.",keyboardNote:"Use a Tamil keyboard or transliteration input."},
{code:"telugu",name:"Telugu",nativeName:"తెలుగు",script:"Telugu",direction:"ltr",sample:"నిత్య సాధన వల్ల టైపింగ్ వేగం మరియు ఖచ్చితత్వం పెరుగుతాయి.",keyboardNote:"Use a Telugu keyboard or transliteration input."},
{code:"urdu",name:"Urdu",nativeName:"اردو",script:"Perso-Arabic",direction:"rtl",sample:"روزانہ مشق کرنے سے ٹائپنگ کی رفتار اور درستگی بہتر ہوتی ہے۔",keyboardNote:"Use an Urdu keyboard; text direction is right-to-left."}
];
