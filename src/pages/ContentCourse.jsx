import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import * as Tooltip from '@radix-ui/react-tooltip'
import { BookOpen, ChevronRight, Download, GraduationCap, Layers, Printer } from 'lucide-react'
import { ALL_COURSES, COMPETENCIES, contentData, courseGrades, courseMakeup, unitName as courseInsightsName, gradeLabel, gradeMark, gradeCourse, gradePath, teachesGrade, gradePart, teachesCourse, coursePart } from '../lib/contentReportData'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/table'
import { ContentFilters, DEFAULT_FILTERS, YEAR_FILTERS, Defined, EmptyState, ExportButton, MoreMenu, UsersTable, LESSON_DEFINITION, download, useContentScope } from './ReportContent'
import { Select, MultiSelect } from '../components/engagement/FiltersPanel'
import { useContentConcept } from '../lib/contentConceptContext'
import { SortButton, nextSort, agoRank } from './Report2ConceptE'
import { schools } from '../lib/report2Data'
import { useRole } from '../lib/roleContext'
import CompetencyMix, { ConceptSelect } from '../components/content/CompetencyMix'
import { activityDate, CompIcon, courseInsights, CourseUnitView, hasStarted, lessonsDone, ProgressDistribution, /* UnitLessons, UnitUsers, */ UnitView, UNIT_VIEWS, WeeklyLessons } from '../components/content/CourseInsights'
import { format, parseISO } from 'date-fns'
import ProfileCard, { CourseTile } from '../components/content/ProfileCard'

// Course page (Content concept C, 2026-10-27): a course row in the Content report opens here. Follows the report's
// dates and Site filter, and counts every user taking the course (role and course type don't narrow it).
// Layout (2026-10-27): the user page's profile card (course tile, type and grade, three numbers), then the schools
// using the course, its full competency mix and its users, in one stack.
// Grade pages (2026-10-29): the Courses table's rows are a grade and a tier, so they open a grade page instead, titled
// with the grade and its tier. Focus and Top competencies came out of the card (the competency chart covers them), and
// the chart moved above the schools. Course pages stay for Adult wellness and Family, opened from a user page.

