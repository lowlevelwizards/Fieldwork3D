/** Reference proposals are reviewed against the selected draft, never a live save. */
import {setRosterWardrobe,type RosterState,type RosterMember} from '../breach-roster.ts';
import {resolveFactionReference,referenceLookForKit} from '../faction-reference-resolver.ts';
import {factionReference} from '../faction-reference-catalog.ts';
import {resolveReferencePreview} from '../faction-reference-preview-options.ts';
import {createHistoricalLoadoutDraft,applyHistoricalQuickPlayProposal} from '../faction-reference-loadout-apply.ts';
import {existingVisualProxyForContext} from '../faction-reference-visual-proxy.ts';
import type {HistoricalLoadoutProposal} from '../faction-reference-loadout-generator.ts';
import {outfitPresetForKit} from '../operator-studio-presets.ts';
import {quoteUnifiedLoadout} from '../equipment-unified-loadout.ts';

export type StudioReferenceSource=Readonly<{kind:'reference-look'|'proposal-look'|'proposal-equipment';referenceId?:string;
 timelineId?:string;year?:number;mode?:HistoricalLoadoutProposal['mode'];seed?:number;
 historicalIds?:readonly string[];sourceIds?:readonly string[];warnings:readonly string[]}>;
export type StudioRosterMember=RosterMember&{studioReference?:StudioReferenceSource};
export type StudioRoster=Omit<RosterState,'members'>&{members:StudioRosterMember[]};
export type ReferenceSelection={kind:'reference';id:string}|{kind:'proposal-look'|'proposal-equipment';proposal:HistoricalLoadoutProposal};
export function previewStudioReference(member:RosterMember,id:string,preset?:string,pack?:string,sidearm=false):RosterMember{
 const r=resolveReferencePreview(id,preset,pack,sidearm);
 return {...member,weapon:r.weapon.weapon,weaponConfiguration:r.weapon.weaponConfiguration,
  loadout:r.kit,wardrobe:r.wardrobe,magazines:[],reserve:0,magazine:0,loadedMagazineId:''};
}
export function previewStudioProposal(member:RosterMember,proposal:HistoricalLoadoutProposal):RosterMember{
 const proxy=existingVisualProxyForContext(proposal.context);
 const visual=proxy.compatibleForPreview&&proxy.referenceId?resolveFactionReference(proxy.referenceId):null;
 const d=createHistoricalLoadoutDraft(proposal,visual?.kit??member.loadout,visual?.wardrobe??member.wardrobe,
  visual?.weapon.weaponConfiguration??member.weaponConfiguration);
 return {...member,weapon:d.weaponConfiguration.weapon,weaponConfiguration:d.weaponConfiguration,
  loadout:d.kit,wardrobe:d.wardrobe,magazines:[],reserve:0,magazine:0,loadedMagazineId:''};
}
export function applyStudioReference(roster:StudioRoster,id:string,selection:ReferenceSelection):StudioRoster{
 const member=roster.members.find(m=>m.id===id);if(!member)return roster;
 let next:RosterState,source:StudioReferenceSource;
 if(selection.kind==='reference'){
  if(!factionReference(selection.id))return roster;
  const r=referenceLookForKit(selection.id,member.loadout,member.wardrobe);
  next=setRosterWardrobe(roster,id,r.wardrobe);
  source={kind:'reference-look',referenceId:selection.id,warnings:[...r.substituted.map(s=>'Substituted '+s),...r.lostPrints.map(s=>'Omitted print '+s)]};
 }else{
  const p=selection.proposal,d=createHistoricalLoadoutDraft(p,member.loadout,member.wardrobe,member.weaponConfiguration);
  if(!d.appliedHistoricalIds.length||d.blocked.length||p.status==='invalid-context'||p.status==='no-evidence')return roster;
  if(selection.kind==='proposal-equipment'){
   const issued=applyHistoricalQuickPlayProposal(roster,id,p);
   if(!issued)return roster;
   const updated=issued.members.find(m=>m.id===id);
   if(!updated||!quoteUnifiedLoadout({kit:updated.loadout,wardrobe:updated.wardrobe,magazines:updated.magazines,
    primaryPart:updated.weaponConfiguration.build?.parts.magazine,shellReserve:updated.reserve}).manifest.valid)return roster;
   next=issued;
  }else{
   const wardrobe=outfitPresetForKit(d.wardrobe,member.loadout);
   next=setRosterWardrobe(roster,id,{...wardrobe,skinTone:member.wardrobe.skinTone,hairStyle:member.wardrobe.hairStyle,hairTone:member.wardrobe.hairTone});
  }
  source={kind:selection.kind,timelineId:p.context.timelineId,year:p.context.year,mode:p.mode,seed:p.seed,
   historicalIds:[...d.appliedHistoricalIds],sourceIds:[...new Set(p.choices.filter(c=>d.appliedHistoricalIds.includes(c.historicalId)).flatMap(c=>c.sourceIds))],
   warnings:[...d.warnings,...p.warnings,'Research supports individual pieces, not an exact verified complete kit.']};
 }
 if(next===roster)return roster;
 return {...next,members:next.members.map(m=>m.id===id?{...m,studioReference:source}:m)};
}
