import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { periodRange } from '@/lib/sales-period'
import { toISODate } from '@/lib/utils'
import type { DashboardTasks, Sales } from '@/types/dashboard'
import type { SalesPeriod } from '@/lib/sales-period'

// The names come in the language asked for. The day is in the key, as every
// period ends with today.
export const salesQueryOptions = (period: SalesPeriod, lang: string) =>
  queryOptions({
    queryKey: [
      'dashboard',
      'sales',
      { period, lang, today: toISODate(new Date()) },
    ],
    queryFn: async () => {
      const range = periodRange(period)
      const { data } = await apiClient.get<Sales>('/dashboard/sales', {
        params: {
          bounds: range.bounds.map((bound) => bound.toISOString()).join(','),
          lang,
        },
      })
      // With the period it is for, as it stays on screen while the next loads
      return { ...data, range }
    },
    placeholderData: keepPreviousData,
    // Anew on each visit, as an order may have changed in the meantime
    staleTime: 0,
  })

export const tasksQueryOptions = () =>
  queryOptions({
    queryKey: ['dashboard', 'tasks'],
    queryFn: async () => {
      const { data } = await apiClient.get<DashboardTasks>('/dashboard/tasks')
      return data
    },
    staleTime: 0,
  })
