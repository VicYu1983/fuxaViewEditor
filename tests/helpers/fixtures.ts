import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const fixturesDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures')

export function fixturePath(name: string): string {
  return resolve(fixturesDirectory, name)
}

export function readFixture(name: string): string {
  return readFileSync(fixturePath(name), 'utf8')
}
