import { Fragment, useEffect, useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Layers } from 'lucide-react'
import { ALL_COURSES, contentData, gradeLabel, gradeMark, lessonComp } from '../lib/contentReportData'
import { TARA_KEY } from '../lib/report2Data'
import { useRole } from '../lib/roleContext'
import ProfileCard, { CourseTile } from '../components/content/ProfileCard'
import { CompBadge } from '../components/content/CourseInsights'
import { currentRow, myUnitRows } from '../components/content/MyUnitView'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/table'
import { PaginationBar } from '../components/ui/pagination'
import { ContentFilters, useContentScope } from './ReportContent'
import { ContentBreadcrumb, NotFound } from './ContentCourse'

// The educator's own course view (2026-11-23, the Educator view's concept B): a course on their page opens here. Their
// place in the course, and every unit with where they are in it: finished, in progress or not started, and its five
// lessons. No other users. Follows the report's dates and course type, like their page.

const LESSONS = 5
const gradeNum = c => (c.grade === 'Kindergarten' ? 0 : Number(c.grade.replace('Grade ', '')))
const levelName = t => t.charAt(0) + t.slice(1).toLowerCase()
const courseLabel = c => (c.type === 'core' ? gradeLabel(gradeNum(c)) : c.type === 'adult' ? 'Adult wellness' : levelName(c.grade))

// Where the educator is in a unit, as a dot and a word in the text color, so the word carries it.
const STATUS = {
  done: { label: 'Finished', dot: 'bg-state-success' },
  now: { label: 'In progress', dot: 'bg-dessa-teal' },
  todo: { label: 'Not started', dot: 'bg-brand-border' },
}
function Status({ status }) {
  const s = STATUS[status]
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${status === 'todo' ? 'text-brand-subtext' : 'text-brand-text'}`}>
      <span className={`w-2 h-2 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  )
}
// A unit's lessons as dots, filled when done, with the count.
function Dots({ done, total }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${done} of ${total} lessons done`}>
      {Array.from({ length: total }, (_, k) => <span key={k} className={`w-2 h-2 rounded-full ${k < done ? 'bg-dessa-teal' : 'bg-brand-border'}`} />)}
      <span className="ml-1.5 text-xs text-brand-subtext tabular-nums" aria-hidden="true">{done} of {total}</span>
    </span>
  )
}

export default function ContentMyCourse() {
  const { courseId } = useParams()
  useEffect(() => { window.scrollTo(0, 0) }, [courseId])
  const { isEducatorView } = useRole()
  const { weeks } = useContentScope({ allSites: true })
  const course = ALL_COURSES.find(c => String(c.id) === courseId)
  const user = useMemo(() => contentData({ siteIds: [1], role: [], weeks }).users.find(u => u.key === TARA_KEY), [weeks])
  const p = course && user?.courseProgress?.[course.id]

  // Getting Started (two lessons), then every unit, shared with concept C's unit view.
  const rows = useMemo(() => myUnitRows(course, user, p), [course, p, user])
  const current = currentRow(rows)
  const [pageSize, setPageSize] = useState(10)
  // Opens on the page with the current unit.
  const [page, setPage] = useState(() => (current ? Math.floor(current.unit / 10) + 1 : 1))
  const [open, setOpen] = useState(() => new Set(current ? [current.unit] : []))
  const toggle = unit => setOpen(o => { const next = new Set(o); next.has(unit) ? next.delete(unit) : next.add(unit); return next })

  if (!isEducatorView) return <Navigate to="/reports/content" replace />
  if (!course || !p) return <NotFound what="Course" />

  const title = courseLabel(course)
  const tier = course.type === 'core' || course.type === 'tier2' ? course.typeLabel : null
  const shown = rows.slice((page - 1) * pageSize, page * pageSize)
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="px-6 pt-8 pb-8">
      <ContentBreadcrumb trail={[{ label: 'Content', to: '/reports/content' }, { label: tier ? `${title}, ${tier}` : title }]} />
      <ContentFilters key={courseId} showSite={false} showRole={false} showType />
      <div className="flex flex-col gap-4">
        <ProfileCard
          banner={false}
          avatar={<CourseTile course={course} size="lg" mark={course.type === 'core' ? gradeMark(gradeNum(course)) : undefined} />}
          title={title}
          meta={[[BookOpen, course.typeLabel], [Layers, `${course.lessons} units, ${(course.lessons * LESSONS).toLocaleString()} lessons`]]}
          stats={[
            ['Units finished', <>{p.done} <span className="text-sm font-normal text-brand-subtext">of {p.total}</span></>],
            ['Course progress', `${pct}%`],
            ['Current unit', current ? (current.unit === 0 ? 'Getting Started' : `Unit ${current.unit}`) : 'All done'],
          ]}
          statsInHeader
          headerStyle="strip"
        />
        <section className="bg-white rounded-lg border border-brand-border overflow-hidden">
          <div className="flex items-center min-h-9 px-5 pt-5 pb-4">
            <h3 className="text-base font-semibold text-brand-text">Your units</h3>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">Unit</TableHead>
                <TableHead className="w-40">Status</TableHead>
                <TableHead className="w-48 pr-5">Lessons</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map(r => {
                const expanded = open.has(r.unit)
                return (
                  <Fragment key={r.unit}>
                    <TableRow onClick={() => toggle(r.unit)} className={`cursor-pointer hover:bg-brand-bg/60 ${current?.unit === r.unit ? 'bg-dessa-teal/5' : ''}`}>
                      <TableCell className="pl-3 py-1.5 max-w-0 w-full">
                        <button type="button" aria-expanded={expanded} aria-controls={`my-unit-${r.unit}`} title={r.name} className="w-full flex items-center gap-2 min-w-0 h-8 px-2 rounded-md text-left">
                          <svg viewBox="0 0 8 8" className={`w-2.5 h-2.5 shrink-0 fill-dessa-teal transition-transform ${expanded ? 'rotate-90' : ''}`} aria-hidden="true"><path d="M2 0.5 L7 4 L2 7.5 Z" /></svg>
                          <span className="truncate">{r.name}</span>
                        </button>
                      </TableCell>
                      <TableCell className="py-1.5"><Status status={r.status} /></TableCell>
                      <TableCell className="py-1.5 pr-5"><Dots done={r.done} total={r.total} /></TableCell>
                    </TableRow>
                    {expanded && Array.from({ length: r.total }, (_, k) => (
                      <TableRow key={k} id={k === 0 ? `my-unit-${r.unit}` : undefined} className="hover:bg-transparent bg-brand-bg/40">
                        <TableCell className="pl-3 py-2 max-w-0 w-full">
                          <span className="flex items-center gap-2 min-w-0 px-2">
                            <span className="w-2.5 shrink-0" aria-hidden="true" />
                            <span className="shrink-0 text-brand-subtext">Lesson {k + 1}</span>
                            <CompBadge comp={lessonComp(course, r.unit, k + 1)} />
                          </span>
                        </TableCell>
                        <TableCell className="py-2 text-brand-subtext">{k < r.done ? 'Done' : 'Not yet'}</TableCell>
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
      </div>
    </motion.div>
  )
}
