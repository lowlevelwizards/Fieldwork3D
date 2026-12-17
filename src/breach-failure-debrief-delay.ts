import type {Session} from './breach-game.ts';

/** Delay only the debrief presentation. The simulation and result receipt
 * remain terminal immediately.
 */
export function createFailureDebriefDelay(ports:{
 getSession:()=>Session;
 isReplaying:()=>boolean;
 isSquadLost:(session:Session)=>boolean;
 canShowDebrief:()=>boolean;
 showPhase:(phase:Session['phase'])=>void;
 onReady:()=>void;
 schedule?:(callback:()=>void,ms:number)=>ReturnType<typeof setTimeout>;
 cancel?:(timer:ReturnType<typeof setTimeout>)=>void;
}){
 const schedule=ports.schedule??((callback,ms)=>setTimeout(callback,ms));
 const cancel=ports.cancel??(timer=>clearTimeout(timer));
 let pending:ReturnType<typeof setTimeout>|null=null;
 function observePhase(phase:Session['phase']):void{
  if(pending!==null){cancel(pending);pending=null;}
  const session=ports.getSession();
  if(phase!=='lost'||!session.started||!ports.isSquadLost(session)){
   ports.showPhase(phase);return;
  }
  pending=schedule(()=>{
   pending=null;
   if(ports.getSession()===session&&session.phase==='lost'&&
      !ports.isReplaying()&&ports.canShowDebrief()){
    ports.showPhase('lost');ports.onReady();
   }
  },4000);
 }
 return {observePhase};
}
