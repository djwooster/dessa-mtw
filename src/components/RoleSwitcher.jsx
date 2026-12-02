import { Tabs, TabsList, TabsTrigger } from './ui/tabs'
import { useRole } from '../lib/roleContext'

// The Program Admin / Site Leader switcher pinned to the bottom of a
// sidebar. Extracted from SettingsLayout (2026-10-06) so Settings and
// Reports use the exact same control.
export default function RoleSwitcher() {
  const { role, setRole } = useRole()
  return (
    <div className="px-6 py-3 border-t border-brand-border">
      <Tabs value={role} onValueChange={setRole}>
        <TabsList className="w-full p-0.5">
          <TabsTrigger value="program_admin" title="Program Admin" aria-label="Program Admin" className="flex-1 text-xs px-2 py-1">
            {/* Initials (2026-11-18); the tab carries the full name for hover and screen readers. Was "Prog Admin". */}
            PA
          </TabsTrigger>
          <TabsTrigger value="site_leader" title="Site Leader" aria-label="Site Leader" className="flex-1 text-xs px-2 py-1">
            {/* Was "Site Leader". */}
            SL
          </TabsTrigger>
          {/* Educator (2026-11-18), short so three fit. */}
          <TabsTrigger value="educator" title="Educator" aria-label="Educator" className="flex-1 text-xs px-2 py-1">
            Edu
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}
