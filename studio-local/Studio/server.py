from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import os,json,urllib.request
import webbrowser,subprocess,tempfile,sys,mimetypes,shutil,threading
root=Path(__file__).resolve().parent
host="127.0.0.1:18863"
url='http://'+host
lock=threading.Lock()
class Handler(BaseHTTPRequestHandler):
 def reply(self,data,mime,status=200):
  self.send_response(status)
  self.send_header('Content-Type',mime)
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Frame-Options','DENY')
  self.send_header('Content-Length',str(data.stat().st_size if isinstance(data,Path) else len(data)))
  self.end_headers()
  if isinstance(data,Path):
   with data.open('rb') as f:shutil.copyfileobj(f,self.wfile)
  else:self.wfile.write(data)
 def do_GET(self):
  if self.headers.get('Host')!=host:return self.send_error(403)
  name=self.path.split('?')[0].strip('/') or 'index.html'
  p=(root/name).resolve()
  if not p.is_file() or (p.parent!=root/'mask' and name not in ('index.html','app.js','style.css','hero.svg','host.svg')):return self.send_error(404)
  self.reply(p,{'.js':'text/javascript','.wasm':'application/wasm','.svg':'image/svg+xml'}.get(p.suffix,mimetypes.guess_type(name)[0] or 'application/octet-stream'))
 def do_POST(self):
  if self.headers.get('Host')!=host or self.headers.get('Origin')!=url or self.path not in ('/voice','/render','/sync','/live'):return self.send_error(403)
  size=int(self.headers.get('Content-Length','0'))
  if not 0<size<=(12000 if self.path in ('/voice','/live') else 600000000):return self.send_error(413)
  with lock,tempfile.TemporaryDirectory() as td:
   try:
    d=Path(td)
    with (d/'input').open('wb') as f:
     while size:
      chunk=self.rfile.read(min(size,1048576))
      if not chunk:raise ValueError()
      f.write(chunk);size-=len(chunk)
    second=int(self.headers.get('X-Extra','0'))
    if second:
     if not 0<second<(d/'input').stat().st_size:raise ValueError()
     with (d/'input').open('r+b') as src,(d/'extra').open('wb') as out:
      src.seek(-second,2);pos=src.tell();shutil.copyfileobj(src,out);src.truncate(pos)
    if self.path=='/live':
     if os.getenv('LIVETALKING_ENABLED')!='1':return self.send_error(503)
     data=json.dumps(dict(sessionid='0',type='echo',text=(d/'input').read_text('utf8'),interrupt=True)).encode()
     req=urllib.request.Request('http://127.0.0.1:8010/human',data,{'Content-Type':'application/json'})
     with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=15) as r:
      if json.load(r).get('code')!=0:raise ValueError()
     return self.reply(b'ok','text/plain')
    if self.path=='/sync':
     project=Path(os.getenv('MUSETALK_DIR',''))
     py=os.getenv('MUSETALK_PYTHON',sys.executable)
     if not os.getenv('MUSETALK_DIR') or not (project/'models/musetalkV15/unet.pth').is_file():return self.send_error(503)
     with tempfile.TemporaryDirectory(dir=project,prefix='studio_') as tmp:
      folder=Path(tmp);rel=folder.name
      for src,output,params in [('input','actor.mp4',['-an','-r','25','-c:v','libx264','-pix_fmt','yuv420p']),('extra','speech.wav',['-vn','-ar','16000','-ac','1'])]:
       subprocess.run([str(root/'ffmpeg.exe'),'-loglevel','error','-i',str(d/src),*params,str(folder/output)],check=True,timeout=300)
      (folder/'job.yaml').write_text(json.dumps({'clip':{'video_path':rel+'/actor.mp4','audio_path':rel+'/speech.wav','result_name':'out.mp4'}}))
      subprocess.run([py,'-m','scripts.inference','--version','v15','--inference_config',rel+'/job.yaml','--result_dir',rel+'/result','--unet_model_path','models/musetalkV15/unet.pth','--unet_config','models/musetalkV15/musetalk.json','--ffmpeg_path',str(root),'--batch_size','2','--use_float16'],cwd=project,check=True,timeout=3600)
      return self.reply(folder/'result/v15/out.mp4','video/mp4')
    if self.path=='/voice':
     cmd=['powershell.exe','-NoProfile','-NonInteractive','-Command',"""$ErrorActionPreference='Stop'
$v=New-Object -ComObject SAPI.SpVoice
$voices=$v.GetVoices('Language=804')
if($voices.Count -gt 0){$v.Voice=$voices.Item(0)}
$s=New-Object -ComObject SAPI.SpFileStream
$s.Open((Join-Path $PWD 'out.wav'),3,$false)
$v.AudioOutputStream=$s
[void]$v.Speak([IO.File]::ReadAllText((Join-Path $PWD 'input')),16)
$s.Close()"""]
     dest,mime=d/'out.wav','audio/wav'
    else:
     cmd=[str(root/'ffmpeg.exe'),'-loglevel','error','-i','input',*(['-stream_loop',self.headers.get('X-Loop','0'),'-i','extra','-map','0:v','-map','1:a:0?'] if second else []),'-t',str(min(180,max(1,float(self.headers.get('X-Time',10))))),'-vf','setpts=PTS-STARTPTS,fps=25,scale=1080:1920,tpad=stop_mode=clone:stop_duration=2','-c:v','libx264','-threads','4','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','out.mp4']
     dest,mime=d/'out.mp4','video/mp4'
    subprocess.run(cmd,cwd=td,timeout=600,check=True,creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    self.reply(dest,mime)
   except Exception as e:
    print(str(e)[-200:],getattr(e,'stderr',b'')[-400:]);self.send_error(500)
if __name__=='__main__':
 server=ThreadingHTTPServer(('127.0.0.1',18863),Handler)
 print(url,flush=True)
 if '--test' not in sys.argv:webbrowser.open(url)
 server.serve_forever()
