import { contextBridge, ipcRenderer, webFrame, type IpcRendererEvent } from 'electron'
import {
  IPC,
  type BluetoothDeviceInfo,
  type CyclotronApi,
  type GarminStatus,
  type UpdateStatus,
} from '../shared/api'

const api: CyclotronApi = {
  app: {
    getVersion: () => ipcRenderer.invoke(IPC.appGetVersion),
    showDataFolder: () => ipcRenderer.invoke(IPC.appShowDataFolder),
    setZoom: (factor) => webFrame.setZoomFactor(Math.min(3, Math.max(0.5, factor))),
  },
  prefs: {
    get: (key) => ipcRenderer.sendSync(IPC.prefsGet, key) as string | null,
    set: (key, value) => ipcRenderer.send(IPC.prefsSet, key, value),
  },
  bluetooth: {
    onDeviceList: (listener) => {
      const handler = (_event: IpcRendererEvent, devices: BluetoothDeviceInfo[]): void =>
        listener(devices)
      ipcRenderer.on(IPC.btDeviceList, handler)
      return () => ipcRenderer.removeListener(IPC.btDeviceList, handler)
    },
    selectDevice: (id) => ipcRenderer.invoke(IPC.btSelect, id),
    cancelSelection: () => ipcRenderer.invoke(IPC.btCancel),
    preferDevice: (nameOrAddress, quiet) => ipcRenderer.invoke(IPC.btPrefer, nameOrAddress, quiet),
    reconnect: (role, key) => ipcRenderer.invoke(IPC.btReconnect, role, key),
    runDeferred: () => ipcRenderer.invoke(IPC.btRunDeferred),
    lastPicked: () => ipcRenderer.invoke(IPC.btLastPicked),
    onClosing: (listener) => {
      const handler = (): void => listener()
      ipcRenderer.on(IPC.btClosing, handler)
      return () => ipcRenderer.removeListener(IPC.btClosing, handler)
    },
    closed: () => ipcRenderer.send(IPC.btClosed),
  },
  ride: {
    keepAwake: (on) => ipcRenderer.invoke(IPC.rideKeepAwake, on),
  },
  workouts: {
    load: () => ipcRenderer.invoke(IPC.workoutsLoad),
    save: (json) => ipcRenderer.invoke(IPC.workoutsSave, json),
    pickZwo: () => ipcRenderer.invoke(IPC.workoutsPickZwo),
    exportZwo: (fileName, xml) => ipcRenderer.invoke(IPC.workoutsExportZwo, fileName, xml),
  },
  rides: {
    start: (info) => ipcRenderer.invoke(IPC.ridesStart, info),
    appendSamples: (id, samples) => ipcRenderer.invoke(IPC.ridesAppend, id, samples),
    finish: (id, totals, fit) => ipcRenderer.invoke(IPC.ridesFinish, id, totals, fit),
    unfinished: () => ipcRenderer.invoke(IPC.ridesUnfinished),
    discard: (id) => ipcRenderer.invoke(IPC.ridesDiscard, id),
    setFeedback: (id, feedback) => ipcRenderer.invoke(IPC.ridesFeedback, id, feedback),
    list: (limit) => ipcRenderer.invoke(IPC.ridesList, limit),
    showFit: (id) => ipcRenderer.invoke(IPC.ridesShowFit, id),
    fitFolder: () => ipcRenderer.invoke(IPC.ridesFitFolder),
    chooseFitFolder: () => ipcRenderer.invoke(IPC.ridesChooseFitFolder),
    detail: (id) => ipcRenderer.invoke(IPC.ridesDetail, id),
    importFit: () => ipcRenderer.invoke(IPC.ridesImportFit),
    workoutsDone: () => ipcRenderer.invoke(IPC.ridesWorkoutsDone),
    sendToGarmin: (id) => ipcRenderer.invoke(IPC.ridesSendToGarmin, id),
  },
  analytics: {
    powerCurve: (days) => ipcRenderer.invoke(IPC.analyticsPowerCurve, days),
    load: () => ipcRenderer.invoke(IPC.analyticsLoad),
    zonesByWeek: (weeks) => ipcRenderer.invoke(IPC.analyticsZonesByWeek, weeks),
    progress: () => ipcRenderer.invoke(IPC.analyticsProgress),
    recoRides: (days) => ipcRenderer.invoke(IPC.analyticsRecoRides, days),
    wellness: (days) => ipcRenderer.invoke(IPC.analyticsWellness, days),
  },
  ftp: {
    history: (limit) => ipcRenderer.invoke(IPC.ftpHistory, limit),
    record: (entry) => ipcRenderer.invoke(IPC.ftpRecord, entry),
  },
  routes: {
    list: () => ipcRenderer.invoke(IPC.routesList),
    save: (route) => ipcRenderer.invoke(IPC.routesSave, route),
    remove: (id) => ipcRenderer.invoke(IPC.routesRemove, id),
    pickGpx: () => ipcRenderer.invoke(IPC.routesPickGpx),
  },
  garmin: {
    status: () => ipcRenderer.invoke(IPC.garminStatus),
    setKey: (key) => ipcRenderer.invoke(IPC.garminSetKey, key),
    clearKey: () => ipcRenderer.invoke(IPC.garminClearKey),
    test: () => ipcRenderer.invoke(IPC.garminTest),
    saveSample: () => ipcRenderer.invoke(IPC.garminSaveSample),
    sync: () => ipcRenderer.invoke(IPC.garminSync),
    onSynced: (listener) => {
      const handler = (): void => listener()
      ipcRenderer.on(IPC.garminSynced, handler)
      return () => ipcRenderer.removeListener(IPC.garminSynced, handler)
    },
    syncAll: () => ipcRenderer.invoke(IPC.garminSyncAll),
    activities: () => ipcRenderer.invoke(IPC.garminActivities),
    onProgress: (listener) => {
      const handler = (_e: IpcRendererEvent, status: GarminStatus): void => listener(status)
      ipcRenderer.on(IPC.garminProgress, handler)
      return () => ipcRenderer.removeListener(IPC.garminProgress, handler)
    },
  },
  update: {
    status: () => ipcRenderer.invoke(IPC.updateStatus),
    check: () => ipcRenderer.invoke(IPC.updateCheck),
    setAuto: (on) => ipcRenderer.invoke(IPC.updateSetAuto, on),
    install: () => ipcRenderer.invoke(IPC.updateInstall),
    onChange: (listener) => {
      const handler = (_event: IpcRendererEvent, s: UpdateStatus): void => listener(s)
      ipcRenderer.on(IPC.updateChanged, handler)
      return () => ipcRenderer.removeListener(IPC.updateChanged, handler)
    },
  },
  strava: {
    status: () => ipcRenderer.invoke(IPC.stravaStatus),
    setApp: (id, secret) => ipcRenderer.invoke(IPC.stravaSetApp, id, secret),
    connect: () => ipcRenderer.invoke(IPC.stravaConnect),
    disconnect: () => ipcRenderer.invoke(IPC.stravaDisconnect),
    setAuto: (on) => ipcRenderer.invoke(IPC.stravaSetAuto, on),
    upload: (id) => ipcRenderer.invoke(IPC.stravaUpload, id),
    openActivity: (id) => ipcRenderer.invoke(IPC.stravaOpenActivity, id),
  },
  intervals: {
    status: () => ipcRenderer.invoke(IPC.intervalsStatus),
    setKey: (key) => ipcRenderer.invoke(IPC.intervalsSetKey, key),
    disconnect: () => ipcRenderer.invoke(IPC.intervalsDisconnect),
    setAuto: (on) => ipcRenderer.invoke(IPC.intervalsSetAuto, on),
    upload: (id) => ipcRenderer.invoke(IPC.intervalsUpload, id),
    openActivity: (id) => ipcRenderer.invoke(IPC.intervalsOpenActivity, id),
    openCalendar: () => ipcRenderer.invoke(IPC.intervalsOpenCalendar),
    planned: (refresh) => ipcRenderer.invoke(IPC.intervalsPlanned, refresh),
    setFtp: (watts) => ipcRenderer.invoke(IPC.intervalsSetFtp, watts),
    onSynced: (listener) => {
      const handler = (): void => listener()
      ipcRenderer.on(IPC.intervalsSynced, handler)
      return () => ipcRenderer.removeListener(IPC.intervalsSynced, handler)
    },
  },
  data: {
    export: () => ipcRenderer.invoke(IPC.dataExport),
    import: () => ipcRenderer.invoke(IPC.dataImport),
    wipe: () => ipcRenderer.invoke(IPC.dataWipe),
  },
  diag: {
    log: (level, message) => ipcRenderer.send(IPC.diagLog, level, message),
    saveReport: (input) => ipcRenderer.invoke(IPC.diagSave, input),
    openLogs: () => ipcRenderer.invoke(IPC.diagOpenLogs),
    reportIssue: () => ipcRenderer.invoke(IPC.diagReportIssue),
  },
  spike: {
    saveCapture: (json) => ipcRenderer.invoke(IPC.spikeSaveCapture, json),
  },
}

contextBridge.exposeInMainWorld('cyclotron', api)
