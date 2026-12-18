import { logEvent } from '../lib/diag'
import { Emitter } from './emitter'
import type { LinkStatus } from './types'

// Windows took ~21 s to connect to the KICKR in E1-0, so be generous.
const CONNECT_TIMEOUT_MS = 45_000
const RETRY_MIN_MS = 1_000
const RETRY_MAX_MS = 10_000
// Windows often fails the first GATT connect ("Connection attempt failed"); a retry usually works.
const OPEN_ATTEMPTS = 3

/**
 * One GATT connection that re-establishes itself when it drops (E1-5). `setup` runs after every
 * (re)connect and must find characteristics and start notifications again; `onLost` runs when the
 * link drops so the owner can fail in-flight work.
 */
export class BleLink {
  readonly status = new Emitter<LinkStatus>()
  private closed = false
  private reconnecting = false

  constructor(
    readonly device: BluetoothDevice,
    private setup: (server: BluetoothRemoteGATTServer) => Promise<void>,
    private onLost: () => void,
    private opts: {
      /** For the log; defaults to the device name. */
      label?: string
      /** Reconnect attempts before giving up (default: keep trying). */
      retries?: number
      onGiveUp?: () => void
    } = {},
  ) {}

  private get name(): string {
    return this.opts.label ?? this.device.name ?? 'device'
  }

  /** First connect. Rejects (and leaves the device disconnected) if it fails. */
  async open(attempts = OPEN_ATTEMPTS, logFailures = true): Promise<void> {
    const name = this.name
    for (let attempt = 1; ; attempt++) {
      try {
        await this.connectOnce()
        break
      } catch (e) {
        this.device.gatt?.disconnect()
        if (logFailures)
          logEvent('warn', `${name}: connect attempt ${attempt} failed: ${String(e)}`)
        if (attempt >= attempts || !isConnectFailure(e)) throw e
        await new Promise((r) => setTimeout(r, RETRY_MIN_MS * attempt))
      }
    }
    logEvent('info', `${name}: connected`)
    this.device.addEventListener('gattserverdisconnected', this.handleDisconnect)
  }

  close(): void {
    this.closed = true
    this.device.removeEventListener('gattserverdisconnected', this.handleDisconnect)
    this.device.gatt?.disconnect()
    this.status.clear()
  }

  /**
   * The link looks dead though no disconnect was reported (Windows can keep a link "open" after
   * the device has gone): drop it and reconnect as if it had been lost.
   */
  kick(): void {
    if (this.closed || this.reconnecting) return
    this.device.gatt?.disconnect()
    this.handleDisconnect()
  }

  private async connectOnce(): Promise<void> {
    const gatt = this.device.gatt
    if (!gatt) throw new Error('device has no GATT server')
    const server = await withTimeout(gatt.connect(), CONNECT_TIMEOUT_MS, 'connect')
    await this.setup(server)
  }

  private gaveUp = false

  private handleDisconnect = (): void => {
    if (this.closed || this.reconnecting || this.gaveUp) return
    this.onLost()
    logEvent('warn', `${this.name}: connection lost, reconnecting`)
    this.status.emit('reconnecting')
    if (this.opts.retries === 0) {
      // The owner reconnects with a fresh connection instead (see ZwiftController).
      this.gaveUp = true
      this.device.gatt?.disconnect()
      this.opts.onGiveUp?.()
      return
    }
    void this.reconnect()
  }

  private async reconnect(): Promise<void> {
    this.reconnecting = true
    let delay = RETRY_MIN_MS
    let attempts = 0
    while (!this.closed) {
      try {
        await this.connectOnce()
        if (this.closed) break
        this.reconnecting = false
        logEvent('info', `${this.name}: reconnected`)
        this.status.emit('connected')
        return
      } catch {
        this.onLost()
        this.device.gatt?.disconnect()
        attempts++
        if (this.opts.retries !== undefined && attempts >= this.opts.retries) {
          this.reconnecting = false
          logEvent('warn', `${this.name}: gave up reconnecting after ${attempts} attempts`)
          this.opts.onGiveUp?.()
          return
        }
        await new Promise((r) => setTimeout(r, delay))
        delay = Math.min(delay * 2, RETRY_MAX_MS)
      }
    }
    this.reconnecting = false
    this.device.gatt?.disconnect()
  }
}

/** The link itself failed (not a missing service or a refused command): worth another try. */
function isConnectFailure(e: unknown): boolean {
  return e instanceof DOMException && (e.name === 'NetworkError' || e.name === 'NotSupportedError')
}

export function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms / 1000} s`)), ms)
  })
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer))
}
