// Run the host-free Orca test suites with Node and no package installs.
import { registerHooks } from 'node:module'
import { extname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const testing = 'data:text/javascript,' + encodeURIComponent(
  'export { default as assert } from "node:assert/strict"; export { test } from "node:test";'
)

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'orca/testing') return nextResolve(testing, context)
    if (specifier.startsWith('./') && !extname(specifier)) return nextResolve(specifier + '.ts', context)
    return nextResolve(specifier, context)
  }
})

for (const suite of ['agents', 'copy', 'icons', 'inventory', 'launch', 'store']) {
  await import(pathToFileURL(resolve('src', suite + '.test.ts')).href)
}
