import type {
  DailyLoad,
  DailyWellness,
  PowerCurvePoint,
  RideSample,
  WorkoutType,
} from '@cyclotron/core'

export type { DailyLoad, DailyWellness, PowerCurvePoint, RideSample }

export interface RideStartInfo {
  /** ms since the Unix epoch. */
  startedAt: number
  /** Local time minus UTC, minutes. */
  utcOffsetMin: number
  workoutId: string
  workoutName: string
  ftpW: number
  /** Set for rides along a route (E13). */
  routeId?: string
}

/** Ride totals stored with the ride row (computed in the renderer by core). */
export interface RideTotals {
  durationS: number
  timerS: number
  avgPowerW: number
  npW: number
  intensity: number
  tss: number
  kj: number
  avgHrBpm?: number
  maxHrBpm?: number
  distanceM: number
  /** Share of work seconds on target (E11-8); workouts only. */
  targetHit?: number
}

export type RideFeedback = 'easy' | 'right' | 'hard' | 'failed'

export interface StoredRide extends RideStartInfo {
  id: number
  status: 'active' | 'finished'
  endedAt?: number
  totals?: RideTotals
  feedback?: RideFeedback
  fitPath?: string
  /** 'import' for rides brought in from FIT files (E9-5), 'garmin' for Garmin rides (D39). */
  source: 'recorded' | 'import' | 'garmin'
  /** The activity it came from, e.g. 'garmin:123456'. */
  externalId?: string
  /** Its Garmin type key, e.g. 'road_biking' (History list only). */
  sport?: string
  /** Strava activity it was uploaded as (E12-7). */
  stravaId?: number
  /** intervals.icu activity it was uploaded as (E18). */
  intervalsId?: string
}

/** One ride with everything the detail view needs (E9-1). */
export interface RideDetail {
  ride: StoredRide
  samples: RideSample[]
  curve: PowerCurvePoint[]
  /** Seconds in power zones Z1…Z7. */
  zones: number[]
}

/** Best power for a duration across rides, and which ride it came from (E9-2). */
export interface BestPower extends PowerCurvePoint {
  rideId: number
  startedAt: number
  rideName: string
}

/** Seconds in Z1…Z7 for the week starting on `weekStart` (Monday, local date). */
export interface WeekZones {
  weekStart: string
  seconds: number[]
}

/** A finished ride as the recommendation engine needs it (E11). */
export interface RecoRide {
  /** Local date, YYYY-MM-DD. */
  date: string
  workoutId?: string
  tss: number
  intensity: number
  timerS: number
  feedback?: RideFeedback
  /** Share of work seconds on target (E11-8). */
  targetHit?: number
  /** What the ride was, from its power (E11-14); used when it followed no workout. */
  workType?: WorkoutType
  workDifficulty?: number
  /** Seconds in Z1…Z7. */
  zoneS: number[]
  /** Another sport or a ride not recorded here, from Garmin (E12-5). */
  external?: boolean
}

/** FTP suggested from recent rides (E9-6). */
/** FTP the best efforts of the last 90 days support (D40), and the effort that set it. */
export interface FtpEstimate {
  ftpW: number
  durationS: number
  watts: number
  rideId: number
  startedAt: number
  rideName: string
}

/** Totals of a period: rides here (and Garmin rides) and other activities from Garmin. */
export interface PeriodTotals {
  timeS: number
  distanceM: number
  tss: number
  kcal: number
  rides: number
  other: number
}

export type ProgressRange = 'd42' | 'd90' | 'd365' | 'all'

export interface ProgressRecord {
  value: number
  name: string
  startedAt: number
  rideId?: number
}

