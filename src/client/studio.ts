import { W, H, starter, blueprint, PALETTE } from '../content/break.ts';

const key = 'rr.workshop.v1';
type Slot={name:string;grid:string};
const valid=(grid:unknown):grid is string=>typeof grid==='string'&&grid.length===W*H&&[...grid].every(k=>Object.hasOwn(PALETTE,k));
const safeName=(name:string)=>name.replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,22)||'My site';
export class Studio {
  private slots:(Slot|null)[]=[null,null,null,null];
  private previous='';
  private passed='';
  selected=0;
  picking=false;
  get verified(){return this.passed===this.grid}
  confirm(grid:string){
    if(grid!==this.grid)return;
    this.passed=grid;this.save()
  }
  storeSlot(i:number,name:string){
    if(!Number.isInteger(i)||i<0||i>=4)return;
    this.slots[i]={name:safeName(name),grid:this.grid};this.save()
  }
  openSlot(i:number){
    const item=this.slots[i];if(item){this.selected=i;this.set(item.grid)}
  }
  duplicate(i:number,dest=this.slots.indexOf(null)){
    const orig=this.slots[i];if(!orig||dest<0||dest>=4||this.slots[dest])throw Error('Choose a saved site and leave a slot free.');
    this.slots[dest]={...orig,name:safeName(orig.name+' copy')};this.selected=dest;this.save()
  }
  restore(){if(this.previous)this.set(this.previous)}
  testAt(index:number){
    const g=[...this.grid];
    if(g[index]!=='0')throw Error('Pick an empty square with a floor.');
    g[g.indexOf('S')]='0';g[index]='S';
    return blueprint(JSON.stringify({v:1,tiles:g.join('')}))
  }

  grid = starter();
  brush = '1';
  history: string[] = [];
  future: string[] = [];
  warning = '';
  constructor() {
    try {
      const history=JSON.parse(localStorage.getItem(key+'.slots')??'{}');
      this.slots=this.slots.map((_,i)=>{
        const s=history?.slots?.[i];
        return valid(s?.grid)&&typeof s.name==='string'?{name:safeName(s.name),grid:s.grid}:null
      });
      if(valid(history?.previous))this.previous=history.previous;
      if(valid(history?.passed))this.passed=history.passed;
      const raw = localStorage.getItem(key);
      if (raw && raw.length <= 2048) {
        const data = JSON.parse(raw);
        if (
          data.v === 1 &&
          typeof data.tiles === 'string' &&
          data.tiles.length === W * H &&
          [...data.tiles].every((k) => Object.hasOwn(PALETTE, k))
        )
          this.grid = data.tiles;
      }
    } catch {
      this.warning = 'Session only. Export to keep your site.';
    }
  }
  file() {
    return JSON.stringify({ v: 1, tiles: this.grid });
  }
  private save() {
    try {
      localStorage.setItem(key,this.file());
      localStorage.setItem(key+'.slots',JSON.stringify({slots:this.slots,previous:this.previous,passed:this.passed}));
      this.warning = '';
    } catch {
      this.warning = 'Session only. Export to keep your site.';
    }
  }
  set(next: string) {
    if (next === this.grid) return;
    this.history.push(this.grid);
    if (this.history.length > 80) this.history.shift();
    this.future = [];
    this.previous=this.grid;this.grid = next;
    this.save();
  }
  paint(index: number) {
    if (index < 0 || index >= W * H) return;
    const cells = [...this.grid],
      k = this.brush;
    if (k === 'K'||k === 'X' || k === 'S') {
      const old = cells.indexOf(k);
      if (old >= 0) cells[old] = '0';
    }
    if(k==='V'||k==='T'){
      for(let j=0;j<cells.length;j++)if(cells[j]===(k==='V'?'T':'V'))cells[j]=k;
    }
    cells[index] = k;
    this.set(cells.join(''));
  }
  undo(back = true) {
    const last = (back ? this.history : this.future).pop();
    if (!last) return;
    (back ? this.future : this.history).push(this.grid);
    this.previous=this.grid;this.grid = last;
    this.save();
  }
  async read(file: File) {
    if (file.size > 2048) throw Error('Blueprint too large');
    const original = this.grid,
      next = blueprint(await file.text());
    if (this.grid !== original) throw Error('Site changed while importing. Try again.');
    this.set(next);
  }
  download() {
    const raw = this.file();
    blueprint(raw);
    const link = document.createElement('a');
    link.download = 'rubble-site.json';
    link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  html() {
    const colors = Object.entries(PALETTE)
      .map(
        ([k, [name, color]]) =>
          `<button type="button" data-a="material" data-v="${k}" aria-pressed="${this.brush === k}" style="border-bottom:4px solid ${color}">${name}</button>`,
      )
      .join('');
    const grid = [...this.grid]
      .map(
        (k, i) =>
          `<button type="button" data-a="tile" data-v="${i}" aria-label="${(i % W) + 1}, ${1 + Math.floor(i / W)} ${PALETTE[k][0]}" style="background:${PALETTE[k][1]}">${k === '0' ? '' : k}</button>`,
      )
      .join('');
    const goals = [...this.grid].filter((k) => k === 'T').length;
    const saved=[...this.grid].filter(k=>k==='V').length;
    const slots=this.slots.map((s,i)=>`<option value="${i}" ${i===this.selected?'selected':''}>${i+1} · ${s?.name??'Empty'}</option>`).join('');
    return `<div class="row"><select id="studio-slot" aria-label="Local slot">${slots}</select><input maxlength="22" aria-label="Site name" id="studio-label" value="${this.slots[this.selected]?.name??'My site'}">
      <button data-a="slot-save">Save slot</button><button data-a="slot-load">Load</button><button data-a="slot-copy">Duplicate</button>
      <button data-a="site-restore" ${this.previous?'':'disabled'}>Recover previous</button>
      <button data-a="test-here">${this.picking?'Cancel · tap an empty floor':'Test from here'}</button></div>
      <small>${this.verified?'Passed from spawn':this.passed?'Changed since successful test · test again from spawn':'Untested'} · Pick Target or Rescue goal to switch all objectives.</small>
      <div class="materials">${colors}</div><small class="pan-hint">Swipe to move · Tap to paint</small>
    <div class="site-viewport"><div class="site-grid">${grid}</div></div>
    <p>${this.warning} ${goals ? 'Break ' + goals + (goals === 1 ? ' target' : ' targets') + ' then extract' :saved?'Rescue '+saved+' and extract':'Reach extraction'} · S and X need a floor and headroom.</p>`;
  }
}
