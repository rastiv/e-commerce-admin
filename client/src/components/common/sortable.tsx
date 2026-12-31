import { useEffect, useRef, useState } from 'react'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine'
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { attachClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import { getReorderDestinationIndex } from '@atlaskit/pragmatic-drag-and-drop-hitbox/util/get-reorder-destination-index'
import { GripVertical } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ReactNode, RefObject } from 'react'
import type { Edge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/types'

// A list whose rows are dragged by a handle, such as the languages or a level
// of the categories. Give its rows a menu that moves them too, for the
// keyboard.

type Id = string | number
// The type tells the rows of one list from anything else being dragged
type DragData = { type: string; id: Id }

const isDragData = (
  data: Record<string | symbol, unknown>,
  type: string,
): data is DragData => data.type === type

// Calls onMove when a row is dropped on another
export function useSortableList(
  type: string,
  ids: Array<Id>,
  onMove: (startIndex: number, finishIndex: number) => void,
) {
  // The latest ones, so a render does not start the monitor again
  const latest = useRef({ ids, onMove })
  useEffect(() => {
    latest.current = { ids, onMove }
  })

  useEffect(
    () =>
      monitorForElements({
        canMonitor: ({ source }) => isDragData(source.data, type),
        onDrop: ({ source, location }) => {
          // The innermost target, or none when dropped outside the list
          const target = location.current.dropTargets.at(0)
          if (
            !target ||
            !isDragData(source.data, type) ||
            !isDragData(target.data, type)
          ) {
            return
          }
          const current = latest.current
          const startIndex = current.ids.indexOf(source.data.id)
          const indexOfTarget = current.ids.indexOf(target.data.id)
          // A refresh during the drag may have taken a row away
          if (startIndex === -1 || indexOfTarget === -1) return
          current.onMove(
            startIndex,
            getReorderDestinationIndex({
              startIndex,
              indexOfTarget,
              closestEdgeOfTarget: extractClosestEdge(target.data),
              axis: 'vertical',
            }),
          )
        },
      }),
    [type],
  )
}

type SortableRowOptions = {
  type: string
  id: Id
  // Only a user who may change the order can drag
  canDrag: boolean
}

// What a row of its own markup needs to be dragged: put rowRef on the row,
// handleRef on its DragHandle, and a DropLine in the row
export function useSortableRow({ type, id, canDrag }: SortableRowOptions) {
  const rowRef = useRef<HTMLLIElement>(null)
  const handleRef = useRef<HTMLButtonElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  // The edge of this row that a dragged row would be dropped at
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null)

  useEffect(() => {
    const row = rowRef.current
    const handle = handleRef.current
    if (!canDrag || !row || !handle) return
    const data: DragData = { type, id }

    return combine(
      draggable({
        element: row,
        dragHandle: handle,
        getInitialData: () => data,
        onDragStart: () => setIsDragging(true),
        onDrop: () => setIsDragging(false),
      }),
      dropTargetForElements({
        element: row,
        canDrop: ({ source }) =>
          isDragData(source.data, type) && source.data.id !== id,
        getData: ({ input, element }) =>
          attachClosestEdge(data, {
            input,
            element,
            allowedEdges: ['top', 'bottom'],
          }),
        onDrag: ({ self }) => setClosestEdge(extractClosestEdge(self.data)),
        onDragLeave: () => setClosestEdge(null),
        onDrop: () => setClosestEdge(null),
      }),
    )
  }, [canDrag, type, id])

  return { rowRef, handleRef, isDragging, closestEdge }
}

// Where a dragged row would land
export function DropLine({ edge }: { edge: Edge | null }) {
  if (!edge) return null
  return (
    <div
      aria-hidden
      className={cn(
        'bg-brand absolute inset-x-0 z-10 h-0.5',
        edge === 'top' ? '-top-px' : '-bottom-px',
      )}
    />
  )
}

type DragHandleProps = {
  ref: RefObject<HTMLButtonElement | null>
  label: string
  className?: string
}

export function DragHandle({ ref, label, className }: DragHandleProps) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        'text-muted-foreground hover:text-foreground cursor-grab rounded-sm p-1 active:cursor-grabbing',
        className,
      )}
      aria-label={label}
      // The menu moves a row with the keyboard
      tabIndex={-1}
    >
      <GripVertical className="size-4" />
    </button>
  )
}

type SortableItemProps = {
  type: string
  id: Id
  // Only a user who may change the order gets the handle
  canDrag: boolean
  handleLabel: string
  children: ReactNode
}

export function SortableItem({
  type,
  id,
  canDrag,
  handleLabel,
  children,
}: SortableItemProps) {
  const { rowRef, handleRef, isDragging, closestEdge } = useSortableRow({
    type,
    id,
    canDrag,
  })

  return (
    <li
      ref={rowRef}
      className={cn(
        'relative flex items-center gap-3 px-3 py-2.5 bg-background',
        isDragging && 'opacity-40',
      )}
    >
      <DropLine edge={closestEdge} />
      {canDrag && <DragHandle ref={handleRef} label={handleLabel} />}
      {children}
    </li>
  )
}
