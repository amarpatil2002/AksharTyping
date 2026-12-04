import {Keyboard,Hand,KeyRound,Languages,Type,BookOpenText,FileText,Gauge,Target,Timer} from "lucide-react";
import type {PracticeModeId} from "../types/practice.types";
const icons={ "keyboard-learning":Keyboard,"finger-placement":Hand,"key-practice":KeyRound,"character-practice":Languages,"word-practice":Type,"sentence-practice":BookOpenText,"paragraph-practice":FileText,"speed-test":Gauge,"accuracy-practice":Target,"timed-practice":Timer } satisfies Record<PracticeModeId,React.ComponentType<{size?:number}>>;
export function ModeIcon({mode}:{mode:PracticeModeId}){const Icon=icons[mode];return <Icon size={20}/>;}
