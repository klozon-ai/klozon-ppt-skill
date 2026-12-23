#!/usr/bin/env node
// Produces and checks image jobs for Codex's built-in image generation tool.
// No network calls, dependencies, credentials or old-picture fallback.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const json=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const {layouts}=json(path.join(root,'assets','layouts.json'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const refs=new Set();
for(const dir of ['assets','references']){
 const folder=path.join(root,dir);
 for(const f of fs.readdirSync(folder))if(/\.(png|jpe?g|webp)$/i.test(f))refs.add(hash(fs.readFileSync(path.join(folder,f))));
}
const roles={
 cover:'用一个可辨识的行业主体代表整份演示，完整展示主体，避免抽象装饰。',
 agenda:'按各章共同主题表现一处纵向场景或精密部件，适合狭长画幅，避免画成菜单。',
 photo:'把本页关键动作和对象放在同一个具体工作场景中。',
 listRight:'从本页的具体任务提取设备或对象，用近景表现其工作原理。',
 listLeft:'选取与本页结论直接相关的对象或操作细节，换一个构图。',
 close:'表现计划落实后的成果状态，以不同视角呼应封面，禁止使用封面原图。'
};
const style='高端企业网站产品静物，蓝色透明玻璃、拉丝银金属、冰白背景、钴蓝边缘反射，柔和的棚拍光，材质真实，克制干净。只生成单幅独立配图，不含任何文字、数字、标志、水印、卡片、图表、边框或幻灯片。';
const text=v=>String(v??'').replace(/\s+/g,' ').trim();
function plan(file){
 const input=path.resolve(file),dir=path.dirname(input),d=json(input);
 if(!Array.isArray(d.slides)||!d.slides.length)throw Error('slides must be a nonempty array');
 const cover=d.slides.find(s=>s.layout==='cover');
 const topic=text(d.topic||[cover?.headline,cover?.headlineBlue,cover?.subtitle].filter(Boolean).join(' ')||d.slides.find(s=>s.title)?.title||d.section);
 const chapters=(d.chapters||[]).map(c=>text(c.title)).join('、');
 const jobs=[];
 d.slides.forEach((s,i)=>{
  const flex=s.layout==='compose'||(!s.layout&&s.body);
  const spec=flex?require('./compose.cjs').compose(s,layouts,i+1,d.slides.length):layouts[s.layout];
  if(!flex&&!Object.hasOwn(layouts,s.layout))throw Error('Unknown layout: '+s.layout);
  if(!spec.imageSlot)return;
  for(const pic of (flex?spec.pictures:[{frame:spec.proto.elements.find(x=>x.imageReference).bbox,visual:s.visual,image:s.image}])){
  const {frame}=pic;
  const slot=flex?(i+1)+'.'+pic.key:i+1;
  const width=Math.round(frame.widthEmu/9525),height=Math.round(frame.heightEmu/9525);
  const side=flex?(frame.xEmu/9525+width/2<550?'左':frame.xEmu/9525+width/2>730?'右':'中'):frame.xEmu===0?'左':'右';
  const ratio=flex?width+':'+height:s.layout==='agenda'?'9:16':width>600?'6:7':'3:4';
  const context=flex?[s.title,...spec.proto.elements.filter(e=>e.type===5).flatMap(e=>e.paragraphs.map(p=>p.runs[0]?.text))].filter(Boolean).join('，').slice(0,280):s.layout==='agenda'?chapters:Object.entries(s).filter(([k,v])=>/^(title|headline|subtitle|heading|body|label|takeaway)/.test(k)&&typeof v==='string').map(([,v])=>text(v)).join('，').slice(0,260);
  if(!topic&&!context&&!s.visual&&!s.image)throw Error('第 '+(i+1)+' 页缺少主题，请补充 topic 或 visual');
  const prompt=['画面主题：'+(topic||context),'本页内容：'+(context||topic),flex?'根据该画面表达本页内容。':roles[s.layout],pic.visual?'具体画面：'+text(pic.visual):'根据本页主题自行确定具体主体与动作，避免常见的通用装饰。',(flex?(width>height?'横版 ':width===height?'方形 ':'竖版 '):'竖版 ')+ratio+'，用于页面'+side+'侧独立图框，主体居中，四边保留约 12% 安全区，无需预留标题区。',style].join('\n');
  const key=hash(JSON.stringify([prompt,i,s.layout,width,height])).slice(0,14);
  const stem=path.join(dir,'generated',String(i+1).padStart(2,'0')+'-'+(flex?'compose-'+pic.key:s.layout)+'-'+key);
  const custom=pic.image?path.resolve(dir,pic.image):null;
  const dest=custom||(['.png','.jpg','.jpeg'].map(ext=>stem+ext).find(f=>fs.existsSync(f))||stem+'.png');
  jobs.push({page:slot,layout:flex?'compose':s.layout,mode:custom?'provided':'generate',width,height,side,ratio,prompt,dest,stem});
  }
 });
 return jobs;
}
function inspectFile(f){
 if(!fs.existsSync(f))throw Error('缺图 '+f);
 const real=fs.realpathSync(f);
 if(!/\.(png|jpe?g)$/i.test(real))throw Error('仅支持 PNG/JPEG：'+f);
 const bytes=fs.readFileSync(real),digest=hash(bytes);
 if(refs.has(digest))throw Error('技能参考图不可用于成稿，即使改名也不允许：'+f);
 const ext=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))?'.png':bytes[0]===255&&bytes[1]===216?'.jpg':null;
 if(!ext)throw Error('图片文件无效：'+f);
 return {digest,ext};
}
function resolveAll(input){
 const jobs=plan(input),found=new Map(),seen=new Set(),errors=[];
 for(const j of jobs){
  try{
   const {digest,ext}=inspectFile(j.dest);
   if(j.mode==='generate'&&seen.has(digest))throw Error('与其他页面配图相同，请重新生成独立画面');
   seen.add(digest);
   found.set(j.page,{file:j.dest,ext});
  }catch(e){errors.push('P'+j.page+' '+e.message)}
 }
 if(errors.length)throw Error(errors.join('\n')+'\n请先执行 images.cjs plan，使用内置图像生成工具完成所缺配图，再运行 build.cjs。');
 return found;
}
function main(){
 const [cmd,input,page,src]=process.argv.slice(2);
 if(!input||!['plan','bind','check'].includes(cmd))throw Error('Usage: node images.cjs plan|check brief.json  OR  node images.cjs bind brief.json PAGE generated.png');
 if(cmd==='plan'){
  console.log(JSON.stringify(plan(input).map(({stem,...j})=>({...j,exists:fs.existsSync(j.dest)})),null,2));return
 }
 if(cmd==='check'){console.log('Ready: '+resolveAll(input).size+' image slots');return}
 const jobs=plan(input),job=jobs.find(j=>String(j.page)===page);
 if(!job||job.mode!=='generate'||!src)throw Error('该页没有待生成的图片槽，或缺少源文件路径');
 const {digest,ext}=inspectFile(src);
 for(const j of jobs)if(fs.existsSync(j.dest)){
  if(j===job)throw Error('本页文件已存在，请先核对现有配图或更新 visual');
  if(inspectFile(j.dest).digest===digest)throw Error('同一张图已用于第 '+j.page+' 页，请换图');
 }
 const dest=job.stem+ext;
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 fs.copyFileSync(src,dest,fs.constants.COPYFILE_EXCL);
 console.log(dest);
}
module.exports={plan,resolveAll};
if(require.main===module)try{main()}catch(e){console.error(e.message);process.exitCode=1}
