import base from './electron-builder.config'

export default {
  ...base,
  appId: 'local.buddy.companion',
  productName: 'Buddy Companion',
  directories: { ...base.directories, output: '../../../buddy-app-dist' },
  extraResources: [],
  extraMetadata: { ...base.extraMetadata, name: 'buddy-companion' },
  win: { ...base.win, executableName: 'BuddyApp', publish: null, target: ['dir'] },
}