/** Everything the Progress screen shows besides load and the power curve (D40). */
export interface ProgressOverview {
  /** This period and the one before it (none for "all"). */
  totals: Record<ProgressRange, { now: PeriodTotals; before?: PeriodTotals }>
  estimate?: FtpEstimate
  /** The estimate at the end of each of the last 12 months (from the 90 days before). */
  ftpMonths: { month: string; ftpW?: number }[]
  /** Efficiency factor of steady rides with heart rate, last 6 months, oldest first. */
  efficiency: { date: string; ef: number }[]
  /** HR drift of the latest long steady ride. */
  decoupling?: { value: number; rideName: string; startedAt: number }
  /** Hours per month and kind, last 6 months, oldest first; seconds. */
  sports: { month: string; indoor: number; outdoor: number; running: number; other: number }[]
  records: {
    longest?: ProgressRecord
    farthest?: ProgressRecord
    biggestTss?: ProgressRecord
    mostClimbing?: ProgressRecord
  }
}

export interface ImportResult {
  imported: number
  /** File name and why it was skipped (duplicate, not cycling, …). */
  skipped: string[]
}

/** How often a workout was ridden (E10-4). */
export interface WorkoutDone {
  workoutId: string
  count: number
  /** ms since epoch of the latest ride. */
  lastAt: number
}

export type FtpSource = 'manual' | 'ramp' | '20min' | 'estimate'

export interface FtpEntry {
  /** ms since epoch. */
  date: number
  ftpW: number
  source: FtpSource
  rideId?: number
}

export interface PickedFile {
  name: string
  text: string
}

/** A route the user imported (E13-7), as stored by main. */
export interface StoredRoute {
  id: string
  name: string
  description?: string
  createdAt: number
  /** `[lat, lon, ele]` triples. */
  points: number[][]
}

/** Garmin Connect Personal API connection (E12). The key itself never reaches the renderer. */
export interface GarminStatus {
  connected: boolean
  /** Last 4 characters of the saved key. */
  keyHint?: string
  savedAt?: number
  /** Last successful call. */
  lastOkAt?: number
  /** Last completed sync of activities and wellness data (E12-5). */
  lastSyncAt?: number
  /** Other activities stored from Garmin. */
  activities?: number
  /** OS key store available (needed to save the key). */
  encryption: boolean
  /** Set when the last action failed; worded by the UI. */
  error?: 'noKey' | 'invalidKey' | 'network' | 'http' | 'encryption'
  /** HTTP status for `http` errors. */
  status?: number
  /** Where "Save sample data" wrote its file. */
  file?: string
  /** A sync is running; `done`/`total` count Garmin rides being brought in from their FIT files. */
  syncing?: { done: number; total: number }
  /** Every activity has been pulled, not just the last few months. */
  fullHistory?: boolean
  /** Garmin rides brought in as rides (with power curve, zones, map). */
  rides?: number
  /** Garmin rides whose FIT couldn't be downloaded (kept as summaries). */
  fitFailed?: number
}

/** An activity from Garmin that isn't a ride here: a run, a walk, a ride without its FIT (D39). */
export interface ExternalActivity {
  id: string
  startedAt: number
  utcOffsetMin: number
  /** Garmin's type key, e.g. 'running', 'road_biking', 'strength_training'. */
  sport: string
  name?: string
  durationS: number
  distanceM?: number
  elevationM?: number
  calories?: number
  avgHr?: number
  maxHr?: number
  avgPowerW?: number
  npW?: number
  /** m/s. */
  avgSpeed?: number
  tss?: number
  intensity?: number
  /** Seconds in Z1…Z7 (power zones, else HR zones 1–5). */
  zoneS?: number[]
}

/** Auto-update (E7-5). */
export interface UpdateStatus {
  state: 'dev' | 'idle' | 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'error'
  current: string
  /** The new version, when there is one. */
  version?: string
  percent?: number
  error?: string
  /** Check automatically on start and every few hours. */
  auto?: boolean
}

