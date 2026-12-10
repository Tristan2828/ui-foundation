import { createRoot } from 'react-dom/client'
import './harness.css'
import { fixtures } from './registry'
import { setGlobals } from './set-globals'

// One fixture by id: `story.html?id=app-board--default&theme=dark&density=large`.
// The specs open this; the index page links to it.
const params = new URLSearchParams(location.search)
setGlobals(params)

const fixture = fixtures.find((candidate) => candidate.id === params.get('id'))
const root = document.getElementById('root')!

if (!fixture) {
  // Logged as an error too, so a spec that opens an id the registry doesn't
  // have (a renamed export) fails on it (`e2e/test.ts`) instead of
  // checking an empty page.
  const message = `No fixture with the id "${params.get('id')}". See the index page.`
  root.textContent = message
  console.error(message)
} else {
  document.title = `${fixture.title} / ${fixture.name}`
  const { Component } = fixture
  // 1rem around the state unless it asks for the whole page; the inner
  // wrapper is the padding every fixture has.
  createRoot(root).render(
    <div style={fixture.fullscreen ? undefined : { padding: '1rem' }}>
      <div className="bg-background text-foreground p-6">
        <Component />
      </div>
    </div>,
  )
}
