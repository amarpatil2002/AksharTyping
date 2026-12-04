export type LanguageDirection = "ltr" | "rtl";
export interface PracticeLanguage { code: string; name: string; nativeName: string; script: string; direction: LanguageDirection; sample: string; keyboardNote: string; }
export type PracticeModeId = "keyboard-learning"|"finger-placement"|"key-practice"|"character-practice"|"word-practice"|"sentence-practice"|"paragraph-practice"|"speed-test"|"accuracy-practice"|"timed-practice";
export interface PracticeMode { id: PracticeModeId; title: string; description: string; level: "Beginner"|"Intermediate"|"Advanced"|"All levels"; duration?: number; }
export interface PracticeResult { languageCode: string; mode: PracticeModeId; durationSeconds: number; typedCharacters: number; correctCharacters: number; errors: number; accuracy: number; grossWpm: number; completedAt: string; }
