import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SortableItem, useSortableList } from './sortable'

// jsdom has no layout: each row is 40 px high, one under the other
const ROW = 40
let restore: () => void

beforeEach(() => {
  const rows = () => screen.getAllByRole('listitem')
  const rect = vi
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: Element) {
      const index = rows().indexOf(this.closest('li') as HTMLElement)
      return new DOMRect(0, index * ROW, 200, ROW)
    })
  // The handle is where the drag starts
  const handleAt = (_x: number, y: number) =>
    rows()[Math.floor(y / ROW)].querySelector('button')
  document.elementFromPoint = handleAt
  document.elementsFromPoint = (x, y) => [handleAt(x, y)!]
  restore = () => rect.mockRestore()
})
afterEach(() => restore())

function List({
  type,
  ids,
  onMove,
}: {
  type: string
  ids: Array<number>
  onMove: (start: number, finish: number) => void
}) {
  useSortableList(type, ids, onMove)
  return (
    <ul>
      {ids.map((id) => (
        <SortableItem
          key={id}
          type={type}
          id={id}
          canDrag
          handleLabel={`Drag ${id}`}
        >
          Row {id}
        </SortableItem>
      ))}
    </ul>
  )
}

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))

// jsdom has no DragEvent, so its events get what the library reads
const drag = (type: string, target: Element, y: number) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: 5,
    clientY: y,
  })
  Object.assign(event, {
    dataTransfer: {
      types: [],
      items: [],
      setData: () => undefined,
      getData: () => '',
      setDragImage: () => undefined,
    },
  })
  fireEvent(target, event)
}

const dragRow = async (from: number, to: number, y: number) => {
  const rows = screen.getAllByRole('listitem')
  drag('dragstart', rows[from], from * ROW + 5)
  await nextFrame()
  drag('dragenter', rows[to], y)
  drag('dragover', rows[to], y)
  await nextFrame()
  drag('drop', rows[to], y)
  drag('dragend', rows[from], y)
  await nextFrame()
}

describe('a sortable list', () => {
  it('moves a row after the one it is dropped at the bottom of', async () => {
    const onMove = vi.fn()
    render(<List type="a" ids={[1, 2, 3]} onMove={onMove} />)
    await dragRow(0, 2, 2 * ROW + 35)
    expect(onMove).toHaveBeenCalledExactlyOnceWith(0, 2)
  })

  it('moves a row before the one it is dropped at the top of', async () => {
    const onMove = vi.fn()
    render(<List type="a" ids={[1, 2, 3]} onMove={onMove} />)
    await dragRow(2, 0, 5)
    expect(onMove).toHaveBeenCalledExactlyOnceWith(2, 0)
  })

  // Such as a subcategory over those of another main category
  it('takes no row of another list', async () => {
    const onMove = vi.fn()
    render(
      <>
        <List type="a" ids={[1, 2]} onMove={onMove} />
        <List type="b" ids={[1, 2]} onMove={onMove} />
      </>,
    )
    await dragRow(0, 3, 3 * ROW + 35)
    expect(onMove).not.toHaveBeenCalled()
  })
})
