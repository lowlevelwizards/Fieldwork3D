/** CORE A2: conservative static census. Candidate reports never authorize deletion. */
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

const code=/\.(?:[cm]?[jt]s|tsx|jsx)$/;
const scan=/\.(?:[cm]?[jt]s|tsx|jsx|html|css)$/;
const hash=s=>createHash('sha256').update(s).digest('hex');
const sorted=x=>[...x].sort();
const posix=x=>x.replaceAll('\\','/');
const unique=x=>sorted(new Set(x));
export function classify(path){
 if(path.startsWith('tests/'))return 'test';
 if(path.startsWith('scripts/')||path==='vite.config.ts')return 'tooling';
 if(/(?:lab|workbench|capture|smoke|study|preview|verdigris|river|world)\.html$/.test(path))return 'authoring-entry';
 if(path.endsWith('.html'))return 'entry';
 if(path.startsWith('src/'))return 'source';
 return 'other';
}
export function graphCycles(graph){
 let index=0;const stack=[],onStack=new Set(),indices=new Map(),low=new Map(),groups=[];
 function visit(v){
  indices.set(v,index);low.set(v,index++);stack.push(v);onStack.add(v);
  for(const w of graph.get(v)??[]){
   if(!indices.has(w)){visit(w);low.set(v,Math.min(low.get(v),low.get(w)));}
   else if(onStack.has(w))low.set(v,Math.min(low.get(v),indices.get(w)));
  }
  if(low.get(v)===indices.get(v)){
   const group=[];let w;do{w=stack.pop();onStack.delete(w);group.push(w);}while(w!==v);
   if(group.length>1||(graph.get(v)??[]).includes(v))groups.push(sorted(group));
  }
 }
 for(const v of sorted(graph.keys()))if(!indices.has(v))visit(v);
 return groups.sort((a,b)=>a[0].localeCompare(b[0]));
}
function closure(graph,roots){
 const seen=new Set(),todo=[...roots];while(todo.length){const v=todo.pop();if(seen.has(v))continue;seen.add(v);todo.push(...(graph.get(v)??[]));}return seen;
}
function resolveLocal(path,spec,files){
 const clean=spec.split(/[?#]/)[0];if(!clean.startsWith('.')&&!clean.startsWith('/src/'))return null;
 // Resolve against a virtual root, independent of process.cwd().
 const target=posix(resolve('/',clean.startsWith('/')?clean:join(dirname(path),clean))).slice(1);
 const choices=[target,target+'.ts',target+'.tsx',target+'.js',target+'.mjs',target+'/index.ts',target.replace(/\.js$/,'.ts')];
 return choices.find(x=>files.has(x))??null;
}
function analyze(path,content){
 const links=[],exports=[],flags=[],opaque=[];
 const add=(specifier,names=[],kind='value')=>links.push({specifier,names,kind});
 if(path.endsWith('.html')){
  for(const m of content.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi))add(m[1].startsWith('/')?m[1]:'./'+m[1].replace(/^\.\//,''),['*']);
  for(const m of content.matchAll(/<link\b[^>]*>/gi)){
   if(!/\brel\s*=\s*["']stylesheet["']/i.test(m[0]))continue;
   const href=m[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
   if(href&&!/^(?:https?:|\/\/|data:)/i.test(href))add(href.startsWith('/')?href:'./'+href.replace(/^\.\//,''),['*']);
  }
  return {links,exports,flags,opaque};
 }
 if(path.endsWith('.css')){
  for(const m of content.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/g))add(m[1],['*']);
  return {links,exports,flags,opaque};
 }
 if(!code.test(path))return {links,exports,flags,opaque};
 const sf=ts.createSourceFile(path,content,ts.ScriptTarget.Latest,true);
 const line=n=>sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
 const literal=n=>n&&ts.isStringLiteralLike(n)?n.text:null;
 function visit(n){
  if(ts.isImportTypeNode(n)&&ts.isLiteralTypeNode(n.argument)&&literal(n.argument.literal)!==null){
   add(n.argument.literal.text,['*'],'type');
  }else if(ts.isImportDeclaration(n)&&literal(n.moduleSpecifier)!==null){
   const c=n.importClause,names=[];
   if(c?.name)names.push('default');
   if(c?.namedBindings){if(ts.isNamespaceImport(c.namedBindings))names.push('*');else for(const e of c.namedBindings.elements)names.push((e.propertyName??e.name).text);}
   const allNamedType=!!c&&!c.name&&c.namedBindings&&ts.isNamedImports(c.namedBindings)&&c.namedBindings.elements.length>0&&c.namedBindings.elements.every(e=>e.isTypeOnly);
   add(n.moduleSpecifier.text,names,c?.isTypeOnly||allNamedType?'type':'value');
  }else if(ts.isExportDeclaration(n)){
   const names=n.exportClause&&ts.isNamedExports(n.exportClause)?n.exportClause.elements.map(e=>e.name.text):['*'];
   exports.push(...names);
   if(literal(n.moduleSpecifier)!==null)add(n.moduleSpecifier.text,n.exportClause&&ts.isNamedExports(n.exportClause)?n.exportClause.elements.map(e=>(e.propertyName??e.name).text):['*'],n.isTypeOnly?'type':'value');
  }else if(ts.isNewExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==='URL'&&n.arguments?.length===2&&n.arguments[1].getText(sf)==='import.meta.url'){
   const spec=literal(n.arguments[0]);if(spec!==null){if(scan.test(spec))add(spec,['*'],'asset');}else opaque.push({line:line(n),kind:'computed URL'});
  }else if(ts.isCallExpression(n)){
   const e=n.expression,a=n.arguments[0];
   if(e.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(e)&&e.text==='require')){
    if(literal(a)!==null)add(a.text,['*']);else opaque.push({line:line(n),kind:'computed import/require'});
   }
   if(ts.isPropertyAccessExpression(e)&&e.expression.getText(sf)==='import.meta'&&['glob','globEager'].includes(e.name.text))opaque.push({line:line(n),kind:'import.meta glob'});
   if(ts.isPropertyAccessExpression(e)&&e.expression.getText(sf)==='params'&&['get','has'].includes(e.name.text)&&literal(a)!==null)flags.push({line:line(n),name:a.text});
  }
  if(n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){
   if(n.modifiers.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword))exports.push('default');
   else if(n.name&&ts.isIdentifier(n.name))exports.push(n.name.text);
   else if(ts.isVariableStatement(n))for(const d of n.declarationList.declarations)if(ts.isIdentifier(d.name))exports.push(d.name.text);
  }
  ts.forEachChild(n,visit);
 }
 visit(sf);
 return {links,exports:unique(exports),flags,opaque};
}
export function census(input){
 const files=new Map(Object.entries(input).sort(([a],[b])=>a.localeCompare(b))),graph=new Map(),runtime=new Map(),incoming=new Map(),used=new Map(),records=[],duplicates=new Map(),unresolved=[],flags=[],opaque=[];
 for(const [path,content] of files){
  const a=analyze(path,content),edges=[],valueEdges=[];
  for(const link of a.links){
   const target=resolveLocal(path,link.specifier,files);
   if(!target){if(link.kind!=='asset'&&(link.specifier.startsWith('.')||link.specifier.startsWith('/src/')))unresolved.push({path,...link});continue;}
   edges.push(target);if(link.kind!=='type')valueEdges.push(target);
   if(!incoming.has(target))incoming.set(target,new Set());incoming.get(target).add(path);
   if(!used.has(target))used.set(target,new Set());for(const name of link.names)used.get(target).add(name);
  }
  graph.set(path,unique(edges));runtime.set(path,unique(valueEdges));
  const bytes=Buffer.byteLength(content),lines=content.split('\n').length;
  records.push({path,kind:classify(path),bytes,lines,imports:unique(edges).length,exports:a.exports});
  if(path.startsWith('src/')&&code.test(path)){const digest=hash(content);if(!duplicates.has(digest))duplicates.set(digest,[]);duplicates.get(digest).push(path);}
  flags.push(...a.flags.map(x=>({path,...x})));opaque.push(...a.opaque.map(x=>({path,...x})));
 }
 const entryRoots=records.filter(r=>r.kind==='entry'||r.kind==='authoring-entry').map(r=>r.path);
 const production=closure(runtime,entryRoots.filter(p=>['index.html','breach.html'].includes(p)));
 const anyEntry=closure(graph,entryRoots);
 const tooling=closure(graph,records.filter(r=>r.kind==='test'||r.kind==='tooling').map(r=>r.path));
 const source=records.filter(r=>r.kind==='source').map(r=>({...r,importers:incoming.get(r.path)?.size??0,production:production.has(r.path),entryReachable:anyEntry.has(r.path),toolingReachable:tooling.has(r.path)}));
 return {schema:1,counts:{files:records.length,source:source.length,sourceBytes:source.reduce((n,r)=>n+r.bytes,0),entries:entryRoots.length},entryRoots,
  source,edges:Object.fromEntries(graph),runtimeEdges:Object.fromEntries(runtime),cycles:graphCycles(new Map(source.map(r=>[r.path,(graph.get(r.path)??[]).filter(p=>p.startsWith('src/'))]))),
  runtimeCycles:graphCycles(new Map(source.map(r=>[r.path,(runtime.get(r.path)??[]).filter(p=>p.startsWith('src/'))]))),
  exactDuplicates:[...duplicates.values()].filter(g=>g.length>1),unreachableCandidates:source.filter(r=>!r.entryReachable&&!r.toolingReachable).map(r=>r.path),
  unusedExportCandidates:source.flatMap(r=>{const names=used.get(r.path);return names?.has('*')?[]:r.exports.filter(n=>n!=='*'&&!names?.has(n)).map(name=>({path:r.path,name}));}),
  unresolved,opaque,flags,limitations:['Static literal imports only; computed imports, workers, HTML inline scripts, CSS url assets, aliases and external consumers require manual review.','Type-only edges are excluded from production reachability but included in general reachability. Named export candidates may be consumed internally, by re-exports, reflection or non-code paths. Never delete automatically.']};
}
function tracked(root){
 return execFileSync('git',['ls-files','-z'],{cwd:root,maxBuffer:16*1024*1024}).toString().split('\0').filter(p=>scan.test(p));
}
export function run(root,out){
 const paths=tracked(root),input=Object.fromEntries(paths.map(p=>[p,readFileSync(join(root,p),'utf8')]));
 const result=census(input);result.commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root}).toString().trim();
 result.dirty=!!execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root}).toString().trim();
 mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({commit:result.commit,dirty:result.dirty,...result.counts,cycles:result.cycles.length,runtimeCycles:result.runtimeCycles.length,duplicates:result.exactDuplicates.length,unreachableCandidates:result.unreachableCandidates.length,unusedExportCandidates:result.unusedExportCandidates.length,unresolved:result.unresolved.length,opaque:result.opaque.length}));
 console.log('CORE review candidates '+JSON.stringify({unreachable:result.unreachableCandidates,runtimeCycles:result.runtimeCycles,unresolved:result.unresolved,opaqueSource:result.opaque.filter(x=>x.path.startsWith('src/')),opaqueCount:result.opaque.length,highestFanIn:[...result.source].sort((a,b)=>b.importers-a.importers).slice(0,15).map(r=>[r.path,r.importers])}));
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)run(process.cwd(),resolve(process.argv[2]??'artifacts/core-a/architecture.json'));
