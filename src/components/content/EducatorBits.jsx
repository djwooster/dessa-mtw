// import { Link } from 'react-router-dom' // the slow week's Next lesson, commented out 2026-12-01
import { motion } from 'framer-motion'
import { /* ChevronRight, */ Flag, Flame, Trophy } from 'lucide-react'
import { getWeekData, PAST_WEEKS } from '../../lib/report2Data'
import { contentData } from '../../lib/contentReportData'

// The Educator view's concept B (2026-11-23): this week against the weekly goal, and small celebrations. Built on the
// Engagement report's weeks, so the two reports agree. Mock goal: 3 days a week, the Engagement report's default.
export const WEEKLY_GOAL = 3
const THIS_WEEK = PAST_WEEKS[PAST_WEEKS.length - 1]

// Days taught this week, for a staff user (site, roster place). The slow week mock (2026-11-30, `slow` for 1 day) is
// commented out 2026-12-01.
export function thisWeek(siteId, ti /* , slow */) {
  const t = getWeekData(siteId, THIS_WEEK, WEEKLY_GOAL)?.teachers[ti]
  return { days: /* slow ? 1 : */ t?.daysActive ?? 0, goal: WEEKLY_GOAL }
}

// Weeks in a row at the goal, back from this week. This week only counts once it's met, since it isn't over yet.
export function goalStreak(siteId, ti /* , slow */) {
  // if (slow) return 0
  let n = 0
  for (let i = PAST_WEEKS.length - 1; i >= 0; i--) {
    const met = getWeekData(siteId, PAST_WEEKS[i], WEEKLY_GOAL)?.teachers[ti]?.metGoal
    if (met) n += 1
    else if (i !== PAST_WEEKS.length - 1) break
  }
  return n
}

// Units the user finished this week, in each of their courses: done by its end, not before it began.
export function unitsThisWeek(user /* , slow */) {
  // if (slow) return []
  const now = contentData({ siteIds: [user.sc.id], role: [], weeks: [THIS_WEEK] }).users.find(u => u.key === user.key)
  if (!now) return []
  return now.courses.flatMap(c => {
    const p = now.courseProgress?.[c.id]
    return p ? p.units.filter(n => !(p.before ?? []).includes(n)).map(n => ({ course: c, unit: n })) : []
  })
}

// "Nice work, Tara": up to three things worth a small cheer, each an icon and a short line. Hidden when there's
// nothing yet, so it never reads as a gap. A short stagger as it appears, nothing more.
export function Celebrations({ user, courseName }) {
  const streak = goalStreak(user.sc.id, user.i)
  const recent = unitsThisWeek(user)
  const finished = user.courses.reduce((sum, c) => sum + (user.courseProgress?.[c.id]?.done ?? 0), 0)
  const items = [
    streak >= 2 && { key: 'streak', icon: Flame, text: <><span className="font-semibold">{streak} weeks in a row</span> at your goal</> },
    recent.length === 1 && { key: 'unit', icon: Flag, text: <>You finished <span className="font-semibold">Unit {recent[0].unit}</span> in {courseName(recent[0].course)} this week</> },
    recent.length > 1 && { key: 'unit', icon: Flag, text: <>You finished <span className="font-semibold">{recent.length} units</span> this week</> },
    finished > 0 && { key: 'year', icon: Trophy, text: <><span className="font-semibold">{finished} {finished === 1 ? 'unit' : 'units'}</span> finished this school year</> },
  ].filter(Boolean)
  if (!items.length) return null
  return (
    <section className="bg-white rounded-lg border border-brand-border p-5">
      <h3 className="text-base font-semibold text-brand-text mb-3">Nice work, {user.name.split(' ')[0]}</h3>
      <ul className="flex flex-wrap gap-2">
        {items.map((it, i) => (
          <motion.li
            key={it.key}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.1 + i * 0.08 }}
            className="inline-flex items-center gap-2 h-9 pl-2 pr-3 rounded-md bg-mtw-amber/10 text-sm text-brand-text"
          >
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white" aria-hidden="true">
              <it.icon size={14} className="text-mtw-coral" />
            </span>
            <span>{it.text}</span>
          </motion.li>
        ))}
      </ul>
    </section>
  )
}

// The slow week version (2026-11-30), commented out 2026-12-01 to start over:
// // "Nice work, Tara": up to three things worth a small cheer, each an icon and a short line. A short stagger as it
// // appears, nothing more.
// // When things aren't going well (2026-11-30) the card never scolds: a broken streak's chip just goes, and the title
// // turns to "Welcome back" with Next lesson beside it while the week is short of the goal. With nothing to cheer yet
// // it's a friendly start, "Your next lesson is ready", rather than hidden.
// export function Celebrations({ user, courseName, slow }) {
//   const streak = goalStreak(user.sc.id, user.i, slow)
//   const recent = unitsThisWeek(user, slow)
//   const { days, goal } = thisWeek(user.sc.id, user.i, slow)
//   const first = user.name.split(' ')[0]
//   const finished = user.courses.reduce((sum, c) => sum + (user.courseProgress?.[c.id]?.done ?? 0), 0)
//   const items = [
//     streak >= 2 && { key: 'streak', icon: Flame, text: <><span className="font-semibold">{streak} weeks in a row</span> at your goal</> },
//     recent.length === 1 && { key: 'unit', icon: Flag, text: <>You finished <span className="font-semibold">Unit {recent[0].unit}</span> in {courseName(recent[0].course)} this week</> },
//     recent.length > 1 && { key: 'unit', icon: Flag, text: <>You finished <span className="font-semibold">{recent.length} units</span> this week</> },
//     finished > 0 && { key: 'year', icon: Trophy, text: <><span className="font-semibold">{finished} {finished === 1 ? 'unit' : 'units'}</span> finished this school year</> },
//   ].filter(Boolean)
//   const behind = days < goal
//   const next = (
//     // The Dashboard's Next lesson button, to the curriculum.
//     <Link to="/mtw" className="inline-flex items-center gap-1 h-9 px-4 rounded-md bg-dessa-teal text-sm font-semibold text-white hover:bg-dessa-teal/90 shrink-0">
//       Next lesson
//       <ChevronRight size={14} aria-hidden="true" />
//     </Link>
//   )
//   if (!items.length) {
//     return (
//       <section className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-lg border border-brand-border p-5">
//         <h3 className="text-base font-semibold text-brand-text">Your next lesson is ready, {first}</h3>
//         {next}
//       </section>
//     )
//   }
//   return (
//     <section className="bg-white rounded-lg border border-brand-border p-5">
//       <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
//         <h3 className="text-base font-semibold text-brand-text">{behind && !streak && !recent.length ? `Welcome back, ${first}` : `Nice work, ${first}`}</h3>
//         {behind && next}
//       </div>
//       <ul className="flex flex-wrap gap-2">
//         {items.map((it, i) => (
//           <motion.li
//             key={it.key}
//             initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.1 + i * 0.08 }}
//             className="inline-flex items-center gap-2 h-9 pl-2 pr-3 rounded-md bg-mtw-amber/10 text-sm text-brand-text"
//           >
//             <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white" aria-hidden="true">
//               <it.icon size={14} className="text-mtw-coral" />
//             </span>
//             <span>{it.text}</span>
//           </motion.li>
//         ))}
//       </ul>
//     </section>
//   )
// }
