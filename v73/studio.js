// V7.3: optional gesture layer; no camera acquisition or network requests.
export function createGestureStudio(controller, actions) {
 const cfg={enabled:false,camera:true,gallery:true,gift:true,adaptive:true,sensitivity:65,response:60,hold:650,hand:'auto'};
 let sample=null,anchor=null,held=0,last=0,latched=false,kind='',cost=0,interval=30,uiAt=0;
 const panel=document.createElement('section');panel.id='gesture73-panel';panel.hidden=true;panel.setAttribute('aria-label','Cử chỉ thông minh');
 const add=(tag,text,parent=panel)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
 add('h2','✦ Gesture Studio');add('p','V7.3 · Cử chỉ thông minh');const status=add('p','Chưa bật chế độ thông minh');status.setAttribute('role','status');
 const button=(text,fn)=>{const b=add('button',text);b.type='button';b.onclick=fn;return b;};
 const checks={};for(const [key,label] of Object.entries({enabled:'Bật chế độ thông minh',camera:'Camera: xoay và thu phóng',gallery:'Album: vuốt tay',gift:'Quà trên cây: giữ chụm để mở',adaptive:'Tự điều chỉnh hiệu năng'})){const l=add('label','');const input=add('input','',l);input.type='checkbox';input.checked=cfg[key];checks[key]=input;l.append(document.createTextNode(label));input.onchange=()=>{cfg[key]=input.checked;reset();};}
 const ranges={};for(const [key,label,min,max,step] of [['sensitivity','Độ nhạy',20,95,5],['response','Tốc độ phản hồi',20,95,5],['hold','Thời gian giữ (ms)',350,1500,50]]){const l=add('label','');const out=add('span',`${label}: ${cfg[key]}`,l);const input=add('input','',l);input.type='range';Object.assign(input,{min,max,step,value:cfg[key]});ranges[key]=input;input.oninput=()=>{cfg[key]=Number(input.value);out.textContent=`${label}: ${cfg[key]}`;reset();};}
 const label=add('label','Tay thuận');const select=add('select','',label);for(const [value,text] of [['auto','Tự động'],['Left','Tay trái'],['Right','Tay phải']]){const o=add('option',text,select);o.value=value;}select.onchange=()=>{cfg.hand=select.value;reset();};
 add('p','Xòe tay: xoay cây · Giơ hai ngón và di chuyển dọc: zoom · Xòe tay vuốt ngang trong album · Giữ chụm: mở quà trên cây.');
 button('Hiệu chỉnh vị trí tay',()=>{reset();status.textContent='Giữ tay ở vị trí thoải mái rồi thực hiện cử chỉ.';});button('Đóng',()=>panel.hidden=true);document.body.append(panel);
 const launch=document.getElementById('gesture73-launch');if(launch)launch.onclick=()=>{panel.hidden=!panel.hidden;launch.setAttribute('aria-expanded',String(!panel.hidden));};
 function reset(){sample=null;anchor=null;held=0;latched=false;kind='';last=0;}
 function mode(){return cfg.enabled&&controller.running&&controller.ready;}
 function allowed(){return mode()&&(!sample||cfg.hand==='auto'||sample.hand===cfg.hand);}
 function ingest(lm,hand,now,ms){cost=cost*.85+ms*.15;interval=cfg.adaptive?Math.max(30,Math.min(100,cost*2.4)):30;if(!lm){reset();return;}sample={lm,hand,now};}
 function tick(now){if(!mode()||document.hidden||!sample||now-sample.now>250||!controller.hand.visible){reset();return;}if(now-uiAt>350){uiAt=now;status.textContent=`${Math.round(1000/interval)} Hz mục tiêu · ${Math.round(cost)} ms nhận diện · ${controller.stable}`;}if(!allowed()||!panel.hidden||actions.blocked()){anchor=null;held=0;latched=false;kind='';return;}
 const lm=sample.lm;const d=(a,b)=>Math.hypot(lm[a].x-lm[b].x,lm[a].y-lm[b].y);const ext=[8,12,16,20].map(i=>d(i,0)>d(i-2,0)*1.12);const peace=ext[0]&&ext[1]&&!ext[2]&&!ext[3];const gallery=document.querySelector('.cine72-overlay .cine72-gallery');const g=controller.stable;const next=gallery?(cfg.gallery&&g==='open'?'swipe':'none'):peace&&cfg.camera?'zoom':g==='pinch'&&cfg.gift?'gift':'none';const x=controller.hand.x,y=controller.hand.y;
 if(next!==kind){kind=next;anchor={x,y,t:now};held=now;latched=false;return;}if(!anchor)anchor={x,y,t:now};
 if(next==='zoom'){const dy=y-anchor.y;actions.zoom(dy*(.8+cfg.response/40)*10);anchor={x,y,t:now};}
 if(next==='swipe'){if(now-anchor.t>900){anchor={x,y,t:now};return;}const dx=x-anchor.x;if(Math.abs(dx)>.34-cfg.sensitivity*.002&&Math.abs(y-anchor.y)<.22&&now-last>850){const b=Array.from(gallery.parentElement.querySelectorAll('button')).find(b=>b.textContent===(dx>0?'Tiếp':'Trước'));b?.click();last=now;anchor={x,y,t:now};}}
 if(next==='gift'&&!latched&&now-held>=cfg.hold){latched=true;actions.gift();}
 }
 return {cfg,ingest,tick,reset,mode,allowed,interval:()=>mode()?interval:30,filter:()=>mode()?(.15+cfg.response*.006):.4,frames:g=>mode()?Math.max(g==='none'?3:2,Math.round(7-cfg.sensitivity/20)):g==='none'?5:3,consume(g){if(!mode())return false;if(!allowed()||!panel.hidden||actions.blocked()||document.querySelector('.cine72-overlay'))return true;return g==='pinch'&&cfg.gift;},steer:()=>!mode()||(allowed()&&cfg.camera&&panel.hidden&&!document.querySelector('.cine72-overlay'))};
}
