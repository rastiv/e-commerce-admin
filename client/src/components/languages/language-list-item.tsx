import {
  ArrowDown,
  ArrowUp,
  Ellipsis,
  Pencil,
  Power,
  PowerOff,
  Star,
  Trash,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { cn } from '@/lib/utils'
import { SortableItem } from '../common/sortable'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import type { CatalogLanguage } from '@/types/language'

export const LANGUAGE_DRAG_TYPE = 'language'

export type LanguageActions = {
  onEdit: () => void
  onMove: (offset: -1 | 1) => void
  onMakeDefault: () => void
  onSetActive: (isActive: boolean) => void
  onDelete: () => void
}

type LanguageListItemProps = {
  language: CatalogLanguage
  isFirst: boolean
  isLast: boolean
  canEdit: boolean
  canDelete: boolean
} & LanguageActions

export function LanguageListItem({
  language,
  isFirst,
  isLast,
  canEdit,
  canDelete,
  onEdit,
  onMove,
  onMakeDefault,
  onSetActive,
  onDelete,
}: LanguageListItemProps) {
  const { t } = useTranslation(['languages', 'common'])
  const { languageLabel } = useLabels()
  const { code, name, isDefault, isActive, translationCount } = language

  const label = languageLabel(code)
  const showMenu = canEdit || (canDelete && !isDefault)

  return (
    <SortableItem
      type={LANGUAGE_DRAG_TYPE}
      id={code}
      canDrag={canEdit}
      handleLabel={t('actions.dragHandle', { name: label })}
    >
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1',
          !isActive && 'opacity-60',
        )}
      >
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{name}</span>
        <code className="text-muted-foreground text-xs">{code}</code>
        {isDefault && <Badge variant="secondary">{t('default')}</Badge>}
        {!isActive && <Badge variant="outline">{t('inactive')}</Badge>}
      </div>

      <span className="text-muted-foreground hidden text-sm sm:inline">
        {t('translations', { count: translationCount })}
      </span>

      {showMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="data-popup-open:bg-muted text-muted-foreground flex size-8"
                size="icon"
              />
            }
          >
            <Ellipsis />
            <span className="sr-only">
              {t('actions.menu', { name: label })}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canEdit && (
              <>
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil />
                  {t('actions.edit')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={isFirst} onClick={() => onMove(-1)}>
                  <ArrowUp />
                  {t('actions.moveUp')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={isLast} onClick={() => onMove(1)}>
                  <ArrowDown />
                  {t('actions.moveDown')}
                </DropdownMenuItem>
                {!isDefault && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onMakeDefault}>
                      <Star />
                      {t('actions.makeDefault')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onSetActive(!isActive)}>
                      {isActive ? <PowerOff /> : <Power />}
                      {isActive
                        ? t('actions.deactivate')
                        : t('actions.activate')}
                    </DropdownMenuItem>
                  </>
                )}
              </>
            )}
            {canDelete && !isDefault && (
              <>
                {canEdit && <DropdownMenuSeparator />}
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  <Trash />
                  {t('actions.delete')}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </SortableItem>
  )
}
