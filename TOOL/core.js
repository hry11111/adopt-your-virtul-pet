/* Pure calculations shared by the browser and the unit tests. */
;(function (root) {
  'use strict'

  function calculate(source) {
    if (source.length > 300) throw new Error('表达式过长')
    const text = source
      .replaceAll('×', '*')
      .replaceAll('÷', '/')
      .replaceAll('−', '-')
      .replace(/\s/g, '')
    const tokens =
      text.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[()+\-*/%]/gi) || []
    if (!text || tokens.join('') !== text)
      throw new Error('请输入数字和四则运算符')
    let position = 0
    function primary() {
      let result
      if (tokens[position] === '+' || tokens[position] === '-') {
        const sign = tokens[position++]
        return (sign === '-' ? -1 : 1) * primary()
      }
      if (tokens[position] === '(') {
        position++
        result = expression()
        if (tokens[position++] !== ')') throw new Error('括号不匹配')
      } else {
        const token = tokens[position++]
        if (!token || !/^(?:\d|\.)/.test(token)) throw new Error('表达式不完整')
        result = Number(token)
      }
      while (tokens[position] === '%') {
        position++
        result /= 100
      }
      return result
    }
    function product() {
      let result = primary()
      while (tokens[position] === '*' || tokens[position] === '/') {
        const operator = tokens[position++]
        const value = primary()
        if (operator === '/' && value === 0) throw new Error('不能除以零')
        result = operator === '*' ? result * value : result / value
      }
      return result
    }
    function expression() {
      let result = product()
      while (tokens[position] === '+' || tokens[position] === '-') {
        const operator = tokens[position++]
        const value = product()
        result = operator === '+' ? result + value : result - value
      }
      return result
    }
    const result = expression()
    if (position !== tokens.length) throw new Error('缺少运算符')
    if (!Number.isFinite(result)) throw new Error('结果超出计算范围')
    return Number(result.toPrecision(12))
  }

  const units = {
    length: {
      label: '长度',
      items: {
        m: ['米', 1],
        cm: ['厘米', 0.01],
        mm: ['毫米', 0.001],
        km: ['千米', 1000],
        in: ['英寸', 0.0254],
        ft: ['英尺', 0.3048],
        mi: ['英里', 1609.344],
      },
    },
    mass: {
      label: '重量',
      items: {
        kg: ['千克', 1],
        g: ['克', 0.001],
        jin: ['斤', 0.5],
        lb: ['磅', 0.45359237],
        oz: ['盎司', 0.028349523125],
      },
    },
    temperature: {
      label: '温度',
      items: { C: ['摄氏度', 1], F: ['华氏度', 1], K: ['开尔文', 1] },
    },
    area: {
      label: '面积',
      items: {
        m2: ['平方米', 1],
        km2: ['平方千米', 1e6],
        ha: ['公顷', 10000],
        ft2: ['平方英尺', 0.09290304],
      },
    },
    volume: {
      label: '体积',
      items: {
        l: ['升', 1],
        ml: ['毫升', 0.001],
        m3: ['立方米', 1000],
        gal: ['美制加仑', 3.785411784],
      },
    },
    data: {
      label: '数据大小',
      items: {
        B: ['B', 1],
        KB: ['KB · 1000 B', 1000],
        MB: ['MB', 1e6],
        GB: ['GB', 1e9],
        KiB: ['KiB · 1024 B', 1024],
        MiB: ['MiB', 1048576],
        GiB: ['GiB', 1073741824],
      },
    },
  }

  function convert(value, category, from, to) {
    if (!Number.isFinite(value)) throw new Error('请输入有效数字')
    const group = units[category]
    if (
      !group ||
      !Object.hasOwn(group.items, from) ||
      !Object.hasOwn(group.items, to)
    )
      throw new Error('单位无效')
    let result
    if (category === 'temperature') {
      const celsius =
        from === 'F'
          ? ((value - 32) * 5) / 9
          : from === 'K'
            ? value - 273.15
            : value
      if (celsius < -273.15 - 1e-9) throw new Error('温度不能低于绝对零度')
      result =
        to === 'F'
          ? (celsius * 9) / 5 + 32
          : to === 'K'
            ? celsius + 273.15
            : celsius
    } else {
      if (value < 0) throw new Error('请输入非负数')
      result = (value * group.items[from][1]) / group.items[to][1]
    }
    if (!Number.isFinite(result)) throw new Error('结果超出换算范围')
    return Number(result.toPrecision(12))
  }

  function colorValues(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex))
      throw new Error('请输入六位 HEX 颜色，例如 #6485EE')
    const rgb = [1, 3, 5].map((offset) =>
      Number.parseInt(hex.slice(offset, offset + 2), 16),
    )
    const [r, g, b] = rgb.map((value) => value / 255)
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const delta = max - min
    const light = (max + min) / 2
    let hue = 0
    if (delta) {
      hue =
        max === r
          ? ((g - b) / delta) % 6
          : max === g
            ? (b - r) / delta + 2
            : (r - g) / delta + 4
      hue = (hue * 60 + 360) % 360
    }
    const saturation = delta ? delta / (1 - Math.abs(2 * light - 1)) : 0
    return {
      hex: hex.toUpperCase(),
      rgb: `rgb(${rgb.join(', ')})`,
      hsl: `hsl(${Math.round(hue)}, ${Math.round(saturation * 100)}%, ${Math.round(light * 100)}%)`,
    }
  }

  function formatDuration(milliseconds) {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
    const minutes = Math.floor(seconds / 60)
    return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  }

  function randomIndex(length) {
    if (!Number.isInteger(length) || length < 1 || length > 10000)
      throw new Error('选项数量无效')
    const limit = Math.floor(0x100000000 / length) * length
    const buffer = new Uint32Array(1)
    do {
      root.crypto.getRandomValues(buffer)
    } while (buffer[0] >= limit)
    return buffer[0] % length
  }

  function drawOptions(text, count, unique) {
    const options = text
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean)
    const pool = unique ? [...new Set(options)] : options
    if (!pool.length) throw new Error('请先输入选项，每行一个')
    if (
      pool.length > 1000 ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 50
    )
      throw new Error('最多输入 1000 项，每次抽取 1–50 项')
    if (unique && count > pool.length)
      throw new Error('抽取数量超过不重复选项的数量')
    const result = []
    for (let i = 0; i < count; i++) {
      const index = randomIndex(pool.length)
      result.push(pool[index])
      if (unique) pool.splice(index, 1)
    }
    return result
  }

  function timerRemaining(timer, now) {
    return Math.max(0, timer.running ? timer.deadline - now : timer.remaining)
  }

  const api = {
    calculate,
    units,
    convert,
    colorValues,
    formatDuration,
    drawOptions,
    timerRemaining,
  }
  if (typeof module !== 'undefined') module.exports = api
  root.ToolboxCore = api
})(globalThis)
