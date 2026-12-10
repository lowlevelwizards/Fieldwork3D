/** D12 Dispatch campaign creation. Presets are editable rule bundles,
 * not separate game engines. No extra WebGL viewport or rendering loop.
 */
import {DISPATCH_PRESETS,DISPATCH_PRESET_LABELS,DISPATCH_PRESET_DESCRIPTIONS,
 dispatchPresetDraft,createDispatchSetup,dispatchSetupCustomized,type DispatchCampaignDraft,
 type DispatchPreset} from '../dispatch-campaign-setup.ts';
import {focusCampaignDetail} from './campaign/focused-detail.ts';
import {dispatchCreationReview} from '../dispatch-campaign-review.ts';
import '../ui/campaign-creator.css';
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{
 const e=document.createElement(tag);if(text)e.textContent=text;return e;
};
const field=(text:string)=>{const label=el('label');label.className='campaign-creator-field';
 label.append(el('span',text));return label;};
const makeSelect=(title:string,choices:readonly (readonly [string,string])[],
 parent:HTMLElement)=>{
 const holder=field(title),select=el('select');select.setAttribute('aria-label',title);
 for(const [value,label] of choices){const option=el('option',label);option.value=value;select.append(option);}
 holder.append(select);parent.append(holder);return select;
};
export function renderDispatchCampaignCreator(root:HTMLElement,options:{
 hasDispatch:boolean;
 onCancel:()=>void;onExport:()=>void;
 onCreate:(draft:DispatchCampaignDraft)=>Promise<boolean|null>;
}){
 root.replaceChildren();
 const main=el('main');main.className='campaign-shell campaign-creator campaign-cx-creator';
 const header=el('header');header.append(el('small','FIELDWORK / DISPATCH'),
  el('h1','BEGIN DISPATCH CAREER'));
 main.append(header,el('p','Lead a tactical response unit. Respond to incidents, investigate connections and bring your team home.'));
 const form=el('form');form.noValidate=true;
 // A visible choice communicates the five real experiences better than an opaque select.
 // Native radios retain accessible selection and ordinary keyboard navigation.
 const presets=el('fieldset');presets.className='campaign-creator-presets';
 presets.append(el('legend','CHOOSE YOUR EXPERIENCE'));
 const presetGrid=el('div');presetGrid.className='campaign-creator-preset-grid';
 const otherPresets=el('details');otherPresets.className='campaign-creator-future';
 const otherSummary=el('summary','OTHER CAMPAIGN EXPERIENCES');otherPresets.append(otherSummary);
 const otherGrid=el('div');otherGrid.className='campaign-creator-preset-grid';otherPresets.append(otherGrid);
 const presetInputs=new Map<DispatchPreset,HTMLInputElement>();
 for(const id of DISPATCH_PRESETS){
  const card=el('label');card.className='campaign-creator-preset';
  const input=el('input');input.type='radio';input.name='dispatch-experience';
  input.value=id;input.checked=id==='career';
  const copy=el('span');copy.className='campaign-creator-preset-copy';
  copy.append(el('strong',DISPATCH_PRESET_LABELS[id]),
   el('span',DISPATCH_PRESET_DESCRIPTIONS[id]));
  card.append(input,copy);(id==='career'?presetGrid:otherGrid).append(card);presetInputs.set(id,input);
 }
 presets.append(presetGrid,otherPresets);form.append(presets);
 const chosenPreset=():DispatchPreset=>
  DISPATCH_PRESETS.find(id=>presetInputs.get(id)?.checked)??'career';
 const settings=el('details');settings.className='campaign-creator-future';
 settings.append(el('summary','CUSTOMIZE CAMPAIGN RULES'));
 const fields=el('div');fields.className='campaign-creator-fields';
 const appearance=makeSelect('STARTING APPEARANCE',[
  ['us-swat-2015','US SWAT · 2015 (M4A1)'],
  ['us-swat-mp5-1995','US SWAT · 1995 (MP5A3)'],
  ['russian-omon-2002','Russian OMON · 2002 (AKS-74U)']
 ],fields);
 const time=makeSelect('TIME',[
  ['fixed','Fixed historical period'],['progressive','Progress across authored eras'],
  ['unrestricted','No calendar restrictions']
 ],fields);
 const scope=makeSelect('EQUIPMENT CATALOG',[
  ['department','Chosen tactical reference'],['dispatch','All curated Dispatch items'],
  ['global','All supported Fieldwork items']
 ],fields);
 const unlock=makeSelect('UNLOCK ACCESS',[
  ['historical','Historical availability'],['career','Career authorizations'],
  ['both','Historical + career'],['all','All eligible items available']
 ],fields);
 const economy=makeSelect('ECONOMY',[
  ['standard','Normal funds and purchases'],['unlimited','Unlimited operating funds']
 ],fields);
 const inventory=makeSelect('STARTING ARMORY',[
  ['issued','Issued squad equipment'],['all','Full basic weapon-class stock']
 ],fields);
 const tactical=el('input');tactical.type='checkbox';tactical.setAttribute('aria-label','Start with legacy tactical team');
 const tacticalLabel=el('label');tacticalLabel.className='campaign-creator-field campaign-creator-tactical-option';tacticalLabel.append(tactical,el('span','Start with legacy tactical team (four officers, existing equipment rules)'));
 settings.append(fields,tacticalLabel);form.append(settings);
 // Review the effective rule bundle, not the name of its original preset.
 const review=el('section');review.className='campaign-creator-review';
 review.setAttribute('aria-label','Campaign configuration review');
 const reviewTitle=el('h2','YOUR DEPARTMENT');review.append(reviewTitle);
 const reviewSummary=el('p');reviewSummary.className='campaign-creator-review-summary';
 review.append(reviewSummary);
 const reviewDetails=el('details');reviewDetails.className='campaign-creator-review-details';
 reviewDetails.append(el('summary','FULL RULE REVIEW'));
 const reviewRows=([
  ['STARTING UNIT','reference'],['SERVICE TIME','time'],
  ['CATALOG & ACCESS','access'],['WEAPON ACCESS','weaponAccess'],
  ['PROCUREMENT','procurement'],
  ['STARTING ARMORY','armory']
 ] as const).map(([label,key])=>{
  const line=el('div');line.className='campaign-creator-review-row';
  const heading=el('strong',label),value=el('span');
  line.append(heading,value);reviewDetails.append(line);return {key,value};
 });
 review.append(reviewDetails);form.append(review);
 const warning=el('p');warning.className='campaign-creator-error';
 warning.setAttribute('role','status');form.append(warning);
 const actions=el('div');actions.className='campaign-creator-actions';
 const cancel=el('button','CANCEL');cancel.type='button';cancel.addEventListener('click',options.onCancel);
 const create=el('button','CREATE DISPATCH');create.type='submit';
 create.className='campaign-primary';actions.append(cancel,create);form.append(actions);
 if(options.hasDispatch){
  const saved=el('div');saved.className='campaign-creator-restore';
  saved.append(el('p','Creating a new Dispatch campaign replaces only the Dispatch save after confirmation.'));
  const exportButton=el('button','EXPORT EXISTING DISPATCH SAVE');
  exportButton.type='button';exportButton.addEventListener('click',options.onExport);
  saved.append(exportButton);form.insertBefore(saved,actions);
 }
 const selects=[appearance,time,scope,unlock,economy,inventory];
 const readRules=():DispatchCampaignDraft=>({
  preset:chosenPreset(),referenceId:appearance.value as DispatchCampaignDraft['referenceId'],
  timeMode:time.value as DispatchCampaignDraft['timeMode'],
  equipmentScope:scope.value as DispatchCampaignDraft['equipmentScope'],
  unlockMode:unlock.value as DispatchCampaignDraft['unlockMode'],
  economy:economy.value as DispatchCampaignDraft['economy'],
  startingInventory:inventory.value as DispatchCampaignDraft['startingInventory']
 });
 const read=():DispatchCampaignDraft=>{const rules=readRules();return rules.preset==='career'&&!dispatchSetupCustomized(rules)&&!tactical.checked?{...rules,patrolCareer:true}:rules;};
 const refresh=()=>{
  const rules=readRules();const patrolCompatible=rules.preset==='career'&&!dispatchSetupCustomized(rules);tacticalLabel.hidden=!patrolCompatible;tactical.disabled=!patrolCompatible;
  const draft=read(),projection=dispatchCreationReview(draft);
  otherSummary.textContent=draft.preset==='career'?'OTHER CAMPAIGN EXPERIENCES':
   'OTHER CAMPAIGN EXPERIENCES · '+DISPATCH_PRESET_LABELS[draft.preset];
  // The domain validator remains the creation gate; this projection only
  // explains the selections and never modifies the campaign or user choices.
  let valid=projection.valid;
  try{createDispatchSetup(draft);}catch{valid=false;}
  create.disabled=!valid||submitting;warning.textContent=valid?'':projection.problem;
  reviewTitle.textContent=projection.title.toUpperCase();
  reviewSummary.textContent=projection.note;
  for(const row of reviewRows)row.value.textContent=projection[row.key];
 };
 const presetChanged=()=>{
  tactical.checked=false;
  const draft=dispatchPresetDraft(chosenPreset());
  const vals=[draft.referenceId,draft.timeMode,draft.equipmentScope,
   draft.unlockMode,draft.economy,draft.startingInventory];
  selects.forEach((select,i)=>{select.value=vals[i];});
  refresh();
 };
 for(const input of presetInputs.values())
  input.addEventListener('change',presetChanged);
 for(const select of selects)select.addEventListener('change',refresh);
 tactical.addEventListener('change',refresh);
 let submitting=false;
 form.addEventListener('submit',event=>{
  event.preventDefault();if(submitting)return;
  refresh();if(create.disabled)return;
  submitting=true;create.disabled=true;
  void options.onCreate(read()).then(ok=>{
   if(ok===false)warning.textContent='Dispatch campaign could not be saved. Existing saves are unchanged.';
  }).catch(()=>{warning.textContent='Could not create campaign. Existing saves are unchanged.';})
   .finally(()=>{submitting=false;refresh();});
 });
 focusCampaignDetail(otherPresets,'CAMPAIGN EXPERIENCES');
 focusCampaignDetail(settings,'CAMPAIGN SETTINGS');
 focusCampaignDetail(reviewDetails,'RULE REVIEW');
 main.append(form);root.append(main);presetChanged();
}
