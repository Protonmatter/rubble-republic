import { validRoomPassword, PASSWORD_HELP } from '../net/protocol.ts';
import {plusReady,SITE_COUNT} from '../content/sites.ts';
import {drill,drills} from '../content/drills.ts';
import {achievements} from './progress.ts';
import {Studio} from './studio.ts';
import {PALETTE,events,PARTIES,party,remix,workshop,starter,type Party,LABELS} from '../content/break.ts';
import type { Job } from '../content/operations.ts';
import {recentServers,parseInvite} from './recent.ts';
// Menus. Plain DOM over the canvas. Every control works with mouse, touch, keyboard and gamepad.
import {exportSave, hasCampaign, LIMIT, parseSave, type ProfileStore} from './storage.ts';
import {contractFor} from '../content/contracts.ts';
import {presets} from './presentation.ts';
import { printArt, paintPrints, spr } from './assets.ts';
import { gallery, poster, audition, collected, paintSprites, sprite, print } from './gallery.ts';
import { bosses, encounters, intel, UNIFORM_CLEARS } from './field-guide.ts';
import { ACTIONS, DEFAULT_BINDS, type Action, type Binds } from './input.ts';
import { play, previewSound } from './audio.ts';
import { HERO } from '../content/heroes.ts';
import { WEAPONS } from '../content/weapons.ts';
import type { Prompts } from './input.ts';
import { circuits } from '../content/series.ts';
import { rehearse,portWeek,circuit,aftershocks,evening,operation, gridFrom, MODES, type Mode } from '../content/operations.ts';
import { workers, clock, recordKey } from './progress.ts';
import { MISSIONS, contractName, heroesFor, unlockedTo, REGIONS, setPiece } from '../content/campaign.ts';
import { PROTOCOL,type RoomInfo } from '../net/protocol.ts';
export interface Opts { speech:boolean; detail:number; particles:number; reduced:boolean; lighting:boolean; weather:boolean; flash:boolean; ambience: number; sfx: number; music: number; shake: number; fps: boolean; low: boolean }
import type { Book } from './progress.ts';
export interface Save { grid:string; book: Book; v: 1; cleared: number[]; rules: { diff: number; lock: boolean; lives: number }; name: string; hero: string; hat: number; opt: Opts; binds: Binds; server: string }
import type {NetSession} from '../net/session.ts';
export interface Hooks {
  room():NetSession|null;
  store:ProfileStore; save: Save; play(id:number|Mode|Job):void; persist(): void; start(fresh: boolean,pair?:boolean,unsaved?:boolean, separate?:boolean): boolean; resume(): void; retry(): void; hub(): void; quitGame(): void; quitApp(): void; host(room: string, pass: string, pub: boolean, remote: boolean): void; join(code: string, pass: string,watch?:boolean): void; rooms(): void; addBot(): void; dropBot(): void; apply(): void; fullscreen(): void; erase(): boolean;
  canHost: boolean; app: boolean; info(): { builtIn:boolean; builtInPort:number; playing:boolean;won:boolean; pads:number; challenge:string; flag:boolean; kits:{slot:number;id:string;keys:Prompts}[];server:string; online: boolean; host: boolean; mission: number; bots: number; crew: number; code: string; lan: string[]; touch: boolean };
}
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DIFF = [['Casual', 'Five reserves, slower enemies'], ['Normal', 'Three reserves, flags keep goals'], ['Ironhard', 'One life, friendly fire, no flags']];

const LABEL: Record<Action, string> = { left: 'Left', right: 'Right', up: 'Up / use', down: 'Down', jump: 'Jump / flip / climb', fire: 'Fire', spec: 'Special', melee: 'Melee / dig', taunt: 'Tool belt / taunt',reserve:'Reserve',order:'Ping / orders' };
const keyName = (c: string): string => c.replace(/^Key|^Digit/, '').replace('Arrow', '').replace('Numpad', 'Num ');
const stampMissions = MISSIONS.filter(m => contractFor(m.id).revised);
const materials = ['Air', 'Wood', 'Brick', 'TNT'];
const tileSummary = (grid: string, what = 'tile') => {
  const count = grid.replaceAll('0', '').length;
  return count + ' ' + what + (count === 1 ? '' : 's');
};

