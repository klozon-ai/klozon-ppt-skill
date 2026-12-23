#!/usr/bin/env node
// Render a private, local draft from validated layout prototypes. No network or external writes.
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {Presentation,PresentationFile}=require('@oai/artifact-tool'),zip=require('jszip');
const assets=path.resolve(__dirname,'../assets');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const {base,layouts}=read(path.join(assets,'layouts.json'));
const pad=i=>String(i).padStart(2,'0'), uid=()=>'{'+randomUUID().toUpperCase()+'}';
function requireValue(ok,why){if(!ok)throw Error(why)}
function fill(el,v,key){
 requireValue(typeof v==='string','Expected text in '+key);
 const p=el.paragraphs[0];
 el.paragraphs=v.split(/\r?\n/).map(line=>{const r=structuredClone(p);r.runs[0].text=line;return r});
 if(el.bbox){
  el.name=key;
  const fsPx=el.textStyle.fontSize/75, w=el.bbox.widthEmu/9525, h=el.bbox.heightEmu/9525;
  let width=Math.max(...v.split('\n').map(s=>[...s].reduce((sum,ch)=>sum+(ch.charCodeAt(0)>255?1:ch===' '?0.31:0.59),0)))*fsPx;
  if(width>w+3||v.split('\n').length*fsPx*1.1>h+3)console.warn('Check fit: '+key+' '+v.replaceAll('\n',' / '));
 }
}
function build(input){
 const prepared=require('./images.cjs').resolveAll(input);
 const recipe=read(input), pages=recipe.slides,chap=recipe.chapters||[],d=structuredClone(base),images=new Map();
 requireValue(Array.isArray(pages)&&pages.length,'slides must not be empty');
 requireValue(Array.isArray(chap)&&chap.every((c,i)=>Number.isInteger(c.start)&&c.start>=1&&c.start<=pages.length&&(!i||c.start>chap[i-1].start)&&c.title),'Invalid chapter starts');
 d.id=randomUUID();d.slides=pages.map((page,i)=>{
 const n=i+1,layout=page.layout??(page.body?'compose':''),flexible=layout==='compose';
 requireValue(flexible||Object.hasOwn(layouts,layout),'Unknown layout '+layout);
 const {proto,mode,slots,headers,imageSlot}=flexible?require('./compose.cjs').compose(page,layouts,n,pages.length):layouts[layout],s=structuredClone(proto),e=s.elements;
 s.id=randomUUID();s.creationId=uid();s.index=i;
 for(const shape of e)shape.creationId=uid();
 const put=(id,text,name)=>fill(e[id],text,n+'.'+name);
 const count=pad(n)+'  /  '+pad(pages.length),k=chap.findLastIndex(c=>c.start<=n);
 const section=page.section??(k<0?(recipe.section||''):pad(k+1)+'    '+chap[k].title);
 if(headers){put(headers[0],mode==='side'?[section,pad(n)].filter(Boolean).join('     /     '):section,'section');if(mode==='normal')put(headers[1],count,'page')}
 if(mode==='agenda'){
  requireValue(chap.length>=1&&chap.length<=5,'agenda needs 1 to 5 chapters');
  put(0,page.title||'目录','title');put(1,count,'page');
  chap.forEach((c,j)=>[pad(j+1),c.title,c.summary||'','P.'+pad(c.start)].forEach((v,t)=>{
   const id=2+4*j+t;put(id,v,'nav'+j+'-'+t);
   e[id].bbox.yEmu=Math.round((186+j*93+(5-chap.length)*36)*9525);
   e[id].hyperlink={uri:'slide'+c.start+'.xml',action:'ppaction://hlinksldjump',isExternal:false};
  }));e.splice(2+4*chap.length,4*(5-chap.length));
 }
 for(const [key,id] of Object.entries(slots))put(id,page[key],key);
 const allowed=new Set(['layout','section','notes',...Object.keys(slots),...(mode==='agenda'?['title']:[]),...(flexible?['body','header','links','frame']:imageSlot?['image','visual']:[]),...(layout==='comparison'?['table']:[])]);
 for(const key in page)requireValue(allowed.has(key),'Unexpected property '+n+'.'+key);
 if(layout==='comparison'){
  const tbl=e.find(x=>x.table).table,rows=page.table;
  requireValue(Array.isArray(rows)&&rows.length===5&&rows.every(row=>Array.isArray(row)&&row.length===3),'comparison requires 5 × 3 cells including headings');
  tbl.rows.forEach((r,ri)=>{r.id=randomUUID();r.cells.forEach((c,ci)=>{let v=rows[ri][ci];fill(c,v,'table');c.text=v;for(const part of c.elements)fill(part,v,'cell')})});
 }
 for(const im of e.filter(item=>item.imageReference)){
  const {file:f,ext}=prepared.get(flexible?n+'.'+im.name:n);
  if(!images.has(f)){let id=randomUUID();images.set(f,id);d.images.push({id,contentType:ext==='.png'?'image/png':'image/jpeg',data:new Uint8Array(fs.readFileSync(f))})}
  im.imageReference.id=images.get(f);
  im.fill.srcRect={l:0,r:0,t:0,b:0};custom.push([im,f,require('sharp')]);
 }
 const nt=s.notesSlide.elements.find(x=>x.placeholderType==='body');fill(nt,page.notes||'','notes');
 return s});
 return d;
}
const custom=[];
async function main(){
 const [input,output]=process.argv.slice(2);
 if(input==='--layouts'){console.log('compose  body (nested row/col/free, text, picture, table), optional title, frame, links, header');for(const [k,v] of Object.entries(layouts))console.log(k,Object.keys(v.slots).join(' '),k==='comparison'?'table[5][3]':'');return}
 requireValue(input&&output&&/\.pptx$/i.test(output),'Usage: node build.cjs input.json draft.pptx');
 requireValue(!fs.existsSync(output),'Output exists. Pick a new draft filename.');
 const data=build(input);
 for(const [im,f,sharp] of custom){
  const {width,height}=await sharp(f).metadata(),ratio=(width/height)/(im.bbox.widthEmu/im.bbox.heightEmu),crop=im.fill.srcRect;
  if(ratio>1)crop.l=crop.r=Math.round((1-1/ratio)*50000);else crop.t=crop.b=Math.round((1-ratio)*50000);
 }
 const pres=Presentation.load(data),doc=await PresentationFile.exportPptx(pres);
 const pkg=await zip.loadAsync(doc.data);
 for(let i=0;i<data.slides.length;i++){
  const rel='ppt/slides/_rels/slide'+(i+1)+'.xml.rels';
  if(pkg.file(rel)){
   let v=await pkg.file(rel).async('string');
   pkg.file(rel,v.replace(/<Relationship\b[^>]*Target="slide\d+\.xml"[^>]*>/g,x=>x.replace('/relationships/hyperlink"','/relationships/slide"')));
  }
 }
 fs.writeFileSync(output,await pkg.generateAsync({type:'nodebuffer',compression:'DEFLATE'}),{flag:'wx'});
 console.log('Created '+data.slides.length+' slides in '+output);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
