import { Fragment, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { gradeLabel, lessonComp, unitName } from '../../lib/contentReportData'
import { CompBadge, lessonsDone } from './CourseInsights'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../ui/table'
import { PaginationBar } from '../ui/pagination'
import { ExportButton, download } from '../../pages/ReportContent'

// An educator's own units in one course (2026-11-23), for the Educator view: Getting Started (two lessons), then every
// unit, with how many of its lessons they've done. Getting Started is done once any unit is.
const LESSONS = 5
export function myUnitRows(course, user, p) {
  if (!course || !p) return []
  const first = { unit: 0, name: 'Getting Started', total: 2, done: p.done > 0 ? 2 : 0 }
  const units = Array.from({ length: course.lessons }, (_, i) => ({ unit: i + 1, name: unitName(course, i + 1), total: LESSONS, done: lessonsDone(user, p, i + 1) }))
  return [first, ...units].map(r => ({ ...r, status: r.done >= r.total ? 'done' : r.done > 0 ? 'now' : 'todo' }))
}
// The unit they're on: the first in progress, or the first not started.
export const currentRow = rows => rows.find(r => r.status === 'now') ?? rows.find(r => r.status === 'todo')

const gradeNum = c => (c.grade === 'Kindergarten' ? 0 : Number(c.grade.replace('Grade ', '')))
const levelName = t => t.charAt(0) + t.slice(1).toLowerCase()
// The card's title (2026-12-02), "3rd grade overview", "Late elementary overview" or "Adult wellness overview".
const overviewName = c => `${c.type === 'core' ? gradeLabel(gradeNum(c)) : c.type === 'adult' ? 'Adult wellness' : levelName(c.grade)} overview`
const courseName = c => (c.type === 'core' ? `${gradeLabel(gradeNum(c))}, Tier 1` : c.type === 'adult' ? 'Adult wellness' : `${levelName(c.grade)}, ${c.typeLabel}`)

// Two badges only (2026-11-23): Completed and In progress. Units not started stay blank, so the badges stand out.
const BADGE = {
  done: { label: 'Completed', className: 'bg-state-successLight', dot: 'bg-state-success' },
  now: { label: 'In progress', className: 'bg-dessa-teal/10', dot: 'bg-dessa-teal' },
}
function StatusBadge({ status }) {
  const b = BADGE[status]
  if (!b) return null
  return (
    <span className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md text-xs font-medium text-brand-text whitespace-nowrap ${b.className}`}>
      {/* No dots (2026-12-02), the tint and the word carry it: <span className={`w-1.5 h-1.5 rounded-full ${b.dot}`} aria-hidden="true" /> */}
      {b.label}
    </span>
  )
}

// The Educator view's concept C (2026-11-23): the admin unit view's card on the educator's own page, about them. A
// course picker in the header when they teach more than one. Opens on the page with their current unit, which is
// highlighted.
export default function MyUnitView({ user }) {
  const [courseId, setCourseId] = useState(user.courses[0]?.id)
  const course = user.courses.find(c => c.id === courseId) ?? user.courses[0]
  const p = course && user.courseProgress?.[course.id]
  const rows = useMemo(() => myUnitRows(course, user, p), [course, user, p])
  const current = currentRow(rows)
  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(() => (current ? Math.floor(current.unit / 10) + 1 : 1))
  const [open, setOpen] = useState(() => new Set())
  const toggle = unit => setOpen(o => { const next = new Set(o); next.has(unit) ? next.delete(unit) : next.add(unit); return next })
  function pick(id) {
    setCourseId(Number(id))
    const next = currentRow(myUnitRows(user.courses.find(c => c.id === Number(id)), user, user.courseProgress?.[Number(id)]))
    setPage(next ? Math.floor(next.unit / pageSize) + 1 : 1)
    setOpen(new Set())
  }
  if (!course) return null
  const shown = rows.slice((page - 1) * pageSize, page * pageSize)
  const exportUnits = () => download(`${courseName(course).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-my-units.csv`, ['Unit', 'Status', 'Lessons done', 'Lessons in unit'],
    rows.map(r => [r.name, r.status === 'done' ? 'Completed' : r.status === 'now' ? 'In progress' : 'Not started', r.done, r.total]))
  return (
    <section className="bg-white rounded-lg border border-brand-border overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-h-9 px-5 pt-5 pb-4">
        {/* Was "Unit view" until 2026-12-02. */}
        <h3 className="text-base font-semibold text-brand-text">{overviewName(course)}</h3>
        <div className="flex items-center gap-2">
          {user.courses.length > 1 && (
            <span className="relative">
              <select
                aria-label="Course" value={course.id} onChange={e => pick(e.target.value)}
                className="h-9 pl-3 pr-9 appearance-none rounded-md border border-brand-border bg-white text-sm text-brand-text hover:bg-brand-bg cursor-pointer"
              >
                {user.courses.map(c => <option key={c.id} value={c.id}>{courseName(c)}</option>)}
              </select>
              <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-subtext pointer-events-none" aria-hidden="true" />
            </span>
          )}
          <ExportButton onClick={exportUnits} />
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-5">Unit</TableHead>
            <TableHead className="w-40">Status</TableHead>
            <TableHead className="w-28 pr-5 text-right">Lessons</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map(r => {
            const expanded = open.has(r.unit)
            return (
              <Fragment key={r.unit}>
                <TableRow onClick={() => toggle(r.unit)} className={`cursor-pointer hover:bg-brand-bg/60 ${current?.unit === r.unit ? 'bg-dessa-teal/5' : ''}`}>
                  <TableCell className="pl-3 py-1.5 max-w-0 w-full">
                    <button type="button" aria-expanded={expanded} aria-controls={`mine-${r.unit}`} title={r.name} className="w-full flex items-center gap-2 min-w-0 h-8 px-2 rounded-md text-left">
                      <svg viewBox="0 0 8 8" className={`w-2.5 h-2.5 shrink-0 fill-dessa-teal transition-transform ${expanded ? 'rotate-90' : ''}`} aria-hidden="true"><path d="M2 0.5 L7 4 L2 7.5 Z" /></svg>
                      <span className="truncate">{r.name}</span>
                    </button>
                  </TableCell>
                  <TableCell className="py-1.5"><StatusBadge status={r.status} /></TableCell>
                  <TableCell className="py-1.5 pr-5 text-right tabular-nums">{r.status === 'todo' ? '' : `${r.done} of ${r.total}`}</TableCell>
                </TableRow>
                {expanded && Array.from({ length: r.total }, (_, k) => (
                  <TableRow key={k} id={k === 0 ? `mine-${r.unit}` : undefined} className="hover:bg-transparent bg-brand-bg/40">
                    <TableCell className="pl-3 py-2 max-w-0 w-full">
                      <span className="flex items-center gap-2 min-w-0 px-2">
                        <span className="w-2.5 shrink-0" aria-hidden="true" />
                        <span className="shrink-0 text-brand-subtext">Lesson {k + 1}</span>
                        <CompBadge comp={lessonComp(course, r.unit, k + 1)} />
                      </span>
                    </TableCell>
                    <TableCell className="py-2 text-brand-subtext whitespace-nowrap">{k < r.done ? 'Complete' : 'Not yet'}</TableCell>
                    <TableCell className="py-2 pr-5" />
                  </TableRow>
                ))}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
      <PaginationBar page={page} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={n => { setPageSize(n); setPage(1) }} className="px-4 py-3 border-t border-brand-border" />
    </section>
  )
}
