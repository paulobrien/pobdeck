import { expect, it } from 'vitest'
import { readCells, readNumber } from '../src/shared/pasted.js'

it('reads cells copied from a spreadsheet', () => {
  expect(readCells('4 Dec\t8.2\r\n5 Dec\t7.6\r\n')).toEqual([
    ['4 Dec', '8.2'],
    ['5 Dec', '7.6'],
  ])
  expect(readCells('one')).toEqual([['one']])
})

it.each([
  ['8.2', 8.2],
  ['-3', -3],
  ['−3', -3],
  ['1,234', 1234],
  ['1,234.5', 1234.5],
  ['1.234,5', 1234.5],
  ['1 234,5', 1234.5],
  ['8,2', 8.2],
  ['.5', 0.5],
  ['Number', null],
  ['', null],
  ['5 Dec', null],
])('reads %s as a number', (text, value) => {
  expect(readNumber(text)).toBe(value)
})

it('reads a comma as a decimal where that is how numbers are written', () => {
  expect(readNumber('1,234', true)).toBe(1.234)
  expect(readNumber('1,234,567', true)).toBe(1234567)
})
