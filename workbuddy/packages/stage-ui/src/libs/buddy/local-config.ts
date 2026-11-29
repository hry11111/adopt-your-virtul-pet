export function parseBuddyLocalConfig(raw: string | undefined): { port: number, token: string, model: string } | null {
  if (!raw)
    return null
  const config: unknown = JSON.parse(raw)
  if (!config || typeof config !== 'object' || !('port' in config) || !('token' in config) || !('model' in config)
    || typeof config.port !== 'number' || !Number.isInteger(config.port) || config.port < 1024 || config.port > 65535
    || typeof config.token !== 'string' || !config.token || typeof config.model !== 'string' || !config.model) {
    throw new Error('Invalid Buddy local service configuration')
  }
  return { port: config.port, token: config.token, model: config.model }
}
