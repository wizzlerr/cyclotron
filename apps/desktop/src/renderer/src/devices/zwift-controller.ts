import {
  RIDE_ON,
  ZWIFT_ASYNC,
  ZWIFT_RIDE_SERVICE,
  ZWIFT_SERVICE,
  ZWIFT_SYNC_RX,
  ZWIFT_SYNC_TX,
  ZwiftButtonTracker,
  zwiftBattery,
  zwiftButtons,
  type ZwiftButton,
} from '@cyclotron/core'
import { logEvent, traceBle } from '../lib/diag'
import { BleLink } from './ble-link'
import { Emitter } from './emitter'
import type { LinkStatus } from './types'

/** Name plus the last 4 characters of the address, like the trainer's "KICKR CORE 8E84". */
export function controllerLabel(name: string, address: string | undefined): string {
  const tail = (address ?? '')
    .replace(/[^0-9a-z]/gi, '')
    .slice(-4)
    .toUpperCase()
  return tail ? `${name} ${tail}` : name
}

// Liveness: a unit that reports on its own (a Click v2 sends battery every ~5.5 s) and then goes
// quiet this long is treated as lost, since Windows doesn't always report the drop.
const HEARTBEAT_GAP_MS = 15_000
const HEARTBEAT_FRAMES = 3
const SILENT_MS = 30_000
const WATCH_MS = 5_000
const UNSUBSCRIBE_MS = 1_000
/**
 * No reopening of the old link: the owner scans and makes a fresh connection instead. A Click
 * v2 half reopened on the same link while awake sent no presses, while a fresh connection after
 * a clean close did (2026-12-18); a unit that fell asleep is found again once it wakes.
 */
const RECONNECT_TRIES = 0

/** What the Controllers card shows for one unit. */
export interface ControllerState {
  status: LinkStatus
  battery?: number
  /** Button presses received since connecting. */
  presses: number
  /** Notifications received since connecting (any kind). */
  frames: number
  connectedAt: number
  lastFrameAt?: number
}

/** Ask for both Zwift services (Play/Click, and Ride/Click v2/Play fw2) when picking. */
export const CONTROLLER_SERVICES: BluetoothServiceUUID[] = [ZWIFT_SERVICE, ZWIFT_RIDE_SERVICE]

/**
 * A Zwift Play / Click / Ride controller (buttons). Each Play unit (left, right) is its own
 * device on firmware 1.x; Ride, Click v2 and Play firmware 2 relay both through one.
 */
export class ZwiftController {
  readonly name: string
  /** "Zwift Play 0523": a Play is two devices with the same name, the address tells them apart. */
  readonly label: string
  readonly presses = new Emitter<ZwiftButton>()
  /** The state changed (status, battery, a press, traffic). */
  readonly changed = new Emitter<ControllerState>()
  /** Reconnecting failed (it is asleep): the owner scans for it to wake. */
  readonly gaveUp = new Emitter<void>()
  state: ControllerState = { status: 'connected', presses: 0, frames: 0, connectedAt: Date.now() }
  private link: BleLink
  private tracker = new ZwiftButtonTracker()
  /**
   * Status frames (not buttons, which come in bursts while pressed) within HEARTBEAT_GAP_MS of
   * the one before: enough of them means the unit reports on its own.
   */
  private steady = 0
  private lastStatusAt: number | undefined
  private watch: ReturnType<typeof setInterval> | undefined
  /** Subscribed characteristics, unsubscribed before a disconnect (see `disconnect`). */
  private subscribed: BluetoothRemoteGATTCharacteristic[] = []

  private constructor(
    device: BluetoothDevice,
    readonly address: string | undefined,
    knownName?: string,
  ) {
    // Windows sometimes gives no name on a reconnect: keep the remembered one.
    this.name = device.name || knownName || 'Zwift'
    this.label = controllerLabel(this.name, address)
    this.link = new BleLink(
      device,
      (server) => this.setup(server),
      () => {},
      { label: this.label, retries: RECONNECT_TRIES, onGiveUp: () => this.gaveUp.emit() },
    )
    this.link.status.on((status) => {
      this.steady = 0
      this.lastStatusAt = undefined
      this.update({ status, ...(status === 'connected' ? { connectedAt: Date.now() } : {}) })
    })
  }

  private update(patch: Partial<ControllerState>): void {
    this.state = { ...this.state, ...patch }
    this.changed.emit(this.state)
  }