export class Ui {
  private previewHero = '';
  private printId = '';
  offerWatch(code:string,watch:()=>void){
    this.say('Crew full. A spectator seat may be available.');
    const el=document.createElement('button');el.textContent='Watch room '+code;
    el.onclick=watch;(this.root.querySelector('nav.menu, section')??this.root).append(el)
  }
  private roomView = '';
  private lobbyView(room: NetSession) {
    return [room.slot, room.host, room.blueprint, room.rb.s.phase].join('|');
  }
  private rosterMarkup = '';
  private crewStatus(){
    const n=this.h.room();if(!n)return '';
    return n.names.map((name,i)=>{
      if(!name)return '';
      const pick=n.lobby[i],self=i===n.slot;
      const seat=i>=4?'Spectator':'P'+(i+1)+(i===n.host?' HOST':'');
      const choice=pick?' · '+(HERO[pick.hero]?.name??'Starter')+' / '+(HERO[pick.hero]?.specName??'')+' / '+(pick.op??'campaign')+' '+pick.m+' / '+DIFF[pick.diff][0]+(pick.ready?' · READY':' · waiting'):'';
      const hero=pick?.hero??n.rb.s.players[i]?.hero;
      return `<p>${i<4&&hero&&Object.hasOwn(HERO,hero)?sprite('p/'+hero):''}${seat} ${esc(name)}${self?' (you)':''}${esc(choice)}
        ${!self&&n.host===n.slot?`<button class="tiny" data-a="remove-peer" data-v="${i}">Remove</button>`:''}
        ${n.watching&&i<4?`<button class="tiny" data-a="follow" data-v="${i}">Follow</button>`:''}</p>`;
    }).join('');
  }
  animate(frame:number) {
    if(this.screen==='lobby'&&frame%18===0){
      const room=this.h.room();
      if(room?.rb.s.phase!=='hub'&&this.root.querySelector('#vote-kit'))return this.h.resume();
      if(room&&this.roomView !== this.lobbyView(room))return this.draw();
      const node=this.root.querySelector('#crew-status'), markup=this.crewStatus();
      // The browser normalizes quoted names when reading back innerHTML.
      if (node && this.rosterMarkup !== markup) {
        this.rosterMarkup = markup;
        node.innerHTML = markup;
        paintSprites(node);
      }

    }
    if(this.screen==='title') {
      const cv=this.root.querySelector<HTMLCanvasElement>('#runner');
      if(cv){
        const c=cv.getContext('2d')!, s=this.h.save;
        c.clearRect(0,0,32,32);
        spr(c,(s.book.uniforms?.includes(s.hero)?'night/':'h/')+s.hero+'/'+(s.opt.reduced?0:2+((frame>>3)%6)),0,0);
      }
      return;
    }
    if(this.screen!=='crew') return;
    const cv=this.root.querySelector<HTMLCanvasElement>('#audition');
    if (!cv) return;
    audition(cv,this.h.save,this.previewHero,frame);
  }
  private enabling = false;
  private lastStamp = 0;
  private undo: string[] = [];
  private redo: string[] = [];
  private draft!: Save['rules'];
  private studio=new Studio();
  checkedSite(grid:string){this.studio.confirm(grid)}
  private mix=0;
  private site=1;
  private brush=1; private region=-1;
  root: HTMLElement; h: Hooks; screen = ''; private rooms: RoomInfo[] = []; private msg = ''; private stack: string[] = []; onOpen: (open: boolean) => void = () => {}; capture: (f: ((c: string) => void) | null) => void = () => {}; private wait = '';
  private preview?:Save;
  /** Why a new campaign will not be saved. Set only while the player can read it. */
  private unsaved='';
  private erasing=0;
  private async readFile(input:HTMLInputElement) {
    const file=input.files?.[0];
    if(!file || this.h.info().crew)return;
    this.preview=undefined;
    try{
      if(file.size>LIMIT)throw Error();
      const incoming=parseSave(await file.text());
      if(!this.root.contains(input))return;
      this.preview=incoming;this.msg='';
    }catch{
      if(!this.root.contains(input))return;
      this.msg='Choose a valid version 1 save up to 1 MiB.';
    }
    this.draw();
  }
  constructor(root: HTMLElement, h: Hooks) {
    this.root = root; this.h = h;
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('[data-a]') as HTMLElement | null; if (b) { play(b.dataset.a === 'back' ? 'uiback' : 'ui'); this.act(b.dataset.a!, b.dataset.v ?? ''); } });
    root.addEventListener('change',e=>{
      const input=e.target as HTMLInputElement;
      if(input.id.startsWith('vote-'))this.act('ballot','no');
      if(input.id==='blueprint'&&input.files?.[0]){
        void this.studio.read(input.files[0]).then(()=>{if(this.screen==='studio'){this.draw();this.say('Site imported. Undo restores the previous design.');}}).catch(e=>this.say(e.message));
        input.value='';
      }
      if(input.id==='studio-slot'){this.studio.selected=Number(input.value);this.draw()}
      if(input.id==='mix-site'){this.site=Number(input.value);this.draw();}
      if(input.id==='restore-file') void this.readFile(input);
    });
    root.addEventListener('input', (e) => { const t = e.target as HTMLInputElement, s = h.save; if (t.dataset.o) { (s.opt as unknown as Record<string, number>)[t.dataset.o] = Number(t.value); h.apply(); h.persist(); } if (t.id === 'name') { s.name = t.value; h.persist(); } if (t.id === 'server') { s.server = t.value.trim(); this.setRooms([], 'Refresh to list rooms at this address.'); h.persist(); } });
    root.addEventListener('keydown', e => {
      const target = e.target as HTMLInputElement;
      if (e.key !== 'Enter' || target.tagName !== 'INPUT') return;
      e.preventDefault();
      const form = target.closest('form');
      if (!form) return;
      if (form.querySelector('[data-a=remote]')) {
        // Hosting locally opens a listener. Require an explicit choice on desktop.
        form.querySelector<HTMLElement>(h.save.server ? '[data-a=remote]' : '[data-a=host]')?.focus();
        return;
      }
      form.querySelector<HTMLElement>(['code','jpass'].includes(target.id) ? '[data-a=join]' : '[data-a]')?.click();
    });
    addEventListener('keydown', (e) => { if (!this.screen || this.wait || (e.target as HTMLElement).tagName==='SELECT') return; const inp = (e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type !== 'range'; if (e.code === 'ArrowDown') { e.preventDefault(); this.focus(1); } else if (e.code === 'ArrowUp') { e.preventDefault(); this.focus(-1); } else if (e.code === 'Escape' && !inp && this.stack.length > 1) { e.stopImmediatePropagation(); this.back(); } }, true);
  }
  focus(d: number): void { const l = [...this.root.querySelectorAll<HTMLElement>('button:not([disabled]),input,select,label.sw')].filter((x) => x.offsetParent), i = l.indexOf(document.activeElement as HTMLElement); l[(i + d + l.length) % l.length]?.focus(); }
  adjust(delta:number):void {
    const el=document.activeElement;
    if(el instanceof HTMLSelectElement){
      el.selectedIndex=Math.max(0,Math.min(el.options.length-1,el.selectedIndex+delta));
      el.dispatchEvent(new Event('change',{bubbles:true}));
      this.root.querySelector<HTMLElement>('#'+el.id)?.focus();return;
    }
    if(!(el instanceof HTMLInputElement) || el.type!=='range')return;
    if(delta>0)el.stepUp();else el.stepDown();
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  press(): void { (document.activeElement as HTMLElement)?.click?.(); }
  /** A half-confirmed erase ends with its screen. Its timer must not redraw the next one. */
  private disarm():void { clearTimeout(this.erasing); if(this.wait==='erase')this.wait=''; }
  open(s: string, reset = false): void { this.disarm(); if (s === 'recovery') { this.preview = undefined; this.enabling = false; }
    if (s==='crew') this.previewHero=this.h.save.hero;
    if (s==='new') { this.draft={...this.h.save.rules}; this.unsaved=this.h.store.damaged && !this.h.store.sessionOnly ? '' : this.h.store.warning; }
    if (s === 'board') { this.region = -1; this.lastStamp = 0; }
    if (reset) this.stack = []; if (this.stack[this.stack.length - 1] !== s) this.stack.push(s); this.screen = s; this.msg = ''; this.draw(); this.onOpen(true); if (s === 'friends') this.h.rooms(); }
  back(): void { this.disarm(); this.stack.pop(); const s = this.stack[this.stack.length - 1]; if (s) { this.screen = s; this.msg = ''; this.draw(); } else this.close(); }
  close(): void { this.disarm(); this.screen = ''; this.stack = []; this.root.innerHTML = ''; this.root.className = ''; this.onOpen(false); }
  setRooms(r: RoomInfo[], message = ''): void { this.rooms = r; if (this.screen === 'friends') { const el = this.root.querySelector('#rooms'); if (el) el.innerHTML = message ? '<p class="dim">'+esc(message)+'</p>' : this.roomList(); } }
  say(m: string): void { this.msg = m; const el = this.root.querySelector('.msg'); if (el) el.textContent = m; }
  private act(a: string, v: string): void {
    const h = this.h, s = h.save;
    switch (a) {
      case 'tab':
        if ((v==='heroes')!==!!HERO[this.previewHero]) {
          this.previewHero=v==='heroes'?s.hero:bosses[0].id;
          this.draw();
        }
        return;
      case 'gallery':
        this.printId=collected(s,this.previewHero)?this.previewHero:s.hero;
        return this.open('album');
      case 'turn':
        if (collected(s,v)) {this.printId=v;this.draw();}
        return;
      case 'variation': {
        const id=this.previewHero;if(!(s.book.mastery[id]>=3))return;
        const choices=new Set(s.book.variations);if(!choices.delete(id))choices.add(id);
        s.book.variations=[...choices];h.persist();return this.draw()
      }
      case 'uniform': {
        const id=this.previewHero;
        if (!HERO[id]||!collected(s,id)||!(s.book.mastery[id]>=UNIFORM_CLEARS)) return;
        const enabled=new Set(s.book.uniforms);
        if(!enabled.delete(id))enabled.add(id);
        s.book.uniforms=[...enabled];h.persist();return this.draw();
      }
      case 'view-kit': this.previewHero=v;return this.draw();
      case 'choose-kit':
        if (heroesFor(s.cleared).includes(this.previewHero)) {s.hero=this.previewHero;h.persist();this.back();}
        return;
      case 'visual': {
        const key=v as 'speech'|'flash'|'reduced'|'lighting'|'weather';
        s.opt[key]=!s.opt[key];h.apply();h.persist();return this.draw();
      }
      case 'preset': s.opt.detail=Number(v);s.opt.low=s.opt.detail===0;h.apply();h.persist();return this.draw();
      case 'export': {
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([exportSave(s)],{type:'application/json'}));
        link.download='rubble-republic.json';link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        return;
      }
      case 'enable-save': this.enabling = true; return this.draw();
      case 'cancel-save': this.enabling = false; return this.draw();
      case 'confirm-save':
        if (!this.enabling) return;
        this.enabling = false;
        this.msg = h.store.enableSaving(s) ? 'Saved. Automatic saving is on.' : 'Could not save. Your session is still temporary.';
        return this.draw();
      case 'cancel-restore': this.preview = undefined; this.msg = ''; return this.draw();
      case 'retry-save': h.persist();this.msg=h.store.warning||'Saved on this device.';return this.draw();
      case 'previous': {
        if(h.info().crew)return;
        this.preview=undefined;this.msg='';
        try{this.preview=h.store.previous();}catch{this.msg='No readable backup on this device.';}
        return this.draw();
      }
      case 'confirm-restore': {
        if(h.info().crew||!this.preview)return;
        const restored = h.store.restore(s, this.preview);
        if (restored) { this.undo = []; this.redo = []; }
        this.msg = restored ? 'Restored. Your controls and settings are unchanged.' : 'Restore failed. Progress is unchanged.';
        this.preview=undefined;return this.draw();
      }
      case 'soundcheck': return previewSound();
      case 'find-next': return this.reveal(unlockedTo(s.cleared));
      case 'find-stamp': {
        const choices = this.missingStamps();
        const target = choices.find(m => m.id > this.lastStamp) ?? choices[0];
        if (target) this.reveal(this.lastStamp = target.id);
        return;
      }
      case 'launch':
        if (!h.info().touch) return h.play(Number(v));
        return this.previewMission(Number(v));
      case 'drill':return h.play(drill(Number(v),s.hero));
      case 'deploy': return h.play(Number(v));
      case 'material':this.studio.brush=v;return this.draw();
      case 'slot-save':this.studio.storeSlot(this.studio.selected,this.val('studio-label'));return this.draw();
      case 'slot-load':this.studio.openSlot(this.studio.selected);return this.draw();
      case 'slot-copy':try{this.studio.duplicate(this.studio.selected);return this.draw()}catch(e){return this.say((e as Error).message)}
      case 'site-restore':this.studio.restore();return this.draw();
      case 'test-here':this.studio.picking=!this.studio.picking;return this.draw();
      case 'tile':
        if(this.studio.picking){
          try{
            const job=workshop(this.studio.testAt(Number(v)));
            this.studio.picking=false;return h.play({...job,key:'practice-here'})
          }catch(e){return this.say((e as Error).message)}
        }
        this.msg='';this.studio.paint(Number(v));return this.draw();
      case 'rehearse':{
        const [id,phase]=v.split('/').map(Number);
        return h.play(rehearse(id,phase))
      }
      case 'evening':{
        if(!h.room())return h.play(evening());
        this.open('lobby');
        const job=this.root.querySelector<HTMLSelectElement>('#vote-job');
        if(job){job.value='evening';this.act('ballot','no')}
        return
      }
      case 'circuit':return h.play(circuit(v as keyof typeof circuits));
      case 'shock':return h.play(aftershocks());
      case 'port-job':return h.play(portWeek(Date.now(),v==='practice'));
      case 'site-undo':this.studio.undo(v!=='redo');return this.draw();
      case 'starter':this.studio.set(starter());return this.draw();
      case 'test-site':
      case 'share-site':
        try{
          if(a==='share-site')return this.studio.download();
          return h.play(workshop(this.studio.grid));
        }catch(e){return this.say((e as Error).message);}
      case 'mix':this.mix^=1<<Number(v);return this.draw();
      case 'start-mix':
        if(v==='plus'&&!plusReady(s.cleared))return this.say('Clear the original 40 missions first.');
        return h.play(remix(this.site,this.mix,v==='plus'));
      case 'party':{
        const room=h.room(),id=v as Party;
        if(room){if(room.slot===room.host)room.command({c:'party',id});return h.resume();}
        return h.play(party(id));
      }
      case 'job': return h.play(v as Mode);
      case 'region': this.region=Number(v); return this.draw();
      case 'badge': s.book.badge=!s.book.badge; h.persist(); return this.draw();
      case 'brush': this.brush=Number(v);return this.draw();
      case 'paint': {
        const at=Number(v);
        return this.changeGrid(s.grid.slice(0, at) + this.brush + s.grid.slice(at + 1));
      }
      case 'cleargrid': return this.changeGrid(gridFrom(null));
      case 'undo-grid': return this.changeGrid(this.undo.pop(), true);
      case 'redo-grid': return this.changeGrid(this.redo.pop(), false);
      case 'pair': h.start(false,true); return;
      case 'mixed': h.start(false,false,false,true); return;
      case 'invite': {
        const {code,server,builtInPort}=h.info(), invite='Rubble Republic  '+server+'  Room '+code;
        if (!server) return this.say(`No LAN address found. Share your computer's LAN address, port ${builtInPort} and code ${code}.`);
        if(!navigator.clipboard) return this.say(invite);
        void navigator.clipboard.writeText(invite).then(()=>this.say('Invite copied.'),()=>this.say(invite));
        return;
      }
      case 'go': return this.open(v); case 'back': return this.back(); case 'resume': return h.resume(); case 'continue': h.start(false); return; case 'retry': return h.retry(); case 'hub': return h.hub(); case 'quit': return h.quitGame(); case 'exit': return h.quitApp();
      case 'new':
      case 'discard-new': {
        if (a === 'new' && h.store.hasUnsavedCampaign(s)) return this.open('discard');
        if (a === 'discard-new' && this.screen !== 'discard') return;
        const rules=s.rules;
        s.rules={...this.draft};
        if(h.start(true,false,!!this.unsaved))return;
        s.rules=rules;this.unsaved=h.store.warning;
        if (this.screen === 'discard') return this.back();
        return this.draw();
      }
      case 'diff': this.draft.diff=Number(v); this.draft.lives=[5,3,0][this.draft.diff]; return this.draw();
      case 'lock': this.draft.lock=!this.draft.lock; return this.draw();
      case 'parse-invite':{
        const info=parseInvite(this.val('invitation'));
        if(!info)return this.say('Paste the full invitation, including the room code.');
        s.server=info.server;
        for(const [id,value] of [['server',s.server],['code',info.code],['jpass','']]){
          const input=this.root.querySelector<HTMLInputElement>('#'+id);if(input)input.value=value
        }
        this.setRooms([]);h.rooms();
        return this.say(info.server+' · Room '+info.code+' · Client v'+PROTOCOL+'. Private rooms are hidden. Check the address before joining.')
      }
      case 'promote':h.room()?.promote();return;
      case 'propose':try{
        workshop(this.studio.grid);h.room()?.share(this.studio.grid);return this.say('Shared. Everyone must ready up again.')
      }catch(e){return this.say((e as Error).message)}
      case 'recent':s.server=recentServers()[Number(v)]??s.server;h.persist();this.draw();h.rooms();return;
      case 'follow': {const n=h.room();if(n)n.follow=Number(v);return h.resume();}
      case 'remove-peer':h.room()?.remove(Number(v));return;
      case 'ballot':h.room()?.ballot({op:this.val('vote-job'),hero:this.val('vote-kit'),diff:Number(this.val('vote-diff')),m:Number(this.val('vote-site')),ready:v==='yes'});return;
      case 'dispatch':h.room()?.dispatch();return;
      case 'watch':return h.join(this.val('code'),this.val('jpass'),true);
      case 'remote':
      case 'host': {
        const pass = this.root.querySelector<HTMLInputElement>('#pass')?.value ?? '';
        if (!validRoomPassword(pass)) return this.say(PASSWORD_HELP);
        return h.host(this.val('room'), pass, !this.root.querySelector<HTMLInputElement>('#priv')?.checked, a === 'remote');
      }
      case 'join': return h.join(v || this.val('code'), this.val('jpass')); case 'rooms': return h.rooms();
      case 'bot': h.addBot(); return this.draw(); case 'nobot': h.dropBot(); return this.draw(); case 'full': return h.fullscreen(); case 'fps': s.opt.fps = !s.opt.fps; h.persist(); return this.draw(); case 'low': s.opt.low = !s.opt.low; s.opt.detail=s.opt.low?0:1; h.apply(); h.persist(); return this.draw();
      case 'erase': if (this.wait !== 'erase') { this.wait = 'erase'; this.draw(); this.erasing = window.setTimeout(() => { if (this.wait === 'erase') { this.wait = ''; this.draw(); } }, 3500); } else { this.disarm(); const done = h.erase(); this.draw(); this.say(done ? 'Progress erased.' : 'Nothing was erased. ' + h.store.warning); } return;
      case 'bind': this.wait = v; this.draw(); this.capture((c) => { this.capture(null); this.wait = ''; if (c !== 'Escape') { for (const k of ACTIONS) s.binds[k] = s.binds[k].filter((x) => x !== c); s.binds[v as Action] = [c, ...s.binds[v as Action]].slice(0, 2); h.persist(); } this.draw(); }); return;
      case 'unbind': for (const k of ACTIONS) s.binds[k] = [...DEFAULT_BINDS[k]]; h.persist(); return this.draw();
    }
  }
  // A snapshot is just 98 characters. A full clear is one undoable action.
  private changeGrid(grid: string | undefined, undoing?: boolean) {
    const save = this.h.save;
    if (!grid || save.grid === grid) return;
    if (undoing === undefined) this.redo = [];
    const stack = undoing ? this.redo : this.undo;
    stack.push(save.grid);
    if (stack.length > 50) stack.shift();
    const before = save.grid;
    save.grid = grid;
    this.h.persist();
    // Keep the focused cell and scroll position while painting.
    this.root.querySelectorAll<HTMLElement>('[data-a=paint]').forEach((cell, at) => {
      if (before[at] === grid[at]) return;
      cell.className = 'tile mat' + grid[at];
      cell.setAttribute('aria-label', 'Tile ' + (at + 1) + ' ' + materials[Number(grid[at])]);
    });
    this.updateYard();
  }
  private updateYard() {
    this.root.querySelector<HTMLButtonElement>('[data-a=undo-grid]')!.disabled = !this.undo.length;
    this.root.querySelector<HTMLButtonElement>('[data-a=redo-grid]')!.disabled = !this.redo.length;
    const status = this.root.querySelector<HTMLElement>('#yard-status')!;
    status.textContent = tileSummary(this.h.save.grid) + ' · ' + (this.h.store.warning || 'Saved on this device');
    status.classList.toggle('warn', !!this.h.store.warning);
  }
  private missingStamps() {
    const { cleared, book } = this.h.save, next = unlockedTo(cleared);
    return stampMissions.filter(m => (m.id <= next || cleared.includes(m.id)) && !book.stamps[contractFor(m.id).id]);
  }
  private reveal(id: number) {
    this.region = MISSIONS[id - 1].region;
    this.draw();
    this.previewMission(id);
  }
  private previewMission(id: number) {
    const node = this.root.querySelector<HTMLElement>('[data-a=launch][data-v="' + id + '"]');
    if (!node || node.matches(':disabled')) return;
    this.root.querySelectorAll('.node').forEach(b => b.classList.toggle('selected', b === node));
    const plan = this.root.querySelector<HTMLElement>('#plan')!;
    plan.innerHTML = this.plan(id) + '<button type="button" class="hot" data-a="deploy" data-v="' + id + '">Play ' + esc(MISSIONS[id - 1].name) + '</button>';
    paintPrints(plan);
    if (!this.h.info().touch) plan.querySelector('button')!.focus({ preventScroll: true });
    plan.scrollIntoView({ block: 'nearest' });
  }
  private record(id:number|string,diff=this.h.save.rules.diff):string {
    const lines=this.h.save.book.runs;
    const current=[false,true].map(ai=>{
      const line=lines[recordKey(id,diff,ai)];
      return line?(ai?'AI ':'')+['','Bronze','Silver','Gold'][line.medal]+' / '+clock(line.best)+(line.clean?' / Clean '+clock(line.clean):'')+' / '+line.rescued+' saved'+(line.high===undefined?'':' / Best '+line.high):'';
    }).filter(Boolean).join('<br>')||'Play';
    if(typeof id==='string' && id.endsWith('-v2')){
      const previous=this.record(id.slice(0,-3),diff);
      if(previous!=='Play') return current+'<br>Prior rules / '+previous;
    }
    return current;
  }
  /** The region as a drawn site plan: one route, one marker per mission. */
  private map(reg:number,next:number):string {
    const s=this.h.save, list=MISSIONS.filter(m=>m.region===reg), n=list.length;
    const at=(k:number)=>[8.5+83*k/(n-1),[61,38,65,37,61,38,64,38][k]];
    const line=(from:number,to:number)=>list.slice(from,to).map((_,k)=>at(from+k).join(',')).join(' ');
    const reached=list.filter(m=>m.id<=next).length, focus=list.find(m=>m.id===next)??list[0];
    return `<div class="map" data-reg="${reg}"><canvas width="640" height="220" aria-hidden="true"></canvas>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line(0,n)}"/><polyline class="done" points="${line(0,reached)}"/></svg>
      ${list.map((m,k)=>{
        const open=m.id<=next||s.cleared.includes(m.id), lines=[false,true].map(ai=>s.book.runs[recordKey(m.id,s.rules.diff,ai)]?.medal??0), best=Math.max(...lines);
        return `<button type="button" data-a="launch" data-v="${m.id}" ${open?'':'disabled'} style="left:${at(k)[0]}%;top:${at(k)[1]}%" class="node ${m.id===next?'hot':''} ${m.music==='boss'||m.music==='final'?'boss':''} medal${best}" aria-describedby="plan">
          <span class="markers" aria-hidden="true">${m.id===next&&s.cleared.length<MISSIONS.length?sprite('p/'+s.hero):''}${(encounters[m.id]??[]).map(id=>sprite('pin/'+id)).join('')}</span>
          <b>${m.id}</b><i>${m.name}</i></button>`;
      }).join('')}</div><div id="plan" aria-live="polite">${this.plan(focus.id)}</div>`;
  }
  private plan(id:number):string {
    const m=MISSIONS[id-1],spec=contractFor(id),rivals=encounters[id];
    const faces=rivals??[m.reward.startsWith('hero:')?m.reward.slice(5):this.h.save.hero];
    return `<div class="dispatch">
      <div class="crew-prints">${faces.map(k=>print(k,120)).join('')}</div>
      <div><h2>${m.id}. ${m.name}<span>${this.record(id)}</span></h2>
      <p>${m.brief} ${rivals?intel[rivals[0]]:''}</p>
      <p class="dim">Set piece · ${setPiece(id)}<br>Contract · ${contractName(id)}${spec.revised?(this.h.save.book.stamps[spec.id]?' · Stamped':' · New challenge'):''}</p></div></div>`;
  }
  private paint(): void {
    const el=this.root.querySelector<HTMLElement>('.map'), cv=el?.querySelector('canvas'); if(!el||!cv) return;
    const c=cv.getContext('2d')!; c.imageSmoothingEnabled=false;
    printArt(c,'region/'+el.dataset.reg,0,0,640,220);
    c.fillStyle='rgba(23,17,31,.42)'; c.fillRect(0,0,640,220);
    const show = (e: Event) => {
      const node = (e.target as HTMLElement).closest<HTMLElement>('[data-a=launch]');
      if (!node || this.h.info().touch) return;
      // Don't dismiss an explicit preview while crossing the map to reach Play.
      const selected = el.querySelector('.selected');
      if (selected && e.type === 'pointerover') return;
      selected?.classList.remove('selected');
      const plan = this.root.querySelector('#plan')!;
      plan.innerHTML = this.plan(Number(node.dataset.v));
      paintPrints(plan);
    };
    el.addEventListener('focusin',show); el.addEventListener('pointerover',show);
  }
  private val(id: string): string { return (this.root.querySelector('#' + id) as HTMLInputElement | null)?.value.trim() ?? ''; }
  private roomList(): string { return this.rooms.length ? this.rooms.map((r) => `<button type="button" class="room" data-a="join" data-v="${esc(r.code)}" ${r.n > 3 || !!r.v&&r.v!==PROTOCOL ? 'disabled' : ''}><b>${esc(r.name)}</b><span>${r.m ? esc(MISSIONS[r.m - 1]?.name ?? '') : 'Home turf'}</span><span>${esc(r.code)} · ${r.n}/4 players · ${r.viewers??0}/2 watching · v${r.v??'?'}${r.lock ? ' locked' : ''}</span></button>`).join('') : '<p class="dim">No open rooms on this server yet.</p>'; }
  draw(): void {
    const h = this.h, s = h.save, i = h.info(), b = (a: string, t: string, v = '', c = '') => `<button type="button" data-a="${a}" data-v="${v}" class="${c}">${t}</button>`, msg = `<p class="msg" role="status">${esc(this.msg)}</p>`, back = b('back', 'Back', '', 'quiet'); let x = '';
    switch (this.screen) {
      case 'crew': x=gallery(s,this.previewHero);break;
      case 'album': x=poster(s,this.printId);break;
      case 'video':
        x=`<section><h1>Picture</h1><div class="duo">${presets.map((q,i)=>b('preset',q,String(i),s.opt.detail===i?'hot':'')).join('')}</div>
          <label class="sl">Debris<input type="range" data-o="particles" min="0" max="1" step="0.05" value="${s.opt.particles}"></label>
          ${(['lighting','weather','flash','reduced'] as const).map((k,i)=>b('visual',['Light spill','Weather','Screen flash','Reduced motion'][i]+' / '+(s.opt[k]?'On':'Off'),k)).join('')}
          <p class="dim">Low skips light spill and weather. Reduced motion suppresses shake and flashes.</p>${back}</section>`;break;
      case 'title': x = `<div class="cover">
        ${print(s.hero,512)}
        <div class="masthead">
          <canvas width="330" height="116" data-sprite="logo" aria-label="Rubble Republic"></canvas>
          <div><canvas id="runner" width="32" height="32" aria-hidden="true"></canvas><div><strong>${HERO[s.hero].name}</strong>
          <small>${s.cleared.length} / ${SITE_COUNT} cleared · ${workers(s.book)} workers home</small></div></div>
          <div class="shifts" aria-hidden="true">${MISSIONS.map(m=>s.cleared.includes(m.id)?'<i class="done"></i>':'<i></i>').join('')}</div>
        </div></div><nav class="menu">${s.cleared.length ? b('continue', `Continue <small>${s.cleared.length}/${SITE_COUNT} cleared</small>`, '', 'hot') : b('go', 'Start digging', 'new', 'hot')}<div class="duo">${b('go','Mission board','board')}${b('go','Crew','crew')}</div><div class="duo">${b('go','Same screen','same')}${b('go','Online','friends')}</div>${s.cleared.length ? b('go', 'New republic', 'new') : ''}${b('go', 'Controls', 'how')}${b('go', 'Options', 'opts')}${h.store.warning ? b('go','Save &amp; recovery','recovery') : ''}${h.app ? b('exit', 'Quit', '', 'quiet') : ''}</nav>${msg}`; break;
      case 'board': {
        const next=unlockedTo(s.cleared), reg=this.region>=0?this.region:MISSIONS[next-1].region;
        const total = workers(s.book), earned = stampMissions.filter(m => s.book.stamps[contractFor(m.id).id]).length;
        const stampCount = earned + ' of ' + stampMissions.length;
        const missing = this.missingStamps().length;
        x=`<section class="wide board"><header><h1>Mission board</h1>
          <div class="duo">${b('go','Special jobs','jobs')}${b('go','Crew & gear','gear')}</div></header>
          <h2>${REGIONS[reg].name} <span>${DIFF[s.rules.diff][0]} / ${s.cleared.length} of ${SITE_COUNT}</span></h2>
          <div class="regions">${REGIONS.map((_,k)=>b('region','0'+(k+1),String(k),'card '+(reg===k?'on':''))).join('')}</div>
          <div class="duo routes">
            ${s.cleared.length < MISSIONS.length ? b('find-next', 'Next mission · ' + next) : '<p>Campaign complete</p>'}
            ${missing ? b('find-stamp', 'Find stamp · ' + stampCount) : '<p>Stamps · ' + stampCount + '</p>'}
          </div>
          ${this.map(reg,next)}
          <p class="dim">${total} rescued at Home Turf. Gold needs the contract and zero deaths or retries.</p>
          <div class="row">${back}${b('go','Build a test yard','yard')}${b('go','Site workshop','studio')}</div></section>`;
        break;
      }
      case 'mix': {
        if(this.site>unlockedTo(s.cleared))this.site=1;
        const job=remix(this.site,this.mix),plus=remix(this.site,this.mix,true);
        x=`<section class="wide"><h1>Built to Break</h1>
          <p>Choose a site and stack any rules. Some combinations can make a site impossible. Each combination has separate records.</p>
          <label>Site<select id="mix-site">${MISSIONS.slice(0,unlockedTo(s.cleared)).map(q=>`<option value="${q.id}" ${this.site===q.id?'selected':''}>${q.id}. ${q.name}</option>`).join('')}</select></label>
          <div class="duo">${LABELS.map((label,j)=>b('mix',(this.mix&(1<<j)?'ON / ':'')+label,String(j),'card '+(this.mix&(1<<j)?'on':''))).join('')}</div>
          ${b('start-mix','Play challenge / '+this.record(job.key),'remix','hot')}
          <h2>New Game Plus</h2><p>Reinforcements, new patrols, weather and boss escorts. Continue through the next sites with these rules.</p>
          ${plusReady(s.cleared)?b('start-mix','Start NG+ / '+this.record(plus.key),'plus'):'Clear the original 40 missions to unlock.'}${msg}${back}</section>`;break;
      }
      case 'party':{
        x=`<section class="wide"><h1>Crew events</h1><p>${i.online?'Host starts a round for the room.':'Practice solo, press F2 for two on keyboard or Start on another pad.'}</p>
        ${b('evening','Crew evening · Derby → Relay → Double Trouble <small>Finish Derby on the left or right to choose the route. '+this.record(evening().key)+'</small>')}
        ${PARTIES.map(id=>b('party',`<strong>${events[id][0]}</strong><br>${events[id][1]}<br><small>${this.record(party(id).key)}</small>`,id,'card')).join('')}${back}</section>`;break;
      }
      case 'studio':{
        x=`<section class="studio"><h1>Site workshop / 28 x 12</h1>
          ${this.studio.html()}<div class="row">${b('site-undo','Undo')}${b('site-undo','Redo','redo')}${b('starter','Example')}${b('test-site','Play test','','hot')}</div>
          <div class="row">${b('share-site','Export site')}<label>Import site<input type="file" id="blueprint" accept="application/json,.json"></label>${back}</div>${msg}</section>`;break;
      }
      case 'jobs': {
        const now=Date.now();
        x=`<section class="wide board"><h1>Special jobs</h1><h2>Home Turf / Training</h2><div class="row">${drills.map((name,i)=>b('drill',name,i+'')).join('')}</div><p class="dim">Practice freely. Retry resets the drill. Anchor with the winch, then Down + belt + Special to brace or release.</p><p class="dim">Separate records. Weekly crews get the same seed and hero on Normal every Monday UTC.</p>
          <div class="duo">${b('go','Challenges & NG+','mix')}${b('go','Crew events','party')}</div>
          <h2>Aftershocks</h2>${b('shock',aftershocks().brief+'<small>'+this.record(aftershocks().key)+'</small>')}
          <h2>Circuits / Board after each fight</h2><div class="duo">${Object.entries(circuits).map(([key,c])=>b(key==='classic'?'job':'circuit',c.name+' · '+c.sites.length+' fights <small>'+this.record(c.key)+'</small>',key==='classic'?'rush':key)).join('')}</div>
          <h2>Port week · ${HERO[portWeek(now).hero].name}</h2><p>${portWeek(now).brief}</p>
          <div class="duo">${b('port-job',portWeek(now).name+'<small>'+this.record(portWeek(now).key,1)+'</small>')}${b('port-job','Practice unscored','practice')}</div>
          ${MODES.filter(m=>m!=='yard'&&m!=='rush').map(mode=>{
            const job=operation(mode,now);
            return (mode==='dock'?'<h2>Docklands / Guest specialists</h2>':'')+b('job',`<span>${this.record(job.key,mode==='weekly'?1:s.rules.diff)}</span>${job.name}<small>${job.brief} ${job.hero?HERO[job.hero].name:''}</small>`,mode);
          }).join('')}${back}</section>`;break;
      }
      case 'gear': {
        const total=workers(s.book);
        x=`<section class="wide"><h1>Crew & gear</h1><p>Complete a contract for a blue helmet lamp. Finish three campaign missions as a hero to earn their gold chevrons. A replay counts.</p>
          <h2>Expert marks · zero deaths or retries</h2>
          ${['2 · Crush the booth with a crew drop','13 · Clear the cart route before arrival','29 · Release the crane within 10s of the last anchor'].map((name,i)=>'<p>'+(s.book.expert?.includes([2,13,29][i])?'★ ':'○ ')+name+'</p>').join('')}
          <h2>Company Line / Ticket case</h2><p>${MISSIONS.slice(40).map(m=>s.cleared.includes(m.id)?m.reward.slice(6):'—').join(' · ')}</p>
          ${b('badge','Show earned gear / '+(s.book.badge?'On':'Off'))}
          <div class="two">${heroesFor(s.cleared).map(id=>`<p>${HERO[id].name} &middot; ${s.book.mastery[id]??0} clears · ${(s.book.mastery[id]??0)>=3?'Chevrons earned':(3-(s.book.mastery[id]??0))+' to chevrons'}</p>`).join('')}</div>
          <h2>Achievements</h2><div class="two">${achievements(s.book).map(q=>`<p>${q.earned?'★':'☆'} ${q.name}<br><small>${q.goal}</small></p>`).join('')}</div>
          <h2>Home Turf / ${total} rescued</h2><p>Best rescue counts restore the tool shed at 1, the clinic at 4 and the canteen at 8.</p>
          <p class="dim">Best medal, fastest time and most rescues are independent records for each difficulty. AI runs are listed separately. Silver needs a contract or a clean run.</p>${back}</section>`;break;
      }
      case 'yard': {
        x=`<section class="wide"><h1>Test yard</h1><p>Pick a material and paint. Air erases tiles. Practice earns no rewards.</p>
          <div class="row">${materials.map((m,k)=>b('brush',m,String(k),'card '+(this.brush===k?'on':''))).join('')}</div>
          <div class="yard">${[...s.grid].map((cell,k)=>`<button type="button" data-a="paint" data-v="${k}" aria-label="Tile ${k+1} ${materials[Number(cell)]}" class="tile mat${cell}"></button>`).join('')}</div>
          <div class="row yard-tools">${b('undo-grid','Undo')}${b('redo-grid','Redo')}${b('cleargrid','Clear grid','','quiet')}</div>
          <p id="yard-status" class="dim" role="status"></p>
          <div class="row">${b('job','Play test yard','yard','hot')}${back}</div></section>`;break;
      }
      case 'same': x = `<section class="wide"><h1>Same screen</h1><p>Two players can share one keyboard. F2 adds or removes the second player in game.</p><div class="two"><div><h2>P1 / Left</h2><p>WASD move<br>Space jump<br>F fire, G special, H dig</p></div><div><h2>P2 / Right</h2><p>Arrows move<br>Enter jump<br>Quote fire, semicolon special, L dig</p></div></div>
        ${b('pair','Share a keyboard','','hot')}<h2>Gamepads / <span><span id="pad-count">${i.pads}</span> connected</span></h2>
        <p>Press a button to wake each pad. In play, press Menu or Options on extra pads to join. Up to four players.</p>
        ${b('continue','Start with gamepads <small>P1 uses the first controller.</small>')}${b('mixed','Keyboard + gamepads <small>P1 uses the keyboard. Any pad can join.</small>')}${back}</section>`; break;
      case 'kits': x=`<section class="wide"><h1>Crew kits</h1>${i.kits.map(({id,slot,keys})=>{
        const kit=HERO[id]; return `<h2>P${slot+1} / ${kit.name} / ${WEAPONS[kit.weapon].name}</h2><p>${esc(keys.spec)} &middot; ${kit.specName} &mdash; ${kit.specDesc}<br>${kit.pasName} &mdash; ${kit.pasDesc}</p>`;
      }).join('')}${i.mission?`<p>Optional contract &middot; ${i.challenge}</p>`:''}${back}</section>`;break;
      case 'discard':
        x = `<section><h1>Discard progress?</h1>
          <p class="warn" role="alert">Starting over permanently discards unsaved clears, records, stamps and mastery. Export your progress first to keep a copy.</p>
          <p>Current campaign · ${s.cleared.length} clears · ${Object.keys(s.book.runs).length} records</p>
          ${b('export', 'Export progress', '', 'hot')}${back}
          ${b('discard-new', this.unsaved ? 'Discard and play without saving' : 'Discard and start over', '', 'bad')}
        </section>`;
        break;
      case 'new':
        x = `<section><h1>New republic</h1>
          ${!this.unsaved && hasCampaign(s) ? '<p class="warn">Confirming replaces campaign clears, records, stamps and mastery. Your settings and test yard stay.</p>' : ''}
          ${!this.unsaved && h.store.damaged ? '<p class="warn">Your stored save is damaged. Confirming starts a new one and sets the damaged copy aside.</p>' : ''}
          ${this.unsaved ? '<p class="warn" role="alert">This campaign will not be saved. Your on-device save stays untouched. ' + esc(this.unsaved) + '</p>' : ''}
          ${h.store.hasUnsavedCampaign(s) ? '<p class="warn" role="alert">Starting over discards unsaved campaign progress. Export it first to keep a copy.</p>' + b('export', 'Export progress') : ''}
          <div class="cards">${DIFF.map(([n, d], k) => `<button type="button" data-a="diff" data-v="${k}" class="card ${this.draft.diff === k ? 'on' : ''}" aria-pressed="${this.draft.diff === k}"><b>${n}</b><span>${d}</span></button>`).join('')}</div>${b('lock', `Hero swaps: ${this.draft.lock ? 'off' : 'on'} <small>${this.draft.lock ? 'you keep the hero you picked' : 'rescues and respawns change your hero'}</small>`)}<div class="row">${b('new', this.unsaved ? 'Play without saving' : 'Declare independence', '', 'hot')}${back}</div></section>`; break;
      case 'lobby': {
        const room=h.room();if(!room)return this.back();
        const pick=room.lobby[room.slot],state=room.rb.s,hero=pick?.hero??state.players[room.slot]?.start;
        const option=(id:string|number,label:string,value:string|number)=>`<option value="${id}" ${id===value?'selected':''}>${esc(label)}</option>`;
        this.roomView = this.lobbyView(room);
        const jobs=[['campaign','Campaign'],['weekly','Weekly · fixed kit'],['port','Port week · fixed kit'],...(plusReady(state.cleared)?[['plus','NG+ · extra reinforcements']]:[]),
          ...PARTIES.map(id=>[id,events[id][0]]),['evening','Three-round crew evening'],...(room.blueprint?[['studio','Workshop · practice']]:[])];
        this.rosterMarkup = this.crewStatus();
        x=`<section class="wide"><h1>Room ${esc(room.code)} / ${Math.round(room.rtt)} ms</h1>
          <div id="crew-status">${this.rosterMarkup}</div>
          ${room.blueprint?`<p>Workshop v1 · 1–4 players · Practice only</p><div style="display:grid;grid-template-columns:repeat(28,6px)">${[...room.blueprint].map(k=>'<i style="height:6px;background:'+(PALETTE[k]?.[1]??'#000')+'"></i>').join('')}</div>`:''}
          ${room.watching?b('follow','Watch the crew','-1')+(state.phase==='hub'?b('promote','Take a free seat'):''):state.phase==='hub'?`
          <p>Every player votes. Ties favor the host. Confirm again after changing a vote.</p>
          ${i.host?b('propose','Share my Workshop map'):''}
          <label>Job<select id="vote-job">${jobs.map(([id,title])=>option(id,title,pick?.op??'campaign')).join('')}</select></label>
          <label>Hero<select id="vote-kit">${heroesFor(state.cleared).map(id=>option(id,HERO[id].name,hero)).join('')}</select></label>
          <label>Site<select id="vote-site">${MISSIONS.slice(0,unlockedTo(state.cleared)).map(q=>option(q.id,q.id+'. '+q.name,pick?.m??unlockedTo(state.cleared))).join('')}</select></label>
          <label>Difficulty<select id="vote-diff">${DIFF.map((d,i)=>option(i,d[0],pick?.diff??state.rules.diff)).join('')}</select></label>
          <div class="row">${b('ballot','Submit & ready','yes','hot')}${b('ballot','Wait','no')}${i.host?b('dispatch','Launch vote'):''}</div>`:'<p>Vote for the next site back at the hub.</p>'}
          ${msg}<div class="row">${back}</div></section>`;break;
      }
      case 'friends': x = `<section class="wide">
        <h1>Online play</h1>
        <div class="two">
          <label>Your name<input id="name" maxlength="14" value="${esc(s.name)}" autocomplete="off"></label>
          <label>Server address<input id="server" maxlength="200" value="${esc(s.server)}" placeholder="${h.app || window.RR_ASSETS ? 'Host or IP and port' : esc(location.host)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        </div>
        <p class="dim">${h.app ? 'Host locally for friends on your network. For internet play, enter the shared HTTPS address and choose Open on server.' : window.RR_ASSETS ? 'Enter a shared server address to play online.' : 'Leave the address blank to play on this server. Everyone must use the same server.'}</p>
        <div class="two">
          <form><h2>Host</h2>
            <label>Room name<input id="room" maxlength="24" value="${esc((s.name || 'Digger') + "'s pit")}" autocomplete="off"></label>
            <label>Password, if you want one<input id="pass" type="password" maxlength="24" autocomplete="off"></label>
            <label class="sw"><input type="checkbox" id="priv"> Hide from the room list</label>
            ${b('host', h.canHost ? 'Host on this computer' : 'Open a room', '', 'hot')}
            ${h.canHost ? b('remote', 'Open on server') : ''}
            <small>Share your password separately. Leaving a desktop-hosted room closes its server.</small>
          </form>
          <form><h2>Join</h2>
            <label>Paste invite<input id="invitation" maxlength="256" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
            ${b('parse-invite','Use invite','','tiny')}
            <label>Room code<input id="code" maxlength="5" placeholder="ABCDE" autocomplete="off" autocapitalize="characters"></label>
            <label>Password<input id="jpass" type="password" maxlength="24" autocomplete="off"></label>
            ${b('join', 'Join with code', '', 'hot')}${b('watch','Spectate')}
          </form>
        </div>
        ${msg}
        ${recentServers().length ? '<h2>Recent servers</h2><div class="row">'+recentServers().map((v,i)=>b('recent',esc(v),String(i),'tiny')).join('')+'</div>' : ''}
        <h2>Open rooms ${b('rooms', 'Refresh', '', 'tiny')}</h2><div id="rooms">${this.roomList()}</div>
        <div class="row">${back}</div></section>`; break;
      case 'recovery': {
        const incoming = this.preview;
        const undo = h.store.damaged ? 'The damaged copy will be set aside. Your previous backup stays.' : 'Any previous progress will be kept as a backup.';
        const controls = h.store.sessionOnly
          ? this.enabling
            ? `<p class="warn">Replace progress on this device and turn on automatic saving? ${undo}</p>
               <div class="duo">${b('cancel-save','Cancel','','quiet')}${b('confirm-save','Save now','','bad')}</div>`
            : b('enable-save','Enable saving')
          : h.store.warning ? b('retry-save','Retry saving') : '';
        x=`<section><h1>Save &amp; recovery</h1><p class="warn">${esc(h.store.warning)}</p>
        <p>Current session · ${s.cleared.length} clears · ${Object.keys(s.book.runs).length} records · ${tileSummary(s.grid, 'yard tile')}</p>
        ${b('export','Export progress')}${controls}
        ${h.store.sessionOnly ? '<p>Reload to leave temporary play. Export first to keep this session.</p>' :
          i.crew ? '<p>Return to the title to restore a save.</p>' : `
        <label>Choose a local save<input id="restore-file" type="file" accept=".json,application/json"></label>
        ${b('previous','Preview previous backup')}
        ${incoming ? `<p class="warn">Replace clears, medals, mastery and Test Yard with ${incoming.cleared.length} clears and ${Object.keys(incoming.book.runs).length} records? The incoming yard has ${tileSummary(incoming.grid)}. ${undo} Settings and controls stay.</p>
        <div class="duo">${b('cancel-restore','Cancel','','quiet')}${b('confirm-restore','Replace progress','','bad')}</div>` : ''}`}
        ${msg}${back}</section>`;
        break;
      }
      case 'opts': x = `<section><h1>Options</h1>${([['sfx', 'Sound effects'], ['ambience', 'Ambience'], ['music', 'Music'], ['shake', 'Screen shake']] as const).map(([k, n]) => `<label class="sl">${n}<input type="range" min="0" max="1" step="0.05" data-o="${k}" value="${s.opt[k]}"></label>`).join('')}${b('go','Picture & accessibility','video')}${b('visual','Local story voice / '+(s.opt.speech?'On':'Off'),'speech')}${s.opt.speech?'<p>Uses an installed English voice if available. Captions stay on.</p>':''}${b('soundcheck', 'Test sound effects')}${b('low', `Quick preset / ${presets[s.opt.detail]}`)}${b('fps', `Show frame rate: ${s.opt.fps ? 'on' : 'off'}`)}${b('full', 'Toggle full screen')}${b('go','Save &amp; recovery','recovery')}${(s.cleared.length || Object.keys(s.book.runs).length) && !i.crew && !h.store.sessionOnly ? b('erase', this.wait === 'erase' ? 'Press again to erase' : 'Erase progress', '', 'bad') : ''}${msg}<div class="row">${back}</div></section>`; break;
      case 'how': x = `<section class="wide"><h1>Controls</h1><div class="two"><div><h2>Keyboard ${b('unbind', 'Reset', '', 'tiny')}</h2><table>${ACTIONS.map((a) => `<tr><th>${LABEL[a]}</th><td><button type="button" data-a="bind" data-v="${a}" class="key">${this.wait === a ? 'press a key' : s.binds[a].map(keyName).map(esc).join(' or ')}</button></td></tr>`).join('')}</table></div><div><h2>Xbox / PlayStation</h2>
        <table><tr><th>Move</th><td>Left stick or D-pad</td></tr><tr><th>Jump</th><td>A / Cross</td></tr>
        <tr><th>Fire</th><td>X or RT / Square or R2</td></tr><tr><th>Special</th><td>Y or RB / Triangle or R1</td></tr>
        <tr><th>Melee</th><td>B / Circle</td></tr><tr><th>Taunt / belt</th><td>LB / L1</td></tr>
        <tr><th>Reserve</th><td>LT / L2</td></tr><tr><th>Orders</th><td>Left stick click / L3</td></tr>
        <tr><th>Skip</th><td>View / Share or Create</td></tr><tr><th>Menu / join</th><td>Menu / Options</td></tr></table>
        <p>Solo and online use the first pad. In menus, move up or down, select with A or Cross and go back with B or Circle.</p>
        <h2>Same screen, up to 4</h2><p>Choose Keyboard + gamepads to keep P1 on the keyboard. In a local game press Menu or Options on an extra pad to join. For two on one keyboard press F2: left side uses WASD, Space, F, G, H. Right side uses arrows, Enter, quote, semicolon, L.</p><h2>Tool belt</h2><p>Hold Taunt (T, / for P2, LB or !) + Melee to cycle. Special uses the tool. Winch a wall before cutting its base or pull twice. Remote plants then detonates. Concrete builds cover, Down builds a bridge. Magnet pulls, Down pushes.</p><p>Taunt + Fire for alternate shots. Aim up or down. Taunt + Jump to slide, mantle, boost a mate or donate a reserve life. Add Down midair to slam. Tap Taunt or Q to ping. Hold Q or left stick and aim for orders. Winch + Up aims high. Tap with Up to go, Down for help.</p><p>1 / 3 / 6 / 10 clears grant faster shots, reserve special (R, LT or ALT), faster tools and faster moves. Disabled on weekly jobs.</p><h2>Hands on</h2><p>Tap Melee to strike: every hero hits differently. Hold it next to someone to lift them. Let go to throw. Aim with Up or Down.</p><h2>Wrecking</h2><p>Cut a tower at its feet and it falls away from the cut. Whatever it lands on goes too. Shoot ropes, tanks and pipe rollers.</p><h2>Moving</h2><p>Push into a wall and hold Jump to climb. Down and Melee digs under you. Up uses doors and mechs. Press Tab to skip a scene.</p></div></div><div class="row">${back}</div></section>`; break;
      case 'pause': x = `<section><h1>${i.online?'Room menu':'Paused'}</h1>${i.online?`<p class="warn">Play continues while this menu is open.${i.builtIn?' Leaving closes this server for everyone.':''}</p>${b('go','Roster & voting','lobby')}${i.host&&!i.mission?b('go','Crew events','party'):''}${b('invite','Copy invite')}`:''}${i.online ? `<p class="code">Room code <b>${esc(i.code)}</b></p>${i.lan.length ? `<p class="dim">Friends on your network join ${i.lan.map((a) => `<b>${esc(a)}</b>`).join(' or ')}</p>` : i.builtIn ? `<p class="dim">LAN address unavailable. Server port <b>${i.builtInPort}</b></p>` : ''}` : ''}<nav class="menu">${b('resume', 'Resume', '', 'hot')}${h.store.warning ? b('go','Save &amp; recovery','recovery') : ''}${!i.online&&i.playing?b('go','Site workshop','studio'):''}${b('go','Crew kits','kits')}${i.playing && i.host ? b('retry', i.flag?'Retry from last flag':'Restart mission') : ''}${i.mission && i.host ? b('hub', 'Return home') : ''}${!i.online&&!i.mission?b('go','Mission board','board')+b('hub','Regroup at spawn'):''}${!i.won && !i.online && i.kits.length===1 && !i.bots ? b('go', 'Open to friends', 'friends') : ''}${!i.online && i.crew < 4 ? b('bot', 'Add an AI teammate') : ''}${i.bots ? b('nobot', 'Dismiss an AI teammate') : ''}${b('go', 'Controls', 'how')}${b('go', 'Options', 'opts')}${b('quit', i.online ? 'Leave the room' : 'Quit to title', '', 'quiet')}</nav>${msg}</section>`; break;
    }
    const keep = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.a + '|' + document.activeElement.dataset.v : '';
    const viewport = this.screen === 'studio' ? this.root.querySelector('.site-viewport') : null;
    const left = viewport?.scrollLeft, top = viewport?.scrollTop;
    this.root.innerHTML = x; this.root.className = 'on s-' + this.screen; if (this.screen === 'board') this.paint();
    paintPrints(this.root);paintSprites(this.root);
    if(this.screen==='crew'||this.screen==='title')this.animate(0);
    if (viewport) this.root.querySelector('.site-viewport')?.scrollTo({ left, top });
    if (this.screen === 'yard') this.updateYard();
    if (!i.touch) (([...this.root.querySelectorAll<HTMLElement>('button')].find((q) => q.dataset.a + '|' + q.dataset.v === keep) ?? this.root.querySelector<HTMLElement>('.hot') ?? this.root.querySelector<HTMLElement>('button')))?.focus({ preventScroll: true });
  }
}
