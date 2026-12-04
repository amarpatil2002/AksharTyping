import type { PracticeMode } from "../types/practice.types";
export const PRACTICE_MODES: PracticeMode[] = [
{id:"keyboard-learning",title:"Keyboard learning",description:"Learn key locations and build keyboard familiarity.",level:"Beginner"},
{id:"finger-placement",title:"Finger placement",description:"Build home-row posture and finger movement habits.",level:"Beginner"},
{id:"key-practice",title:"Key practice",description:"Repeat selected keys and key groups with control.",level:"Beginner"},
{id:"character-practice",title:"Character practice",description:"Improve recognition and accuracy one character at a time.",level:"Beginner"},
{id:"word-practice",title:"Word practice",description:"Build fluency with frequently used words.",level:"Beginner"},
{id:"sentence-practice",title:"Sentence practice",description:"Practice natural phrases, spacing and punctuation.",level:"Intermediate"},
{id:"paragraph-practice",title:"Paragraph practice",description:"Develop rhythm and consistency over longer passages.",level:"Intermediate"},
{id:"speed-test",title:"Speed test",description:"Measure typing pace in a focused test.",level:"All levels",duration:60},
{id:"accuracy-practice",title:"Accuracy practice",description:"Prioritize clean, error-free typing over raw speed.",level:"All levels"},
{id:"timed-practice",title:"Timed practice",description:"Practice against a chosen time limit.",level:"All levels",duration:120}
];
