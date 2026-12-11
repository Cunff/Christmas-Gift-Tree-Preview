// Ghi chú kỹ thuật
const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };
const MELODY = [
  ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1], ['F5', 1], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4], [null, 4],
];
const BASS = ['C4', 'C4', 'C4', 'C4', 'F4', 'C4', 'G4', 'G4', 'C4', 'C4', 'C4', 'C4', 'F4', 'C4', 'G4', 'C4', null];

// Traditional public-domain melodies; synthesized locally.
const tunes = [
 {name:'Jingle Bells', bpm:128, notes:MELODY},
 {name:'Silent Night', bpm:90, notes:[['G5',1.5],['A5',.5],['G5',1],['E5',3],['G5',1.5],['A5',.5],['G5',1],['E5',3],['D5',2],['D5',1],['B4',3],['C5',2],['C5',1],['G4',3],['A4',2],['A4',1],['C5',1.5],['B4',.5],['A4',1],['G4',1.5],['A4',.5],['G4',1],['E4',3],[null,2]]},
 {name:'Deck the Halls', bpm:120, notes:[['G5',1.5],['F5',.5],['E5',1],['D5',1],['C5',1],['D5',1],['E5',1],['C5',1],['D5',.5],['E5',.5],['F5',.5],['D5',.5],['E5',1.5],['D5',.5],['C5',1],['B4',1],['C5',2],[null,2]]},
 {name:'We Wish You a Merry Christmas', bpm:125, notes:[['G4',1],['C5',1],['C5',.5],['D5',.5],['C5',.5],['B4',.5],['A4',1],['A4',1],['A4',1],['D5',1],['D5',.5],['E5',.5],['D5',.5],['C5',.5],['B4',1],['G4',1],['G4',1],['E5',1],['E5',.5],['F5',.5],['E5',.5],['D5',.5],['C5',1],['A4',1],['G4',.5],['G4',.5],['A4',1],['D5',1],['B4',1],['C5',3],[null,2]]}
];
export class Sound {
  constructor() {
    this.ctx = null; this.musicOn = false; this.timer = null;
    this.tracks = tunes.map(t => ({...t})); this.index = 0; this.volume = .65; this.loop = true; this.offset = 0;
    try { const p = JSON.parse(localStorage.getItem('gt-music-639') || '{}'); if(Number.isInteger(p.index) && p.index >= 0 && p.index < tunes.length) this.index=p.index; if(Number.isFinite(p.volume)) this.volume=Math.max(0,Math.min(1,p.volume)); if(typeof p.loop==='boolean') this.loop=p.loop; } catch (_) {}
    this.player = new Audio(); this.player.preload='metadata'; this.player.volume=this.volume; this.player.loop=this.loop;
    this.player.addEventListener('ended',()=>{ if(this.musicOn) this.finish(); });
    this.player.addEventListener('error',()=>{ if(this.musicOn && this.tracks[this.index].url) { this.setMusic(false); this.onEnded?.(); this.onError?.('Không đọc được tệp nhạc.'); } });
  }
  persist() { try { localStorage.setItem('gt-music-639',JSON.stringify({index:this.index<tunes.length?this.index:0,volume:this.volume,loop:this.loop})); } catch (_) {} }
  setVolume(v) { this.volume=Math.max(0,Math.min(1,v)); this.player.volume=this.volume; if(this.musicBus) this.musicBus.gain.value=this.volume*.5; this.persist(); }
  setLoop(v) { this.loop=!!v; this.player.loop=this.loop; this.persist(); }
  select(i) { if(!this.tracks[i]) return; const was=this.musicOn; this.setMusic(false); this.index=i; this.offset=0; this.player.removeAttribute('src'); this.player.load(); this.persist(); if(was) this.setMusic(true); }
  addFile(file) { if(!file || !(/\.mp3$/i.test(file.name)||file.type==='audio/mpeg')) throw Error('Vui lòng chọn tệp MP3.'); if(file.size>50*1024*1024) throw Error('Tệp tối đa 50 MB.'); if(this.tracks.length>=24) throw Error('Tối đa 20 tệp nhạc cá nhân.'); this.tracks.push({name:file.name,url:URL.createObjectURL(file)}); this.select(this.tracks.length-1); }
  finish() { this.setMusic(false); this.offset=0; this.onEnded?.(); }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.volume * 0.5; this.musicBus.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{});
    return true;
  }
  bell(freq, t, dur = 1.8, vol = 0.18, bus) {
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(bus || this.master);
    for (const [mul, v] of [[1, 1], [2.0, 0.28], [4.07, 0.12]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.value = freq * mul; og.gain.value = v;
      o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  chime() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    ['C6', 'E6', 'G6', 'C6'].forEach((n, i) => this.bell(N[n] * (i === 3 ? 2 : 1), t + i * 0.07, 1.4, 0.12));
  }
  whoosh(up = true) {
    if (!this.ensure()) return;
    const c = this.ctx, t = c.currentTime, len = 0.9;
    const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(up ? 400 : 2400, t); f.frequency.exponentialRampToValueAtTime(up ? 2600 : 380, t + len);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(this.master); src.start(t);
    [0, 1, 2, 3, 4].forEach((i) => this.bell(N[up ? ['C6', 'E6', 'G6', 'E6', 'C6'][i] : ['G6', 'E6', 'C6', 'G5', 'E5'][i]], t + 0.08 + i * 0.06, 0.9, 0.05));
  }
  // Ghi chú kỹ thuật
  tick(v = 0.6) {
    if (!this.ensure()) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(900 + v * 500, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.06);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * (0.5 + v), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.1);
  }
  // Ghi chú kỹ thuật
  fanfare() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'].forEach((n, i) => this.bell(N[n], t + i * 0.07, 1.8, 0.14));
    ['C5', 'E5', 'G5'].forEach((n) => this.bell(N[n], t + 0.5, 2.4, 0.08));
  }
  setMusic(on) {
    this.musicOn=!!on;
    if(!on) { if(this.timer) clearInterval(this.timer); this.timer=null; this.player.pause(); if(this.musicBus) { this.musicBus.disconnect(); this.musicBus=this.ctx.createGain(); this.musicBus.gain.value=this.volume*.5; this.musicBus.connect(this.master); } return; }
    const track=this.tracks[this.index];
    if(track.url) { if(this.player.getAttribute('src')!==track.url) this.player.src=track.url; this.player.play().catch(()=>{ if(this.musicOn && this.tracks[this.index]===track) {this.setMusic(false); this.onEnded?.(); this.onError?.('Không phát được MP3. Hãy thử lại.');} }); return; }
    if(!this.ensure()) { this.musicOn=false; this.onEnded?.(); return; } this.startLoop();
  }
  startLoop() {
    if(this.timer) return;
    const track=this.tracks[this.index], notes=track.notes, beat=60/track.bpm;
    let nextT=this.ctx.currentTime+.08;
    const schedule=()=>{
      if(nextT<this.ctx.currentTime-.5) nextT=this.ctx.currentTime+.08;
      while(nextT<this.ctx.currentTime+.25) {
        if(this.offset>=notes.length) { if(!this.loop) { if(nextT>this.ctx.currentTime) return; this.finish(); return; } this.offset=0; }
        const [n,len]=notes[this.offset++];
        if(n) this.bell(N[n],nextT,Math.min(1.6,len*beat+.25),.13,this.musicBus);
        nextT+=len*beat;
      }
    };
    this.timer=setInterval(schedule,80); schedule();
  }
}
