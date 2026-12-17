import {DAMAGE_RATING_CONTEXT,type WeaponRating,type WeaponRatings} from '../arsenal/weapon-ratings.ts';

/** One render path for Workbench, Sidearm and Campaign comparison. */
export function weaponPipMeter(label:string,pips:number,previous?:number){
 const meter=document.createElement('span');
 meter.className='weapon-rating-pips';
 Object.assign(meter.style,{display:'inline-flex',whiteSpace:'nowrap',letterSpacing:'.13em',lineHeight:'1.15'});
 meter.setAttribute('role','meter');
 meter.setAttribute('aria-label',label);
 meter.setAttribute('aria-valuemin','1');
 meter.setAttribute('aria-valuemax','5');
 meter.setAttribute('aria-valuenow',String(pips));
 meter.setAttribute('aria-valuetext',pips+' of 5'+
  (previous!==undefined&&pips!==previous?', previously '+previous+' of 5':''));
 const dots=document.createElement('span');
 dots.setAttribute('aria-hidden','true');
 dots.textContent='●'.repeat(pips)+'○'.repeat(5-pips);
 meter.append(dots);
 return meter;
}
export function weaponRatingRow(stat:WeaponRating,previous?:number){
 const row=document.createElement('div');
 row.className='arsenal-wb-stat';
 row.title=stat.hint;
 const name=document.createElement('strong');
 name.textContent=stat.label;
 const dots=weaponPipMeter(stat.label,stat.pips,previous);
 dots.style.display='flex';dots.style.marginTop='4px';
 row.append(name,dots);
 if(previous!==undefined&&previous!==stat.pips){
  const delta=stat.pips-previous,change=document.createElement('small');
  change.className='arsenal-wb-stat-change';change.dataset.direction=delta>0?'up':'down';
  change.setAttribute('aria-hidden','true');change.textContent=(delta>0?'+':'')+delta;
  row.append(change);
 }
 return row;
}
export const weaponRatingSummary=(v:WeaponRatings)=>
 v.role+' · '+v.tradeoff+' · '+v.ammo+' · '+v.capacity;
export const weaponRatingDetails=(v:WeaponRatings)=>
 'Damage: '+DAMAGE_RATING_CONTEXT+' · Shot Noise: '+v.shotNoise+' · Cover Penetration: '+v.penetration+
 (v.capacity.endsWith('shells')?' · Reload Speed is per shell':'');
