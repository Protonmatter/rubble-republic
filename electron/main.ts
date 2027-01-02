// Desktop shell. Runs the lobby server in-process when the player hosts.
import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { join } from 'node:path';
import { startServer, lanAddresses } from '../src/server/server.ts';
let win: BrowserWindow | null = null, srv: Awaited<ReturnType<typeof startServer>> | null = null;
const web = join(__dirname, '..', 'web');
if (!process.argv.includes('--multi') && !app.requestSingleInstanceLock()) app.quit();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
function open(): void {
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 640, minHeight: 360, backgroundColor: '#17111f', autoHideMenuBar: true, title: 'Rubble Republic', icon: join(web, 'assets', 'icon.png'), webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  win.setMenu(null); void win.loadFile(join(web, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault()); win.on('closed', () => { win = null; });
}
ipcMain.handle('host', async (_e, port: unknown) => { if (!srv) { const p = Number(port) || 7777; try { srv = await startServer({ port: p, dir: web, quiet: true }); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e; srv = await startServer({ port: 0, dir: web, quiet: true }); } } return { port: srv.port, lan: lanAddresses() }; });
async function stopServer() { const s = srv; srv = null; await s?.close(); }
ipcMain.handle('stop', stopServer);
ipcMain.on('quit', () => app.quit());
void app.whenReady().then(() => { open(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); }); });
app.on('second-instance', () => { win?.show(); win?.focus(); });
app.on('window-all-closed', () => { void stopServer(); if (process.platform !== 'darwin') app.quit(); });
