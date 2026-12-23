'use strict';
// Content-first layout. Measurement and final placement share one tree.
const {randomUUID}=require('node:crypto');
const copy=structuredClone,emu=x=>Math.round(x*9525),sum=a=>a.reduce((x,y)=>x+y,0);
const colors={blue:'1152F6',ink:'0B1B39',body:'334765',muted:'506888',white:'FFFFFF',ice:'F3F7FD',pale:'EAF2FF',sky:'DFEBFF',line:'B4CAEA'};
const paint=c=>({type:1,color:{type:1,value:colors[c]},gradientStops:[],pictureEffects:[]});
const roles={label:[21,'blue',true],heading:[30,'ink',true],body:[23,'body',false],note:[19,'muted',false],focus:[43,'ink',true],number:[65,'blue',true],result:[26,'blue',true]};
const width=s=>sum([...s].map(c=>/[ilI.,' :|]/.test(c)?.32:/[MW@]/.test(c)?.9:/[\x00-\x7F]/.test(c)?.62:1));
const segmenter=new Intl.Segmenter('zh',{granularity:'word'});
function lines(s,w,sz){
 const out=[], max=(w-4)/sz;
 for(const part of s.split('\n')){
  const units=[];
  for(const {segment:t} of segmenter.segment(part)){
   if(units.length&&(/^[，。；！？、）】”%：,.!?]/.test(t)||/[“（【]$/.test(units.at(-1))||(/^[a-zA-Z0-9%_.+-]+$/.test(t)&&/^[a-zA-Z0-9%_.+-]+$/.test(units.at(-1)))))units[units.length-1]+=t;
   else units.push(t);
  }
  const rows=[[]];
  for(const t of units){
   const last=rows.at(-1);
   if(last.length&&width(last.join('')+t)>max)rows.push([]);
   rows.at(-1).push(t);
  }
  if(rows.length>1){
   const a=rows.at(-2),b=rows.at(-1);
   while(a.length>1&&width(b.join(''))<Math.min(max*.32,5)&&width(a.at(-1)+b.join(''))<=max)b.unshift(a.pop());
  }
  out.push(...rows.map(r=>r.join('').trim()));
 }
 return out;
}
const bbox=(x,y,w,h)=>({xEmu:emu(x),yEmu:emu(y),widthEmu:emu(w),heightEmu:emu(h)});
function compose(page,layouts,n,total=Infinity){
 const fail=m=>{throw Error('P'+n+' '+m)},check=(v,m)=>{if(!v)fail(m)};
 const proto=copy(layouts.position.proto),el=proto.elements;
 el.splice(page.title?3:2);
 if(page.header===false)el.splice(0,2);
 const headers=page.header===false?null:[0,1],slots=page.title?{title:el.length-1}:{};
 const shapes=[],edges=[],refs=new Map(),pictures=[],boxes=[],used=new Set();
 let serial=0;
 function add(e,r,name){
  e.bbox=bbox(...r);e.name=name||'item'+serial;e.id=String(300000+n*1000+serial++);
  shapes.push(e);return e;
 }
 function split(a,total){
  const free=total-sum(a.map(c=>c.fixed??c.min??0));
  check(free>=-0.1,'内容超出可用空间 '+Math.ceil(-free)+' px，请调宽、缩短文案或拆页');
  const weights=a.map(c=>c.fixed!=null?0:c.grow??1),unit=Math.max(0,free)/(sum(weights)||1);
  return a.map((c,i)=>(c.fixed??c.min??0)+unit*weights[i]);
 }
 const kind=b=>['text','row','col','table','picture','free'].filter(k=>b[k]!=null);
 function measure(b,w){
  check(b&&kind(b).length===1,'每个节点需提供一种内容 '+JSON.stringify(b).slice(0,80));
  check((b.w==null||b.w>0)&&(b.h==null||b.h>0),'宽高必须为正数');
  const k=kind(b)[0],pad=b.pad??(b.bg?22:0),gap=b.gap??16,W=w-2*pad;
  check(W>0&&pad>=0&&gap>=0&&(!b.bg||colors[b.bg])&&(b.grow==null||b.grow>=0),'宽度、颜色或间距无效');
  const a={b,w,k,pad,gap,W};
  let min=0;
  if(k==='text'){
   const r=roles[b.role||'body'];check(r&&typeof b.text==='string','检查文字和 role');
   a.size=b.size??r[0];a.bold=b.bold??r[2];a.color=b.color||r[1];
   check(colors[a.color]&&a.size>0,'字号或颜色无效');
   a.lines=lines(b.text,W,a.size);
   check(a.lines.every(s=>width(s)*a.size<=W+2),'单词或数字过宽，请调整列宽 '+b.text);
   min=Math.ceil(a.size*1.44*a.lines.length);
  }else if(k==='row'||k==='col'){
   const parts=b[k];check(Array.isArray(parts)&&parts.length,'空容器');
   const space=gap*(parts.length-1);
   const ws=k==='row'?split(parts.map(c=>({fixed:c.w,grow:c.grow})),W-space):parts.map(()=>W);
   a.children=parts.map((c,i)=>measure(c,ws[i]));
   min=k==='row'?Math.max(...a.children.map(c=>c.min)):sum(a.children.map(c=>c.min))+space;
  }else if(k==='table'){
   const rows=b.table,m=rows[0]?.length;
   check(m&&rows.length>=2&&rows.every(row=>row.length===m&&row.every(v=>typeof v==='string')),'表格行列或文本有误');
   const weights=b.widths||rows[0].map((_,j)=>Math.sqrt(Math.max(3,...rows.map(row=>width(row[j])))));
   check(weights.length===m&&weights.every(q=>q>0),'表格列宽权重错误');
   a.widths=weights.map(x=>x*W/sum(weights));a.size=b.size||22;
   a.cells=rows.map(row=>row.map((s,j)=>lines(s,a.widths[j]-27,a.size)));
   check(a.cells.every(row=>row.every((ls,j)=>ls.every(s=>width(s)*a.size<=a.widths[j]-22))),'表格文字过宽，请修改 widths 或调整表格');
   a.heights=a.cells.map(row=>Math.max(...row.map(arr=>arr.length))*a.size*1.45+15);
   min=sum(a.heights);
  }else if(k==='free'){
   check(Array.isArray(b.free)&&b.free.length,'free 需要一组带坐标的子项');
   a.children=b.free.map(c=>{
    check(c.x>=0&&c.y>=0&&c.w>0&&c.x+c.w<=W+0.1,'free 子项横向越界');
    return measure(c,c.w);
   });
   min=Math.max(...a.children.map(c=>c.b.y+c.min));
  }else min=1;
  a.min=min+2*pad;
  if(b.h!=null){check(b.h>=a.min-.1,'指定高度不足，至少需要 '+Math.ceil(a.min)+' px '+(b.text||b.id||k));a.min=b.h}
  return a;
 }
 function draw(a,x,y,h,dark=false){
  const {b,w,k,pad,gap,W}=a,H=h-2*pad,X=x+pad,Y=y+pad;
  check(h>=a.min-.1,'内容过高，请调整版面，至少需要 '+Math.ceil(a.min)+' px');
  const r=[x,y,w,h];
  if(b.bg){
   const p=copy(layouts.flow4.proto.elements[7]);
   delete p.textStyle;p.paragraphs=[];p.shape.fill=paint(b.bg);
   p.shape.adjustmentList[0].formula='val '+Math.round(Math.min(.5,(b.radius??17)/Math.min(w,h))*100000);
   if(b.bg!=='white')p.shape.line=copy(layouts.position.proto.elements[2].shape.line);
   const card=add(p,r,b.id);
   if(b.id){check(!refs.has(b.id),'重复节点 '+b.id);refs.set(b.id,{r,id:card.id})}
   dark=b.bg==='blue';
  }
  if(b.jump){
   check(Number.isInteger(b.jump)&&b.jump>0&&b.jump<=total,'跳转页无效');
  }
  const before=shapes.length;
  if(k==='row'||k==='col'){
   const row=k==='row',children=a.children,room=H-gap*(children.length-1);
   const hs=row?children.map(c=>c.b.h??H):split(children.map(c=>({min:c.min,fixed:c.b.h,grow:c.b.grow??(c.k==='picture'?1:0)})),room);
   let extra=row?0:Math.max(0,room-sum(hs));
   const pack=b.pack||'center';
   let offset=pack==='center'?extra/2:pack==='end'?extra:0;
   children.forEach((c,i)=>{
    const dy=row?(H-hs[i])/2:offset;
    draw(c,row?X+offset:X,Y+dy,hs[i],dark);
    offset+=(row?c.w:hs[i])+gap+(pack==='between'?extra/Math.max(1,children.length-1):0);
   });
  }else if(k==='free'){
   for(const c of a.children)draw(c,X+c.b.x,Y+c.b.y,c.min,dark);
  }else{
   let rect=[X,Y,W,H];
   if(k==='text'){
    const e=copy(layouts.position.proto.elements[2]);
    const col=dark&&!b.color?'white':a.color;
    check(col!==(b.bg||(dark?'blue':'white')),'文字和底色相同');
    const style={fontSize:Math.round(a.size*75),bold:a.bold,alignment:({left:1,center:2,right:3})[b.align||'left'],fill:paint(col)};
    Object.assign(e.textStyle,style);
    e.paragraphs=a.lines.map(s=>{const p=copy(e.paragraphs[0]);p.runs[0].text=s;
     for(const t of [p.textStyle,p.runs[0].textStyle])Object.assign(t,style);return p});
    const th=a.size*1.44*a.lines.length;
    rect=[X,Y+(H-th)/2,W,th];add(e,rect,b.id||b.text.slice(0,26));
   }else if(k==='picture'){
    check(typeof b.picture==='string'&&/^[a-zA-Z0-9_-]+$/.test(b.picture)&&!used.has(b.picture),'图片标识必须唯一');used.add(b.picture);
    check(b.image||b.visual,'需要图片描述 visual');check(Math.min(W,H)>24,'图框过小');
    const pic=add(copy(layouts.photo.proto.elements.find(e=>e.imageReference)),rect,b.picture);
    pictures.push({key:b.picture,frame:pic.bbox,visual:b.visual,image:b.image});
   }else if(k==='table'){
    const e=copy(layouts.comparison.proto.elements.find(e=>e.table)),t=e.table;
    t.columnWidths=a.widths.map(emu);
    t.rows=a.cells.map((row,i)=>{
     const r=copy(t.rows[i?1+(i-1)%2:0]);r.id=randomUUID();r.heightEmu=emu(a.heights[i]+(H-sum(a.heights))/a.cells.length);
     r.cells=row.map((ls,j)=>{
      const c=copy(r.cells[Math.min(j,2)]);c.id=randomUUID();c.text=ls.join('\n');
      for(const entry of [c,...c.elements]){
       if(entry.textStyle)entry.textStyle.fontSize=a.size*75;
       entry.paragraphs=ls.map(s=>{const p=copy(entry.paragraphs[0]);p.runs[0].text=s;
        for(const t of [p.textStyle,p.runs[0].textStyle])if(t)t.fontSize=a.size*75;return p});
      }return c;
     });return r
    });add(e,rect,'table');
   }
   for(const [ox,oy,ow,oh] of boxes)check(X+W<=ox+.5||ox+ow<=X+.5||rect[1]+rect[3]<=oy+.5||oy+oh<=rect[1]+.5,'内容重叠 '+(b.text||k));
   boxes.push(rect);
  }
  if(b.jump)for(const e of shapes.slice(before-(b.bg?1:0)))e.hyperlink={uri:'slide'+b.jump+'.xml',action:'ppaction://hlinksldjump',isExternal:false};
 }
 const top=page.title?170:headers?90:0;
 const [x,y,w,h]=page.frame||[66,top,1148,668-top];
 check(x>=0&&y>=top&&x+w<=1280&&y+h<=720,'正文框越界或压住页眉');
 draw(measure(page.body,w),x,y,h);
 for(const pair of page.links||[]){
  const p=refs.get(pair[0]),q=refs.get(pair[1]);
  check(p&&q,'连接端点必须指向有背景和 id 的节点');
  const [x1,y1,w1,h1]=p.r,[x2,y2,w2,h2]=q.r;
  const right=x1+w1<x2;
  check(right||y1+h1<y2,'箭头按从左到右或从上到下连接，请留间隙');
  const ax=right?x1+w1:x1+w1/2,ay=right?y1+h1/2:y1+h1,bx=right?x2:x2+w2/2,by=right?y2+h2/2:y2;
  const bend=Math.abs(right?by-ay:bx-ax)>.1;
  const e=copy(layouts.flow4.proto.elements[0]);
  e.shape.geometry=bend?99:96;e.shape.line.widthEmu=emu(2.4);
  Object.assign(e.connector,{fromElementId:p.id,toElementId:q.id,fromIdx:right?3:2,toIdx:right?1:0});
  add(e,[Math.min(ax,bx),Math.min(ay,by),Math.abs(bx-ax),Math.abs(by-ay)],pair.join(' to '));
  e.bbox.horizontalFlip=bx<ax;e.bbox.verticalFlip=by<ay;
  edges.push(shapes.pop());
 }
 el.push(...edges,...shapes);
 return {proto,mode:'normal',headers,slots,imageSlot:pictures.length>0,pictures,boxes};
}
module.exports={compose};
