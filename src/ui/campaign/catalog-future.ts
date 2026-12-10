/** Shared read-only future authorizations. No thumbnails, issue actions or
 * hidden interactive cards. Create rows only when the disclosure opens. */
export function futureAuthorizationList(doc:Document,rows:readonly {name:string;reason:string}[]):HTMLDetailsElement|null{
 if(!rows.length)return null;
 const root=doc.createElement('details');root.className='fw-catalog-future';
 const summary=doc.createElement('summary');summary.textContent='Future authorizations · '+rows.length;
 root.append(summary);let rendered=false;
 root.addEventListener('toggle',()=>{if(!root.open||rendered)return;rendered=true;
  const list=doc.createElement('ul');
  for(const row of rows){const li=doc.createElement('li'),name=doc.createElement('strong'),note=doc.createElement('small');name.textContent=row.name;note.textContent=row.reason;li.append(name,note);list.append(li);}
  root.append(list);
 });return root;
}
