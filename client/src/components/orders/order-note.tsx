import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'

type OrderNoteProps = {
  note: string | null
  canEdit: boolean
  isPending: boolean
  onSave: (note: string) => void
}

// The one thing that can be changed at any time
export function OrderNote({
  note,
  canEdit,
  isPending,
  onSave,
}: OrderNoteProps) {
  const { t } = useTranslation('orders')
  const [text, setText] = useState(note ?? '')

  if (!canEdit) {
    return (
      <p className="text-sm whitespace-pre-wrap">{note ?? t('page.noNote')}</p>
    )
  }
  return (
    <div className="flex flex-col items-end gap-2">
      <Textarea
        aria-label={t('page.note')}
        value={text}
        maxLength={1000}
        onChange={(event) => setText(event.target.value)}
      />
      {text.trim() !== (note ?? '') && (
        <Button size="sm" disabled={isPending} onClick={() => onSave(text)}>
          {t('page.saveNote')}
        </Button>
      )}
    </div>
  )
}
