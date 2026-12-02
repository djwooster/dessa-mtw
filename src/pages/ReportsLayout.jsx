import { NavLink, Outlet, useLocation } from 'react-router-dom'
import RoleSwitcher from '../components/RoleSwitcher'
import { useRole } from '../lib/roleContext'
import { ChevronLeft } from 'lucide-react'

// Sidebar mirrors the real DESSA Reports nav — grouped sections with many
// report names for visual fidelity, but only the two reports we've actually
// built (Site Engagement, Daily Curriculum Engagement) are real links.
// Everything else is decorative text, same convention as the Ratings roster.
const REPORT_GROUPS = [
  {
    label: 'Curriculum',
    items: [
      // Site Engagement and Daily Curriculum Engagement commented out 2026-10-08; Engagement is the only report.
      // { label: 'Site Engagement', to: 'site-engagement' },
      // { label: 'Daily Curriculum Engagement', to: 'dce' },
      { label: 'Engagement', to: 'engagement' },
      // Content (2026-10-26): what's being taught, by course and competency. Replaces the legacy Content Overview.
      // "Course Progress" on the Educator view (2026-12-02), like its page title, in title case.
      { label: 'Content', educatorLabel: 'Course Progress', to: 'content' }, // back to Content 2026-11-06, with the page title
      // Students (2026-10-26): mood check-ins and journals that need a check-in. Replaces the legacy Students tab.
      // Hidden from the sidebar 2026-10-28; the /reports/students route still works.
      // { label: 'Students', to: 'students' },
    ],
  },
  {
    label: 'Ratings',
    items: [
      'My Students',
      'Competencies',
      'Rating Window Overview',
      'Rating Window Breakdown',
      'Impact Report',
      'Summary Comparison of Ratings by Educators and Students',
      'Grade Level',
      'Batch - Individual Rating',
      'Rating Export',
      'SEIR Risk Report',
    ],
  },
  {
    label: 'Completion reports',
    items: ['Rating Completion', 'EdSERT Completion'],
  },
  {
    label: 'Student portal',
    items: ['Student Portal Usage', 'Login Activity'],
  },
]

export default function ReportsLayout() {
  const { pathname } = useLocation()
  const { isEducatorView } = useRole()
  // Only the reports that honor the role show the switcher.
  const showRoleSwitcher = pathname.endsWith('/site-engagement') || pathname.includes('/engagement') || pathname.includes('/reports/content') || pathname.endsWith('/students')
  return (
    <div className="flex min-h-[calc(100vh-3.5rem)]">
      <aside className="w-72 flex-shrink-0 border-r border-brand-border bg-white flex flex-col sticky top-14 self-start h-[calc(100vh-3.5rem)]">
        <div className="flex-1 min-h-0 overflow-y-auto pt-6">
        <div className="flex items-center justify-between px-6 mb-4">
          <h2 className="text-sm font-semibold text-brand-text">Reports</h2>
          <ChevronLeft size={14} className="text-brand-subtext" />
        </div>

        <nav className="flex flex-col pb-6">
          {REPORT_GROUPS.map((group) => (
            <div key={group.label} className="mb-4">
              <p className="px-6 mb-3 text-[15px] font-semibold text-brand-text">
                {group.label}
              </p>
              {group.items.map((item) =>
                typeof item === 'string' ? (
                  <span key={item} className="block px-6 py-1.5 text-sm text-brand-subtext cursor-default">
                    {item}
                  </span>
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `block px-6 py-1.5 text-sm transition-colors ${
                        isActive
                          ? 'font-semibold text-dessa-teal'
                          : 'text-brand-text hover:text-dessa-teal'
                      }`
                    }
                  >
                    {(isEducatorView && item.educatorLabel) || item.label}
                  </NavLink>
                )
              )}
            </div>
          ))}
        </nav>
        </div>
        {showRoleSwitcher && <RoleSwitcher />}
      </aside>

      <div className="flex-1 min-w-0">
        <Outlet />
      </div>
    </div>
  )
}