  /** Reconnects a unit that used to report on its own and has gone quiet. */
  private checkAlive = (): void => {
    const { status, lastFrameAt } = this.state
    if (status !== 'connected' || this.steady < HEARTBEAT_FRAMES || lastFrameAt === undefined)
      return
    if (Date.now() - lastFrameAt < SILENT_MS) return
    logEvent('warn', `${this.label}: no data for ${SILENT_MS / 1000} s, reconnecting`)
    this.steady = 0
    this.lastStatusAt = undefined
    void this.unsubscribe().then(() => this.link.kick())
  }

  static async connect(
    device: BluetoothDevice,
    address?: string,
    knownName?: string,
    /** A background try: one attempt, nothing logged if it fails (the unit may be asleep). */
    quiet = false,
  ): Promise<ZwiftController> {
    const c = new ZwiftController(device, address, knownName)
    await c.link.open(quiet ? 1 : undefined, !quiet)
    c.watch = setInterval(c.checkAlive, WATCH_MS)
    return c
  }

  onStatus(listener: (status: LinkStatus) => void): () => void {
    return this.link.status.on(listener)
  }

  async disconnect(): Promise<void> {
    clearInterval(this.watch)
    // Shown while it stays listed for a reconnect (see Devices.connectController).
    this.update({ status: 'reconnecting' })
    this.gaveUp.clear()
    await this.unsubscribe()
    this.link.close()
    logEvent('info', `${this.label}: disconnected`)
    this.presses.clear()
    this.changed.clear()
  }

  /**
   * Unsubscribes, so the unit sees the session end: a Click v2 half that is just dropped sends
   * no presses to the next connection until it has slept (found 2026-12-18; unsubscribing first
   * lets it take a new connection straight away). Bounded, for a link that is already dead.
   */
  private async unsubscribe(): Promise<void> {
    const chars = this.subscribed
    this.subscribed = []
    if (!chars.length) return
    const started = Date.now()
    const done = await Promise.race([
      Promise.all(
        chars.map((ch) =>
          ch.stopNotifications().then(
            () => true,
            () => false,
          ),
        ),
      ),
      new Promise<null>((r) => setTimeout(() => r(null), UNSUBSCRIBE_MS)),
    ])
    const ok = done ? done.filter(Boolean).length : 0
    logEvent(
      'info',
      `${this.label}: unsubscribed ${ok}/${chars.length}${done ? '' : ' (timed out)'} in ${Date.now() - started} ms`,
    )
  }

  private async setup(server: BluetoothRemoteGATTServer): Promise<void> {
    const service = await server
      .getPrimaryService(ZWIFT_RIDE_SERVICE)
      .catch(() => server.getPrimaryService(ZWIFT_SERVICE))
    const async = await service.getCharacteristic(ZWIFT_ASYNC)
    const rx = await service.getCharacteristic(ZWIFT_SYNC_RX)
    const tx = await service.getCharacteristic(ZWIFT_SYNC_TX).catch(() => undefined)
    async.oncharacteristicvaluechanged = () => {
      const v = async.value
      if (!v) return
      traceBle(this.label, 'zwift', v)
      const bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength)
      const now = Date.now()
      if (zwiftButtons(bytes) === undefined) {
        const last = this.lastStatusAt
        this.steady = last !== undefined && now - last < HEARTBEAT_GAP_MS ? this.steady + 1 : 0
        this.lastStatusAt = now
      }
      const pressed = this.tracker.update(bytes)
      const battery = zwiftBattery(bytes)
      this.update({
        frames: this.state.frames + 1,
        lastFrameAt: now,
        presses: this.state.presses + pressed.length,
        ...(battery !== undefined ? { battery } : {}),
      })
      for (const b of pressed) this.presses.emit(b)
    }
    await async.startNotifications()
    this.subscribed = [async]
    if (tx) {
      tx.oncharacteristicvaluechanged = () => tx.value && traceBle(this.label, 'zwift-tx', tx.value)
      if (
        await tx.startNotifications().then(
          () => true,
          () => false,
        )
      )
        this.subscribed.push(tx)
    }
    // Plain "RideOn": current firmware then sends unencrypted button frames.
    // No keep-alive: re-sending RideOn every 3 s (v0.7.0) made Click connections worse. When a unit
    // sleeps the link drops and BleLink reconnects once a press wakes it, as in v0.2.0–v0.6.1.
    await rx.writeValueWithoutResponse(RIDE_ON)
    logEvent('info', `${this.label}: controller connected (${service.uuid})`)
  }
}
