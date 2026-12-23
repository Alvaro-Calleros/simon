const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// Exercise rules are shared with the Python engine and live outside the app folder
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../engine/rules')]

module.exports = config
