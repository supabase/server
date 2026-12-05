import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const src = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

/** Runtime (not type-only) import and export specifiers of a source file. */
function runtimeSpecifiers(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
  const found: string[] = []
  for (const node of source.statements) {
    if (ts.isImportDeclaration(node)) {
      if (node.importClause?.isTypeOnly) continue
      if (ts.isStringLiteral(node.moduleSpecifier)) {
        found.push(node.moduleSpecifier.text)
      }
    } else if (ts.isExportDeclaration(node)) {
      if (node.isTypeOnly) continue
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        found.push(node.moduleSpecifier.text)
      }
    }
  }
  return found
}

describe('jose imports', () => {
  it('load jose through its deep entry points, never the package root', () => {
    const published = walk(src).filter(
      (file) => file.endsWith('.ts') && !/\.(test|spec)\.ts$/.test(file),
    )
    const rootImports = published
      .filter((file) => runtimeSpecifiers(file).includes('jose'))
      .map((file) => relative(src, file))

    // The package root loads all of jose (JWE, signing, key generation and
    // more), which roughly doubles the cold import time of verification.
    expect(rootImports).toEqual([])
  })

  it('verify-user-jwt uses the deep entry points', () => {
    const specifiers = runtimeSpecifiers(join(src, 'core/verify-user-jwt.ts'))
    expect(specifiers).toEqual(
      expect.arrayContaining([
        'jose/decode/protected_header',
        'jose/jwks/local',
        'jose/jwks/remote',
        'jose/jwt/verify',
        'jose/key/import',
      ]),
    )
  })
})
