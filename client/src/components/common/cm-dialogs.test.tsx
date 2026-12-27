import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '@/lib/i18n'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import {
  Sidebar,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

// The answer of each confirm() call, in order
let answers: Array<boolean> = []

const ConfirmScreen = () => {
  const { dialog, confirm } = useConfirmDialog()
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          answers.push(
            await confirm({
              title: 'Delete brand?',
              description: 'Northpeak will be deleted.',
              confirmText: 'Delete',
              variant: 'destructive',
            }),
          )
        }}
      >
        Ask
      </button>
      {dialog}
    </>
  )
}

const ask = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
  return screen.findByRole('dialog', { name: 'Delete brand?' })
}

describe('useConfirmDialog', () => {
  beforeEach(() => {
    answers = []
  })

  it('shows the question and answers yes', async () => {
    render(<ConfirmScreen />)
    const dialog = await ask()
    expect(dialog.textContent).toContain('Northpeak will be deleted.')

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => {
      expect(answers).toEqual([true])
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  it('answers no on Cancel', async () => {
    render(<ConfirmScreen />)
    await ask()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => {
      expect(answers).toEqual([false])
    })
  })

  it('answers no on Escape', async () => {
    render(<ConfirmScreen />)
    const dialog = await ask()

    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => {
      expect(answers).toEqual([false])
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })
})

describe('Sidebar on phones', () => {
  const desktopWidth = window.innerWidth

  beforeEach(() => {
    // useIsMobile reads the width once it mounts
    window.innerWidth = 375
  })

  afterEach(() => {
    window.innerWidth = desktopWidth
  })

  // The sidebar hides the sheet's close button with CSS, which jsdom does
  // not apply, so the test closes it as a phone user would
  it('opens as a sheet and closes with Escape', async () => {
    render(
      <SidebarProvider>
        <Sidebar>
          <a href="/customers">Customers</a>
        </Sidebar>
        <SidebarTrigger />
      </SidebarProvider>,
    )
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }))
    const sheet = await screen.findByRole('dialog', { name: 'Sidebar' })
    expect(sheet.textContent).toContain('Customers')

    fireEvent.keyDown(sheet, { key: 'Escape' })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })
})
