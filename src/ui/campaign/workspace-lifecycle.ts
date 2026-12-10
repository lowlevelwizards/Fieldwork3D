export const CAMPAIGN_WORKSPACES=['overview','personnel','contracts','logistics','chronicle'] as const;
export type CampaignWorkspaceId=typeof CAMPAIGN_WORKSPACES[number];
type Factory=()=>HTMLElement;
export type WorkspaceFactories=Record<CampaignWorkspaceId,Factory>;

/** One snapshot owns its mounted workspaces. Factories capture the authoritative
 * state, so invalidating a snapshot discards stale transaction closures. */
export function createCampaignWorkspaceRegistry(grid:HTMLElement,factories:WorkspaceFactories,onMount:(panel:HTMLElement,id:CampaignWorkspaceId)=>void=()=>{}){
 const panels=new Map<CampaignWorkspaceId,HTMLElement>();
 const placeholders=new Map<CampaignWorkspaceId,HTMLElement>();
 let active:HTMLElement|null=null;
 // Stable tabpanel IDs, including before the first visit. These contain no UI.
 for(const id of CAMPAIGN_WORKSPACES){
  const el=document.createElement('section');el.hidden=true;el.id='campaign-panel-'+id;
  el.setAttribute('role','tabpanel');el.setAttribute('aria-labelledby','campaign-tab-'+id);
  placeholders.set(id,el);grid.append(el);
 }
 function ensure(id:CampaignWorkspaceId){
  const existing=panels.get(id);if(existing)return existing;
  const started=performance.now();
  const panel=factories[id]();
  panel.id='campaign-panel-'+id;panel.setAttribute('role','tabpanel');
  panel.setAttribute('aria-labelledby','campaign-tab-'+id);panel.hidden=true;
  placeholders.get(id)?.replaceWith(panel);placeholders.delete(id);
  panels.set(id,panel);onMount(panel,id);
  if(campaignPerfEnabled())recordCampaignMeasure('mount:'+id,performance.now()-started,panel.querySelectorAll('*').length);
  return panel;
 }
 function activate(id:CampaignWorkspaceId){
  const panel=ensure(id);
  if(active!==panel){if(active)active.hidden=true;panel.hidden=false;active=panel;}
  return panel;
 }
 return {ensure,activate,panels};
}

type Metric={name:string;ms:number;nodes?:number};
const samples:Metric[]=[];
let measuredSearch:string|null=null,enabled=false;
export function campaignPerfEnabled(){
 if(typeof window==='undefined')return false;
 const search=window.location.search;if(search!==measuredSearch){measuredSearch=search;enabled=new URLSearchParams(search).get('cxrPerf')==='1';}return enabled;
}
/** Explicit opt-in via ?cxrPerf=1. No gameplay/save state or continuous profiler. */
export function recordCampaignMeasure(name:string,ms:number,nodes?:number){
 if(!campaignPerfEnabled())return;
 samples.push({name,ms:Math.round(ms*100)/100,...(nodes===undefined?{}:{nodes})});
 if(samples.length>256)samples.shift();
}
export function campaignPerformanceSamples(){return samples.slice();}
