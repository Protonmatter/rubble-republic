// Room passwords, player names and invite codes never enter server history.
const key = 'rr.relay-history';
export function recentServers(add = ''): string[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    const list = Array.isArray(items) ? items : [];
    if (add) list.unshift(add);
    const safe = [
      ...new Set<string>(
        list.filter((v): v is string => typeof v === 'string' && /^(wss?:\/\/)?[\w.:[\]-]{1,200}$/i.test(v)),
      ),
    ].slice(0, 4);
    if (add) localStorage.setItem(key, JSON.stringify(safe));
    return safe;
  } catch {
    return [];
  }
}

export function parseInvite(raw:string){
 const m=/^Rubble Republic\s+((?:wss?:\/\/)?[\w.:[\]-]{1,200})\s+Room\s+([A-Z0-9]{5})$/i.exec(raw.trim());
 if(!m)return null;
 try{
  const address=new URL(m[1].includes('://')?m[1]:'ws://'+m[1]);
  if(!address.hostname||address.username||address.password||address.pathname!=='/')return null;
  return {server:m[1],code:m[2].toUpperCase()}
 }catch{return null}
}