/** Strava upload (E12-7). Secret and tokens never reach the renderer. */
export interface StravaStatus {
  /** The rider's own Strava API app (Client ID + Secret) is saved. */
  hasApp: boolean
  clientId?: string
  connected: boolean
  athlete?: string
  /** Upload every finished ride automatically. */
  auto: boolean
  encryption: boolean
  error?:
    | 'noApp'
    | 'notConnected'
    | 'denied'
    | 'timeout'
    | 'network'
    | 'http'
    | 'encryption'
    | 'noFit'
    | 'rejected'
  /** Technical detail for the error, shown small. */
  detail?: string
  /** After an upload. */
  activityUrl?: string
}

/** intervals.icu (E18). The API key never reaches the renderer. */
export interface IntervalsStatus {
  connected: boolean
  /** Last 4 characters of the saved key. */
  keyHint?: string
  athlete?: string
  /** Last successful call. */
  lastOkAt?: number
  /** Last fetch of planned workouts. */
  plannedAt?: number
  /** Cycling FTP on intervals.icu (indoor FTP when set). */
  ftpW?: number
  /** Upload every finished ride automatically. */
  auto: boolean
  encryption: boolean
  error?: 'noKey' | 'invalidKey' | 'network' | 'http' | 'encryption' | 'noFit' | 'rejected'
  /** HTTP status for `http` errors. */
  status?: number
  /** After an upload. */
  activityUrl?: string
}

/** A ride planned on the intervals.icu calendar, converted to .zwo by intervals.icu (E18). */
export interface PlannedWorkout {
  eventId: number
  /** Local date, YYYY-MM-DD. */
  date: string
  name: string
  description?: string
  zwo: string
  /** Training load intervals.icu expects. */
  loadTss?: number
  /** A finished ride of it is recorded here. */
  done: boolean
}

/** Export, import or wipe of all app data (E19). */
export interface DataResult {
  ok: boolean
  /** The rider closed the file dialog. */
  cancelled?: boolean
  /** Backup written or restored. */
  path?: string
  error?: 'notBackup' | 'tooNew' | 'failed'
  detail?: string
}

/** What the renderer adds to a diagnostic report (main adds version, system and the log). */
export interface DiagnosticInput {
  /** Connected devices, their capabilities and what they published (FTMS features, ranges). */
  devices: unknown
  /** Non-sensitive settings (no keys or tokens). */
  settings: unknown
  /** Recent Bluetooth packets and events, oldest first. */
  bleTrace: string[]
  /** What the rider was doing / the screen they were on. */
  context: unknown
}

export interface BluetoothDeviceInfo {
  id: string
  name: string
}

