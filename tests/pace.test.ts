import { expect, it } from 'vitest'
import { paceAfter } from '../src/app/pace.js'

const MINUTE = 60_000

it('asks for changes often only while somebody is there', () => {
  expect([0, MINUTE - 1, MINUTE, 10 * MINUTE].map(paceAfter)).toEqual([3000, 3000, 10_000, 30_000])
})

it('leaves most of a free plan to other things on a day when a screen is left on', () => {
  expect((24 * 60 * MINUTE) / paceAfter(Infinity)).toBeLessThan(3000)
})
