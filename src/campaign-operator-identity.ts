/** Persistent personal identity is independent of equipment, tactical slot and skills. */
import {SKIN_TONE_IDS,HAIR_STYLE_IDS,HAIR_TONE_IDS} from './operator-identity-palette.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';

const firstNames=['Alex','Morgan','Jordan','Sam','Cameron','Taylor','Casey','Jamie','Adrian','Robin','Drew','Riley','Charlie','Avery','Jesse','Reese','Devon','Blake','Dylan','Quinn','Emery','Elliot','Noah','Mika','Amir','Mateo','Leah','Nina','Sofia','Luis','Hugo','Owen','Iris','Maya','Elena','Leon','Nadia','Tariq','Yusuf','Niko','Rafael','Jules','Rosa','Theo','Lina','Evan','Zara','Imani','Finn','Sasha','Tessa','Ari','Kai','Amina','Jonah','Mila','Eva','Miles','Anya','Rory','Nora','Aidan','Marin'];
const lastNames=['Hayes','Reed','Bennett','Flores','Walker','Chen','Brooks','Reyes','Patel','Miller','Nguyen','Cole','Rivera','Sato','Price','Harris','Davis','Okafor','Ward','Park','Ellis','Santos','Keller','Novak','Singh','Morris','Ross','Ortiz','Kim','Baker','Diaz','Gray','Wells','Shaw','Bell','Cook','Foster','Wright','Stone','Hill','Morales','Silva','Costa','Ramos','Vega','Mendoza','Torres','Castillo','Serrano','Ruiz','Ibrahim','Hassan','Khan','Ali','Rahman','Nasser','Haddad','Saleh','Yilmaz','Demir','Kowalski','Nowak','Varga','Horvat','Petrov','Volkov','Ivanov','Popov','Duarte','Pereira','Tan','Lim','Lee','Choi','Wong','Lin','Ho','Tran','Phan','Pham','Ito','Mori','Aoki','Kato','Nakamura','Adebayo','Mensah','Diallo','Kamara','Ndlovu','Dlamini','Carter','Hughes','Grant','Bishop','Fox','Rogers','Fischer','Weber','Schmidt','Martin','Bernard','Dubois','Roux','Laurent','Larsen','Berg','Lund','Jensen','Hansen','Marin','Romano','Ricci','Russo','Moretti','Walsh','Byrne','Kelly','Murphy','Olsen','Bergman','Meier','Klein','Reinhardt','Svensson','Scott','Marshall','Palmer','Holt','Lane','Solis','Soto','Cruz','Aguilar','Acosta','Mendez','Vidal','Yoon','Chung','Gupta','Sharma','Rao','Das','Ghosh','Bose','Chandra'];
const mix=(n:number)=>{n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return (n^(n>>>16))>>>0;};
export function serviceIdentity(seed:number,index:number,used:readonly string[]=[]):{serviceName:string;callsign:string}{
 const base=mix(seed^Math.imul(index+1,0x9e3779b9));
 const occupied=new Set(used.map(s=>s.toLowerCase()));
 for(let offset=0;offset<lastNames.length;offset++){
  const surname=lastNames[(base+offset)%lastNames.length]!;
  if(!occupied.has(surname.toLowerCase()))return {serviceName:firstNames[mix(base^0x864ce3)%firstNames.length]+' '+surname,callsign:surname};
 }
 const surname=lastNames[base%lastNames.length]!;
 return {serviceName:firstNames[mix(base^0x864ce3)%firstNames.length]+' '+surname,callsign:surname+' '+(index+1)};
}
export function persistentIdentityLook(seed:number,wardrobe:WardrobeOptions):WardrobeOptions{
 return {...wardrobe,
  skinTone:SKIN_TONE_IDS[mix(seed^0x38187)%SKIN_TONE_IDS.length],
  hairStyle:HAIR_STYLE_IDS[mix(seed^0xe17b6)%HAIR_STYLE_IDS.length],
  hairTone:HAIR_TONE_IDS[mix(seed^0x5a14d)%HAIR_TONE_IDS.length]};
}