// "Content > Grade 4 Self-Management in Action", the same breadcrumb as an Engagement site page.
export function ContentBreadcrumb({ trail }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex items-center gap-1.5 text-[13px] text-brand-subtext">
        {trail.map((t, i) => (
          <Fragment key={i}>
            {i > 0 && <li aria-hidden="true"><ChevronRight size={12} /></li>}
            {/* A crumb between the links and the page that isn't a page of its own (2026-11-13, Tier 1) reads as
                plain text. */}
            {t.to
              ? <li><Link to={t.to} className="hover:text-brand-text hover:underline transition-colors">{t.label}</Link></li>
              : i < trail.length - 1 ? <li className="whitespace-nowrap">{t.label}</li>
              : <li aria-current="page" className="text-brand-text truncate">{t.label}</li>}
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}

export function NotFound({ what }) {
  return (
    <div className="px-6 pt-8 pb-8">
      <ContentBreadcrumb trail={[{ label: 'Content', to: '/reports/content' }, { label: `${what} not found` }]} />
      <div className="bg-white rounded-lg border border-brand-border py-12 text-center">
        <p className="text-sm font-semibold text-brand-text">We couldn't find that {what.toLowerCase()}</p>
        <p className="text-sm text-brand-subtext mt-1">It may be outside the sites you can see.</p>
        <Link to="/reports/content" className="inline-flex items-center gap-1.5 mt-4 text-sm font-semibold text-dessa-teal hover:text-dessa-navy hover:underline underline-offset-4">Back to Content</Link>
      </div>
    </div>
  )
}

// The users count reveals who they are on hover or focus (2026-11-03): each name with their lessons, most first.
function SiteUsers({ row }) {
  const list = [...row.list].sort((a, b) => b.lessons - a.lessons || a.name.localeCompare(b.name))
  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button type="button" aria-label={`${row.users} ${row.users === 1 ? 'user' : 'users'} at ${row.sc.name}: ${list.map(u => u.name).join(', ')}`} className="tabular-nums underline decoration-dotted decoration-brand-subtext/60 underline-offset-4 cursor-pointer rounded-sm">
            {row.users}
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content side="left" sideOffset={8} className="z-50 min-w-48 max-w-64 px-3 py-2 rounded-md bg-brand-text text-white text-xs leading-5 shadow-lg">
            <ul>
              {list.map(u => (
                <li key={u.key} className="flex items-center justify-between gap-4">
                  <span className="truncate">{u.name}</span>
                  <span className="tabular-nums shrink-0">{u.lessons} {u.lessons === 1 ? 'lesson' : 'lessons'}</span>
                </li>
              ))}
            </ul>
            <Tooltip.Arrow className="fill-brand-text" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  )
}

// Schools using the course, most lessons first. The inline bar came out 2026-10-29; the numbers are enough.
// Sortable columns (2026-11-03), like the users table: Site A to Z first, the numbers most first.
// `siteTo(r)` and `onUsers(r)` (2026-11-06, concept G): the site opens this page for that site, and the users count
// filters the page to it.
// `completion` (2026-11-12, concepts F and G): Users becomes Users completed, Total users and Completion, from rows'
// `completed` and `pct`.
function SchoolsTable({ rows, sort, onSort, siteTo, onUsers, completion }) {
  const sorted = useMemo(() => [...rows].sort((a, b) => {
    const dir = sort.dir === 'asc' ? 1 : -1
    if (sort.key === 'site') return dir * a.sc.name.localeCompare(b.sc.name)
    return dir * (a[sort.key] - b[sort.key]) || a.sc.name.localeCompare(b.sc.name)
  }), [rows, sort])
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead><SortButton label="Site" col="site" sort={sort} onSort={k => onSort(k, 'asc')} /></TableHead>
          <TableHead className="w-48 text-right"><SortButton label="Lessons completed" col="lessons" sort={sort} onSort={k => onSort(k, 'desc')} align="right" /></TableHead>
          {completion ? <>
            <TableHead className="w-40 text-right"><SortButton label="Users completed" col="completed" sort={sort} onSort={k => onSort(k, 'desc')} align="right" /></TableHead>
            <TableHead className="w-32 text-right"><SortButton label="Total users" col="users" sort={sort} onSort={k => onSort(k, 'desc')} align="right" /></TableHead>
            <TableHead className="w-32 text-right"><SortButton label="Completion" col="pct" sort={sort} onSort={k => onSort(k, 'desc')} align="right" /></TableHead>
          </> : <TableHead className="w-24 text-right"><SortButton label="Users" col="users" sort={sort} onSort={k => onSort(k, 'desc')} align="right" /></TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map(r => (
          <TableRow key={r.sc.id} className="hover:bg-transparent">
            {/* Site names open the site page (2026-11-05). */}
            <TableCell className="font-medium"><Link to={siteTo ? siteTo(r) : `/reports/content/sites/${r.sc.id}`} className="text-dessa-teal hover:underline underline-offset-4">{r.sc.name}</Link></TableCell>
            <TableCell className="text-right tabular-nums">{r.lessons.toLocaleString()}</TableCell>
            {/* Users on hover removed 2026-11-05, most sites have 20+ users: <SiteUsers row={r} /> */}
            {completion && <TableCell className="text-right tabular-nums">{r.completed.toLocaleString()}</TableCell>}
            <TableCell className="text-right tabular-nums">
              {onUsers
                ? <button type="button" onClick={() => onUsers(r)} aria-label={`Show the ${r.users} users at ${r.sc.name}`} className="font-semibold text-dessa-teal hover:text-dessa-navy hover:underline underline-offset-4">{r.users.toLocaleString()}</button>
                : r.users}
            </TableCell>
            {completion && <TableCell className="text-right tabular-nums">{Math.round(r.pct * 100)}%</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

// Course page concepts (2026-11-06), picked in a switcher above the Filters panel and remembered per browser. A is the
// page as it was. B to D add where users are in the course, lessons by unit and by week, and each user's progress
// in the users table: B stacks them, C pairs them side by side, D puts them in tabs.
const PAGE_CONCEPTS = [
  { value: 'a', label: 'Concept A, as it was' },
  { value: 'b', label: 'Concept B, stacked' },
  { value: 'c', label: 'Concept C, side by side' },
  { value: 'd', label: 'Concept D, tabs' },
  // F (2026-11-11): G with a course summary in its header. See CourseMakeup.
  { value: 'f', label: 'Concept F, course summary' },
  // G (2026-11-06): the filters do the work. See GroupPageG.
  { value: 'g', label: 'Concept G, filters' },
]
const PAGE_KEY = 'content.coursePageConcept'
const readPage = () => { try { const v = localStorage.getItem(PAGE_KEY); return PAGE_CONCEPTS.some(c => c.value === v) ? v : 'b' } catch { return 'b' } }
const UNIT_KEY = 'content.unitView'
// Weeks out 2026-11-06, with lessons by week.
// Units first (2026-11-06).
const D_TABS = [['units', 'Units'], ['progress', 'Course progress'], /* ['weeks', 'Weeks'], */ ['competencies', 'Competencies'], ['sites', 'Sites']]

// A course or grade page. `part(u)` is the slice of a user's lessons that counts here: { lessons, comps, weeks }.
// `progressOf(u)` (2026-11-06) is how far the user is into the course: { done, total }.
// `site` (2026-11-06) is set when the page opened from a site page (/sites/:id/grades/9): the page covers that site
// only, the breadcrumb runs through it, and the Site field, the sites stat and the sites table come off.
// For main (2026-11-09): concept A, the page as it was, with the switcher commented out. B to D and G carry on in the
// content-concept-f branch. A browser's remembered pick is ignored.
function GroupPage(props) {
  // The switcher is commented out (2026-11-12), and the page is concept F, the course summary.
  // const [concept, setConcept] = useState(readPage)
  // const choose = v => { setConcept(v); try { localStorage.setItem(PAGE_KEY, v) } catch { /* private window */ } }
  // const switcher = <ConceptSelect value={concept} onChange={choose} options={PAGE_CONCEPTS} name="Course page concept" />
  const concept = 'f'
  const switcher = null
  return concept === 'g' || concept === 'f' ? <GroupPageG {...props} switcher={switcher} summary={concept === 'f'} /> : <GroupPageClassic {...props} concept={concept} switcher={switcher} />
}

function GroupPageClassic({ title, avatar, meta, users, part, progressOf, path, action, site, course, concept, switcher }) {
  const scope = useContentScope()
  const { weeks } = scope
  const siteIds = site ? [site.id] : scope.siteIds
  const [tab, setTab] = useState('units')
  // The units card's own concepts (2026-11-06), remembered per browser.
  const [unitView, setUnitView] = useState(() => { try { const v = localStorage.getItem(UNIT_KEY); return UNIT_VIEWS.some(c => c.value === v) ? v : 'columns' } catch { return 'columns' } })
  const chooseUnit = v => { setUnitView(v); try { localStorage.setItem(UNIT_KEY, v) } catch { /* private window */ } }
  const tabRefs = useRef({})
  const insights = useMemo(() => courseInsights({ users, part, progressOf, weeks, course }), [users, part, progressOf, weeks, course])
  const userProgress = useCallback(u => ({ lessons: part(u).lessons, ...(progressOf(u) ?? { done: 0, total: insights.total }) }), [part, progressOf, insights.total])
  const active = users.filter(u => part(u).lessons > 0)
  const lessons = active.reduce((sum, u) => sum + part(u).lessons, 0)
  const comps = Object.fromEntries(COMPETENCIES.map(c => [c.key, active.reduce((sum, u) => sum + part(u).comps[c.key], 0)]))
  const bySchool = [...active.reduce((m, u) => {
    const r = m.get(u.sc.id) ?? { sc: u.sc, lessons: 0, users: 0, list: [] }
    r.lessons += part(u).lessons
    r.users += 1
    r.list.push({ key: u.key, name: u.name, lessons: part(u).lessons })
    return m.set(u.sc.id, r)
  }, new Map()).values()].sort((a, b) => b.lessons - a.lessons)
  const siteTotal = new Set(users.map(u => u.sc.id)).size
  // Most lessons first, as before sorting came in (2026-11-03).
  const [siteSort, setSiteSort] = useState({ key: 'lessons', dir: 'desc' })
  const onSiteSort = (k, first) => setSiteSort(st => nextSort(st, k, first))
  // The export follows the table's sort.
  function exportCsv() {
    const name = `${title}${meta[0]?.[1] ? ` ${meta[0][1]}` : ''}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const dir = siteSort.dir === 'asc' ? 1 : -1
    const rows = [...bySchool].sort((a, b) => (siteSort.key === 'site' ? dir * a.sc.name.localeCompare(b.sc.name) : dir * (a[siteSort.key] - b[siteSort.key]) || a.sc.name.localeCompare(b.sc.name)))
    download(`${name}-sites.csv`, ['Site', 'Lessons completed', 'Users'], rows.map(r => [r.sc.name, r.lessons, r.users]))
  }
  const fileBase = `${title}${meta[0]?.[1] ? ` ${meta[0][1]}` : ''}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  // The new sections' own exports (2026-11-06).
  function exportInsight(which) {
    if (which === 'progress') download(`${fileBase}-course-progress.csv`, ['Course progress', 'Users'], insights.buckets.map(b => [b.label, b.users]))
    if (which === 'units') download(`${fileBase}-unit-completion.csv`, ['Unit', 'Users who completed it', 'Users who started the course', 'Percent'], insights.unitRows.map(u => [u.name, u.users, insights.started, insights.started ? Math.round((u.users / insights.started) * 100) : 0]))
    if (which === 'weeks') download(`${fileBase}-lessons-by-week.csv`, ['Week of', 'Lessons completed', 'Users'], insights.weekly.map(w => [format(parseISO(w.week), 'MMM d yyyy'), w.lessons, w.users]))
  }
  // Tabs follow the ARIA tabs pattern: arrow keys move between them.
  function onTabKey(e) {
    const i = D_TABS.findIndex(([k]) => k === tab)
    const next = e.key === 'ArrowRight' ? (i + 1) % D_TABS.length : e.key === 'ArrowLeft' ? (i - 1 + D_TABS.length) % D_TABS.length : null
    if (next == null) return
    e.preventDefault()
    setTab(D_TABS[next][0])
    tabRefs.current[D_TABS[next][0]]?.focus()
  }

  const competencies = <CompetencyMix totals={comps} view="bars" />
  const sites = (
    // The standard table (2026-11-02): edge to edge in its card, like the users table, not inset.
    <section className="bg-white rounded-lg border border-brand-border overflow-hidden">
      {/* Its own Export CSV (2026-11-03), like the users table. */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-brand-border">
        <h3 className="text-base font-semibold text-brand-text">Lessons completed by site</h3>
        {bySchool.length > 0 && <ExportButton onClick={exportCsv} />}
      </div>
      {bySchool.length ? <SchoolsTable rows={bySchool} sort={siteSort} onSort={onSiteSort} /> : <EmptyState />}
    </section>
  )
  const progressCard = <ProgressDistribution data={insights} action={<ExportButton onClick={() => exportInsight('progress')} />} />
  // One thing first (2026-11-06): users who completed lessons in each unit. Lessons by unit, with its Columns, Grid
  // and List views, is kept below.
  // The unit view (2026-11-06, from the manager's mock) in place of users by unit, which is kept:
  // <UnitUsers data={insights} action={<ExportButton onClick={() => exportInsight('units')} />} />
  const unitsCard = <UnitView data={insights} action={<ExportButton onClick={() => exportInsight('units')} />} />
  // const unitsCard = (
  //   <UnitLessons
  //     data={insights} view={unitView}
  //     action={<div className="flex items-center gap-2"><ConceptSelect value={unitView} onChange={chooseUnit} options={UNIT_VIEWS} name="Units concept" /><ExportButton onClick={() => exportInsight('units')} /></div>}
  //   />
  // )
  const weeksCard = <WeeklyLessons data={insights} action={<ExportButton onClick={() => exportInsight('weeks')} />} />
  // A user page's breadcrumb runs back through the site too.
  const siteCrumb = site && { label: site.name, to: `/reports/content/sites/${site.id}` }
  const back = site ? [siteCrumb, { label: title, to: path }] : { label: title, to: path }
  const usersTable = <UsersTable users={users} oneSite={siteIds.length === 1} linked linkState={{ back }} progress={userProgress} />

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="px-6 pt-8 pb-8">
      <ContentBreadcrumb trail={[{ label: 'Content', to: '/reports/content' }, ...(site ? [siteCrumb] : []), { label: title }]} />
      {switcher && <div className="flex justify-end mb-3">{switcher}</div>}
      {/* Filters (2026-10-29): Site, User role and dates. Course type is left off, since the page is one grade or course. */}
      {/* 3-dot menu (2026-11-02): Export CSV of the page's schools, like the report's own menu. */}
      {/* For one site (2026-11-06), no Site field and no sites export. */}
      <ContentFilters key={site?.id ?? 'all'} showSite={!site} action={site ? undefined : <MoreMenu items={[{ icon: Download, label: 'Export CSV', onSelect: exportCsv }]} />} />
      <div className="flex flex-col gap-4">
        {/* The same profile card as a user page (2026-10-27). */}
        <ProfileCard
          avatar={avatar}
          title={title}
          meta={meta}
          stats={[
            [<Defined key="l" definition={LESSON_DEFINITION}>Lessons completed</Defined>, lessons.toLocaleString()],
            // "Completed at" and "Completed by" (2026-11-03): the label carries the verb, the value its noun, so the row
            // reads 344 lessons completed, at 10 sites, by 27 users. The noun and total read quieter than the count.
            // Out of every site with a user taking it (2026-11-03), like Completed by.
            ...(site ? [] : [['Completed at', <>{bySchool.length.toLocaleString()} <span className="text-sm font-normal text-brand-subtext">of {siteTotal.toLocaleString()} {siteTotal === 1 ? 'site' : 'sites'}</span></>]]),
            ['Completed by', <>{active.length.toLocaleString()} <span className="text-sm font-normal text-brand-subtext">of {users.length.toLocaleString()} {users.length === 1 ? 'user' : 'users'}</span></>],
          ]}
          // No date range here (2026-11-02); the Filters panel above shows it.
          action={action}
          banner={false}
          // The user page's header (2026-11-03): a teal strip on top, the numbers beside the name.
          statsInHeader
          headerStyle="strip"
        />
        {concept === 'a' ? (<>
          {/* Bars only, no dropdown (2026-11-03), like the user page. */}
          {competencies}
          {!site && sites}
          <UsersTable users={users} oneSite={siteIds.length === 1} linked linkState={{ back }} />
        </>) : concept === 'b' ? (<>
          {progressCard}
          {unitsCard}
          {/* Lessons by week removed 2026-11-06: {weeksCard} */}
          {competencies}
          {!site && sites}
          {usersTable}
        </>) : concept === 'c' ? (<>
          {/* Lessons by week removed 2026-11-06, so progress pairs with competencies, and the units get the full width
              their 36 columns need. Was progress beside weeks, then units beside competencies. */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {progressCard}
            {competencies}
          </div>
          {unitsCard}
          {!site && sites}
          {usersTable}
        </>) : (<>
          <div>
            <div role="tablist" aria-label="Course views" className="flex flex-wrap gap-x-4 border-b border-brand-border mb-4" onKeyDown={onTabKey}>
              {D_TABS.filter(([k]) => !site || k !== 'sites').map(([k, label]) => (
                <button
                  key={k} ref={el => { tabRefs.current[k] = el }} type="button" role="tab" id={`course-tab-${k}`} aria-selected={tab === k} aria-controls="course-panel" tabIndex={tab === k ? 0 : -1}
                  onClick={() => setTab(k)}
                  className={`pb-2 -mb-px text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${tab === k ? 'border-dessa-teal text-brand-text' : 'border-transparent text-brand-subtext hover:text-brand-text'}`}
                >{label}</button>
              ))}
            </div>
            <motion.div key={tab} id="course-panel" role="tabpanel" aria-labelledby={`course-tab-${tab}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              {{ progress: progressCard, units: unitsCard, weeks: weeksCard, competencies, sites }[tab]}
            </motion.div>
          </div>
          {usersTable}
        </>)}
      </div>
    </motion.div>
  )
}

// ─── Concept G (2026-11-06): the filters do the work ────────────────────────────
// For "which of my users haven't finished which lessons" and "how far along is each user", the page gets more
// global filters rather than table gymnastics: Completion in the main row, and Unit, Lesson, Progress and Last
// active behind More filters. They belong to this page, so they live in the address (shareable, and they don't
// follow you to another course). Everything narrows to the matching users, a results line says how many, and the
// units and sites tables' counts are shortcuts that set the filters. Tabs: Units, Users, Competencies, Sites; the
// Users tab replaces both the Course progress tab and the users table under the tabs.
// Users out of the tabs 2026-11-10: the users table sits under them, always showing.
// Competencies out of the tabs 2026-11-11.
// Sites out 2026-11-12, since the Site filter does its job. With one tab left, the tab bar comes off.
const G_TABS = [['units', 'Units'] /* , ['users', 'Users'] */ /* , ['competencies', 'Competencies'] */ /* , ['sites', 'Sites'] */]
const COURSE_BLANK = { unit: '', lesson: '', status: '', progress: [], active: '' }
// With the Unit, Lesson, Progress and Last active filters out too (2026-11-12), the page's filters are all off, and an
// old link's are ignored.
const readCourse = () => COURSE_BLANK
/* const readCourse = params => ({
  unit: params.get('unit') ?? '',
  lesson: params.get('lesson') ?? '',
  // With the Completion filter out (2026-11-10), an old link's status is ignored.
  status: '', // params.get('status') ?? '',
  progress: params.get('progress') ? params.get('progress').split(',') : [],
  active: params.get('active') ?? '',
}) */
const writeCourse = v => Object.fromEntries(Object.entries({ ...v, progress: v.progress.join(',') }).filter(([, x]) => x))
// Progress bands by units finished, in quarters of the course: 36 units read 1 to 9, 10 to 18, 19 to 27, 28 to 35.
function progressBands(total) {
  const q = Math.max(1, Math.round(total / 4))
  const bands = [{ value: 'none', label: 'Not started', test: d => d === 0 }]
  for (let i = 0; i < 4; i++) {
    const lo = i * q + 1
    const hi = i === 3 ? total - 1 : Math.min(total - 1, (i + 1) * q)
    if (lo <= hi) bands.push({ value: `b${i}`, label: `${lo} to ${hi} units`, test: d => d >= lo && d <= hi })
  }
  bands.push({ value: 'all', label: `All ${total} units`, test: d => d >= total })
  return bands
}
const ACTIVE = [
  { value: 'week', label: 'In the past week', test: m => m <= 7 * 1440 },
  { value: 'two', label: 'In the past 2 weeks', test: m => m <= 14 * 1440 },
  { value: 'month', label: 'Over a month ago', test: m => m > 30 * 1440 && m !== Infinity },
  { value: 'none', label: 'Not yet', test: m => m === Infinity },
]
const minutesAgo = u => { try { return agoRank(u.last) } catch { return Infinity } }

// The five lessons of the picked unit for one user, as dots, filled when done. The picked lesson gets a ring.
function LessonDots({ done, lesson }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${done} of 5 lessons done`}>
      {[1, 2, 3, 4, 5].map(k => (
        <span key={k} className={`w-2.5 h-2.5 rounded-full ${k <= done ? 'bg-dessa-teal' : 'bg-brand-border'} ${String(k) === lesson ? 'ring-2 ring-offset-1 ring-dessa-teal/40' : ''}`} />
      ))}
      <span className="ml-1.5 text-xs text-brand-subtext tabular-nums" aria-hidden="true">{done} of 5</span>
    </span>
  )
}

// Concept F (2026-11-11, from a teammate's note): the header also says what the course is, so its numbers read in
// context. Its units, lessons and grades join the meta line, and a row under it shows the course's lessons by
// competency with its primary focus: a competency can look most taught only because most of the course is about it.
function CourseMakeup({ course }) {
  const { total, own, counts } = courseMakeup(course)
  const rows = COMPETENCIES.map(c => ({ ...c, n: counts[c.key] })).filter(r => r.n).sort((a, b) => b.n - a.n)
  const pctOf = n => Math.round((n / total) * 100)
  return (
    <div className="px-5 py-4 border-t border-brand-border">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2.5">
        <h2 className="text-xs font-medium text-brand-subtext">Competencies in this course</h2>
        {/* Primary focus out 2026-11-11:
        <p className="text-xs text-brand-subtext">Primary focus <span className="font-medium text-brand-text">{COMPETENCIES.find(c => c.key === own).label}</span></p> */}
      </div>
      {/* Chips (2026-11-11, from a reference the user shared): an icon, the competency and its share of the course,
          largest first. In place of the bar and its legend, kept below. */}
      <ul className="flex flex-wrap gap-2" aria-label="Lessons in this course by competency">
        {rows.map(r => (
          <li key={r.key} className="inline-flex items-center gap-1.5 h-7 pl-2 pr-2.5 rounded-full bg-brand-bg text-xs text-brand-subtext">
            <CompIcon comp={r} size={14} />
            <span>{r.label}</span>
            <span className="tabular-nums">{pctOf(r.n)}%</span>
            <span className="sr-only">, {r.n} of {total} lessons</span>
          </li>
        ))}
      </ul>
      {/* <div className="flex h-2 gap-px rounded-full overflow-hidden" role="img" aria-label={`Lessons in this course by competency: ${rows.map(r => `${r.label} ${r.n} of ${total}`).join(', ')}`}>
        {rows.map(r => <span key={r.key} className="h-full" style={{ width: `${(r.n / total) * 100}%`, background: r.color }} />)}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 text-sm text-brand-text" aria-hidden="true">
        {rows.map(r => (
          <li key={r.key} className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: r.color }} />
            {r.label} <span className="font-semibold tabular-nums">{pctOf(r.n)}%</span>
          </li>
        ))}
      </ul> */}
    </div>
  )
}

// "Kindergarten to 2nd grade", or one grade.
const gradesText = gs => (gs.length > 1 ? `${gradeLabel(gs[0])} to ${gradeLabel(gs[gs.length - 1])}` : gradeLabel(gs[0]))

function GroupPageG({ title, avatar, meta: baseMeta, users: all, part, progressOf, path, site, course, switcher, summary }) {
  // Concept F's meta line adds the course's size and grades; a grade page's title already says its grade.
  const grades = courseGrades(course)
  const meta = summary ? [
    ...baseMeta,
    [Layers, `${course.lessons} units, ${(course.lessons * 5).toLocaleString()} lessons`],
    ...(grades.length && gradesText(grades) !== title ? [[GraduationCap, gradesText(grades)]] : []),
  ] : baseMeta
  const { weeks, range } = useContentScope({ defaults: YEAR_FILTERS })
  const { contentFilters, setContentFilters } = useContentConcept()
  const [params, setParams] = useSearchParams()
  const query = params.toString()
  const f = useMemo(() => readCourse(params), [query])
  // Bumped when a shortcut sets the filters, so the Filters panel picks them up.
  const [filterKey, setFilterKey] = useState(0)
  const [tab, setTab] = useState('units')
  const tabRefs = useRef({})
  const usersRef = useRef(null)
  // The sticky header's bottom border shows only while it's stuck (2026-11-11): a line under the page's filters that
  // scrolls past the nav (56px) and the header's 16px top padding when the header sticks.
  const stickRef = useRef(null)
  const [stuck, setStuck] = useState(false)
  // The unit view's header row sticks just under the sticky header (2026-11-12): the nav's 56px plus the header's
  // band, measured, since its height changes with the window.
  const headerRef = useRef(null)
  const [tableTop, setTableTop] = useState(0)
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setTableTop(56 + el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const el = stickRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 72), { rootMargin: '-72px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const total = course.lessons
  const bands = useMemo(() => progressBands(total), [total])
  const unitNum = Number(f.unit) || null
  const applyCourse = v => setParams(writeCourse(v), { replace: true })
  const filtering = !!(f.unit || f.status || f.progress.length || f.active)

  const matches = useMemo(() => all.filter(u => {
    const p = progressOf(u) ?? { done: 0, total, units: [] }
    if (f.status) {
      const started = hasStarted(u, p)
      const finished = f.lesson && unitNum ? lessonsDone(u, p, unitNum) >= Number(f.lesson) : unitNum ? p.units.includes(unitNum) : p.done >= p.total
      if (f.status === 'finished' && !finished) return false
      if (f.status === 'not-finished' && (!started || finished)) return false
      if (f.status === 'not-started' && started) return false
    }
    if (f.progress.length && !bands.some(b => f.progress.includes(b.value) && b.test(p.done))) return false
    if (f.active && !ACTIVE.find(a => a.value === f.active).test(minutesAgo(u))) return false
    return true
  }), [all, f, progressOf, total, bands, unitNum])

  const insights = useMemo(() => courseInsights({ users: matches, part, progressOf, weeks, course }), [matches, part, progressOf, weeks, course])
  const userProgress = useCallback(u => ({ lessons: part(u).lessons, ...(progressOf(u) ?? { done: 0, total }) }), [part, progressOf, total])
  const active = matches.filter(u => part(u).lessons > 0)
  const lessons = active.reduce((sum, u) => sum + part(u).lessons, 0)
  const comps = Object.fromEntries(COMPETENCIES.map(c => [c.key, active.reduce((sum, u) => sum + part(u).comps[c.key], 0)]))
  // Each site's users who completed a lesson here, of all its users, and the share (2026-11-12), like the header's
  // Completed by.
  const bySchool = [...matches.reduce((m, u) => {
    const r = m.get(u.sc.id) ?? { sc: u.sc, lessons: 0, users: 0, completed: 0 }
    r.lessons += part(u).lessons
    r.users += 1
    if (part(u).lessons > 0) r.completed += 1
    return m.set(u.sc.id, r)
  }, new Map()).values()].map(r => ({ ...r, pct: r.users ? r.completed / r.users : 0 }))
  const siteTotal = new Set(all.map(u => u.sc.id)).size
  const [siteSort, setSiteSort] = useState({ key: 'lessons', dir: 'desc' })

  // Shortcuts: a site's users count picks that site and opens the Users tab. The units table's Not yet links, which
  // picked their unit (and lesson) and Not finished, came off 2026-11-10 with the unit view.
  // function showNotYet(unit, lesson) {
  //   applyCourse({ ...f, unit: String(unit), lesson: lesson ? String(lesson) : '', status: 'not-finished' })
  //   setFilterKey(k => k + 1)
  //   setTab('users')
  // }
  function showSite(r) {
    setContentFilters({ ...(contentFilters ?? DEFAULT_FILTERS), site: [String(r.sc.id)] })
    setFilterKey(k => k + 1)
    // setTab('users')
    usersRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  // Print in the Filters panel's 3-dot menu (2026-11-11), like the site and user pages: the page's name and dates as
  // the file name while it prints.
  function printPage() {
    const prevTitle = document.title
    document.title = `${title}${site ? `, ${site.name}` : ''}, ${range}`
    window.addEventListener('afterprint', () => { document.title = prevTitle }, { once: true })
    window.print()
  }
  function clearCourse() { applyCourse(COURSE_BLANK); setFilterKey(k => k + 1) }

  const fileBase = `${title}${meta[0]?.[1] ? ` ${meta[0][1]}` : ''}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  // const exportUnits = () => download(`${fileBase}-unit-completion.csv`, ['Unit', 'Finished', 'Not yet', 'Users who started the course'], insights.unitRows.map(u => [u.name, u.users, insights.started - u.users, insights.started]))
  const exportUnits = () => download(`${fileBase}-unit-view.csv`, ['Unit', /* 'Total users', 'Users started', */ 'Completed', 'Percent of users' /* , 'Last activity' */],
    insights.unitView.map(r => [r.name, /* insights.users, r.started, */ r.completed, insights.users ? Math.round((r.completed / insights.users) * 100) : 0 /* , activityDate(r.last) */]))
  const exportSites = () => download(`${fileBase}-sites.csv`, ['Site', 'Lessons completed', 'Users completed', 'Total users', 'Completion percent'], bySchool.map(r => [r.sc.name, r.lessons, r.completed, r.users, Math.round(r.pct * 100)]))

  const unitOptions = Array.from({ length: total }, (_, i) => i + 1)
  const extra = {
    initial: f,
    blank: COURSE_BLANK,
    // Completion filter out 2026-11-10.
    // main: (d, set) => (
    //   <Select label="Completion" value={d.status} onChange={v => set({ status: v })} className="flex-1 min-w-36">
    //     <option value="">Any</option>
    //     <option value="finished">Finished</option>
    //     <option value="not-finished">Not finished</option>
    //     <option value="not-started">Not started course</option>
    //   </Select>
    // ),
    more: (d, set) => <>
      <Select label="Unit" value={d.unit} onChange={v => set({ unit: v, lesson: '' })} className="flex-[2] min-w-48">
        <option value="">All units</option>
        {unitOptions.map(n => <option key={n} value={String(n)}>{courseInsightsName(course, n)}</option>)}
      </Select>
      <Select label="Lesson" value={d.lesson} onChange={v => set({ lesson: v })} disabled={!d.unit} className="flex-1 min-w-32">
        <option value="">All lessons</option>
        {[1, 2, 3, 4, 5].map(k => <option key={k} value={String(k)}>Lesson {k}</option>)}
      </Select>
      <MultiSelect label="Progress" value={d.progress} onChange={v => set({ progress: v })} noun="ranges" className="flex-1 min-w-36" options={bands.map(b => ({ value: b.value, label: b.label }))} />
      <Select label="Last active" value={d.active} onChange={v => set({ active: v })} className="flex-1 min-w-36">
        <option value="">Any time</option>
        {ACTIVE.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
      </Select>
    </>,
    moreCount: d => [d.unit, d.progress.length, d.active].filter(Boolean).length,
    apply: v => applyCourse(v),
  }

  function onTabKey(e) {
    const tabs = G_TABS.filter(([k]) => !site || k !== 'sites')
    const i = tabs.findIndex(([k]) => k === tab)
    const next = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length : null
    if (next == null) return
    e.preventDefault()
    setTab(tabs[next][0])
    tabRefs.current[tabs[next][0]]?.focus()
  }

  const siteCrumb = site && { label: site.name, to: `/reports/content/sites/${site.id}` }
  const tier = course.type === 'core' || course.type === 'tier2' ? course.typeLabel : null
  const tierCrumb = tier && !title.includes(tier) ? `${title}, ${tier}` : title
  // A user page opened from here carries the same crumb back.
  const back = site ? [siteCrumb, { label: tierCrumb, to: path }] : { label: tierCrumb, to: path }
  const panels = {
    // The unit view (2026-11-10) in place of Unit completion and its Not yet links.
    // units: <UnitView data={insights} onNotYet={showNotYet} highlight={unitNum} action={<ExportButton onClick={exportUnits} />} />,
    units: <CourseUnitView data={insights} title={title} tier={course.type === 'adult' ? null : course.typeLabel} action={<ExportButton onClick={exportUnits} />} stickyTop={tableTop} />,
    users: (
      <UsersTable
        users={matches} oneSite={!!site} linked linkState={{ back }} progress={userProgress} siteLinks={false} courseProgress={false}
        column={unitNum ? {
          header: `Unit ${unitNum}`,
          cell: u => <LessonDots done={lessonsDone(u, progressOf(u), unitNum)} lesson={f.lesson} />,
          csv: u => lessonsDone(u, progressOf(u), unitNum),
        } : undefined}
      />
    ),
    competencies: <CompetencyMix totals={comps} view="bars" />,
    sites: (
      <section className="bg-white rounded-lg border border-brand-border overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-brand-border">
          <h3 className="text-base font-semibold text-brand-text">Lessons completed by site</h3>
          {bySchool.length > 0 && <ExportButton onClick={exportSites} />}
        </div>
        {bySchool.length ? (
          <SchoolsTable
            rows={bySchool} sort={siteSort} onSort={(k, first) => setSiteSort(st => nextSort(st, k, first))} completion
            siteTo={r => `${path.replace('/reports/content', `/reports/content/sites/${r.sc.id}`)}${query ? `?${query}` : ''}`}
            // Users count no longer a link (2026-11-10): onUsers={showSite}
          />
        ) : <EmptyState />}
      </section>
    ),
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="px-6 pt-8 pb-8">
      {/* The tier is part of the page's crumb (2026-11-13): "Content > 6th grade, Tier 1", the way a user's course reads.
          Tier 2 courses already say it in their title. Was a "Tier 1" crumb of its own before the grade. */}
      <ContentBreadcrumb trail={[{ label: 'Content', to: '/reports/content' }, ...(site ? [siteCrumb] : []), { label: tierCrumb }]} />
      {switcher && <div className="flex justify-end mb-3">{switcher}</div>}
      <ContentFilters key={`${site?.id ?? 'all'}-${filterKey}`} showSite={!site} defaults={YEAR_FILTERS} /* extra={extra} (Unit, Lesson, Progress and Last active, out 2026-11-12) */ action={<MoreMenu items={[{ icon: Printer, label: 'Print', onSelect: printPage }]} />} />
      <div ref={stickRef} className="h-px -mb-px" aria-hidden="true" />
      <div className="flex flex-col gap-4">
        {/* The header sticks under the nav as the page scrolls (2026-11-11), so the grade or course stays in view. The
            page colored band behind it covers its rounded corners and the gap under it; its bottom margin cancels
            that band at rest. 16px above it too, from the nav (2026-11-11), cancelled the same way; it sits in the
            filters' 24px bottom margin. */}
        <div ref={headerRef} className={`sticky top-14 z-20 bg-brand-bg pt-4 -mt-4 pb-4 -mb-4 border-b ${stuck ? 'border-brand-border' : 'border-transparent'}`}>
        <ProfileCard
          avatar={avatar}
          title={title}
          meta={meta}
          stats={[
            [<Defined key="l" definition={LESSON_DEFINITION}>Lessons completed</Defined>, lessons.toLocaleString()],
            // Completed at out 2026-11-13:
            // ...(site ? [] : [['Completed at', <>{bySchool.filter(r => r.lessons > 0).length.toLocaleString()} <span className="text-sm font-normal text-brand-subtext">of {siteTotal.toLocaleString()} {siteTotal === 1 ? 'site' : 'sites'}</span></>]]),
            // With the page's filters on, the users stat counts the matches.
            filtering
              ? ['Matching users', <>{matches.length.toLocaleString()} <span className="text-sm font-normal text-brand-subtext">of {all.length.toLocaleString()} {all.length === 1 ? 'user' : 'users'}</span></>]
              // Says what was completed (2026-11-13), in the report's KPI card's words, with the percent. Was "Completed by",
              // "298 of 366 users".
              // The percent leads (2026-11-13), like the report's card: "81%", then "298 of 366 users".
              // Just the percent (2026-11-13); "298 of 366 users" after it came off.
              : ['Users who completed a lesson', `${all.length ? Math.round((active.length / all.length) * 100) : 0}%`],
          ]}
          banner={false}
          statsInHeader
          headerStyle="strip"
        >
          {/* Competencies in this course out 2026-11-11: {summary && <CourseMakeup course={course} />} */}
        </ProfileCard>
        </div>
        <div>
          {(G_TABS.length > 1 || filtering) && (
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-brand-border mb-4">
            <div role="tablist" aria-label="Course views" className="flex flex-wrap gap-x-4" onKeyDown={onTabKey}>
              {G_TABS.filter(([k]) => !site || k !== 'sites').map(([k, label]) => (
                <button
                  key={k} ref={el => { tabRefs.current[k] = el }} type="button" role="tab" id={`course-g-tab-${k}`} aria-selected={tab === k} aria-controls="course-g-panel" tabIndex={tab === k ? 0 : -1}
                  onClick={() => setTab(k)}
                  className={`pb-2 -mb-px text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${tab === k ? 'border-dessa-teal text-brand-text' : 'border-transparent text-brand-subtext hover:text-brand-text'}`}
                >{label}{k === 'users' && filtering ? ` (${matches.length.toLocaleString()})` : ''}</button>
              ))}
            </div>
            {/* The results line: how many users the page's filters leave, and a way out. */}
            {filtering && (
              <p className="pb-2 text-sm text-brand-subtext" aria-live="polite">
                <span className="font-semibold text-brand-text tabular-nums">{matches.length.toLocaleString()}</span> {matches.length === 1 ? 'user matches' : 'users match'}
                <button type="button" onClick={clearCourse} className="ml-3 font-semibold text-dessa-teal hover:text-dessa-navy hover:underline underline-offset-4">Clear</button>
              </p>
            )}
          </div>
          )}
          <motion.div key={tab} id="course-g-panel" {...(G_TABS.length > 1 ? { role: 'tabpanel', 'aria-labelledby': `course-g-tab-${tab}` } : {})} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {panels[tab]}
          </motion.div>
        </div>
        <div ref={usersRef} className="scroll-mt-4">{panels.users}</div>
      </div>
    </motion.div>
  )
}

// `site` narrows to one site, for a grade or course opened from a site page.
// On the course page's own defaults (2026-11-13), the school year, like its numbers.
function useScopedUsers(site) {
  const { weeks, siteIds: filtered, role } = useContentScope({ defaults: YEAR_FILTERS })
  const siteIds = site ? [site.id] : filtered
  return useMemo(() => contentData({ siteIds, role, weeks }).users, [siteIds.join(), role.join(), weeks])
}

// The site in the address (/reports/content/sites/:siteId/...), if any. A Site Leader sees only their own.
function useSiteParam() {
  const { siteId } = useParams()
  const { isSiteLeaderView } = useRole()
  if (siteId == null) return { site: null, missing: false }
  const site = schools.find(s => String(s.id) === siteId)
  return { site, missing: !site || (isSiteLeaderView && site.id !== schools[0].id) }
}
const sitePrefix = site => (site ? `/sites/${site.id}` : '')

// Both tiers of a grade, for the All tiers view (no longer linked to, 2026-11-02).
const sumParts = (a, b) => ({ lessons: a.lessons + b.lessons, comps: Object.fromEntries(COMPETENCIES.map(c => [c.key, a.comps[c.key] + b.comps[c.key]])), weeks: (a.weeks.length ? a.weeks : b.weeks).map((_, i) => (a.weeks[i] ?? 0) + (b.weeks[i] ?? 0)) })

// All tiers, Tier 1 or Tier 2 for one grade page (2026-11-02). Links, so each view has its own URL and Back works.
function TierSwitch({ g, tier }) {
  const opts = [[null, 'All tiers'], [1, 'Tier 1'], [2, 'Tier 2']]
  return (
    <nav aria-label="Tier" className="inline-flex items-center gap-0.5 p-0.5 rounded-md border border-brand-border bg-brand-bg">
      {opts.map(([t, label]) => (
        <Link
          key={label} to={gradePath(g, t)} replace aria-current={t === tier ? 'page' : undefined}
          className={`inline-flex items-center h-8 px-3 rounded text-sm whitespace-nowrap transition-colors ${t === tier ? 'bg-white border border-brand-border font-medium text-brand-text' : 'border border-transparent text-brand-subtext hover:text-brand-text'}`}
        >{label}</Link>
      ))}
    </nav>
  )
}

// "1st grade": everyone teaching that grade, at both tiers or one (`/grades/1/2` is 1st grade, Tier 2). A Tier 2
// user counts on each grade their level serves, with only that grade's lessons.
export function ContentGrade() {
  const { grade, tier } = useParams()
  useEffect(() => { window.scrollTo(0, 0) }, [grade])
  const g = Number(grade)
  const t = tier ? Number(tier) : null
  const { site, missing } = useSiteParam()
  const { isEducatorView } = useRole()
  const all = useScopedUsers(site)
  const users = useMemo(() => all.filter(u => (t ? teachesGrade(u, g, t) : teachesGrade(u, g, 1) || teachesGrade(u, g, 2))), [all, g, t])
  const course = t ? gradeCourse(g, t) : gradeCourse(g, 1) ?? gradeCourse(g, 2)
  const part = useCallback(u => (t ? gradePart(u, g, t) : sumParts(gradePart(u, g, 1), gradePart(u, g, 2))), [g, t])
  // Progress in the grade's course at this tier (Tier 1 for both tiers).
  const progressOf = useCallback(u => u.courseProgress?.[course?.id], [course])
  // The Educator view (2026-11-18) has no district pages; the report is the educator's own page.
  if (isEducatorView) return <Navigate to="/reports/content" replace />
  if (missing) return <NotFound what="Site" />
  if (!course || (t && t !== 1 && t !== 2)) return <NotFound what="Grade" />
  return (
    <GroupPage
      key={`${site?.id}-${g}-${t}`}
      site={site}
      course={course}
      title={gradeLabel(g)}
      avatar={<CourseTile course={course} size="lg" mark={gradeMark(g)} />}
      meta={[[BookOpen, t ? `Tier ${t}` : 'Tier 1 and Tier 2']]}
      users={users}
      part={part}
      progressOf={progressOf}
      path={gradePath(g, t).replace('/reports/content', `/reports/content${sitePrefix(site)}`)}
      // The tier switch came off 2026-11-02; grade links open Tier 1. Kept below for later.
      // action={<TierSwitch g={g} tier={t} />}
    />
  )
}

export default function ContentCourse() {
  const { courseId } = useParams()
  // Open at the top (2026-10-28), not at the scroll position of the table the link was in.
  useEffect(() => { window.scrollTo(0, 0) }, [courseId])
  const course = ALL_COURSES.find(c => String(c.id) === courseId)
  const { site, missing } = useSiteParam()
  const { isEducatorView } = useRole()
  const all = useScopedUsers(site)
  const users = useMemo(() => all.filter(u => course && teachesCourse(u, course.id)), [all, course])
  const part = useCallback(u => coursePart(u, course?.id), [course])
  const progressOf = useCallback(u => u.courseProgress?.[course?.id], [course])
  // The Educator view (2026-11-18) has no district pages; the report is the educator's own page.
  if (isEducatorView) return <Navigate to="/reports/content" replace />
  if (missing) return <NotFound what="Site" />
  if (!course) return <NotFound what="Course" />
  return (
    <GroupPage
      key={`${site?.id}-${course.id}`}
      site={site}
      course={course}
      title={course.title}
      avatar={<CourseTile course={course} size="lg" />}
      meta={[[BookOpen, course.typeLabel]]}
      users={users}
      part={part}
      progressOf={progressOf}
      path={`/reports/content${sitePrefix(site)}/courses/${course.id}`}
    />
  )
}
