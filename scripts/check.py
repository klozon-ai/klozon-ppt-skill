"""Read-only package checks for a Klozon-style presentation. Python 3.9+."""
import sys, re, posixpath, hashlib
from collections import Counter
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from urllib.parse import unquote


def review_spacing(tree,w,h):
    # Ignore backdrop shapes. Flag major vertical voids and repeated geometry for human review.
    boxes=[]
    for item in tree:
        tag=item.tag.split('}')[-1]
        if tag not in ('graphicFrame','pic','sp'):continue
        if tag=='sp' and not any((p.text or '').strip() for p in item.findall('.//{*}t')):continue
        tr=item.find('./{*}xfrm' if tag=='graphicFrame' else './{*}spPr/{*}xfrm')
        if tr is None:continue
        off,ext=tr.find('{*}off'),tr.find('{*}ext')
        if off is None or ext is None:continue
        x,y=float(off.get('x'))/w,float(off.get('y'))/h
        dx,dy=float(ext.get('cx'))/w,float(ext.get('cy'))/h
        if y+dy<.12:continue
        boxes.append((tag,x,y,dx,dy))
    stop=.15
    gap=0
    for _,x,y,dx,dy in sorted(boxes,key=lambda r:r[2]):
        gap=max(gap,y-stop)
        stop=max(stop,y+dy)
    signature=tuple(sorted((k,round(x*16),round(y*12),round(dx*16)) for k,x,y,dx,dy in boxes))
    return signature, max(gap,.94-stop)

def inspect(filename):
    cnt = Counter()
    errors, tips = [], []
    with ZipFile(filename) as z:
        entries = set(z.namelist())
        root=Path(__file__).resolve().parent.parent
        refs={hashlib.sha256(f.read_bytes()).digest() for folder in ('assets','references')
              for f in (root/folder).iterdir() if f.suffix.lower() in ('.png','.jpg','.jpeg','.webp')}
        for media in entries:
            if media.startswith('ppt/media/') and hashlib.sha256(z.read(media)).digest() in refs:
                errors.append('Embedded skill reference picture: '+media)
        if z.testzip(): errors.append("Bad archive checksum")
        main = ET.fromstring(z.read('ppt/presentation.xml'))
        size = main.find('{*}sldSz')
        w,h = (int(size.get(k)) for k in ('cx','cy'))
        if abs(w/h-16/9)>0.001: tips.append('Check canvas ratio')
        pages = sorted(n for n in entries if re.fullmatch(r'ppt/slides/slide\d+\.xml',n))
        if not pages or len(pages)!=len(main.findall('.//{*}sldId')): errors.append('Slide list mismatch')
        for file in entries:
            if not file.endswith('.rels'): continue
            for rel in ET.fromstring(z.read(file)):
                if rel.get('TargetMode')=='External': continue
                target=unquote(rel.get('Target','').split('#')[0])
                if not target: continue
                real=posixpath.normpath(posixpath.join(posixpath.dirname(posixpath.dirname(file)),target)).lstrip('/')
                if real not in entries: errors.append(file+' broken link '+real)
        signatures=[]
        for file in sorted(pages,key=lambda f:int(re.search(r'(\d+)\.xml',f).group(1))):
            root = ET.fromstring(z.read(file))
            cnt['slides']+=1
            for tag,key in [('sp','shapes'),('cxnSp','connectors'),('tbl','tables'),('pic','pictures'),('chart','charts')]:
                cnt[key]+=len(root.findall('.//{*}'+tag))
            if not root.findall('.//{*}t'): tips.append(file+' lacks editable text')
            ids=[e.get('id') for e in root.findall('.//{*}cNvPr')]
            if len(ids)!=len(set(ids)): errors.append(file+' duplicate shape id')
            for el in root.findall('.//{*}stCxn')+root.findall('.//{*}endCxn'):
                if el.get('id') not in ids: errors.append(file+' missing connector end')
            for a in root.findall('.//{*}hlinkClick'):
                if a.get('action')=='ppaction://hlinksldjump': cnt['slide links']+=1
            bg=root.find('.//{*}bg/{*}bgPr/{*}solidFill/{*}srgbClr')
            if bg is not None and bg.get('val','').upper()!='FFFFFF':tips.append(file+' nonwhite background')
            tree=root.find('.//{*}spTree')
            signature, gap=review_spacing(tree,w,h)
            if gap>.27:tips.append(file+' large empty band; check whether intentional')
            if len(signature)>2 and len(signatures)>=2 and signature==signatures[-1]==signatures[-2]:
                tips.append(file+' same geometry for 3 slides; check if comparison requires this')
            signatures.append(signature)
            for item in tree:
                tr=item.find('./{*}spPr/{*}xfrm')
                if tr is not None:
                    off,ext=tr.find('{*}off'),tr.find('{*}ext')
                    if off is not None and ext is not None:
                        x,y=int(off.get('x')),int(off.get('y'))
                        if min(x,y)<-9525 or x+int(ext.get('cx'))>w+9525 or y+int(ext.get('cy'))>h+9525:tips.append(file+' object outside slide')
                if item.find('.//{*}outerShdw') is not None: tips.append(file+' shadow')
                g=item.find('./{*}spPr/{*}prstGeom')
                if g is not None and g.get('prst')=='roundRect':
                    color=item.find('./{*}spPr/{*}solidFill/{*}srgbClr')
                    if color is not None and color.get('val','').upper()=='FFFFFF':
                        ln=item.find('./{*}spPr/{*}ln')
                        if ln is None or int(ln.get('w','0'))<=0 or ln.find('{*}noFill') is not None:tips.append(file+' unoutlined white card')
        cnt['notes']=sum(bool(re.fullmatch(r'ppt/notesSlides/notesSlide\d+\.xml',n)) for n in entries)
    print(dict(cnt))
    for t in sorted(set(tips)):print('Review:',t)
    for t in errors:print('Error:',t)
    return 1 if errors else 0

if __name__=='__main__':
    if len(sys.argv)!=2:sys.exit('Usage: python check.py deck.pptx')
    sys.exit(inspect(Path(sys.argv[1])))
