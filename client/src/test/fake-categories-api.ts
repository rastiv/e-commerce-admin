import type { Category } from '@/types/category'

// A category as the API sends it, for tests
export const category = (
  id: number,
  name: string,
  extra: Partial<Category> = {},
): Category => ({
  id,
  name,
  parentId: null,
  position: 0,
  description: null,
  parent: null,
  childCount: 0,
  missingLanguages: [],
  createdAt: '2026-01-05T08:00:00.000Z',
  updatedAt: '2026-01-05T08:00:00.000Z',
  ...extra,
})

type Params = Record<string, string | number | undefined>

// The categories routes the tree and the form call, answered from a list
// as the API would: a level in its order or a search by name, a page at a
// time, and moves within a level. Its methods stand in for apiClient's.
export function createFakeCategoriesApi(initial: Array<Category>) {
  let list = initial.map((item) => ({ ...item }))
  const byPosition = (a: Category, b: Category) =>
    a.position - b.position || a.id - b.id

  const get = (url: string, config?: { params?: Params }) => {
    if (url !== '/categories') throw new Error(`Unexpected GET ${url}`)
    const params = config?.params ?? {}
    const q = String(params.q ?? '').toLowerCase()
    let rows = list
    if (params.parentId === 'none') {
      rows = rows.filter((item) => item.parentId === null)
    } else if (params.parentId !== undefined) {
      rows = rows.filter((item) => item.parentId === Number(params.parentId))
    }
    if (q) rows = rows.filter((item) => item.name.toLowerCase().includes(q))
    rows = [...rows].sort(
      params.sort === 'name'
        ? (a, b) => a.name.localeCompare(b.name)
        : byPosition,
    )
    const page = Number(params.page ?? 1)
    const limit = Number(params.limit ?? 10)
    return Promise.resolve({
      data: {
        data: rows.slice((page - 1) * limit, page * limit),
        total: rows.length,
      },
    })
  }

  const post = (url: string, body: { beforeId?: number; afterId?: number }) => {
    const match = /^\/categories\/(\d+)\/move$/.exec(url)
    if (!match) throw new Error(`Unexpected POST ${url}`)
    const moving = list.find((item) => item.id === Number(match[1]))!
    const level = list
      .filter((item) => item.parentId === moving.parentId && item !== moving)
      .sort(byPosition)
    const targetId = body.beforeId ?? body.afterId
    const index =
      level.findIndex((item) => item.id === targetId) +
      (body.beforeId === undefined ? 1 : 0)
    const ordered = [...level.slice(0, index), moving, ...level.slice(index)]
    list = list.map((item) => {
      const position = ordered.indexOf(item)
      return position === -1 ? item : { ...item, position }
    })
    return Promise.resolve({ data: null })
  }

  const remove = (url: string) => {
    const id = Number(url.split('/').at(-1))
    list = list.filter((item) => item.id !== id)
    return Promise.resolve({ data: null })
  }

  return { get, post, delete: remove }
}
