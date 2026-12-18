import { describe, expect, it } from 'vitest'
import { sportKind } from '../src/reco/sport'

describe('sportKind', () => {
  it('groups Garmin type keys', () => {
    for (const k of [
      'cycling',
      'road_biking',
      'mountain_biking',
      'gravel_cycling',
      'indoor_cycling',
      'virtual_ride',
      'e_bike_fitness',
      'cyclocross',
    ]) {
      expect(sportKind(k)).toBe('cycling')
    }
    expect(sportKind('running')).toBe('running')
    expect(sportKind('treadmill_running')).toBe('running')
    expect(sportKind('trail_running')).toBe('running')
    expect(sportKind('walking')).toBe('walking')
    expect(sportKind('hiking')).toBe('walking')
    expect(sportKind('lap_swimming')).toBe('swimming')
    expect(sportKind('strength_training')).toBe('strength')
    expect(sportKind('yoga')).toBe('strength')
    expect(sportKind('tennis')).toBe('other')
    expect(sportKind('other')).toBe('other')
  })
})
