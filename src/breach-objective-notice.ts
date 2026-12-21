/** Presentation of explicit, player-facing mission notices, shared by HUD and audio. */
export function readObjectiveNotice(message:string):{label:string;instruction:string}|undefined{
  const text=message.toUpperCase();
  if(text==='PERSON FOUND — ESCORT OR TRANSPORT TO EXIT')
    return {label:'PERSON FOUND',instruction:'Escort or carry them to extraction.'};
  const match=/^(OBJECTIVE SECURED|PERSON FOUND|POSITION HELD|DOCUMENTS RECOVERED|TARGET SECURED) — (EXTRACT|CONTINUE OR HAND OVER SCENE)$/.exec(text);
  if(!match)return;
  return {
    label:match[1]==='PERSON FOUND'?'PERSON FOUND':'OBJECTIVE SECURED',
    instruction:match[2]==='EXTRACT'?'Move to extraction.':'Continue or hand over the scene.',
  };
}
