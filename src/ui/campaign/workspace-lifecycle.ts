export const CAMPAIGN_WORKSPACES=['overview','personnel','contracts','logistics','chronicle'] as const;
export type CampaignWorkspaceId=typeof CAMPAIGN_WORKSPACES[number];
type Factory=()=>HTMLElement;
export type WorkspaceFactories=Record<CampaignWorkspaceId,Factory>;

/** One snapshot owns its mounted workspaces. Factories capture the authoritative
 * state, so invalidating a snapshot discards stale transaction closures. */
export function createCampaignWorkspaceRegistry(grid:HTMLElement,factories:WorkspaceFactories,onMount:(panel:HTMLElement,id:CampaignWorkspaceId)=>void=()=>{}){
 const panels=new Map<CampaignWorkspaceId,HTMLElement>();
 function ensure(id:CampaignWorkspaceId){
  const existing=panels.get(id);if(existing)return existing;
  const started=performance.now();
  const panel=factories[id]();
  panel.id='campaign-panel-'+id;panel.setAttribute('role','tabpanel');
  panel.setAttribute('aria-labelledby','campaign-tab-'+id);panel.hidden=true;
  grid.append(panel);panels.set(id,panel);onMount(panel,id);
  recordCampaignMeasure('mount:'+id,performance.now()-started,panel.querySelectorAll('*').length);
  return panel;
 }
 function activate(id:CampaignWorkspaceId){
  const panel=ensure(id);
  for(const [key,el] of panels)el.hidden=key!==id;
  return panel;
 }
 return {ensure,activate,panels};
}

type Metric={name:string;ms:number;nodes?:number};
const samples:Metric[]=[];
/** Explicit opt-in via ?cxrPerf=1. No gameplay/save state or continuous profiler. */
export function recordCampaignMeasure(name:string,ms:number,nodes?:number){
 if(typeof window==='undefined'||new URLSearchParams(window.location.search).get('cxrPerf')!=='1')return;
 samples.push({name,ms:Math.round(ms*100)/100,...(nodes===undefined?{}:{nodes})});
 if(samples.length>256)samples.shift();
}
export function campaignPerformanceSamples(){return samples.slice();}
