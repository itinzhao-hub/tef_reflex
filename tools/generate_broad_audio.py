#!/usr/bin/env python3
"""Google Cloud TTS for broad-exposure candidates, resumable and independent of legacy audio."""
import argparse,base64,getpass,hashlib,json,os,sys,time
from pathlib import Path
from urllib import request,parse,error
ROOT=Path(__file__).resolve().parents[1]
CFG=ROOT/'config'/'tts_config.json'
UNITS=ROOT/'data'/'broad_units.json'
OUTDIR=ROOT/'audio'/'broad'
MANIFEST=OUTDIR/'_tts_manifest.json'
def load(p,d=None):
 try:return json.loads(p.read_text(encoding='utf-8'))
 except FileNotFoundError:return d

def dump(p,o):
 p.parent.mkdir(parents=True,exist_ok=True)
 tmp=p.with_suffix('.tmp');tmp.write_text(json.dumps(o,ensure_ascii=False,indent=2),encoding='utf-8');tmp.replace(p)

def generate(key,text,cfg,profile):
 url='https://texttospeech.googleapis.com/v1/text:synthesize?key='+parse.quote(key,safe='')
 payload={'input':{'text':text},'voice':{'languageCode':cfg['language_code'],'name':profile['voice'],'ssmlGender':profile['gender']},'audioConfig':{'audioEncoding':'MP3','speakingRate':profile['speaking_rate'],'pitch':profile['pitch']}}
 data=json.dumps(payload).encode('utf-8');last=None
 for attempt in range(4):
  try:
   req=request.Request(url,data=data,headers={'Content-Type':'application/json'},method='POST')
   with request.urlopen(req,timeout=50) as r:obj=json.loads(r.read())
   return base64.b64decode(obj['audioContent'])
  except error.HTTPError as e:
   detail=e.read().decode('utf-8',errors='replace');last=f'HTTP {e.code} {detail[:150]}'
   if e.code in [400,401,403]:break
  except Exception as e:last=str(e)
  time.sleep(min(2**attempt,6))
 raise RuntimeError(last or 'Unknown TTS failure')

def main():
 ap=argparse.ArgumentParser(description='Generate Google Cloud TTS MP3 files for Broad Exposure clip pool; resume safe.')
 ap.add_argument('--limit',type=int,default=0,help='Generate only first N items (0 means all)')
 ap.add_argument('--profiles',nargs='+',default=['female_normal','male_normal'],help='Default: female_normal male_normal (both 1.0x speed); cached MP3s are reused')
 ap.add_argument('--origins',nargs='*',default=[],help='Filter provenance: AUTH_NEW AUTH_OLD SIMULATED PREMYFUTURE_PREP')
 ap.add_argument('--only-qa-new',action='store_true',help='Only 0.6.5 newly repaired clip IDs')
 ap.add_argument('--only-v070-new',action='store_true',help='Only 0.7.0 corrected clip IDs')

 ap.add_argument('--only-v072-new',action='store_true')
 ap.add_argument('--only-v073-new',action='store_true')
 ap.add_argument('--require-complete',action='store_true')
 ap.add_argument('--force',action='store_true')
 ap.add_argument('--dry-run',action='store_true',help='Only report cached and missing MP3 counts; do not call Google TTS')
 args=ap.parse_args();cfg=load(CFG);units=load(UNITS,[])
 if args.origins:units=[u for u in units if u['origin_group'] in args.origins]
 if args.only_qa_new:units=[u for u in units if u.get('quality_method')=='v065_verified_correction']
 if args.only_v070_new:units=[u for u in units if u.get('quality_method')=='v070_context_correction']

 if args.only_v072_new:
  units=[u for u in units if u.get('quality_method')=='v072_review']
  if not units:raise RuntimeError('Missing v072 data')
 if args.only_v073_new:
  units=[u for u in units if u.get('quality_method')=='v073_review']
  if len(units)!=102:raise RuntimeError('Expected 102 v073 audio targets')
 if args.limit:units=units[:args.limit]
 profiles={k:cfg['profiles'][k] for k in args.profiles if k in cfg['profiles']}
 if len(profiles)!=len(args.profiles):raise RuntimeError('Invalid profile selected')
 if not units:print('No clips.');return
 OUTDIR.mkdir(parents=True,exist_ok=True)
 manifest=load(MANIFEST,{'version':1,'files':{}});files=manifest['files']
 total=len(units)*len(profiles);print('Items:',len(units),'profiles:',len(profiles),'total MP3:',total)
 # No key needed if every cached target has a valid fingerprint.
 todo=[]
 for unit in units:
  for name,prof in profiles.items():
   sig=hashlib.sha256(json.dumps([unit['text'],name,prof,cfg['language_code']],sort_keys=True,ensure_ascii=False).encode()).hexdigest()
   file=OUTDIR/(unit.get('audio_id',unit['id'])+'__'+name+'.mp3');relative='audio/broad/'+file.name
   if not args.force and file.exists() and file.stat().st_size>1000 and files.get(relative,{}).get('fingerprint')==sig:continue
   if not args.force and unit.get('reuse_audio'):
    old=OUTDIR/(unit['reuse_audio']+'__'+name+'.mp3')
    if old.exists() and old.stat().st_size>1000 and files.get('audio/broad/'+old.name,{}).get('fingerprint')==sig and not args.dry_run:
     import shutil
     tmp=file.with_suffix('.mp3.tmp');shutil.copyfile(old,tmp);tmp.replace(file)
     files[relative]=dict(files['audio/broad/'+old.name],id=unit['id'])
     dump(MANIFEST,manifest)
     continue
   todo.append((unit,name,prof,sig,file,relative))
 print('Skipped already generated:',total-len(todo),'remaining:',len(todo))
 if args.dry_run and args.require_complete and todo:sys.exit(2)
 if args.dry_run or not todo:return
 key=os.environ.get('GOOGLE_CLOUD_TTS_API_KEY','').strip() or getpass.getpass('Google Cloud TTS API key (not stored): ').strip()
 if not key:raise RuntimeError('Missing API key')
 failures=0
 for i,(unit,name,prof,sig,file,relative) in enumerate(todo,1):
  try:
   binary=generate(key,unit['text'],cfg,prof)
   if len(binary)<=1000:raise RuntimeError('Short MP3')
   temp=file.with_suffix('.mp3.tmp');temp.write_bytes(binary);temp.replace(file)
   files[relative]={'fingerprint':sig,'id':unit['id'],'profile':name,'bytes':len(binary),'created':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
   if i%20==0 or i==len(todo):dump(MANIFEST,manifest)
   print(f'[{i}/{len(todo)}] OK {unit["id"]} {name}')
  except Exception as e:
   failures+=1;print(f'[{i}/{len(todo)}] ERROR {unit["id"]} {e}',file=sys.stderr)
 dump(MANIFEST,manifest);print('Completed, failures',failures)
 if failures:sys.exit(1)
if __name__=='__main__':main()
