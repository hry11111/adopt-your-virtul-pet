export async function openBuddyActivity(kind: 'game' | 'toolbox', nativeOpen: (() => Promise<void>) | undefined, browserOpen: (url: string, target: string) => { focus: () => void } | null) {
  if (nativeOpen)
    return nativeOpen()
  const page = browserOpen(kind === 'game' ? '/mountain-teahouse/game.html' : '/toolbox/index.html', `buddy-${kind}`)
  if (!page)
    throw new Error('请允许弹出窗口后重试')
  page.focus()
}
