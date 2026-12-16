#!/usr/bin/env node
// Whose the local database's port is. Postgres runs in Docker, so whatever
// listens on the port is Docker's own process, and its command line can't
// say which app's database it is. Docker can: this asks which container
// publishes the port, and its compose project says whose it is. Another
// app made from the template, or any other project, may have a container on
// the same port, and that one is named as not this app's, never as its own.
//
//   node scripts/database-port.mjs status   one line: up and whose, or down
//   node scripts/database-port.mjs down     stops this app's Postgres (its data
//                                           stays); anything else is named
//                                           with the command that would stop
//                                           it, and left running
//   node scripts/database-port.mjs check    exits 1, naming the holder, when
//                                           the port is someone else's
//                                           (backend/scripts/dev.sh runs it
//                                           before starting Postgres)
//
// This app's compose project and port are what `docker compose` itself
// would use: docker-compose.yml's `name:` (or this folder's name), and
// POSTGRES_PORT (5432 by default), as COMPOSE_PROJECT_NAME and POSTGRES_PORT
// in the environment override them.
import { spawnSync } from 'node:child_process'
import { connect } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_PORT = 5432

// This app's compose project and the database's published port, as
// `docker compose config` resolves them, or null when it can't be run
// (Docker not installed).
export function composeDatabase(cwd = APP_DIR) {
  const result = spawnSync('docker', ['compose', 'config', '--format', 'json'], { cwd, encoding: 'utf8' })
  if (result.status !== 0) return null
  try {
    const config = JSON.parse(result.stdout)
    const published = config.services?.postgres?.ports?.[0]?.published
    return { project: config.name ?? '', port: Number(published) || DEFAULT_PORT }
  } catch {
    return null
  }
}

// Pure: one `docker ps` line, as the --format below writes it.
export function parseContainer(line) {
  const [name, project, ...dir] = line.trim().split('|')
  return { name, project: project ?? '', workingDir: dir.join('|') }
}

// The containers publishing the port: { available, containers }.
// `available` is false when Docker can't be asked (not running).
export function containersOn(port) {
  const result = spawnSync(
    'docker',
    [
      'ps',
      '--filter',
      `publish=${port}`,
      '--format',
      '{{.Names}}|{{.Label "com.docker.compose.project"}}|{{.Label "com.docker.compose.project.working_dir"}}',
    ],
    { encoding: 'utf8' },
  )
  if (result.status !== 0) return { available: false, containers: [] }
  const containers = (result.stdout ?? '')
    .split(/\r?\n/)
    .filter((row) => row.trim())
    .map(parseContainer)
  return { available: true, containers }
}

// Whether anything accepts a connection on the port.
export function listening(port) {
  return new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1', timeout: 800 })
    const done = (up) => {
      socket.destroy()
      resolve(up)
    }
    socket.on('connect', () => done(true))
    socket.on('error', () => done(false))
    socket.on('timeout', () => done(false))
  })
}

// Pure: whose the port is, from what Docker and the port said.
// Returns { owner: 'this' | 'other' | 'none', container, words }.
export function whoseDatabasePort({ project, port, dockerAvailable, containers, isListening }) {
  const address = `localhost:${port}`
  const ours = containers.find((c) => c.project && c.project === project)
  if (ours) {
    return { owner: 'this', container: ours, words: `UP    ${address}  Postgres (docker compose project ${project}), this app's` }
  }
  const theirs = containers[0]
  if (theirs) {
    const from = theirs.project
      ? ` (compose project ${theirs.project}${theirs.workingDir ? `, ${theirs.workingDir}` : ''})`
      : ''
    return {
      owner: 'other',
      container: theirs,
      words: `UP    ${address}  not this app's: Docker container ${theirs.name}${from}. To stop it: docker stop ${theirs.name}`,
    }
  }
  if (isListening) {
    const words = dockerAvailable
      ? `UP    ${address}  not this app's: a program outside Docker (a Postgres installed on this machine?)`
      : `UP    ${address}  held by a program Docker couldn't be asked about (is Docker running?), so not known to be this app's`
    return { owner: 'other', container: null, words }
  }
  return { owner: 'none', container: null, words: `DOWN  ${address}  Postgres (docker compose project ${project})` }
}

async function main(command) {
  const compose = composeDatabase()
  if (!compose) {
    console.log(`n/a   Postgres: 'docker compose' isn't available here, so the local database can't be checked`)
    return command === 'check' ? 1 : 0
  }
  const { available, containers } = containersOn(compose.port)
  const port = whoseDatabasePort({
    project: compose.project,
    port: compose.port,
    dockerAvailable: available,
    containers,
    isListening: await listening(compose.port),
  })

  if (command === 'status') {
    console.log(port.words)
    return 0
  }
  if (command === 'check') {
    if (port.owner !== 'other') return 0
    console.error(port.words)
    console.error(
      `database-port: port ${compose.port} isn't this app's. Stop that, or give this app's Postgres another port: POSTGRES_PORT in the environment, and the same port in backend/.env's DATABASE_URL.`,
    )
    return 1
  }
  if (command === 'down') {
    if (port.owner === 'this') {
      const stop = spawnSync('docker', ['compose', 'stop', 'postgres'], { cwd: APP_DIR, stdio: 'inherit' })
      if (stop.status !== 0) return stop.status ?? 1
      console.log(`STOPPED localhost:${compose.port}  Postgres (docker compose project ${compose.project}); its data is kept`)
      return 0
    }
    console.log(port.owner === 'none' ? `${port.words}: nothing to stop` : `${port.words} (left running)`)
    return 0
  }
  console.error('usage: node scripts/database-port.mjs status | down | check')
  return 2
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv[2])
}
