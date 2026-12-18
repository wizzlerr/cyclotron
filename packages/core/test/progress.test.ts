import { describe, expect, it } from 'vitest'
import {
  aerobicDecoupling,
  efficiencyFactor,
  ftpFromBests,
  ftpVerdict,
} from '../src/metrics/progress'

describe('ftpFromBests', () => {
  it('uses the effort that supports the highest FTP', () => {
    // Weeks of ERG intervals at FTP 153: 5 × 3 min at 120 %, 3 × 8 min at 102 %, no hard 20 min.
    const r = ftpFromBests([
      { durationS: 60, watts: 260 },
      { durationS: 180, watts: 184 },
      { durationS: 300, watts: 170 },
      { durationS: 480, watts: 156 },
      { durationS: 1200, watts: 132 },
    ])
    expect(r?.ftpW).toBe(142) // 184 × 0.77; the 20 min alone gave 125
    expect(r?.best.durationS).toBe(180)
  })

  it('reads a 20 min test as 95 %', () => {
    expect(ftpFromBests([{ durationS: 1200, watts: 161 }])?.ftpW).toBe(153)
  })

  it('ignores short efforts and missing data', () => {
    expect(ftpFromBests([{ durationS: 60, watts: 400 }])).toBeUndefined()
    expect(ftpFromBests([])).toBeUndefined()
    expect(ftpFromBests([{ durationS: 300, watts: 0 }])).toBeUndefined()
  })

  it('keeps the caller’s fields on the best', () => {
    const r = ftpFromBests([{ durationS: 300, watts: 200, rideId: 7 }])
    expect(r?.best.rideId).toBe(7)
  })
})

describe('ftpVerdict', () => {
  it('needs a clear margin', () => {
    expect(ftpVerdict(153, 153)).toBe('same')
    expect(ftpVerdict(155, 153)).toBe('same')
    expect(ftpVerdict(157, 153)).toBe('higher')
    expect(ftpVerdict(125, 153)).toBe('lower')
    expect(ftpVerdict(301, 300)).toBe('same')
    expect(ftpVerdict(306, 300)).toBe('higher')
  })
})

describe('efficiencyFactor', () => {
  it('is NP per beat', () => {
    expect(efficiencyFactor(140, 125)).toBeCloseTo(1.12)
    expect(efficiencyFactor(140, 0)).toBeUndefined()
  })
})

describe('aerobicDecoupling', () => {
  it('measures the drop in power per beat between halves', () => {
    const power = Array.from({ length: 3600 }, () => 120)
    const hr = Array.from({ length: 3600 }, (_, i) => (i < 1800 ? 120 : 125))
    expect(aerobicDecoupling(power, hr)).toBeCloseTo(0.04, 3)
  })

  it('skips coasting and needs 20 min of data', () => {
    const power = Array.from({ length: 3000 }, (_, i) => (i % 2 ? 0 : 120))
    const hr = Array.from({ length: 3000 }, () => 120)
    expect(aerobicDecoupling(power, hr)).toBeCloseTo(0, 5)
    expect(aerobicDecoupling([100, 100], [100, 100])).toBeUndefined()
  })
})
