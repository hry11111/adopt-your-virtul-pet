;(function () {
  'use strict'
  const $ = (id) => document.getElementById(id)
  if (!globalThis.ToolboxDeps) {
    $('storage-warning').hidden = false
    $('storage-warning').textContent =
      '缺少离线依赖文件。请保留完整 TOOL 文件夹后重新打开。'
    return
  }
  const D = ToolboxDeps
  const C = ToolboxCore
  const sound = new ToolboxSound()
  const storageKey = 'workbuddy-toolbox-v1'
  const categories = {
    utilities: {
      title: '让日常，简单一点。',
      description: '计算、换算、挑个颜色。常用的小工具，都在这里。',
      en: 'EVERYDAY ESSENTIALS',
      tools: [
        ['calculator', '计算器'],
        ['converter', '单位换算'],
        ['color', '取色器'],
        ['qrcode', '二维码生成'],
        ['draw', '随机抽签'],
      ],
    },
    time: {
      title: '给时间，一点节奏。',
      description: '专心一会儿，休息一会儿。按自己的步调来。',
      en: 'MAKE TIME FOR YOURSELF',
      tools: [
        ['pomodoro', '番茄钟'],
        ['countdown', '倒计时'],
        ['alarm', '闹钟'],
        ['water', '喝水提醒'],
      ],
    },
    notes: {
      title: '想到的，先记下来。',
      description: '一句便签、一个待办，或是突然出现的灵感。',
      en: 'A LITTLE ROOM FOR IDEAS',
      tools: [
        ['sticky', '便签'],
        ['todo', '待办清单'],
        ['ideas', '灵感记录'],
      ],
    },
    relax: {
      title: '此刻，可以慢一点。',
      description: '听听雨，放首歌。留一小段时间给自己。',
      en: 'PAUSE & RECHARGE',
      tools: [
        ['rain', '雨声'],
        ['noise', '白噪声'],
        ['breathing', '呼吸练习'],
        ['music', '音乐播放'],
      ],
    },
  }

  function boundedNumber(min, max) {
    return D.pipe(D.number(), D.finite(), D.minValue(min), D.maxValue(max))
  }
  function textSchema(max) {
    return D.pipe(D.string(), D.maxLength(max))
  }
  const timestampSchema = boundedNumber(0, 8640000000000000)
  const timerSchema = D.object({
    running: D.boolean(),
    deadline: timestampSchema,
    remaining: boundedNumber(0, 86400000),
  })
  const stateSchema = D.object({
    version: D.literal(1),
    theme: D.picklist(['light', 'dark']),
    sticky: textSchema(50000),
    todos: D.pipe(
      D.array(
        D.object({
          id: textSchema(100),
          text: textSchema(200),
          done: D.boolean(),
        }),
      ),
      D.maxLength(1000),
    ),
    ideas: D.pipe(
      D.array(
        D.object({
          id: textSchema(100),
          title: textSchema(100),
          body: textSchema(10000),
          created: timestampSchema,
        }),
      ),
      D.maxLength(500),
    ),
    alarms: D.pipe(
      D.array(
        D.object({
          id: textSchema(100),
          time: textSchema(5),
          label: textSchema(80),
          daily: D.boolean(),
          enabled: D.boolean(),
          next: timestampSchema,
        }),
      ),
      D.maxLength(50),
    ),
    focus: D.object({
      timer: timerSchema,
      mode: D.picklist(['focus', 'break']),
      minutes: boundedNumber(1, 180),
      breakMinutes: boundedNumber(1, 60),
      completed: boundedNumber(0, 1000000),
    }),
    countdown: D.object({
      timer: timerSchema,
      minutes: boundedNumber(0, 1440),
      seconds: boundedNumber(0, 59),
      label: textSchema(80),
    }),
    water: D.object({
      timer: timerSchema,
      minutes: boundedNumber(1, 240),
      count: boundedNumber(0, 10000),
      date: textSchema(10),
    }),
  })
  const idleTimer = (milliseconds) => ({
    running: false,
    deadline: 0,
    remaining: milliseconds,
  })
  const today = () => D.format(new Date(), 'yyyy-MM-dd')
  let state = {
    version: 1,
    theme: matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light',
    sticky: '',
    todos: [],
    ideas: [],
    alarms: [],
    focus: {
      timer: idleTimer(25 * 60000),
      mode: 'focus',
      minutes: 25,
      breakMinutes: 5,
      completed: 0,
    },
    countdown: {
      timer: idleTimer(5 * 60000),
      minutes: 5,
      seconds: 0,
      label: '',
    },
    water: {
      timer: idleTimer(45 * 60000),
      minutes: 45,
      count: 0,
      date: today(),
    },
  }
  let toastTimeout
  let readOnly = false
  let corruptData = false
  let filter = 'all'
  const calcHistory = []
  let qrResult = ''

  function toast(message) {
    clearTimeout(toastTimeout)
    $('toast').textContent = message
    $('toast').hidden = false
    toastTimeout = setTimeout(() => {
      $('toast').hidden = true
    }, 4500)
  }

  function storageError(message) {
    $('storage-warning').textContent = message
    $('storage-warning').hidden = false
    $('note-save-status').textContent = '暂未保存，请导出备份'
  }

  function validateState(value) {
    const result = D.safeParse(stateSchema, value)
    if (
      !result.success ||
      result.output.alarms.some(
        (alarm) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(alarm.time),
      )
    )
      throw new Error('备份格式不正确或数据超出限制')
    for (const collection of [
      result.output.todos,
      result.output.ideas,
      result.output.alarms,
    ]) {
      if (new Set(collection.map((item) => item.id)).size !== collection.length)
        throw new Error('备份中存在重复记录编号')
    }
    return result.output
  }

  try {
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      try {
        state = validateState(JSON.parse(stored))
      } catch {
        corruptData = true
        storageError(
          '已有数据无法读取，已保留原始数据且停止自动保存。点击“导出数据”备份原始内容，再导入有效备份恢复。',
        )
      }
    }
  } catch {
    storageError(
      '浏览器禁止本机存储。当前内容仅在本次打开期间保留，请使用“导出数据”备份。',
    )
  }

  function persist() {
    if (readOnly || corruptData) return false
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
      $('storage-warning').hidden = true
      $('note-save-status').textContent = '已保存在本机'
      return true
    } catch {
      storageError(
        '本机存储不可用或空间不足。内容仍在当前页面，请立即导出数据备份。',
      )
      return false
    }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
  }

  function button(text, action, className = 'quiet') {
    const node = element('button', className, text)
    node.type = 'button'
    node.addEventListener('click', action)
    return node
  }

  function saveFile(name, content, type) {
    const blob = new Blob([content], { type })
    const url = URL.createObjectURL(blob)
    const anchor = element('a')
    anchor.href = url
    anchor.download = name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }

  function confirmation(title, message) {
    $('confirm-title').textContent = title
    $('confirm-message').textContent = message
    $('confirm-dialog').returnValue = ''
    $('confirm-dialog').showModal()
    return new Promise((resolve) =>
      $('confirm-dialog').addEventListener(
        'close',
        () => resolve($('confirm-dialog').returnValue === 'confirm'),
        { once: true },
      ),
    )
  }

  function notify(title, message) {
    const card = element('div', 'alert-card')
    card.append(
      element('strong', '', title),
      element('p', '', message),
      button('知道了', () => card.remove()),
    )
    $('alerts').prepend(card)
    while ($('alerts').children.length > 5)
      $('alerts').lastElementChild.remove()
    if (sound.context?.state === 'running')
      void sound.chime().catch(() => toast('提示音暂不可用，请查看页面提醒'))
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body: message, tag: `workbuddy-${title}` })
      } catch {
        toast('系统通知不可用，已在页面内提醒')
      }
    }
  }

  function integerInput(id, min, max) {
    const value = $(id).value.trim()
    const number = Number(value)
    if (!value || !Number.isInteger(number) || number < min || number > max)
      throw new Error(`请输入 ${min}–${max} 之间的整数`)
    return number
  }

  function action(id, handler, event = 'click') {
    $(id).addEventListener(event, async (e) => {
      if (event === 'submit') e.preventDefault()
      if (readOnly) {
        toast('请在原窗口操作')
        return
      }
      try {
        await handler(e)
      } catch (error) {
        toast(error instanceof Error ? error.message : '操作未完成，请重试')
      }
    })
  }

  function showTool(id) {
    const entry = Object.entries(categories).find(([, category]) =>
      category.tools.some(([tool]) => tool === id),
    )
    if (!entry) {
      location.hash = 'calculator'
      return
    }
    const [key, category] = entry
    document.querySelectorAll('.tool-panel').forEach((panel) => {
      panel.hidden = panel.id !== id
    })
    document.querySelectorAll('[data-category]').forEach((item) => {
      item.classList.toggle('active', item.dataset.category === key)
      if (item.dataset.category === key)
        item.setAttribute('aria-current', 'page')
      else item.removeAttribute('aria-current')
    })
    $('category-title').textContent = category.title
    $('category-description').textContent = category.description
    $('category-en').textContent = category.en
    $('tool-tabs').replaceChildren(
      ...category.tools.map(([tool, name]) => {
        const tab = button(
          name,
          () => {
            location.hash = tool
          },
          '',
        )
        if (tool === id) tab.setAttribute('aria-current', 'page')
        return tab
      }),
    )
    document.title = `${category.tools.find(([tool]) => tool === id)[1]} · WorkBuddy 工具箱`
  }
  document.querySelectorAll('[data-category]').forEach((item) =>
    item.addEventListener('click', () => {
      location.hash = categories[item.dataset.category].tools[0][0]
    }),
  )
  window.addEventListener('hashchange', () => showTool(location.hash.slice(1)))

  function renderTheme() {
    document.documentElement.dataset.theme = state.theme
    $('theme-toggle').textContent =
      state.theme === 'dark' ? '切换浅色' : '切换深色'
  }
  action('theme-toggle', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark'
    renderTheme()
    persist()
  })
  action('export-data', () => {
    const content = corruptData
      ? localStorage.getItem(storageKey)
      : JSON.stringify(state, null, 2)
    saveFile(`workbuddy-${today()}.json`, content || '{}', 'application/json')
    toast(corruptData ? '已导出原始数据' : '数据备份已导出')
  })
  action(
    'import-data',
    async () => {
      const file = $('import-data').files[0]
      $('import-data').value = ''
      if (!file) return
      if (file.size > 8 * 1024 * 1024) throw new Error('备份文件不能超过 8 MB')
      const next = validateState(JSON.parse(await file.text()))
      if (
        !(await confirmation(
          '导入备份',
          '这会替换现有便签、待办、灵感和提醒设置。建议先导出当前数据。导入后计时器和闹钟默认暂停。',
        ))
      )
        return
      state = next
      for (const timer of [
        state.focus.timer,
        state.countdown.timer,
        state.water.timer,
      ]) {
        timer.remaining = Math.min(
          86400000,
          C.timerRemaining(timer, Date.now()),
        )
        timer.running = false
      }
      state.alarms.forEach((alarm) => {
        alarm.enabled = false
      })
      corruptData = false
      const saved = persist()
      hydrate()
      toast(
        saved
          ? '备份已导入，提醒已暂停'
          : '备份已载入，但无法保存，请保留备份文件',
      )
    },
    'change',
  )

  // Calculator
  for (const key of [
    'AC',
    '(',
    ')',
    '÷',
    '7',
    '8',
    '9',
    '×',
    '4',
    '5',
    '6',
    '−',
    '1',
    '2',
    '3',
    '+',
    '0',
    '.',
    '%',
    '=',
    '⌫',
  ]) {
    const node = button(
      key,
      () => {
        if (key === '=') $('calc-form').requestSubmit()
        else if (key === 'AC') {
          $('calc-input').value = ''
          $('calc-result').textContent = '0'
        } else if (key === '⌫')
          $('calc-input').value = $('calc-input').value.slice(0, -1)
        else if ($('calc-input').value.length < 300)
          $('calc-input').value += key
      },
      key === '='
        ? 'primary'
        : ['AC', '÷', '×', '−', '+', '⌫'].includes(key)
          ? 'operator'
          : '',
    )
    if (key === '⌫') {
      node.setAttribute('aria-label', '退格')
      node.style.gridColumn = 'span 4'
    }
    $('calc-keys').append(node)
  }
  action(
    'calc-form',
    () => {
      const expression = $('calc-input').value
      const result = C.calculate(expression)
      $('calc-result').textContent = String(result)
      calcHistory.unshift({ expression, result })
      calcHistory.splice(6)
      $('calc-history').replaceChildren(
        ...calcHistory.map((item) => {
          const row = element('div', 'history-item')
          row.append(
            element('small', '', item.expression),
            element('strong', '', `= ${item.result}`),
          )
          return row
        }),
      )
    },
    'submit',
  )
  action('calc-clear-history', () => {
    calcHistory.length = 0
    $('calc-history').replaceChildren(element('p', 'empty', '计算记录已清空。'))
  })

  // Unit converter
  for (const [key, value] of Object.entries(C.units))
    $('unit-category').add(new Option(value.label, key))
  function unitOptions() {
    $('unit-from').replaceChildren()
    $('unit-to').replaceChildren()
    for (const [key, [label]] of Object.entries(
      C.units[$('unit-category').value].items,
    )) {
      $('unit-from').add(new Option(label, key))
      $('unit-to').add(new Option(label, key))
    }
    $('unit-to').selectedIndex = 1
    $('unit-result').textContent = '选择单位后点击换算'
  }
  action('unit-category', unitOptions, 'change')
  action('unit-swap', () => {
    const from = $('unit-from').value
    $('unit-from').value = $('unit-to').value
    $('unit-to').value = from
    $('convert-form').requestSubmit()
  })
  action(
    'convert-form',
    () => {
      if (!$('unit-value').value.trim()) throw new Error('请输入要换算的数值')
      const result = C.convert(
        Number($('unit-value').value),
        $('unit-category').value,
        $('unit-from').value,
        $('unit-to').value,
      )
      $('unit-result').textContent =
        `${result} ${$('unit-to').selectedOptions[0].text}`
    },
    'submit',
  )
  for (const id of ['unit-value', 'unit-from', 'unit-to'])
    $(id).addEventListener('input', () => {
      $('unit-result').textContent = '数值或单位已更改，请重新换算'
    })

  // Color picker
  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value)
      toast('已复制')
    } catch {
      toast(`无法访问剪贴板，请手动复制：${value}`)
    }
  }
  function renderColor(hex) {
    const values = C.colorValues(hex)
    $('color-picker').value = values.hex
    $('color-hex').value = values.hex
    $('color-swatch').style.background = values.hex
    $('color-values').replaceChildren(
      ...Object.values(values).map((value) => {
        const row = element('div')
        row.append(
          element('span', '', value),
          button('复制', () => copyText(value)),
        )
        return row
      }),
    )
  }
  action('color-picker', () => renderColor($('color-picker').value), 'input')
  action('color-hex', () => renderColor($('color-hex').value.trim()), 'change')
  if (!('EyeDropper' in window)) {
    $('screen-pick').disabled = true
    $('eyedropper-hint').textContent =
      '当前浏览器不支持屏幕取色。可使用上方颜色面板或输入 HEX。'
  }
  action('screen-pick', async () => {
    try {
      renderColor((await new EyeDropper().open()).sRGBHex)
    } catch (error) {
      if (error.name !== 'AbortError')
        throw new Error('屏幕取色失败，请使用颜色面板')
    }
  })

  // QR code and draw
  action(
    'qr-form',
    () => {
      const text = $('qr-text').value.trim()
      $('qr-error').textContent = ''
      qrResult = ''
      $('qr-save').disabled = true
      if (!text || new TextEncoder().encode(text).length > 1600) {
        $('qr-preview').textContent = '请调整内容后重新生成'
        $('qr-error').textContent = '请输入 1–1600 个 UTF-8 字节的内容'
        return
      }
      qrResult = D.qrSVG(text, { ecc: 'M', border: 4, pixelSize: 6 })
      const documentSvg = new DOMParser().parseFromString(
        qrResult,
        'image/svg+xml',
      )
      $('qr-preview').replaceChildren(
        document.importNode(documentSvg.documentElement, true),
      )
      $('qr-save').disabled = false
    },
    'submit',
  )
  action(
    'qr-text',
    () => {
      qrResult = ''
      $('qr-save').disabled = true
      $('qr-preview').textContent = '内容已修改，请重新生成'
      $('qr-error').textContent = ''
    },
    'input',
  )
  action('qr-save', () => {
    if (qrResult) saveFile('workbuddy-qr.svg', qrResult, 'image/svg+xml')
  })
  action(
    'draw-form',
    () => {
      const result = C.drawOptions(
        $('draw-options').value,
        integerInput('draw-count', 1, 50),
        $('draw-unique').checked,
      )
      $('draw-result').replaceChildren(
        ...result.map((value) => element('span', '', value)),
      )
    },
    'submit',
  )

  // Timers use absolute deadlines, so a delayed callback cannot make them drift.
  function toggleTimer(timer) {
    if (timer.running) {
      timer.remaining = C.timerRemaining(timer, Date.now())
      timer.running = false
    } else {
      timer.deadline = Date.now() + timer.remaining
      timer.running = true
      void sound.ready().catch(() => toast('声音未启用，仍会显示页面提醒'))
    }
    persist()
    renderTimers()
  }
  function focusDuration() {
    return (
      (state.focus.mode === 'focus'
        ? state.focus.minutes
        : state.focus.breakMinutes) * 60000
    )
  }
  action('focus-start', () => {
    if (!state.focus.timer.running) {
      const minutes = integerInput('focus-minutes', 1, 180)
      const breakMinutes = integerInput('break-minutes', 1, 60)
      const changed =
        minutes !== state.focus.minutes ||
        breakMinutes !== state.focus.breakMinutes
      state.focus.minutes = minutes
      state.focus.breakMinutes = breakMinutes
      if (changed || !state.focus.timer.remaining)
        state.focus.timer.remaining = focusDuration()
    }
    toggleTimer(state.focus.timer)
  })
  action('focus-reset', () => {
    state.focus.timer = idleTimer(focusDuration())
    persist()
    renderTimers()
  })
  action('focus-mode', () => {
    state.focus.mode = state.focus.mode === 'focus' ? 'break' : 'focus'
    state.focus.timer = idleTimer(focusDuration())
    persist()
    renderTimers()
  })
  for (const [id, key, max] of [
    ['focus-minutes', 'minutes', 180],
    ['break-minutes', 'breakMinutes', 60],
  ]) {
    action(
      id,
      () => {
        if (state.focus.timer.running) throw new Error('请先暂停计时')
        state.focus[key] = integerInput(id, 1, max)
        state.focus.timer = idleTimer(focusDuration())
        persist()
        renderTimers()
      },
      'change',
    )
  }
  function countdownDuration() {
    const minutes = integerInput('countdown-minutes', 0, 1440)
    const seconds = integerInput('countdown-seconds', 0, 59)
    const duration = (minutes * 60 + seconds) * 1000
    if (duration < 1000 || duration > 86400000)
      throw new Error('倒计时范围为 1 秒至 24 小时')
    state.countdown.minutes = minutes
    state.countdown.seconds = seconds
    state.countdown.label = $('countdown-label').value.trim()
    return duration
  }
  action('countdown-start', () => {
    if (!state.countdown.timer.running) {
      const previous =
        (state.countdown.minutes * 60 + state.countdown.seconds) * 1000
      const duration = countdownDuration()
      if (duration !== previous || !state.countdown.timer.remaining)
        state.countdown.timer.remaining = duration
    }
    toggleTimer(state.countdown.timer)
  })
  action('countdown-reset', () => {
    state.countdown.timer = idleTimer(countdownDuration())
    persist()
    renderTimers()
  })
  for (const id of ['countdown-minutes', 'countdown-seconds'])
    action(
      id,
      () => {
        if (state.countdown.timer.running) throw new Error('请先暂停计时')
        state.countdown.timer = idleTimer(countdownDuration())
        persist()
        renderTimers()
      },
      'change',
    )
  action(
    'countdown-label',
    () => {
      state.countdown.label = $('countdown-label').value.trim()
      persist()
    },
    'input',
  )

  function nextAlarm(time) {
    const [hours, minutes] = time.split(':').map(Number)
    const now = new Date()
    let target = D.set(now, { hours, minutes, seconds: 0, milliseconds: 0 })
    if (target.getTime() <= now.getTime()) target = D.addDays(target, 1)
    return target.getTime()
  }
  action(
    'alarm-form',
    () => {
      const time = $('alarm-time').value
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
        throw new Error('请选择有效时间')
      if (state.alarms.length >= 50) throw new Error('最多保存 50 个闹钟')
      state.alarms.push({
        id: crypto.randomUUID(),
        time,
        label: $('alarm-label').value.trim() || '时间到了',
        daily: $('alarm-daily').checked,
        enabled: true,
        next: nextAlarm(time),
      })
      void sound.ready().catch(() => {})
      persist()
      renderAlarms()
      toast('闹钟已添加')
    },
    'submit',
  )
  function renderAlarms() {
    $('alarm-list').replaceChildren(
      ...state.alarms.map((alarm) => {
        const row = element('div', 'list-row')
        const info = element('div', 'row-content')
        info.append(
          element('strong', '', `${alarm.time} · ${alarm.label}`),
          element(
            'p',
            '',
            `${alarm.daily ? '每天' : '单次'} · ${alarm.enabled ? `下次 ${D.format(new Date(alarm.next), 'MM-dd HH:mm')}` : '已暂停'}`,
          ),
        )
        row.append(
          info,
          button(alarm.enabled ? '暂停' : '开启', () => {
            alarm.enabled = !alarm.enabled
            if (alarm.enabled) alarm.next = nextAlarm(alarm.time)
            persist()
            renderAlarms()
          }),
          button('删除', async () => {
            if (
              !(await confirmation(
                '删除闹钟',
                `删除“${alarm.label}”后将不再提醒。`,
              ))
            )
              return
            state.alarms = state.alarms.filter((item) => item.id !== alarm.id)
            persist()
            renderAlarms()
          }),
        )
        return row
      }),
    )
    if (!state.alarms.length)
      $('alarm-list').append(
        element('p', 'empty', '还没有闹钟。在上方添加一个提醒。'),
      )
  }
  function notificationStatus() {
    const permission =
      'Notification' in window ? Notification.permission : 'unsupported'
    $('notification-status').textContent = {
      granted: '系统通知已开启，同时保留页面提醒。',
      denied: '系统通知被拒绝，请在浏览器设置中修改权限。页面提醒仍可使用。',
      default: '可开启系统通知。未授权时仍会在页面内提醒。',
      unsupported: '当前浏览器不支持系统通知，将使用页面提醒。',
    }[permission]
    $('notification-enable').disabled =
      permission === 'unsupported' ||
      permission === 'denied' ||
      permission === 'granted'
  }
  action('notification-enable', async () => {
    await Notification.requestPermission()
    notificationStatus()
  })

  function checkWaterDate() {
    if (state.water.date !== today()) {
      state.water.date = today()
      state.water.count = 0
      return true
    }
    return false
  }
  action('water-drink', () => {
    checkWaterDate()
    state.water.count = Math.min(10000, state.water.count + 1)
    persist()
    renderTimers()
  })
  action('water-undo', () => {
    checkWaterDate()
    state.water.count = Math.max(0, state.water.count - 1)
    persist()
    renderTimers()
  })
  action(
    'water-minutes',
    () => {
      state.water.minutes = integerInput('water-minutes', 1, 240)
      state.water.timer.remaining = state.water.minutes * 60000
      if (state.water.timer.running)
        state.water.timer.deadline = Date.now() + state.water.timer.remaining
      persist()
      renderTimers()
    },
    'change',
  )
  action('water-start', () => {
    if (state.water.timer.running) state.water.timer.running = false
    else {
      state.water.minutes = integerInput('water-minutes', 1, 240)
      state.water.timer = {
        running: true,
        remaining: state.water.minutes * 60000,
        deadline: Date.now() + state.water.minutes * 60000,
      }
      void sound.ready().catch(() => {})
    }
    persist()
    renderTimers()
  })

  function renderTimers() {
    const now = Date.now()
    const focus = state.focus.timer
    $('focus-display').textContent = C.formatDuration(
      C.timerRemaining(focus, now),
    )
    $('focus-phase').textContent =
      state.focus.mode === 'focus' ? '专注时间' : '休息时间'
    $('focus-status').textContent = focus.running
      ? state.focus.mode === 'focus'
        ? '专心做一件事就好'
        : '休息一下，活动活动'
      : '准备好就开始吧'
    $('focus-start').textContent = focus.running
      ? '暂停'
      : state.focus.mode === 'focus'
        ? '开始专注'
        : '开始休息'
    $('focus-count').textContent = state.focus.completed
    $('focus-minutes').disabled = focus.running
    $('break-minutes').disabled = focus.running
    $('countdown-display').textContent = C.formatDuration(
      C.timerRemaining(state.countdown.timer, now),
    )
    $('countdown-start').textContent = state.countdown.timer.running
      ? '暂停'
      : '开始倒计时'
    $('countdown-minutes').disabled = state.countdown.timer.running
    $('countdown-seconds').disabled = state.countdown.timer.running
    $('water-count').textContent = state.water.count
    $('water-undo').disabled = state.water.count === 0
    $('water-start').textContent = state.water.timer.running
      ? '关闭提醒'
      : '开启提醒'
    $('water-status').textContent = state.water.timer.running
      ? `下次提醒 ${C.formatDuration(C.timerRemaining(state.water.timer, now))}`
      : '提醒未开启'
    const running = [focus, state.countdown.timer, state.water.timer].filter(
      (timer) => timer.running,
    ).length
    $('footer-state').textContent = running
      ? `${running} 个计时正在进行`
      : '16 项工具 · 随时取用'
  }

  function tick() {
    if (readOnly) return
    const now = Date.now()
    let changed = checkWaterDate()
    if (state.focus.timer.running && state.focus.timer.deadline <= now) {
      if (state.focus.mode === 'focus') {
        state.focus.completed++
        state.focus.mode = 'break'
        notify('专注完成', '做得不错。准备好后，点击开始休息。')
      } else {
        state.focus.mode = 'focus'
        notify('休息结束', '准备好后，再开始下一轮专注。')
      }
      state.focus.timer = idleTimer(focusDuration())
      changed = true
    }
    if (
      state.countdown.timer.running &&
      state.countdown.timer.deadline <= now
    ) {
      state.countdown.timer = idleTimer(0)
      notify('倒计时结束', state.countdown.label || '设定的时间到了。')
      changed = true
    }
    if (state.water.timer.running && state.water.timer.deadline <= now) {
      state.water.timer.deadline = now + state.water.minutes * 60000
      notify('喝水提醒', '停下来歇一会儿，需要的话喝点水。')
      changed = true
    }
    for (const alarm of state.alarms) {
      if (alarm.enabled && alarm.next <= now) {
        notify('闹钟', alarm.label)
        if (alarm.daily) alarm.next = nextAlarm(alarm.time)
        else alarm.enabled = false
        changed = true
      }
    }
    if (changed) {
      persist()
      renderAlarms()
    }
    renderTimers()
    renderBreathing()
  }

  // Notes, todos and ideas
  action(
    'sticky-text',
    () => {
      state.sticky = $('sticky-text').value
      $('sticky-count').textContent = `${state.sticky.length} 字`
      persist()
    },
    'input',
  )
  action('sticky-download', () =>
    saveFile(
      `便签-${today()}.txt`,
      $('sticky-text').value,
      'text/plain;charset=utf-8',
    ),
  )
  action(
    'todo-form',
    () => {
      const text = $('todo-input').value.trim()
      if (!text) throw new Error('请输入待办内容')
      if (state.todos.length >= 1000)
        throw new Error('待办已达 1000 项，请删除不需要的记录')
      state.todos.unshift({ id: crypto.randomUUID(), text, done: false })
      $('todo-input').value = ''
      filter = 'all'
      persist()
      renderTodos()
    },
    'submit',
  )
  $('todo-filters').addEventListener('click', (event) => {
    const target = event.target.closest('[data-filter]')
    if (target) {
      filter = target.dataset.filter
      renderTodos()
    }
  })
  function renderTodos() {
    document
      .querySelectorAll('[data-filter]')
      .forEach((node) =>
        node.setAttribute(
          'aria-pressed',
          String(node.dataset.filter === filter),
        ),
      )
    $('todo-count').textContent =
      `${state.todos.filter((item) => !item.done).length} 项待完成`
    const visible = state.todos.filter(
      (item) => filter === 'all' || item.done === (filter === 'done'),
    )
    $('todo-list').replaceChildren(
      ...visible.map((item) => {
        const row = element('div', `list-row${item.done ? ' done' : ''}`)
        const check = element('input')
        check.type = 'checkbox'
        check.checked = item.done
        check.setAttribute('aria-label', `完成：${item.text}`)
        check.addEventListener('change', () => {
          item.done = check.checked
          persist()
          renderTodos()
        })
        row.append(
          check,
          element('span', 'row-content row-title', item.text),
          button('删除', async () => {
            if (!(await confirmation('删除待办', item.text))) return
            state.todos = state.todos.filter((todo) => todo.id !== item.id)
            persist()
            renderTodos()
          }),
        )
        return row
      }),
    )
    if (!visible.length)
      $('todo-list').append(
        element(
          'p',
          'empty',
          filter === 'all'
            ? '还没有待办。把下一步写下来吧。'
            : '这个分类下还没有待办。',
        ),
      )
  }
  action(
    'idea-form',
    () => {
      const title = $('idea-title').value.trim()
      const body = $('idea-body').value.trim()
      if (!title || !body) throw new Error('请填写标题和内容')
      if (state.ideas.length >= 500)
        throw new Error('灵感已达 500 条，请先导出并整理')
      state.ideas.unshift({
        id: crypto.randomUUID(),
        title,
        body,
        created: Date.now(),
      })
      $('idea-title').value = ''
      $('idea-body').value = ''
      const saved = persist()
      renderIdeas()
      toast(saved ? '灵感已保存' : '灵感暂存在页面中，请导出备份')
    },
    'submit',
  )
  function renderIdeas() {
    $('idea-list').replaceChildren(
      ...state.ideas.map((item) => {
        const card = element('article', 'idea-card')
        const controls = element('div', 'actions')
        controls.append(
          element(
            'small',
            '',
            D.format(new Date(item.created), 'yyyy-MM-dd HH:mm'),
          ),
          button('删除', async () => {
            if (!(await confirmation('删除灵感', item.title))) return
            state.ideas = state.ideas.filter((idea) => idea.id !== item.id)
            persist()
            renderIdeas()
          }),
        )
        card.append(
          element('h3', '', item.title),
          element('p', '', item.body),
          controls,
        )
        return card
      }),
    )
    if (!state.ideas.length)
      $('idea-list').append(
        element('p', 'empty', '这里还很安静。记录你的第一个想法。'),
      )
  }

  // Ambient sounds
  for (const name of ['rain', 'noise']) {
    action(`${name}-play`, async () => {
      const control = $(`${name}-play`)
      control.disabled = true
      try {
        if (sound.channels.has(name)) sound.stop(name)
        else
          await sound.start(
            name,
            name === 'rain' ? 'rain' : $('noise-type').value,
            Number($(`${name}-volume`).value),
          )
        control.textContent = sound.channels.has(name)
          ? '停止播放'
          : name === 'rain'
            ? '播放雨声'
            : '播放噪声'
        $(name).classList.toggle('sound-playing', sound.channels.has(name))
      } finally {
        control.disabled = false
      }
    })
    action(
      `${name}-volume`,
      () => sound.volume(name, Number($(`${name}-volume`).value)),
      'input',
    )
  }
  action(
    'noise-type',
    async () => {
      if (sound.channels.has('noise'))
        await sound.start(
          'noise',
          $('noise-type').value,
          Number($('noise-volume').value),
        )
    },
    'change',
  )

  // Breathing uses elapsed monotonic time instead of accumulating interval ticks.
  let breathStarted = 0
  let breathing = false
  action('breath-start', () => {
    breathing = !breathing
    if (breathing) breathStarted = performance.now()
    $('breath-start').textContent = breathing ? '结束练习' : '开始练习'
    if (!breathing) {
      $('breath-phase').textContent = '休息一下'
      $('breath-second').textContent = '—'
      $('breath-circle').style.transform = ''
    }
    renderBreathing()
  })
  function renderBreathing() {
    if (!breathing) return
    const elapsed = (performance.now() - breathStarted) / 1000
    const phase = elapsed % 10
    const inhale = phase < 4
    const fraction = inhale ? phase / 4 : 1 - (phase - 4) / 6
    $('breath-phase').textContent = inhale ? '慢慢吸气' : '缓缓呼气'
    $('breath-second').textContent = Math.ceil(inhale ? 4 - phase : 10 - phase)
    $('breath-circle').style.transform = `scale(${1 + fraction * 0.35})`
    $('breath-count').textContent = `已完成 ${Math.floor(elapsed / 10)} 轮`
  }

  // Local music: object URLs never leave the browser.
  const tracks = []
  let trackIndex = -1
  const player = $('music-audio')
  let playRequest = 0
  async function playTrack(index) {
    if (!tracks.length) return
    trackIndex = (index + tracks.length) % tracks.length
    const request = ++playRequest
    player.src = tracks[trackIndex].url
    $('music-title').textContent = tracks[trackIndex].name
    renderTracks()
    try {
      await player.play()
    } catch (error) {
      if (request === playRequest && error.name !== 'AbortError')
        toast('无法播放此文件，请选择浏览器支持的音频格式')
    }
  }
  function renderTracks() {
    $('music-list').replaceChildren(
      ...tracks.map((track, index) => {
        const row = element('div', 'list-row')
        const select = button(
          `${index + 1}. ${track.name}`,
          () => playTrack(index),
          `quiet row-content${index === trackIndex ? ' selected' : ''}`,
        )
        if (index === trackIndex) select.setAttribute('aria-current', 'true')
        row.append(
          select,
          button('移除', () => {
            const wasCurrent = index === trackIndex
            if (wasCurrent) {
              playRequest++
              player.pause()
              player.removeAttribute('src')
              player.load()
            }
            URL.revokeObjectURL(track.url)
            tracks.splice(index, 1)
            if (index < trackIndex) trackIndex--
            if (wasCurrent) {
              trackIndex = -1
              $('music-title').textContent = tracks.length
                ? '选择一首音乐播放'
                : '还没有添加音乐'
            }
            renderTracks()
          }),
        )
        return row
      }),
    )
    $('music-prev').disabled = !tracks.length
    $('music-next').disabled = !tracks.length
  }
  action(
    'music-files',
    () => {
      const files = [...$('music-files').files]
      let rejected = 0
      for (const file of files) {
        if (
          tracks.length >= 100 ||
          !(
            file.type.startsWith('audio/') ||
            /\.(mp3|wav|ogg|m4a|flac)$/i.test(file.name)
          )
        ) {
          rejected++
          continue
        }
        tracks.push({ name: file.name, url: URL.createObjectURL(file) })
      }
      $('music-files').value = ''
      renderTracks()
      if (trackIndex < 0 && tracks.length)
        $('music-title').textContent = '选择一首音乐播放'
      if (rejected)
        toast(`${rejected} 个文件未添加：仅接受音频，播放列表最多 100 首`)
    },
    'change',
  )
  action('music-prev', () => playTrack(trackIndex < 0 ? 0 : trackIndex - 1))
  action('music-next', () => playTrack(trackIndex + 1))
  action(
    'music-loop',
    () => {
      player.loop = $('music-loop').checked
    },
    'change',
  )
  player.addEventListener('ended', () => {
    if (!player.loop && tracks.length) void playTrack(trackIndex + 1)
  })
  player.addEventListener('play', () =>
    $('record-art').classList.add('playing'),
  )
  player.addEventListener('pause', () =>
    $('record-art').classList.remove('playing'),
  )
  player.addEventListener('error', () => toast('音频无法解码，请换一个文件'))

  function hydrate() {
    renderTheme()
    $('sticky-text').value = state.sticky
    $('sticky-count').textContent = `${state.sticky.length} 字`
    $('focus-minutes').value = state.focus.minutes
    $('break-minutes').value = state.focus.breakMinutes
    $('countdown-minutes').value = state.countdown.minutes
    $('countdown-seconds').value = state.countdown.seconds
    $('countdown-label').value = state.countdown.label
    $('water-minutes').value = state.water.minutes
    checkWaterDate()
    renderTodos()
    renderIdeas()
    renderAlarms()
    renderTimers()
  }
  let interval
  function begin() {
    hydrate()
    tick()
    interval = setInterval(tick, 200)
  }
  function duplicateWindow() {
    readOnly = true
    hydrate()
    $('tab-warning').hidden = false
    $('tool-content').inert = true
    $('import-data').disabled = true
    $('theme-toggle').disabled = true
  }
  // Web Locks coordinate same-origin windows without saving a stale lock on disk.
  if (navigator.locks) {
    void navigator.locks.request(
      'workbuddy-toolbox-owner',
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          duplicateWindow()
          return
        }
        begin()
        await new Promise((resolve) =>
          window.addEventListener('pagehide', resolve, { once: true }),
        )
      },
    )
  } else {
    $('storage-warning').textContent =
      '当前浏览器不支持多窗口协调，请仅保留一个工具箱窗口，避免重复提醒或覆盖记录。'
    $('storage-warning').hidden = false
    begin()
  }
  window.addEventListener('pagehide', () => {
    clearInterval(interval)
    player.pause()
    sound.close()
    for (const track of tracks) URL.revokeObjectURL(track.url)
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload()
  })
  unitOptions()
  renderColor('#6485EE')
  notificationStatus()
  renderTracks()
  showTool(location.hash.slice(1) || 'calculator')
})()
