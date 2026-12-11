const $=id=>document.getElementById(id);
const tools=document.createElement('div'); tools.id='v6tools';
const dialog=document.createElement('dialog'); dialog.id='v6dialog';
document.body.append(tools,dialog);
function button(parent,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b;}
let slideshow;
function show(title){clearInterval(slideshow);dialog.replaceChildren();const h=document.createElement('h2');h.textContent=title;dialog.append(h);const content=document.createElement('div');dialog.append(content);button(dialog,'Đóng',()=>dialog.close());if(!dialog.open)dialog.showModal();return content;}
dialog.addEventListener('close',()=>clearInterval(slideshow));
function text(parent,value){const p=document.createElement('p');p.textContent=value;parent.append(p);}
function save(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click();}
function app(){if(!window.__app)throw Error('Cây thông chưa tải xong');return window.__app;}
function menu(){const p=show('✨ Giáng sinh V6.3.5');const m=document.createElement('menu');p.append(m);
button(m,'💌 Đọc thư',()=>{const c=show('Phong thư Giáng sinh');const seal=button(c,'💌 Mở dấu niêm phong',()=>{seal.classList.add('opened');seal.disabled=true;const s=app().state;const letter=document.createElement('article');letter.className='v62paper';c.append(letter);text(letter,`Gửi ${s.to}\n\n${s.msg}\n\n${s.from||''}`);});seal.className='v6letter';});
button(m,'🖼 Album',()=>{const c=show('Album kỷ niệm');const photos=app().state.custom.filter(g=>g.photo);if(!photos.length)return text(c,'Hãy thêm ảnh trong mục Tùy chỉnh.');let i=0;const img=document.createElement('img');img.className='v62photo';const label=document.createElement('p');c.append(img,label);function update(){img.src=photos[i].photo;img.alt=photos[i].name;label.textContent=`${i+1}/${photos.length} · ${photos[i].name}`;}function next(n){i=(i+n+photos.length)%photos.length;update();}button(c,'Ảnh trước',()=>next(-1));button(c,'Ảnh tiếp',()=>next(1));button(c,'Tự trình chiếu',()=>{clearInterval(slideshow);slideshow=setInterval(()=>next(1),3500);});button(c,'Dừng',()=>clearInterval(slideshow));update();});
button(m,'🎁 Hộp quà',()=>{const c=show('Hộp quà bất ngờ');const gift=button(c,'🎁 Mở hộp quà',()=>{gift.disabled=true;gift.classList.add('opened');setTimeout(()=>{if(!gift.isConnected||!dialog.open)return;dialog.close();app().draw();},650);});gift.className='v6letter';});
button(m,'▦ Mã QR website',()=>{const c=show('Chia sẻ website');const img=document.createElement('img');img.src='./v6/website-qr.png';img.alt='Mã QR website';c.append(img);text(c,'Mã QR mở trang chủ, không chứa ảnh hoặc quà cá nhân.');button(c,'Lưu mã QR',()=>save(img.src,'christmas-qr.png'));});
button(m,'📷 Chụp cây thông',()=>{try{save(app().capture(),'cay-thong.png');}catch(e){text(p,e.message);}});
button(m,'🎥 Quay cây thông',()=>{const c=show('Quay video cây thông');const canvas=$('scene');if(!canvas.captureStream||!window.MediaRecorder)return text(c,'Trình duyệt chưa hỗ trợ quay video. Hãy dùng chức năng chụp ảnh.');text(c,'Quay tối đa 30 giây, chỉ khung cảnh 3D, không thu camera hoặc âm thanh.');button(c,'Bắt đầu quay',function(){let stream,rec;try{stream=canvas.captureStream(24);rec=new MediaRecorder(stream);}catch(e){stream?.getTracks().forEach(t=>t.stop());return text(c,e.message);}this.disabled=true;const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(chunks,{type:rec.mimeType});const url=URL.createObjectURL(blob);save(url,'cay-thong.'+(rec.mimeType.includes('mp4')?'mp4':'webm'));setTimeout(()=>URL.revokeObjectURL(url),60000);};const stop=()=>{if(rec.state==='recording')rec.stop();};rec.start();setTimeout(stop,30000);dialog.close();const b=button(tools,'⏹ Dừng quay',()=>{stop();b.remove();});rec.addEventListener('stop',()=>b.remove());});});
button(m,'📖 Hướng dẫn',()=>{const c=show('Hướng dẫn sử dụng');text(c,'Kéo để xoay cây thông. Chạm quà để xem. Bật cử chỉ nếu muốn dùng camera: xòe tay để tách cây, nắm tay để tập hợp, chụm ngón để chọn quà. Mở Tùy chỉnh để thêm ảnh và lời chúc. Chỉ chia sẻ ảnh khi có quyền gửi.');});
}
button(tools,'✨ Tiện ích V6',()=>{try{app();menu();}catch(e){show('Thông báo').textContent=e.message;}});

// V6.3.1: separate effects panel; keep all scene IDs available to the engine.
const specialEffects = [['meteors','🌠 Mưa sao băng'],['galaxy','🌌 Dải ngân hà'],['spiral','✨ Vòng xoáy ánh sáng'],['fireworks','🎆 Pháo hoa kỹ thuật số'],['lanterns','🏮 Đèn trời ước nguyện'],['ice','❄️ Vương quốc băng tuyết']];
const specialIds = new Set(specialEffects.map(([id])=>id));
let lastBaseScene = 'snowfield';
// V6.3.2: keep legacy controls in DOM for main.js event bindings.
const cleanStyle = document.createElement('style');
cleanStyle.textContent = '#btnEdit,#btnVer,#btnBlind{display:none!important} #btnSpecialEffects{white-space:normal;text-align:center}';
document.head.append(cleanStyle);
const sceneButton = $('btnScene');
if (sceneButton) {
  const css = document.createElement('style');
  css.textContent = specialEffects.map(([id])=>`#sceneList [data-s="${id}"]`).join(',')+'{display:none!important}'+'.rail{max-height:calc(100dvh - 100px);overflow-y:auto;scrollbar-width:thin}';
  document.head.append(css);
  const effectButton = $('btnSpecialEffects') || document.createElement('button');
  effectButton.id = 'btnSpecialEffects'; effectButton.type = 'button'; effectButton.className = 'rb';
  effectButton.innerHTML = '<span class="ic"><svg class="i" viewBox="0 0 24 24"><path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></svg></span>Hiệu ứng đặc biệt';
  effectButton.setAttribute('aria-label','Hiệu ứng đặc biệt');
  sceneButton.after(effectButton);
  function syncEffectState(){
    const id=window.__app?.state?.s;
    if(id&&!specialIds.has(id)) lastBaseScene=id;
    effectButton.classList.toggle('on',specialIds.has(id));
  }
  const list=$('sceneList');
  if(list) new MutationObserver(syncEffectState).observe(list,{childList:true});
  effectButton.onclick=()=>{
    try {
      const a=app(); syncEffectState();
      document.querySelectorAll('.pop.open').forEach(p=>p.classList.remove('open'));
      const c=show('✨ Hiệu ứng đặc biệt'); const choices=document.createElement('menu'); c.append(choices);
      for(const [id,name] of specialEffects) button(choices,name+(a.state.s===id?' ✓':''),()=>{dialog.close();a.switchScene(id);});
      button(c,'Tắt hiệu ứng',()=>{dialog.close();if(specialIds.has(a.state.s))a.switchScene(lastBaseScene);});
    } catch(e){text(show('Thông báo'),e.message);}
  };
  syncEffectState();
}
