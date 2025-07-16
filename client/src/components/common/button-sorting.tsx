import { ArrowDownUp, MoveDown, MoveUp } from 'lucide-react'
import { Button } from '../ui/button'

type ButtonSortingProps = {
  label: string
  sorted?: 'asc' | 'desc' | boolean
  onClick?: () => void
}

export function ButtonSorting({ label, sorted, onClick }: ButtonSortingProps) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      className="gap-1"
      style={{ paddingLeft: 0, paddingRight: 0 }}
    >
      {label}
      {sorted === 'asc' && <MoveUp style={{ width: '12px', height: '12px' }} />}
      {sorted === 'desc' && (
        <MoveDown style={{ width: '12px', height: '12px' }} />
      )}
      {!sorted && (
        <ArrowDownUp style={{ width: '14px', height: '14px', opacity: 0.3 }} />
      )}
    </Button>
  )
}
