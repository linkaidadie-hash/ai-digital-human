'use strict';
const $=id=>document.getElementById(id), cv=$('cv'),c=cv.getContext('2d',{alpha:false}),buf=document.createElement('canvas'),b=buf.getContext('2d',{willReadFrequently:true});
let scenes=[],idx=0,person,audio,x=.54,y=.475,t=0,playing=false,busy=false,start,ac,dest,meter,active,seg,pending=false,maskValid=false,stamp=-1,epoch=0;
const links=new WeakMap(),clamp=(v,u)=>Math.max(0,Math.min(u,v)),vid=m=>m instanceof HTMLVideoElement,duration=()=>Math.max(1,Math.min(180,+$('dur').value||10));
function msg(s){$('status').textContent=s}
function error(e){console.error(e);msg('操作失败');$('note').textContent=String(e.message||e);$('note').scrollIntoView({block:'nearest'})}
window.onunhandledrejection=e=>error(e.reason);
async function media(f,type){
 const url=typeof f==='string'?f:URL.createObjectURL(f),m=document.createElement(type||(f.type?.startsWith('video')?'video':'img'));
 m.loop=type!=='audio';m.playsInline=true;m.preload='auto';
 await new Promise((ok,no)=>{m[m instanceof Image?'onload':'onloadeddata']=ok;m.onerror=()=>no(Error('无法读取素材，请尝试 H.264 MP4、PNG 或 WAV'));m.src=url});
 m.raw=f;return m
}
function wh(m){return [m.videoWidth||m.naturalWidth,m.videoHeight||m.naturalHeight]}
function geometry(){
 const [w,h]=wh(person),r=Math.min(+$('size').value/100,1920*w/h/1080),q=r*1080*h/w/1920;
 x=clamp(x,1-r);y=clamp(y,1-q);return [x*1080,y*1920,r*1080,q*1920]
}
function resetMask(){epoch++;maskValid=false;stamp=-1}
function cut(){
 const mode=$('key').value;if(mode==='off')return person;
 const [w,h]=wh(person),s=Math.min(1,720/Math.max(w,h)),now=person.currentTime||0;
 if(buf.width!==Math.round(w*s)||buf.height!==Math.round(h*s)){buf.width=Math.round(w*s);buf.height=Math.round(h*s);resetMask()}
 const W=buf.width,H=buf.height;
 if(mode==='green'){
 b.clearRect(0,0,W,H);b.drawImage(person,0,0,W,H);let img=b.getImageData(0,0,W,H),d=img.data;
 for(let i=0;i<d.length;i+=4){const diff=d[i+1]-Math.max(d[i],d[i+2]);if(diff>22){d[i+3]*=clamp((95-diff)/73,1);d[i+1]-=diff*.7}}
 b.putImageData(img,0,0);return buf}
 if(!pending&&stamp!==now){
 pending=true;stamp=now;const n=epoch;
 if(!seg){seg=new SelfieSegmentation({locateFile:f=>'mask/'+f});seg.setOptions({modelSelection:0})}
 seg.onResults(r=>{if(n!==epoch)return;b.clearRect(0,0,W,H);b.drawImage(r.segmentationMask,0,0,W,H);b.globalCompositeOperation='source-in';b.drawImage(r.image,0,0,W,H);b.globalCompositeOperation='source-over';maskValid=true});
 seg.send({image:person}).catch(e=>{$('key').value='off';error(Error('智能抠像不可用，请切换绿幕。'+e))}).finally(()=>{pending=false;if(!playing)draw()})
 }return maskValid?buf:null
}
function lines(s,len){return s.split(/[，。！？；、\n!?]+/).flatMap(v=>v.trim().match(new RegExp('.{1,'+len+'}','gu'))||[])}
function label(str,cy,size,color='#fff'){
 c.font='900 '+size+'px Microsoft YaHei';c.textAlign='center';c.lineJoin='round';c.strokeStyle='#101829';c.lineWidth=12;c.strokeText(str,540,cy,978);c.fillStyle=color;c.fillText(str,540,cy,978)
}
function current(){
 if(!$('mix').checked||scenes.length<2)return scenes[idx].m;
 const n=Math.min(scenes.length-1,Math.floor(t*scenes.length/duration()));
 return scenes[n].m
}
function draw(){
 if(!person||!scenes.length)return;
 const bg=current(),[w,h]=wh(bg),z=Math.max(1080/w,1920/h);
 c.fillStyle='#0c1016';c.fillRect(0,0,1080,1920);c.drawImage(bg,(1080-w*z)/2,(1920-h*z)/2,w*z,h*z);
 const [X,Y,W,H]=geometry();
 if($('key').value!=='hide'){
 const layer=cut();if(layer)c.drawImage(layer,X,Y,W,H);
 if(person.demo&&playing&&meter&&active){
 let a=new Uint8Array(512);meter.getByteTimeDomainData(a);const rms=Math.sqrt(a.reduce((s,v)=>s+(v-128)**2,0)/512);
 c.beginPath();c.ellipse(X+W*.5,Y+H*.375,W*.046,W*Math.min(.048,.006+rms*.002),0,0,Math.PI*2);c.fillStyle='#712c31';c.fill()
 }}
 const title=$('title').value.match(/.{1,12}/gu)||[];title.forEach((v,i)=>label(v,253+100*i,86,i?'#ffe793':'#fff'));
 if($('sub').checked){
 const arr=lines($('script').value,15),total=arr.join('').length;let pos=total*Math.min(.999,t/duration());for(const v of arr){pos-=v.length;if(pos<0){label(v,1550,58);break}}}
 if($('mark').checked){c.fillStyle='#0a172688';c.fillRect(42,53,214,58);c.font='32px Microsoft YaHei';c.fillStyle='white';c.textAlign='left';c.fillText('AI 辅助制作',58,94)}
 $('seek').max=duration();$('seek').value=t;$('clock').textContent=t.toFixed(1)+' / '+duration()+' s';$('percent').textContent=$('size').value+'%'
}
function selection(){return ({person,scene:scenes[idx]?.m,audio})[$('source').value]}
function tracks(){return [...new Set([person,current(),selection()])].filter(m=>m instanceof HTMLMediaElement)}
$('mix').onchange=()=>{stop();if($('mix').checked&&$('source').value==='scene')$('source').value='none';$('bname').textContent=$('mix').checked?'顺序混剪':scenes[idx].name;seek(0)};
function stop(){playing=false;for(const s of scenes)if(vid(s.m))s.m.pause();for(let m of tracks())m.pause();$('play').textContent='▶　播放'}
function seek(v){t=v;if($('mix').checked)for(const [j,s] of scenes.entries())if(vid(s.m))s.m.currentTime=Math.max(0,v-j*duration()/scenes.length)%s.m.duration;for(let m of tracks())if(m.duration)m.currentTime=v%m.duration;draw()}
function choose(i){
 stop();idx=i;$('list').replaceChildren();scenes.forEach(({name},j)=>{let bt=document.createElement('button');bt.textContent=(j===i?'●  ':'○  ')+name;bt.className=i===j?'active':'';bt.onclick=()=>choose(j);$('list').append(bt)});
 $('bname').textContent=scenes[i].name;seek(0)
}
function bind(m){m.onseeked=()=>{if(!playing)draw()};return m}
async function init(){
 person=await media('host.svg');person.demo=true;scenes=[{name:'示例 · 湖畔日落',m:await media('hero.svg')}];choose(0);msg('● 本机运行')
}
$('bg').onchange=async e=>{stop();let a=[];for(const f of e.target.files)a.push({name:f.name,m:bind(await media(f))});if(a.length){scenes=a;choose(0)}};
$('fg').onchange=async e=>{let f=e.target.files[0];if(!f)return;stop();person=bind(await media(f));$('who').textContent=f.name;resetMask();$('key').value='off';if(vid(person)){$('source').value='person';$('source').onchange()}seek(0)};
function useAudio(m,name){audio=m;$('source').value='audio';$('source').onchange();$('aname').textContent=name;seek(0)}
$('aud').onchange=async e=>{let f=e.target.files[0];if(f){stop();useAudio(await media(f,'audio'),f.name)}};
$('source').onchange=()=>{stop();const m=selection();if(m?.duration)$('dur').value=Math.min(180,Math.ceil(m.duration*10)/10);$('aname').textContent=$('source').selectedOptions[0].text;seek(0)};
$('key').onchange=()=>{resetMask();draw()};
for(const id of ['title','script','size','sub','mark','dur'])$(id).oninput=draw;
$('seek').oninput=e=>{stop();seek(+e.target.value)};
for(const [i,id] of ['left','center','right'].entries())$(id).onclick=()=>{x=(1-geometry()[2]/1080)*i/2;draw()};
let drag;
function point(e){let r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
cv.onpointerdown=e=>{if(busy)return;const [a,d]=point(e),[,,w,h]=geometry();if(a>=x&&a<=x+w/1080&&d>=y&&d<=y+h/1920){cv.setPointerCapture(e.pointerId);drag=[a-x,d-y]}};
cv.onpointermove=e=>{if(!drag||busy)return;let [a,d]=point(e);x=a-drag[0];y=d-drag[1];draw()};
cv.onlostpointercapture=cv.onpointerup=()=>drag=null;
$('full').onclick=()=>cv.requestFullscreen();
$('reset').onclick=()=>location.reload();
const fields=['size','key','dur','title','script','sub','mark'];
$('save').onclick=()=>{localStorage.setItem('layout',JSON.stringify([x,y,...fields.map(id=>$(id).type==='checkbox'?$(id).checked:$(id).value)]));msg('已保存本机模板')};
$('load').onclick=()=>{let s=localStorage.getItem('layout');if(!s)return msg('请先保存模板');stop();let a=JSON.parse(s);[x,y]=a;fields.forEach((id,i)=>$(id)[$(id).type==='checkbox'?'checked':'value']=a[i+2]);resetMask();seek(0);msg('模板已套用')};
async function post(path,body,extra){const headers={'X-Time':duration()};if(extra){headers['X-Extra']=extra.size;headers['X-Time']=duration();headers['X-Loop']=active===audio?'0':'-1';body=new Blob([body,extra])}const r=await fetch(path,{method:'POST',headers,body});if(r.status===503)throw Error('尚未配置对应模型服务，请查看使用说明');if(!r.ok)throw Error('本机处理失败，请检查服务窗口');return r.blob()}
async function task(fn){if(busy)return;busy=true;stop();document.body.classList.add('busy');document.activeElement.blur();try{await fn()}catch(e){error(e)}finally{stop();busy=false;document.body.classList.remove('busy')}}
$('tts').onclick=()=>task(async()=>{if(!$('script').value.trim())throw Error('请输入文案');msg('正在合成中文语音…');useAudio(await media(await post('/voice',$('script').value),'audio'),'本机中文配音');msg('配音已生成 · 点击播放')});

async function run(record=false,prefix=''){
 if(!ac){ac=new AudioContext();dest=ac.createMediaStreamDestination();meter=ac.createAnalyser();meter.fftSize=512;meter.connect(dest);meter.connect(ac.destination)}
 await ac.resume();active=selection();
 if($('source').value!=='none'&&!(active instanceof HTMLMediaElement))throw Error('所选音源不可用，请先导入对应视频或配音');
 for(const m of tracks()){
 m.muted=false;if(!links.has(m))links.set(m,ac.createMediaElementSource(m));const l=links.get(m);l.disconnect();if(m===active)l.connect(meter)}
 if($('mix').checked&&$('source').value==='scene')throw Error('混剪请使用配音、人物原声或静音');
 if(record||t>=duration()-.03)seek(0);
 let last=current();
 await Promise.all(tracks().filter(m=>m.seeking).map(m=>new Promise(ok=>m.addEventListener('seeked',ok,{once:true}))));
 if($('key').value==='ai'){draw();for(let i=0;i<250&&pending;i++)await new Promise(r=>setTimeout(r,40));if(!maskValid)throw Error('请确认智能抠像可用')}
 let rec,chunks=[],finished,stream;
 if(record){
 stream=cv.captureStream(25);
 rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:9000000});
 rec.ondataavailable=e=>chunks.push(e.data);finished=new Promise((ok,no)=>{rec.onstop=ok;rec.onerror=no});rec.start(500)}
 playing=true;$('play').textContent='Ⅱ　暂停';
 try{
 await Promise.all(tracks().map(m=>m.play()));start=performance.now()-t*1000;
 await new Promise((ok,no)=>{function tick(){
 if(!playing)return ok();
 try{if(record&&document.hidden)throw Error('导出时请保持页面在前台，重新导出');
 t=Math.min(duration(),(performance.now()-start)/1000);
 if(current()!==last){
 if(vid(last))last.pause();last=current();
 if(vid(last)){last.muted=true;last.currentTime=0;last.play().catch(error)}
 }
 draw();
 if(record)msg(prefix+'录制 '+Math.floor(100*t/duration())+'%');
 if(t>=duration())return ok();requestAnimationFrame(tick)}catch(e){no(e)}
 }tick()})
 }finally{stop();if(rec){rec.stop();await finished;stream.getTracks().forEach(tr=>tr.stop())}}
 if(record){msg(prefix+'正在转码 MP4…');const blob=await post('/render',new Blob(chunks),active?.raw),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='片场-'+(idx+1)+'-'+Date.now()+'.mp4';a.textContent='↓ '+($('mix').checked?'顺序混剪':scenes[idx].name)+' · '+(blob.size/1048576).toFixed(1)+' MB';if(!$('files').children.length)$('files').textContent='';$('files').prepend(a);$('files').scrollIntoView({block:'nearest'});return a}
}
$('play').onclick=()=>playing?stop():run().catch(e=>{stop();error(e)});
$('out').onclick=()=>task(async()=>{let a=await run(true);msg('已导出 MP4');a.click()});
$('batch').onclick=()=>task(async()=>{if($('mix').checked)throw Error('混剪请点导出 MP4，批量导出请先取消混剪');for(let i=0;i<scenes.length;i++){choose(i);await run(true,(i+1)+' / '+scenes.length+' ')}msg('批量完成 · 请逐条下载')});
init();


