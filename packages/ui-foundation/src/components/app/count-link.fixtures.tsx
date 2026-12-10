import type { Meta, StoryObj } from '@/fixtures/types'
import { Link, MemoryRouter, Route, Routes, useLocation, useSearchParams } from 'react-router'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { tableHref } from '@/hooks/table-url-changes'
import { CountLink } from './count-link'

// Cell pattern 20 on screen: a Projects table with each project's open
// Tasks counted, linking to the Tasks list filtered to it. Axe, the token
// check and the specs in e2e/fixtures-visual.spec.ts measure it in both
// themes. The story's own router stands in for the app's, so a click goes
// to a stand-in Tasks list that shows the filter it was given.
const meta: Meta = {
  title: 'app/CountLink',
  parameters: { controls: { disable: true } },
}

export default meta

type Project = { id: number; name: string; openTaskCount: number }

const PROJECTS: Project[] = [
  { id: 1, name: 'Kitchen remodel', openTaskCount: 3 },
  { id: 2, name: 'Garden', openTaskCount: 1 },
  { id: 3, name: 'Taxes', openTaskCount: 0 },
  { id: 4, name: 'Move house', openTaskCount: 12 },
]

function ProjectsTable() {
  return (
    <table aria-label="Projects" className="type-body">
      <thead>
        <tr>
          <th className="pr-6 text-left type-label">Name</th>
          <th className="text-left type-label">Open Tasks</th>
        </tr>
      </thead>
      <tbody>
        {PROJECTS.map(({ id, name, openTaskCount: count }) => (
          <tr key={id}>
            <td className="py-1 pr-6">{name}</td>
            <td className="py-1">
              <CountLink
                count={count}
                to={tableHref('/tasks', { project: id, status: ['todo', 'doing'] })}
                label={{ one: `open task in ${name}`, other: `open tasks in ${name}` }}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function TasksList() {
  const [params] = useSearchParams()
  const project = PROJECTS.find(({ id }) => String(id) === params.get('project'))
  return (
    <div className="flex flex-col gap-2">
      <h1 className="type-section-title">Tasks</h1>
      <p>Filtered to {project?.name ?? 'nothing'}.</p>
      <p>Status: {params.getAll('status').join(', ') || 'any'}.</p>
      <Link to="/" className="underline underline-offset-4">
        Back to Projects
      </Link>
    </div>
  )
}

export const Default: StoryObj = {
  render: () => (
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<ProjectsTable />} />
        <Route path="/tasks" element={<TasksList />} />
      </Routes>
    </MemoryRouter>
  ),
}

// The counts in the package's Table, rows at each density's size, with a
// count column between two others: on a touch screen each count's
// 24px target stays inside its own cell (e2e/count-link.spec.ts, at every
// density).
const AREAS = [
  { id: 1, name: 'Kitchen', items: 3, prints: 1, guides: 12 },
  { id: 2, name: 'Attic', items: 1, prints: 0, guides: 4 },
  { id: 3, name: 'Shed', items: 108, prints: 2, guides: 1 },
]

function AreasTable() {
  return (
    <Table aria-label="Areas">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Items</TableHead>
          <TableHead>Prints</TableHead>
          <TableHead>Guides</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {AREAS.map((area) => (
          <TableRow key={area.id}>
            <TableCell>{area.name}</TableCell>
            {(['items', 'prints', 'guides'] as const).map((what) => (
              <TableCell key={what} data-count={what}>
                <CountLink
                  count={area[what]}
                  to={tableHref(`/${what}`, { area: area.id })}
                  label={(count) => `${count === 1 ? what.slice(0, -1) : what} in ${area.name}`}
                />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Opened() {
  const location = useLocation()
  return <p>Opened {location.pathname + location.search}</p>
}

export const InATable: StoryObj = {
  name: 'In a table',
  render: () => (
    <MemoryRouter>
      <div className="max-w-md">
        <Routes>
          <Route path="/" element={<AreasTable />} />
          <Route path="*" element={<Opened />} />
        </Routes>
      </div>
    </MemoryRouter>
  ),
}
