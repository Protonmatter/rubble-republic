import type { State } from '../sim/state.ts';
export function contractStatus(s:State){
 const mode=s.job?.mode;
 if(mode==='yard')return '';
 if(mode==='survival'||mode==='rush'||((!mode||mode==='weekly')&&s.mission>4&&s.mission%3===1)){
   if(s.wipes||s.phase==='lost')return 'MISSED';
   return s.phase==='won'&&(mode!=='rush'||s.mission===32)?'DONE':'ON TRACK';
 }
 return s.contract?'DONE':'BONUS';
}
