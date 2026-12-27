import { useEffect, useState } from 'react'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { monitorForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { reorder } from '@atlaskit/pragmatic-drag-and-drop/reorder'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import { getReorderDestinationIndex } from '@atlaskit/pragmatic-drag-and-drop-hitbox/util/get-reorder-destination-index'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import {
  deleteLanguage,
  editLanguage,
  languagesQueryOptions,
  reorderLanguages,
} from '@/api/languages'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useLabels } from '@/hooks/use-labels'
import { Button } from '../ui/button'
import { LanguageDialog } from './language-dialog'
import { LanguageListItem, isLanguageDragData } from './language-list-item'
import type { CatalogLanguage } from '@/types/language'

// The dialog stays mounted when it closes, so it can animate out, and
// keeps showing the language it had
type DialogState = { open: boolean } & (
  { mode: 'create' } | { mode: 'edit'; language: CatalogLanguage }
)

// The catalog's languages, as a short list in their order, which is the
// order of the languages in the forms. A language is dragged by its handle,
// or moved with its menu, which also works with the keyboard.
export function LanguagesScreen() {
  const { t } = useTranslation(['languages', 'common'])
  const { hasPermission } = useAuth()
  const { languageLabel } = useLabels()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  const [dialog, setDialog] = useState<DialogState>({
    open: false,
    mode: 'create',
  })
  const { queryKey } = languagesQueryOptions()
  const { data: languages } = useSuspenseQuery(languagesQueryOptions())

  const canEdit = hasPermission(PERMISSIONS.EDIT_LANGUAGE)
  const canDelete = hasPermission(PERMISSIONS.DELETE_LANGUAGE)

  const refresh = () => queryClient.invalidateQueries({ queryKey })

  // The new order shows at once, and goes back if the API refuses it
  const { mutate: saveOrder } = useMutation({
    mutationFn: (ordered: Array<CatalogLanguage>) =>
      reorderLanguages(ordered.map((language) => language.code)),
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData(queryKey)
      queryClient.setQueryData(queryKey, ordered)
      return { previous }
    },
    onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
    onError: (err, _ordered, context) => {
      queryClient.setQueryData(queryKey, context?.previous)
      toast.error(t('toast.reorderFailed', { message: apiErrorMessage(err) }))
    },
  })

  const move = (startIndex: number, finishIndex: number) => {
    if (startIndex === finishIndex) return
    saveOrder(reorder({ list: languages, startIndex, finishIndex }))
  }

  // A row dropped on another row
  useEffect(
    () =>
      monitorForElements({
        canMonitor: ({ source }) => isLanguageDragData(source.data),
        onDrop: ({ source, location }) => {
          // The innermost target, or none when dropped outside the list
          const target = location.current.dropTargets.at(0)
          if (
            !target ||
            !isLanguageDragData(source.data) ||
            !isLanguageDragData(target.data)
          ) {
            return
          }
          const codes = languages.map((language) => language.code)
          const startIndex = codes.indexOf(source.data.code)
          move(
            startIndex,
            getReorderDestinationIndex({
              startIndex,
              indexOfTarget: codes.indexOf(target.data.code),
              closestEdgeOfTarget: extractClosestEdge(target.data),
              axis: 'vertical',
            }),
          )
        },
      }),
    [languages],
  )

  const { mutate: change } = useMutation({
    mutationFn: editLanguage,
    onSuccess: (language, changes) => {
      const label = languageLabel(language.code)
      toast.success(
        changes.isDefault
          ? t('toast.madeDefault', { name: label })
          : language.isActive
            ? t('toast.activated', { name: label })
            : t('toast.deactivated', { name: label }),
      )
      // A new default changes the names shown where a translation is missing
      if (changes.isDefault) {
        queryClient.invalidateQueries({ queryKey: ['categories'] })
      }
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
    onSettled: refresh,
  })

  const { mutate: remove } = useMutation({
    mutationFn: deleteLanguage,
    onSuccess: () => toast.success(t('toast.deleted')),
    onError: (err) => {
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(err) }))
    },
    onSettled: refresh,
  })

  const makeDefault = async (language: CatalogLanguage) => {
    const label = languageLabel(language.code)
    const confirmed = await confirm({
      title: t('makeDefault.title'),
      description: t('makeDefault.description', { name: label }),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('makeDefault.confirm'),
    })
    if (confirmed) change({ code: language.code, isDefault: true })
  }

  const handleDelete = async (language: CatalogLanguage) => {
    const confirmed = await confirm({
      title: t('delete.title'),
      description: (
        <>
          {t('delete.description')}
          <strong className="block font-semibold">
            {languageLabel(language.code)}
          </strong>
        </>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) remove(language.code)
  }

  const setDialogOpen = (open: boolean) => {
    setDialog((current) => ({ ...current, open }))
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-2">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {hasPermission(PERMISSIONS.ADD_LANGUAGE) && (
          <Button onClick={() => setDialog({ open: true, mode: 'create' })}>
            <Plus className="h-4 w-4" /> {t('create')}
          </Button>
        )}
      </div>
      {canEdit && (
        <p className="text-muted-foreground text-sm mb-6">{t('reorderHint')}</p>
      )}

      {languages.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center">{t('empty')}</p>
      ) : (
        <ol
          aria-label={t('title')}
          className="divide-y overflow-hidden rounded-lg border"
        >
          {languages.map((language, index) => (
            <LanguageListItem
              key={language.code}
              language={language}
              isFirst={index === 0}
              isLast={index === languages.length - 1}
              canEdit={canEdit}
              canDelete={canDelete}
              onEdit={() => setDialog({ open: true, mode: 'edit', language })}
              onMove={(offset) => move(index, index + offset)}
              onMakeDefault={() => makeDefault(language)}
              onSetActive={(isActive) =>
                change({ code: language.code, isActive })
              }
              onDelete={() => handleDelete(language)}
            />
          ))}
        </ol>
      )}

      {dialog.mode === 'create' ? (
        <LanguageDialog
          mode="create"
          open={dialog.open}
          onOpenChange={setDialogOpen}
          addedCodes={languages.map((language) => language.code)}
        />
      ) : (
        <LanguageDialog
          // A fresh form for each language
          key={dialog.language.code}
          mode="edit"
          open={dialog.open}
          onOpenChange={setDialogOpen}
          language={dialog.language}
        />
      )}
      {confirmDialog}
    </div>
  )
}
