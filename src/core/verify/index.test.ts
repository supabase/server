import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import * as core from '../index.js'
import * as verify from './index.js'

const here = dirname(fileURLToPath(import.meta.url))

const packageName = (specifier: string) =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/')

/**
 * Follows every runtime import from `entry` through the source tree and
 * returns the bare specifiers it reaches. Type-only imports and exports are
 * skipped, since they are erased from the build.
 */
function runtimeSpecifiers(entry: string): Set<string> {
  const packages = new Set<string>()
  const seen = new Set<string>()
  const queue = [entry]

  while (queue.length > 0) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)

    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    )

    for (const node of source.statements) {
      const isImport = ts.isImportDeclaration(node)
      const isExport = ts.isExportDeclaration(node)
      if (!isImport && !isExport) continue
      if (!node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier)) {
        continue
      }
      if (isImport && node.importClause?.isTypeOnly) continue
      if (isExport && node.isTypeOnly) continue

      const specifier = node.moduleSpecifier.text
      if (specifier.startsWith('.')) {
        queue.push(resolve(dirname(file), specifier.replace(/\.js$/, '.ts')))
      } else {
        packages.add(specifier)
      }
    }
  }

  return packages
}

describe('@supabase/server/core/verify', () => {
  it('exports the same verification functions as @supabase/server/core', () => {
    expect(Object.keys(verify).sort()).toEqual([
      'extractCredentials',
      'resolveEnv',
      'verifyAuth',
      'verifyCredentials',
    ])
    for (const name of Object.keys(verify) as (keyof typeof verify)[]) {
      expect(verify[name]).toBe(core[name])
    }
  })

  it('does not load @supabase/supabase-js at runtime', () => {
    const specifiers = runtimeSpecifiers(resolve(here, 'index.ts'))
    const packages = new Set([...specifiers].map(packageName))
    expect(packages).not.toContain('@supabase/supabase-js')
    expect(packages).toContain('jose')
  })

  it('the full core entry does load @supabase/supabase-js', () => {
    const specifiers = runtimeSpecifiers(resolve(here, '../index.ts'))
    const packages = new Set([...specifiers].map(packageName))
    expect(packages).toContain('@supabase/supabase-js')
  })
})