/** The only API the renderer can call (exposed by the preload as `window.cyclotron`). */
export interface CyclotronApi {
  app: {
    getVersion(): Promise<string>
    /** Opens the folder holding the database and settings (for backups). */
    showDataFolder(): Promise<void>
    /** Scales the whole interface, 1 = 100 %. */
    setZoom(factor: number): void
  }
  /** Small settings (profile, devices, tiles) kept in SQLite so they survive dev vs installed
   * builds, which have different localStorage origins. */
  prefs: {
    /** Synchronous so stores can load their initial state at import time. */
    get(key: string): string | null
    set(key: string, value: string): void
  }
  bluetooth: {
    /** Scan results while `navigator.bluetooth.requestDevice()` is pending. Returns an unsubscribe function. */
    onDeviceList(listener: (devices: BluetoothDeviceInfo[]) => void): () => void
    /** Completes the pending `requestDevice()` with this device. */
    selectDevice(id: string): Promise<void>
    /** Rejects the pending `requestDevice()` (NotFoundError). */
    cancelSelection(): Promise<void>
    /** Picks the device with this name or address as soon as a scan finds it (remembered devices). */
    /** `quiet`: a background connect: never show the picker, give up after a short scan. */
    preferDevice(nameOrAddress: string | null, quiet?: boolean): Promise<void>
    /**
     * Connect a remembered device in the background (main supplies the user gesture Web
     * Bluetooth needs and runs one at a time). True when it connected.
     */
    reconnect(role: 'trainer' | 'heartRate' | 'controller', key: string): Promise<boolean>
    /** Runs a click that came during a background connect, right after it, with a gesture. */
    runDeferred(): Promise<boolean>
    /** Address of the device the last `requestDevice()` picked (Windows: the MAC address). */
    lastPicked(): Promise<string | null>
    /**
     * The window is closing: disconnect cleanly, then call `closed()` (main waits up to 1.5 s).
     * A Click v2 half that is just dropped sends no presses to the next connection until it
     * has slept.
     */
    onClosing(listener: () => void): () => void
    closed(): void
  }
  ride: {
    /** Prevents display sleep while a ride runs (E3-7). */
    keepAwake(on: boolean): Promise<void>
  }
  workouts: {
    /** The saved library JSON, or null if there is none yet. */
    load(): Promise<string | null>
    save(json: string): Promise<void>
    /** Asks for .zwo files and returns their contents; empty if cancelled. */
    pickZwo(): Promise<PickedFile[]>
    /** Asks where to save a .zwo file (E3-8); returns the path, or null if cancelled. */
    exportZwo(fileName: string, xml: string): Promise<string | null>
  }
  rides: {
    /** Creates the ride row; returns its id. */
    start(info: RideStartInfo): Promise<number>
    /** Adds samples (inserting again for the same `t` replaces the sample). */
    appendSamples(rideId: number, samples: RideSample[]): Promise<void>
    /** Saves the FIT file to the ride folder and marks the ride finished. */
    finish(
      rideId: number,
      totals: RideTotals,
      fit: { fileName: string; bytes: Uint8Array },
    ): Promise<{ fitPath: string | null; fitError?: string }>
    /** The newest ride that was never finished (e.g. the app crashed), with its samples. */
    unfinished(): Promise<{ ride: StoredRide; samples: RideSample[] } | null>
    /** Deletes the ride, its samples and its FIT file. */
    discard(rideId: number): Promise<void>
    setFeedback(rideId: number, feedback: RideFeedback): Promise<void>
    list(limit: number): Promise<StoredRide[]>
    showFit(rideId: number): Promise<void>
    fitFolder(): Promise<string>
    /** Asks for a new FIT folder; returns it, or null if cancelled. */
    chooseFitFolder(): Promise<string | null>
    detail(rideId: number): Promise<RideDetail | null>
    /** Asks for FIT files and adds them to the history (E9-5). */
    importFit(): Promise<ImportResult>
    /** Finished rides per workout id. */
    workoutsDone(): Promise<WorkoutDone[]>
    /** Shows the ride's FIT file and opens Garmin Connect's import page (E12-4, semi-manual). */
    sendToGarmin(rideId: number): Promise<void>
  }
  analytics: {
    /** Best power per duration over the last `days` days, or all time when null. */
    powerCurve(days: number | null): Promise<BestPower[]>
    /** CTL/ATL/TSB for every day from the first ride to today. */
    load(): Promise<DailyLoad[]>
    /** Time in zones for the last `weeks` weeks, oldest first (empty weeks included). */
    zonesByWeek(weeks: number): Promise<WeekZones[]>
    /** Totals, FTP estimate and trend, efficiency, sports, records (D40). */
    progress(): Promise<ProgressOverview>
    /** Finished rides of the last `days` days, oldest first, for recommendations (E11). */
    recoRides(days: number): Promise<RecoRide[]>
    /** Daily wellness values of the last `days` days (E12-6). */
    wellness(days: number): Promise<DailyWellness[]>
  }
  ftp: {
    /** Newest first. */
    history(limit: number): Promise<FtpEntry[]>
    record(entry: FtpEntry): Promise<void>
  }
  routes: {
    list(): Promise<StoredRoute[]>
    save(route: StoredRoute): Promise<void>
    remove(id: string): Promise<void>
    /** Asks for .gpx files and returns their contents; empty if cancelled. */
    pickGpx(): Promise<PickedFile[]>
  }
  garmin: {
    status(): Promise<GarminStatus>
    /** Checks the key with Garmin, then stores it encrypted. */
    setKey(key: string): Promise<GarminStatus>
    clearKey(): Promise<GarminStatus>
    test(): Promise<GarminStatus>
    /** Saves a week of every endpoint to a JSON file and shows it (E12-3). */
    saveSample(): Promise<GarminStatus>
    /** Pulls other activities and wellness data now (E12-5). */
    sync(): Promise<GarminStatus>
    /** Pulls every activity Garmin has, years back (D39). */
    syncAll(): Promise<GarminStatus>
    /** Activities that aren't rides here, newest first. */
    activities(): Promise<ExternalActivity[]>
    /** Called while a sync brings in Garmin rides. Returns an unsubscribe. */
    onProgress(listener: (status: GarminStatus) => void): () => void
    /** Called after every completed sync (also the scheduled ones). Returns an unsubscribe. */
    onSynced(listener: () => void): () => void
  }
  update: {
    status(): Promise<UpdateStatus>
    check(): Promise<UpdateStatus>
    setAuto(on: boolean): Promise<UpdateStatus>
    /** Restarts into a downloaded update, or opens the release page (macOS, not signed). */
    install(): Promise<void>
    onChange(listener: (s: UpdateStatus) => void): () => void
  }
  strava: {
    status(): Promise<StravaStatus>
    setApp(clientId: string, clientSecret: string): Promise<StravaStatus>
    /** Opens Strava in the browser to authorise; resolves when done (or failed). */
    connect(): Promise<StravaStatus>
    disconnect(): Promise<StravaStatus>
    setAuto(on: boolean): Promise<StravaStatus>
    upload(rideId: number): Promise<StravaStatus>
    openActivity(id: number): Promise<void>
  }
  intervals: {
    status(): Promise<IntervalsStatus>
    /** Checks the key with intervals.icu and saves it. */
    setKey(key: string): Promise<IntervalsStatus>
    disconnect(): Promise<IntervalsStatus>
    setAuto(on: boolean): Promise<IntervalsStatus>
    upload(rideId: number): Promise<IntervalsStatus>
    openActivity(id: string): Promise<void>
    openCalendar(): Promise<void>
    /** Sets the cycling FTP on intervals.icu. */
    setFtp(watts: number): Promise<IntervalsStatus>
    /** After a sync of planned rides, wellness and FTP (or a disconnect). */
    onSynced(listener: () => void): () => void
    /** Planned rides (from two days ago on); 'auto' refetches when the cache is older than 10 minutes. */
    planned(
      refresh: 'none' | 'auto' | 'force',
    ): Promise<{ planned: PlannedWorkout[]; status: IntervalsStatus }>
  }
  data: {
    /** Saves everything (rides, settings, own workouts and routes; no service keys) to one file. */
    export(): Promise<DataResult>
    /** Replaces all data with a backup, then reloads the window. */
    import(): Promise<DataResult>
    /** Deletes all data (not the FIT files), then reloads the window. */
    wipe(): Promise<DataResult>
  }
  diag: {
    /** Adds a line to the log file. */
    log(level: 'info' | 'warn' | 'error', message: string): void
    /** Asks where to save a diagnostic report; returns the path, or null if cancelled. */
    saveReport(input: DiagnosticInput): Promise<string | null>
    openLogs(): Promise<void>
    reportIssue(): Promise<void>
  }
  spike: {
    /** Asks where to save a BLE capture; returns the path, or null if cancelled. */
    saveCapture(json: string): Promise<string | null>
  }
}

