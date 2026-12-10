import type { ComponentType } from 'react'
import { createElement } from 'react'
import type { Decorator, Meta, Parameters, StoryObj } from '@/fixtures/types'
import { fixtureId, words } from './fixture-ids'

export type Fixture = {
  id: string
  title: string
  name: string
  fullscreen: boolean
  Component: ComponentType
}

const modules = import.meta.glob<Record<string, unknown>>('../../src/**/*.fixtures.tsx', { eager: true })

function build(meta: Meta, exportName: string, story: StoryObj): Fixture {
  const id = words(exportName)
  const name = story.name ?? id
  const args = { ...meta.args, ...story.args }
  const parameters: Parameters = { ...meta.parameters, ...story.parameters }
  const render = story.render ?? meta.render
  const Plain: ComponentType = () =>
    render ? render(args) : meta.component ? createElement(meta.component, args) : null
  // The state's decorators sit inside the meta's.
  const decorators: Decorator[] = [...(story.decorators ?? []), ...(meta.decorators ?? [])]
  const Component = decorators.reduce<ComponentType>((Inner, decorator) => {
    const Wrapped: ComponentType = () => decorator(Inner, { args })
    return Wrapped
  }, Plain)
  return {
    id: fixtureId(meta.title, exportName),
    title: meta.title,
    name,
    fullscreen: parameters.layout === 'fullscreen',
    Component,
  }
}

export const fixtures: Fixture[] = Object.entries(modules)
  .sort(([a], [b]) => a.localeCompare(b))
  .flatMap(([, module]) => {
    const meta = module.default as Meta
    return Object.entries(module)
      .filter(([key]) => key !== 'default')
      .map(([key, story]) => build(meta, key, story as StoryObj))
  })
