import { describe, expect, it } from 'vitest'
import { parseContainer, whoseDatabasePort } from '../scripts/database-port.mjs'

const base = { project: 'game-list', port: 5432, dockerAvailable: true, containers: [], isListening: false }

describe('whoseDatabasePort', () => {
  it("names this app's own container as this app's", () => {
    const result = whoseDatabasePort({
      ...base,
      isListening: true,
      containers: [{ name: 'game-list-postgres-1', project: 'game-list', workingDir: 'C:/apps/game-list' }],
    })
    expect(result.owner).toBe('this')
    expect(result.words).toContain("this app's")
  })

  it("names another project's container, and never calls it this app's", () => {
    const result = whoseDatabasePort({
      ...base,
      isListening: true,
      containers: [{ name: 'homebase-postgres-1', project: 'homebase', workingDir: 'C:/apps/homebase' }],
    })
    expect(result.owner).toBe('other')
    expect(result.words).toContain("not this app's")
    expect(result.words).toContain('homebase-postgres-1')
    expect(result.words).toContain('compose project homebase')
    expect(result.words).toContain('docker stop homebase-postgres-1')
  })

  it("doesn't take a container with no compose project for this app's", () => {
    const result = whoseDatabasePort({
      ...base,
      project: '',
      isListening: true,
      containers: [{ name: 'some-postgres', project: '', workingDir: '' }],
    })
    expect(result.owner).toBe('other')
    expect(result.words).toContain('Docker container some-postgres.')
  })

  it("names a listener outside Docker as not this app's", () => {
    const result = whoseDatabasePort({ ...base, isListening: true })
    expect(result.owner).toBe('other')
    expect(result.words).toContain('outside Docker')
  })

  it("doesn't claim a listener when Docker can't be asked", () => {
    const result = whoseDatabasePort({ ...base, dockerAvailable: false, isListening: true })
    expect(result.owner).toBe('other')
    expect(result.words).toContain('is Docker running?')
  })

  it('says down when nothing holds the port', () => {
    const result = whoseDatabasePort(base)
    expect(result.owner).toBe('none')
    expect(result.words).toMatch(/^DOWN/)
  })
})

describe('parseContainer', () => {
  it('reads a docker ps line, a working directory with a | in it included', () => {
    expect(parseContainer('game-list-postgres-1|game-list|/home/me/a|b\n')).toEqual({
      name: 'game-list-postgres-1',
      project: 'game-list',
      workingDir: '/home/me/a|b',
    })
  })
})
