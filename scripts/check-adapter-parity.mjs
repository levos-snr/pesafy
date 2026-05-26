import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const MOUNT_FILES = [
  'src/adapters/shared/mount-express.ts',
  'src/adapters/shared/mount-hono.ts',
  'src/adapters/shared/mount-fastify.ts',
  'src/adapters/shared/mount-nextjs.ts',
]

const routeDefs = readFileSync(join(root, 'src/adapters/shared/route-definitions.ts'), 'utf8')
const paths = [...routeDefs.matchAll(/path: '(\/mpesa\/[^']+)'/g)].map((m) => m[1])

let failed = false

for (const file of MOUNT_FILES) {
  const content = readFileSync(join(root, file), 'utf8')
  const issues = []

  if (!content.includes('ROUTE_DEFINITIONS')) {
    issues.push('must import and iterate ROUTE_DEFINITIONS')
  }
  if (!content.includes('route.path') && !content.includes('ROUTE_DEFINITIONS.map')) {
    issues.push('must mount routes from ROUTE_DEFINITIONS paths')
  }
  if (!content.includes('getRoutePaths')) {
    issues.push('must export route paths via getRoutePaths()')
  }

  if (issues.length > 0) {
    console.error(`[parity] ${file}:`)
    for (const issue of issues) console.error(`  - ${issue}`)
    failed = true
  } else {
    console.log(`[parity] OK ${file}`)
  }
}

if (failed) {
  process.exit(1)
}

console.log(
  `[parity] All ${paths.length} route paths covered in ${MOUNT_FILES.length} mount files.`,
)
