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
import type { ReactNode } from 'react'
import type { Edge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/types'

// A short list whose rows are dragged by a handle, such as the languages.
// Give its rows a menu that moves them too, for the keyboard.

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
          current.onMove(
            startIndex,
            getReorderDestinationIndex({
              startIndex,
              indexOfTarget: current.ids.indexOf(target.data.id),
              closestEdgeOfTarget: extractClosestEdge(target.data),
              axis: 'vertical',
            }),
          )
        },
      }),
    [type],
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

  return (
    <li
      ref={rowRef}
      className={cn(
        'relative flex items-center gap-3 px-3 py-2.5 bg-background',
        isDragging && 'opacity-40',
      )}
    >
      {closestEdge && (
        <div
          aria-hidden
          className={cn(
            'bg-brand absolute inset-x-0 z-10 h-0.5',
            closestEdge === 'top' ? '-top-px' : '-bottom-px',
          )}
        />
      )}
      {canDrag && (
        <button
          ref={handleRef}
          type="button"
          className="text-muted-foreground hover:text-foreground cursor-grab rounded-sm p-1 active:cursor-grabbing"
          aria-label={handleLabel}
          // The menu moves a row with the keyboard
          tabIndex={-1}
        >
          <GripVertical className="size-4" />
        </button>
      )}
      {children}
    </li>
  )
}
