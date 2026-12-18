// Progress metrics (D40): FTP from best efforts, aerobic efficiency, heart-rate drift.

/**
 * FTP as a share of the best power a rider holds for each duration, from the usual power-duration
 * profile (a 5 min best is about 120 % of FTP, 20 min about 105 %, an hour about 100 %). Shorter
 * than 3 min says more about anaerobic power than FTP, so it isn't used.
 */
export const FTP_RATIOS: ReadonlyMap<number, number> = new Map([
  [180, 0.77],
  [300, 0.83],
  [480, 0.88],
  [600, 0.9],
  [720, 0.92],
  [1200, 0.95],
  [1800, 0.97],
  [2700, 0.99],
  [3600, 1],
])

export interface Best {
  durationS: number
  watts: number
}

export interface FtpFromBests<B extends Best = Best> {
  ftpW: number
  /** The effort that set it. */
  best: B
}

/**
 * FTP the best efforts support. Each best is at most what the rider could do (an ERG interval is
 * rarely all-out), so each gives a floor for FTP and the highest floor wins. That's why the old
 * "95 % of the best 20 min" came out low after weeks of intervals: no 20 min was ridden hard.
 */
export function ftpFromBests<B extends Best>(bests: readonly B[]): FtpFromBests<B> | undefined {
  let out: FtpFromBests<B> | undefined
  for (const b of bests) {
    const ratio = FTP_RATIOS.get(b.durationS)
    if (ratio === undefined || !(b.watts > 0)) continue
    const ftpW = Math.round(b.watts * ratio)
    if (!out || ftpW > out.ftpW) out = { ftpW, best: b }
  }
  return out
}

/** What to say about an estimate next to the FTP setting. */
export type FtpVerdict = 'higher' | 'same' | 'lower'

/**
 * `higher` when the efforts support clearly more (by 2 % and 3 W), `lower` when they support less
 * (not proof the FTP dropped: easier workouts give lower floors), else `same`.
 */
export function ftpVerdict(estimateW: number, settingW: number): FtpVerdict {
  const margin = Math.max(3, settingW * 0.02)
  if (estimateW >= settingW + margin) return 'higher'
  if (estimateW <= settingW - margin) return 'lower'
  return 'same'
}

/** Efficiency factor: normalised power per heartbeat. Rising on easy rides = better base. */
export function efficiencyFactor(npW: number, avgHr: number): number | undefined {
  return npW > 0 && avgHr > 0 ? npW / avgHr : undefined
}

/**
 * Aerobic decoupling (Pa:HR): how much power per heartbeat fell from the first half of a steady
 * ride to the second, as a fraction (0.04 = 4 %). Under 5 % on a long easy ride shows a good base.
 * Seconds with no power (coasting, pauses) or no heart rate are left out.
 */
export function aerobicDecoupling(
  power: readonly (number | null | undefined)[],
  hr: readonly (number | null | undefined)[],
): number | undefined {
  const pts: [number, number][] = []
  for (let i = 0; i < Math.min(power.length, hr.length); i++) {
    const p = power[i]
    const h = hr[i]
    if (p && p > 0 && h && h > 0) pts.push([p, h])
  }
  if (pts.length < 1200) return undefined
  const half = Math.floor(pts.length / 2)
  const ratio = (from: number, to: number): number => {
    let p = 0
    let h = 0
    for (let i = from; i < to; i++) {
      p += pts[i]![0]
      h += pts[i]![1]
    }
    return p / h
  }
  const first = ratio(0, half)
  const second = ratio(half, pts.length)
  return first > 0 ? (first - second) / first : undefined
}
