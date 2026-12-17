import { useEffect } from "react";

const LINK_ID = "akshar-noto-fonts";

/** Loads Noto fonts for every Indic script and defines the font classes. */
export function PracticeFonts() {
  useEffect(() => {
    if (document.getElementById(LINK_ID)) return;
    const link = document.createElement("link");
    link.id = LINK_ID;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;600&family=Noto+Sans+Bengali:wght@400;600&family=Noto+Sans+Devanagari:wght@400;600&family=Noto+Sans+Gujarati:wght@400;600&family=Noto+Sans+Gurmukhi:wght@400;600&family=Noto+Sans+Kannada:wght@400;600&family=Noto+Sans+Malayalam:wght@400;600&family=Noto+Sans+Meetei+Mayek:wght@400;600&family=Noto+Sans+Ol+Chiki:wght@400;600&family=Noto+Sans+Oriya:wght@400;600&family=Noto+Sans+Tamil:wght@400;600&family=Noto+Sans+Telugu:wght@400;600&display=swap";
    document.head.appendChild(link);
  }, []);

  return (
    <style>{`
      .font-devanagari { font-family: 'Noto Sans Devanagari', sans-serif; }
      .font-bengali { font-family: 'Noto Sans Bengali', sans-serif; }
      .font-gujarati { font-family: 'Noto Sans Gujarati', sans-serif; }
      .font-gurmukhi { font-family: 'Noto Sans Gurmukhi', sans-serif; }
      .font-kannada { font-family: 'Noto Sans Kannada', sans-serif; }
      .font-malayalam { font-family: 'Noto Sans Malayalam', sans-serif; }
      .font-odia { font-family: 'Noto Sans Oriya', sans-serif; }
      .font-tamil { font-family: 'Noto Sans Tamil', sans-serif; }
      .font-telugu { font-family: 'Noto Sans Telugu', sans-serif; }
      .font-urdu { font-family: 'Noto Nastaliq Urdu', serif; line-height: 2.1; }
      .font-meetei { font-family: 'Noto Sans Meetei Mayek', sans-serif; }
      .font-olchiki { font-family: 'Noto Sans Ol Chiki', sans-serif; }
    `}</style>
  );
}
