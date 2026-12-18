import { app, ipcMain, type BrowserWindow } from 'electron'
import { IPC, type BluetoothDeviceInfo } from '../shared/api'
import { logLine } from './log'

// Electron has no built-in Web Bluetooth chooser: `requestDevice()` in the renderer fires
// `select-bluetooth-device` here (repeatedly, as scan results arrive). We forward the list to
// the UI and complete the request when the user picks a device (DESIGN.md §4.2).

let pending: ((deviceId: string) => void) | undefined
let preferred: string | null = null
/** A background connect (startup, a controller back from sleep): never show the list. */
let silent = false
let silentTimer: ReturnType<typeof setTimeout> | undefined
/** How long a background connect scans for its device before giving up. */
const SILENT_SCAN_MS = 8_000
/** Address (Electron's device id) of the last picked device, so the UI can tell twin units apart. */
let lastPicked: string | null = null

function finish(deviceId: string): void {
  clearTimeout(silentTimer)
  silentTimer = undefined
  silent = false
  const callback = pending
  pending = undefined
  if (deviceId) lastPicked = deviceId
  callback?.(deviceId)
}

/**
 * Chromium ships Web Bluetooth enabled on Windows and macOS only; on Linux `navigator.bluetooth`
 * doesn't exist without this Blink feature (checked with Electron 44). It talks to BlueZ over
 * D-Bus. Must run before the app is ready.
 */
export function enableWebBluetooth(): void {
  if (process.platform === 'linux')
    app.commandLine.appendSwitch('enable-blink-features', 'WebBluetooth')
}

export function registerBluetoothIpc(): void {
  ipcMain.handle(IPC.btSelect, (_event, id: string) => finish(id))
  // An empty id rejects requestDevice() with NotFoundError.
  ipcMain.handle(IPC.btCancel, () => finish(''))
  ipcMain.handle(IPC.btPrefer, (_event, nameOrAddress: string | null, quiet?: boolean) => {
    preferred = nameOrAddress
    silent = !!quiet && nameOrAddress !== null
    lastPicked = null
  })
  ipcMain.handle(IPC.btLastPicked, () => lastPicked)
  ipcMain.handle(
    IPC.btReconnect,
    (event, role: string, key: string) =>
      reconnectHandlers.get(event.sender.id)?.(role, key) ?? false,
  )
  ipcMain.handle(IPC.btRunDeferred, (event) => deferredHandlers.get(event.sender.id)?.() ?? false)
}

/** How long a closing window waits for the page to disconnect its controllers. */
const CLOSE_WAIT_MS = 1_500

export function attachBluetooth(win: BrowserWindow): void {
  // Let the page end controller sessions cleanly before the window goes (see api.ts onClosing).
  let closing = false
  win.on('close', (event) => {
    if (closing || win.webContents.isCrashed()) return
    closing = true
    event.preventDefault()
    const started = Date.now()
    const done = (): void => {
      logLine('main', 'info', `window closing: controllers released in ${Date.now() - started} ms`)
      clearTimeout(timer)
      ipcMain.removeListener(IPC.btClosed, onClosed)
      if (!win.isDestroyed()) win.close()
    }
    const onClosed = (e: Electron.IpcMainEvent): void => {
      if (e.sender === win.webContents) done()
    }
    const timer = setTimeout(done, CLOSE_WAIT_MS)
    ipcMain.on(IPC.btClosed, onClosed)
    win.webContents.send(IPC.btClosing)
  })

  win.webContents.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault()
    pending = callback
    const match =
      preferred && devices.find((d) => d.deviceId === preferred || d.deviceName === preferred)
    if (match) {
      preferred = null
      finish(match.deviceId)
      return
    }
    if (silent) {
      silentTimer ??= setTimeout(() => finish(''), SILENT_SCAN_MS)
      return
    }
    const list: BluetoothDeviceInfo[] = devices.map((d) => ({ id: d.deviceId, name: d.deviceName }))
    win.webContents.send(IPC.btDeviceList, list)
  })

  // Background connects (D41): Web Bluetooth only starts a connection from a user gesture, so main
  // runs the page's connect with one (`executeJavaScript(…, true)`), one device at a time.
  let queue = Promise.resolve()
  const connectInPage = (role: string, key: string): Promise<boolean> => {
    const run = queue.then(async () => {
      if (win.isDestroyed()) return false
      const js = `window.__cyclotronConnect?.(${JSON.stringify(role)}, ${JSON.stringify(key)})`
      return (await win.webContents.executeJavaScript(js, true).catch(() => false)) === true
    })
    queue = run.then(() => undefined)
    return run
  }
  // The id is read now: on 'closed' the window and its webContents are already destroyed.
  const contentsId = win.webContents.id
  reconnectHandlers.set(contentsId, connectInPage)
  // A click that came during a background connect runs right after it, with a gesture.
  deferredHandlers.set(contentsId, () => {
    const run = queue.then(async () =>
      win.isDestroyed()
        ? false
        : (await win.webContents
            .executeJavaScript('window.__cyclotronRunDeferred?.()', true)
            .catch(() => false)) === true,
    )
    queue = run.then(() => undefined)
    return run
  })
  win.on('closed', () => {
    reconnectHandlers.delete(contentsId)
    deferredHandlers.delete(contentsId)
  })

  // Startup and every reload: connect the remembered devices.
  win.webContents.on('did-finish-load', () => {
    void win.webContents
      .executeJavaScript('window.__cyclotronAutoConnect?.() ?? []')
      .then((list: unknown) => {
        if (!Array.isArray(list)) return
        for (const item of list as { role: string; key: string }[]) {
          if (typeof item?.role === 'string' && typeof item?.key === 'string') {
            void connectInPage(item.role, item.key)
          }
        }
      })
      .catch(() => undefined)
  })
}

const reconnectHandlers = new Map<number, (role: string, key: string) => Promise<boolean>>()
const deferredHandlers = new Map<number, () => Promise<boolean>>()
