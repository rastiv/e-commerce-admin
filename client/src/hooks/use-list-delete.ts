import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useApiErrorMessage } from './use-api-error-message'

type ListDeleteOptions = {
  deleteItem: (id: number) => Promise<void>
  // The list's address and what it shows now
  to: string
  search: { _page?: number }
  rowCount: number | undefined
  // The first part of the keys of the queries that a deletion changes
  refresh: Array<string>
  deletedText: string
  toFailedText: (message: string) => string
  // Returns true for an error it has shown in its own way
  onRefused?: (error: Error) => boolean
}

// Deletes an item of a list in pages, once the user has confirmed it
export function useListDelete({
  deleteItem,
  to,
  search,
  rowCount,
  refresh,
  deletedText,
  toFailedText,
  onRefused,
}: ListDeleteOptions) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const apiErrorMessage = useApiErrorMessage()

  const { mutate } = useMutation({
    mutationFn: deleteItem,
    onSuccess: () => {
      toast.success(deletedText)
      // The last item of a page leaves it empty
      const page = search._page ?? 1
      if (page > 1 && rowCount === 1) {
        navigate({ to, search: { ...search, _page: page - 1 } as never })
      }
    },
    onError: (error) => {
      if (onRefused?.(error)) return
      toast.error(toFailedText(apiErrorMessage(error)))
    },
    // Also after an error, such as an item that someone else deleted
    onSettled: () =>
      Promise.all(
        refresh.map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  })

  return mutate
}
