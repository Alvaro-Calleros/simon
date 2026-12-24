const { withAppBuildGradle } = require('expo/config-plugins')

const CMAKE = '4.1.2'

/** On Windows, the Ninja in the default CMake fails when a path is over 260 characters.
 * Needs CMake 4.1.2 from Android Studio: SDK Manager > SDK Tools > CMake. */
module.exports = (config) => {
  if (process.platform !== 'win32') return config
  return withAppBuildGradle(config, (gradle) => {
    const { contents } = gradle.modResults
    if (contents.includes(`cmake { version "${CMAKE}" }`)) return gradle
    gradle.modResults.contents = contents.replace(/^android \{\n/m, `android {\n    externalNativeBuild { cmake { version "${CMAKE}" } }\n`)
    return gradle
  })
}
