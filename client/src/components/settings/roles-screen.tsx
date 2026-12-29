import { Eye, Pencil, Plus, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { ROLES, hasPermission } from '@/lib/roles'
import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table'
import { ACTIONS, PERMISSION_GROUPS } from './permission-groups'
import type { LucideIcon } from 'lucide-react'
import type { Role } from '@/lib/roles'
import type { Action } from './permission-groups'

const ICONS: Record<Action, LucideIcon> = {
  view: Eye,
  add: Plus,
  edit: Pencil,
  delete: Trash,
}

// What a role may do with one thing: an icon for each action, faded where
// the role may not. A screen reader gets the allowed ones as text.
function RoleActions({
  role,
  permissions,
}: {
  role: Role
  permissions: (typeof PERMISSION_GROUPS)[number]['permissions']
}) {
  const { t } = useTranslation('settings')
  const isAllowed = (action: Action) => {
    const permission = permissions[action]
    return permission !== undefined && hasPermission(role, permission)
  }
  const allowed = ACTIONS.filter(isAllowed)

  return (
    <>
      <span className="sr-only">
        {allowed.length > 0
          ? allowed.map((action) => t(`roles.actions.${action}`)).join(', ')
          : t('roles.none')}
      </span>
      <span
        aria-hidden
        className="grid w-fit grid-cols-2 gap-1.5 sm:grid-cols-4"
      >
        {ACTIONS.map((action) => {
          const Icon = ICONS[action]
          // An empty place keeps the icons of all rows in line
          if (!permissions[action]) return <span key={action} />
          return (
            <span key={action} title={t(`roles.actions.${action}`)}>
              <Icon
                className={cn(
                  'size-4',
                  isAllowed(action) ? 'text-brand' : 'opacity-15',
                )}
              />
            </span>
          )
        })}
      </span>
    </>
  )
}

// Which role may do what, straight from the list that the API enforces
export function RolesScreen() {
  const { t } = useTranslation(['settings', 'common'])
  const { roleLabel } = useLabels()
  const roles = Object.values(ROLES)

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-2xl font-semibold">{t('roles.title')}</h3>
      <ul
        aria-hidden
        className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm"
      >
        {ACTIONS.map((action) => {
          const Icon = ICONS[action]
          return (
            <li key={action} className="flex items-center gap-1.5">
              <Icon className="text-brand size-4" />
              {t(`roles.actions.${action}`)}
            </li>
          )
        })}
      </ul>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="bg-muted sticky left-0 pl-3">
                {t('roles.section')}
              </TableHead>
              {roles.map((role) => (
                <TableHead key={role} className="max-sm:text-xs">
                  {roleLabel(role)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {PERMISSION_GROUPS.map(({ titleKey, permissions }) => (
              <TableRow key={titleKey}>
                <TableHead
                  scope="row"
                  // Stays in sight while a phone scrolls to the other roles
                  className="bg-background sticky left-0 pl-3"
                >
                  {t(`common:${titleKey}`)}
                </TableHead>
                {roles.map((role) => (
                  <TableCell key={role}>
                    <RoleActions role={role} permissions={permissions} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