/** IPC channel names shared by main and preload. */
export const IPC = {
  appGetVersion: 'app:getVersion',
  appShowDataFolder: 'app:showDataFolder',
  prefsGet: 'prefs:get',
  prefsSet: 'prefs:set',
  btDeviceList: 'bt:deviceList',
  btSelect: 'bt:select',
  btCancel: 'bt:cancel',
  btPrefer: 'bt:prefer',
  btLastPicked: 'bt:lastPicked',
  btClosing: 'bt:closing',
  btReconnect: 'bt:reconnect',
  btRunDeferred: 'bt:runDeferred',
  btClosed: 'bt:closed',
  rideKeepAwake: 'ride:keepAwake',
  workoutsLoad: 'workouts:load',
  workoutsSave: 'workouts:save',
  workoutsPickZwo: 'workouts:pickZwo',
  workoutsExportZwo: 'workouts:exportZwo',
  ridesStart: 'rides:start',
  ridesAppend: 'rides:append',
  ridesFinish: 'rides:finish',
  ridesUnfinished: 'rides:unfinished',
  ridesDiscard: 'rides:discard',
  ridesFeedback: 'rides:feedback',
  ridesList: 'rides:list',
  ridesShowFit: 'rides:showFit',
  ridesFitFolder: 'rides:fitFolder',
  ridesChooseFitFolder: 'rides:chooseFitFolder',
  ridesDetail: 'rides:detail',
  ridesImportFit: 'rides:importFit',
  ridesWorkoutsDone: 'rides:workoutsDone',
  analyticsPowerCurve: 'analytics:powerCurve',
  analyticsLoad: 'analytics:load',
  analyticsZonesByWeek: 'analytics:zonesByWeek',
  analyticsProgress: 'analytics:progress',
  analyticsRecoRides: 'analytics:recoRides',
  ftpHistory: 'ftp:history',
  ftpRecord: 'ftp:record',
  routesList: 'routes:list',
  routesSave: 'routes:save',
  routesRemove: 'routes:remove',
  routesPickGpx: 'routes:pickGpx',
  spikeSaveCapture: 'spike:saveCapture',
  diagLog: 'diag:log',
  stravaStatus: 'strava:status',
  updateStatus: 'update:status',
  updateCheck: 'update:check',
  updateSetAuto: 'update:setAuto',
  updateInstall: 'update:install',
  updateChanged: 'update:changed',
  stravaSetApp: 'strava:setApp',
  stravaConnect: 'strava:connect',
  stravaDisconnect: 'strava:disconnect',
  stravaSetAuto: 'strava:setAuto',
  stravaUpload: 'strava:upload',
  stravaOpenActivity: 'strava:openActivity',
  diagSave: 'diag:save',
  diagOpenLogs: 'diag:openLogs',
  diagReportIssue: 'diag:reportIssue',
  ridesSendToGarmin: 'rides:sendToGarmin',
  garminStatus: 'garmin:status',
  garminSetKey: 'garmin:setKey',
  garminClearKey: 'garmin:clearKey',
  garminTest: 'garmin:test',
  garminSaveSample: 'garmin:saveSample',
  garminSync: 'garmin:sync',
  garminSynced: 'garmin:synced',
  garminSyncAll: 'garmin:syncAll',
  garminActivities: 'garmin:activities',
  garminProgress: 'garmin:progress',
  analyticsWellness: 'analytics:wellness',
  intervalsStatus: 'intervals:status',
  intervalsSetKey: 'intervals:setKey',
  intervalsDisconnect: 'intervals:disconnect',
  intervalsSetAuto: 'intervals:setAuto',
  intervalsUpload: 'intervals:upload',
  intervalsOpenActivity: 'intervals:openActivity',
  intervalsOpenCalendar: 'intervals:openCalendar',
  intervalsPlanned: 'intervals:planned',
  intervalsSetFtp: 'intervals:setFtp',
  intervalsSynced: 'intervals:synced',
  dataExport: 'data:export',
  dataImport: 'data:import',
  dataWipe: 'data:wipe',
} as const
