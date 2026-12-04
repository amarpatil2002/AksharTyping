import { ENGLISH_LANGUAGE, PRACTICE_LANGUAGES } from "./languages";
export interface ExerciseSet { characters: string; words: string; sentences: string; paragraph: string; }
export const EXERCISES: Record<string, ExerciseSet> = Object.fromEntries(
[ENGLISH_LANGUAGE,...PRACTICE_LANGUAGES].map(language => {
 const sample=language.sample;
 const words=sample.replace(/[।.!?،؛؟॥]+/gu,"").split(/\s+/u).filter(Boolean);
 const chars=Array.from(sample.replace(/\s/gu,"")).filter(c=>!/[।.!?،؛؟॥]/u.test(c));
 return [language.code,{characters:[...chars,...chars,...chars].join(" "),words:[...words,...words,...words].join(" "),sentences:`${sample} ${sample}`,paragraph:`${sample} ${sample} ${sample}`}];
}));
