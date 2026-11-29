import { expect, it } from 'vitest'
import { parseBuddyLocalConfig } from './local-config'

it('connects the packaged renderer only to its local service without forwarding extra credentials', () => {
  expect(parseBuddyLocalConfig(JSON.stringify({ port: 24000, token: 'local-session', model: 'deepseek-chat', apiKey: 'remote-secret' })))
    .toEqual({ port: 24000, token: 'local-session', model: 'deepseek-chat' })
})

it('rejects malformed or unusable launcher connection details', () => {
  expect(parseBuddyLocalConfig(undefined)).toBeNull()
  for (const value of ['broken', '{}', '{"port":2.3,"token":"x","model":"m"}', '{"port":443,"token":"x","model":"m"}', '{"port":24000,"token":"","model":"m"}'])
    expect(() => parseBuddyLocalConfig(value)).toThrow()
})
