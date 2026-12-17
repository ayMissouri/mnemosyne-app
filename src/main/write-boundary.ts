import type { CanUseTool, PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { isInside, samePath } from './repos'

export type Boundary = { cwd: string; repo?: string; profile: string; plugin: string }

const readers = new Set(['Read', 'Grep', 'Glob'])
const writers = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])

const learnerDrives =
  "The learner writes their own code. You can only change files in the repo's .mnemosyne folder and the learner profile, so explain the change and let the learner make it."

function globRoot(pattern: string): string {
  const firstWildcard = pattern.search(/[*?[{]/)
  return firstWildcard === -1 ? pattern : dirname(pattern.slice(0, firstWildcard) + 'x')
}

function targetPaths(toolName: string, input: Record<string, unknown>, cwd: string): string[] {
  const named = input['file_path'] ?? input['notebook_path'] ?? input['path']
  const paths = [named === undefined ? cwd : named]
  const pattern = input['pattern']
  if (toolName === 'Glob' && typeof pattern === 'string' && isAbsolute(pattern)) {
    paths.push(globRoot(pattern))
  }
  return paths.map((path) => (typeof path === 'string' ? resolve(cwd, path) : ''))
}

export function canRead({ repo, plugin, profile }: Boundary, path: string): boolean {
  return [repo, plugin, dirname(profile)].some((root) => root !== undefined && isInside(root, path))
}

export function canWrite({ repo, profile }: Boundary, path: string): boolean {
  if (samePath(path, profile)) return true
  return repo !== undefined && isInside(join(repo, '.mnemosyne'), path)
}

export function decide(
  boundary: Boundary,
  toolName: string,
  input: Record<string, unknown>
): PermissionResult {
  if (toolName === 'Skill') return { behavior: 'allow', updatedInput: input }

  const paths = targetPaths(toolName, input, boundary.cwd)
  const within = (check: (boundary: Boundary, path: string) => boolean) =>
    paths.every((path) => path !== '' && check(boundary, path))

  if (readers.has(toolName)) {
    return within(canRead)
      ? { behavior: 'allow', updatedInput: input }
      : { behavior: 'deny', message: 'You can only read files in the learner’s repo.' }
  }
  if (writers.has(toolName)) {
    return within(canWrite)
      ? { behavior: 'allow', updatedInput: input }
      : { behavior: 'deny', message: learnerDrives }
  }
  return { behavior: 'deny', message: `${toolName} is not available in Mnemosyne.` }
}

export function writeBoundary(boundary: Boundary): CanUseTool {
  return async (toolName, input) => decide(boundary, toolName, input)
}