$('sync').onclick=()=>task(async()=>{
 if(!vid(person)||!audio)throw Error('请先导入授权真人视频，并生成或导入配音');
 msg('正在运行 MuseTalk…');const f=new File([await post('/sync',person.raw,audio.raw)],'同步口播.mp4',{type:'video/mp4'});
 person=bind(await media(f));$('who').textContent=f.name;resetMask();$('source').value='audio';$('source').onchange();msg('已生成，请预览嘴型')
});
$('live').onclick=()=>task(async()=>{if(!$('script').value.trim())throw Error('请输入文案');await post('/live',$('script').value);msg('已提交本机试读')});
const db=new Promise((ok,no)=>{let req=indexedDB.open('local-avatars',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
async function files(fn){const d=await db;return new Promise((ok,no)=>{let tx=d.transaction('files','readwrite');const r=fn(tx.objectStore('files'));tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error)})}
async function library(name=''){const el=$('library');el.replaceChildren(new Option('本机人物库',''));for(let k of await files(s=>s.getAllKeys()))el.add(new Option(k,k));el.value=name}
$('store').onclick=async()=>{if(person.demo)return msg('请先导入真人素材');let k=person.raw.name;if(await files(s=>s.count(k)))k=Date.now()+'-'+k;await files(s=>s.put(person.raw,k));await library(k);msg('人物已保存在此浏览器')};
$('library').onchange=async()=>{let k=$('library').value;if(k)await $('fg').onchange({target:{files:[await files(s=>s.get(k))]}})};
$('remove').onclick=async()=>{let k=$('library').value;if(k&&confirm('从本机人物库移除 '+k+'？')){await files(s=>s.delete(k));await library();msg('已移除收藏')}};
library();
