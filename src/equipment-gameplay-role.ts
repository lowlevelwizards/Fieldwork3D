/** Gameplay descriptions for existing fictional simulation classes. No new weapon or inventory authority. */
import type {WeaponId} from './breach-combat.ts';
export const GAMEPLAY_WEAPON_ROLES:Readonly<Record<WeaponId,{label:string;strength:string;tradeoff:string}>>=Object.freeze({
 smg:{label:'Compact',strength:'Responsive handling',tradeoff:'Limited reach'},
 carbine:{label:'Versatile',strength:'Balanced handling and reach',tradeoff:'No specialist advantage'},
 rifle:{label:'Deliberate',strength:'Steady aimed engagements',tradeoff:'Slower alignment'},
 shotgun:{label:'Specialist',strength:'Distinct short-range rhythm',tradeoff:'Limited capacity and slow recovery'}
});
