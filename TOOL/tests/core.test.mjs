import { describe, expect, it } from 'vitest'
import core from '../core.js'

describe('calculator', () => {
  it.each([
    ['2+3*4', 14],
    ['(2+3)*4', 20],
    ['-3 * (-2 + 4)', -6],
    ['.5 + .25', 0.75],
    ['200 × 10%', 20],
    ['0.1+0.2', 0.3],
    ['1e3 / 4', 250],
    ['12÷(2+4)', 2],
    ['-(-2)', 2],
  ])('evaluates %s', (expression, answer) => {
    expect(core.calculate(expression)).toBe(answer)
  })
  it.each([
    '',
    '1/0',
    '(1+2',
    '1+2)',
    '2(3)',
    '1+',
    'process.exit()',
    'alert(1)',
    '2**3',
    '1e999',
    '1..2',
  ])('rejects invalid input %s', (expression) => {
    expect(() => core.calculate(expression)).toThrow()
  })
  it('limits expression size before parsing', () => {
    expect(() => core.calculate('('.repeat(301))).toThrow('表达式过长')
  })
})

describe('unit conversion', () => {
  it.each([
    [1, 'length', 'in', 'cm', 2.54],
    [1, 'mass', 'jin', 'g', 500],
    [32, 'temperature', 'F', 'C', 0],
    [0, 'temperature', 'K', 'C', -273.15],
    [100, 'temperature', 'C', 'F', 212],
    [1, 'volume', 'gal', 'l', 3.785411784],
    [1, 'area', 'ha', 'm2', 10000],
    [1, 'data', 'MiB', 'B', 1048576],
    [1, 'data', 'MB', 'B', 1000000],
  ])('converts %s %s %s to %s', (value, group, from, to, expected) => {
    expect(core.convert(value, group, from, to)).toBeCloseTo(expected, 8)
  })
  it('rejects temperatures below absolute zero', () => {
    expect(() => core.convert(-274, 'temperature', 'C', 'K')).toThrow()
  })
  it('rejects negative lengths and non-finite values', () => {
    expect(() => core.convert(-1, 'length', 'm', 'cm')).toThrow()
    expect(() => core.convert(Infinity, 'length', 'm', 'cm')).toThrow()
    expect(() => core.convert(Number.NaN, 'mass', 'kg', 'g')).toThrow()
  })
  it('rejects keys inherited from object prototypes', () => {
    expect(() => core.convert(1, 'length', 'constructor', 'm')).toThrow()
  })
})

describe('colors', () => {
  it('handles black without dividing by zero', () => {
    expect(core.colorValues('#000000').hsl).toBe('hsl(0, 0%, 0%)')
  })
  it('handles white and saturated red', () => {
    expect(core.colorValues('#ffffff')).toEqual({
      hex: '#FFFFFF',
      rgb: 'rgb(255, 255, 255)',
      hsl: 'hsl(0, 0%, 100%)',
    })
    expect(core.colorValues('#ff0000').hsl).toBe('hsl(0, 100%, 50%)')
  })
  it('rejects malformed colors', () => {
    expect(() => core.colorValues('#hello!')).toThrow()
  })
})

describe('draw', () => {
  it('trims empty rows and deduplicates candidates when drawing without replacement', () => {
    const result = core.drawOptions(' A \n\nB\r\nA\nC', 3, true)
    expect(result.toSorted()).toEqual(['A', 'B', 'C'])
  })
  it('allows replacement when explicitly requested', () => {
    expect(core.drawOptions('one', 3, false)).toEqual(['one', 'one', 'one'])
  })
  it('rejects impossible and oversized draws', () => {
    expect(() => core.drawOptions('A\nA', 2, true)).toThrow()
    expect(() => core.drawOptions(' ', 1, true)).toThrow()
    expect(() => core.drawOptions('A', 0, false)).toThrow()
    expect(() => core.drawOptions('A', 51, false)).toThrow()
  })
})

describe('timer deadlines', () => {
  it('uses wall time to account for a late callback or resumed computer', () => {
    expect(
      core.timerRemaining(
        { running: true, deadline: 6000, remaining: 5000 },
        5500,
      ),
    ).toBe(500)
    expect(
      core.timerRemaining(
        { running: true, deadline: 6000, remaining: 5000 },
        9000,
      ),
    ).toBe(0)
  })
  it('keeps paused time unchanged', () => {
    expect(
      core.timerRemaining(
        { running: false, deadline: 6000, remaining: 1200 },
        9000,
      ),
    ).toBe(1200)
  })
  it('rounds up fractional seconds and never renders a negative time', () => {
    expect(core.formatDuration(60100)).toBe('01:01')
    expect(core.formatDuration(-100)).toBe('00:00')
    expect(core.formatDuration(86400000)).toBe('1440:00')
  })
})
