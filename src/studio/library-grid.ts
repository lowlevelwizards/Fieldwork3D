import {scheduleStudioThumbnails} from './thumbnail-scheduler.ts';
import type {RosterMember} from '../breach-roster.ts';
export type LibraryCard={id:string;title:string;subtitle:string;search?:string;preview:()=>RosterMember|null};
type Thumb=(member:RosterMember,valid:()=>boolean)=>Promise<string|null>;
export function libraryButton(doc:Document,label:string,run:()=>void,aria?:string){const b=doc.createElement('button');b.type='button';b.textContent=label;if(aria)b.setAttribute('aria-label',aria);b.addEventListener('click',run);return b;}
export function libraryFavorites(host:HTMLElement,key:string){
 let ids=new Set<string>();try{const raw=JSON.parse(host.ownerDocument.defaultView?.localStorage.getItem(key)??'[]');if(Array.isArray(raw))ids=new Set(raw.filter(x=>typeof x==='string'));}catch{/* storage unavailable */}
 return {has:(id:string)=>ids.has(id),toggle(id:string){if(ids.has(id))ids.delete(id);else ids.add(id);try{host.ownerDocument.defaultView?.localStorage.setItem(key,JSON.stringify([...ids]));}catch{/* session only */}}};
}
export function mountLibraryGrid(host:HTMLElement,rows:readonly LibraryCard[],opts:{open:(id:string)=>void;thumbnail?:Thumb;current:()=>boolean;favorites:ReturnType<typeof libraryFavorites>;onFavorite?:()=>void;empty?:string}){
 const doc=host.ownerDocument,grid=doc.createElement('div');grid.className='fw-library-grid';const jobs=new Map<HTMLElement,{frame:HTMLElement;target:LibraryCard}>();
 for(const row of rows){const cell=doc.createElement('div');cell.className='fw-library-cell';const card=libraryButton(doc,'',()=>{if(opts.current())opts.open(row.id);});card.className='fw-library-card';card.dataset.libraryId=row.id;const frame=doc.createElement('span');frame.className='fw-library-image';frame.dataset.thumbnail='pending';frame.textContent=opts.thumbnail?'…':'No preview';const name=doc.createElement('strong');name.textContent=row.title;const sub=doc.createElement('small');sub.textContent=row.subtitle;card.append(frame,name,sub);const star=libraryButton(doc,opts.favorites.has(row.id)?'★':'☆',()=>{if(!opts.current())return;opts.favorites.toggle(row.id);star.textContent=opts.favorites.has(row.id)?'★':'☆';star.setAttribute('aria-pressed',String(opts.favorites.has(row.id)));opts.onFavorite?.();},'Favorite '+row.title);star.className='fw-library-star';star.setAttribute('aria-pressed',String(opts.favorites.has(row.id)));cell.append(card,star);grid.append(cell);if(opts.thumbnail)jobs.set(cell,{frame,target:row});}
 if(!rows.length){const p=doc.createElement('p');p.textContent=opts.empty??'No matching items.';grid.append(p);}
 host.append(grid);let retired=false;const valid=()=>!retired&&opts.current()&&grid.isConnected;
 const scroll=host.closest<HTMLElement>('.fw-studio-drawer-body')??grid;
 const stop=scheduleStudioThumbnails(scroll,jobs,row=>{if(!valid())return null;const m=row.preview();return m?opts.thumbnail?.(m,valid)??null:null;});
 return ()=>{retired=true;stop();};
}
export function libraryBrowseControls(host:HTMLElement,opts:{query:string;searchOpen:boolean;filterOpen:boolean;search:(query:string)=>void;toggleSearch:()=>void;toggleFilters:()=>void}){
 const doc=host.ownerDocument,bar=doc.createElement('div');bar.className='fw-library-tools';
 const search=libraryButton(doc,'⌕',opts.toggleSearch,'Search library');search.setAttribute('aria-expanded',String(opts.searchOpen));const filters=libraryButton(doc,'☷',opts.toggleFilters,'Filter library');filters.setAttribute('aria-expanded',String(opts.filterOpen));bar.append(search,filters);host.append(bar);
 const input=doc.createElement('input');input.type='search';input.placeholder='Search library';input.setAttribute('aria-label','Search library');input.value=opts.query;input.hidden=!opts.searchOpen;input.addEventListener('input',()=>opts.search(input.value));host.append(input);return input;
}
export function libraryFilter(doc:Document,label:string,value:string,choices:readonly [string,string][],change:(value:string)=>void){const wrap=doc.createElement('label');wrap.textContent=label;const select=doc.createElement('select');select.setAttribute('aria-label',label);for(const [id,name] of choices){const o=doc.createElement('option');o.value=id;o.textContent=name;select.append(o);}select.value=value;select.addEventListener('change',()=>change(select.value));wrap.append(select);return wrap;}
