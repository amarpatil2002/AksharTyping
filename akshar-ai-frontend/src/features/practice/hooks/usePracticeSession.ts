import {useCallback,useEffect,useMemo,useState} from "react";
import {calculateMetrics} from "../utils/practice.utils";
export function usePracticeSession(target:string,initialSeconds=0,timed=false){
 const [typed,setTyped]=useState("");const [elapsed,setElapsed]=useState(0);const [remaining,setRemaining]=useState(initialSeconds);const [running,setRunning]=useState(false);const [finished,setFinished]=useState(false);
 useEffect(()=>{if(!running||finished)return;const id=window.setInterval(()=>{setElapsed(v=>v+1);if(timed)setRemaining(v=>{if(v<=1){setRunning(false);setFinished(true);return 0;}return v-1;});},1000);return()=>window.clearInterval(id);},[running,finished,timed]);
 const start=useCallback(()=>setRunning(true),[]),pause=useCallback(()=>setRunning(false),[]);
 const reset=useCallback(()=>{setTyped("");setElapsed(0);setRemaining(initialSeconds);setRunning(false);setFinished(false);},[initialSeconds]);
 const finish=useCallback(()=>{setRunning(false);setFinished(true);},[]);
 const metrics=useMemo(()=>calculateMetrics(target,typed,elapsed),[target,typed,elapsed]);
 return {typed,setTyped,elapsed,remaining,running,finished,start,pause,reset,finish,metrics};
}
