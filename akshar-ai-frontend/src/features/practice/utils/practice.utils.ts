export function calculateMetrics(target:string,typed:string,elapsedSeconds:number){
 const a=Array.from(target),b=Array.from(typed);
 const correctCharacters=b.reduce((n,c,i)=>n+(c===a[i]?1:0),0);
 const errors=Math.max(0,b.length-correctCharacters);
 const accuracy=b.length?correctCharacters/b.length*100:100;
 const minutes=Math.max(elapsedSeconds/60,1/60);
 return {typedCharacters:b.length,correctCharacters,errors,accuracy:Number(accuracy.toFixed(1)),grossWpm:Number(((b.length/5)/minutes).toFixed(1))};
}
export function formatTime(s:number){s=Math.max(0,s);return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;}
export function getTargetForMode(mode:string,e:{characters:string;words:string;sentences:string;paragraph:string}){
 switch(mode){case"character-practice":case"key-practice":return e.characters;case"word-practice":return e.words;case"sentence-practice":return e.sentences;case"paragraph-practice":case"speed-test":case"accuracy-practice":case"timed-practice":return e.paragraph;default:return e.words;}
}
