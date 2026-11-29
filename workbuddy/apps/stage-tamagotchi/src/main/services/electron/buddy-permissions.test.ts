import { describe, expect, it } from 'vitest'

import { shouldGrantElectronPermission } from './media-permissions'

const main = { getURL: () => 'file:///app/index.html?fullscreen-host=main-window#/' }
describe('buddy camera permission', () => {
  it('allows the local main window camera request', () => {
    expect(shouldGrantElectronPermission(main, 'media', undefined, {
      isMainFrame: true,
      requestingUrl: main.getURL(),
      mediaTypes: ['video'],
    })).toBe(true)
  })
  it('allows the corresponding Chromium video permission check', () => {
    expect(shouldGrantElectronPermission(main, 'media', 'file://', {
      isMainFrame: true,
      mediaType: 'video',
    })).toBe(true)
  })
  it('rejects embedded content and external requesters', () => {
    expect(shouldGrantElectronPermission(main, 'media', undefined, {
      isMainFrame: false,
      requestingUrl: main.getURL(),
      mediaTypes: ['video'],
    })).toBe(false)
    expect(shouldGrantElectronPermission(main, 'media', 'https://example.com', {
      isMainFrame: true,
      requestingUrl: 'https://example.com',
      mediaTypes: ['video'],
    })).toBe(false)
  })
})
