#!/usr/bin/env python3
import json,re,sys
from pathlib import Path
R=Path(__file__).resolve().parents[1]
U=json.loads((R/'data/broad_units.json').read_text(encoding='utf8'))
S=json.loads((R/'data/broad_sources.json').read_text(encoding='utf8'))
Q=json.loads((R/'data/broad_quality_review.json').read_text(encoding='utf8'))
T=re.compile(r"\b[\wÀ-ÿ]+(?:['’\-][\wÀ-ÿ]+)*\b",re.UNICODE)
tok=lambda s:[x.group(0) for x in T.finditer(s)]
ids=set();bad=[]
if len(U)!=3454 or len({x.get('audio_id',x['id']) for x in U})!=len(U):bad.append(('073','size or duplicate audio ID'))
if sum(x.get('quality_method')=='v073_review' for x in U)!=102:bad.append(('073','wrong version'))
for u in U:
 if u['id'] in ids:bad.append((u['id'],'duplicate_id'))
 ids.add(u['id']);sid=u['source_id']
 if sid not in S:bad.append((u['id'],'missing_source'));continue
 if u.get('quality_status') not in (None,'READY'):bad.append((u['id'],'not_ready'))
 if u['ocr_status']=='OCR_CANDIDATE':
  base=tok(S[sid]['text']);clip=tok(u['text']);pairs=u.get('spans',[])
  original=tok(u.get('v073_original_span') or u.get('v072_original_span') or u.get('v070_original_span',u.get('v065_original_text',u['text'])));
  if len(pairs)!=1 or [t.casefold() for t in base[pairs[0][0]:pairs[0][1]]]!=[t.casefold() for t in original]:bad.append((u['id'],'span_does_not_align'))
 if u['word_count']<=0:bad.append((u['id'],'empty'))
print('READY clips:',len(U),'sources:',len(S),'REVIEW fragments:',len(Q),'problems:',len(bad))
for x in bad[:15]:print('ERROR',x)
sys.exit(1 if bad else 0)
