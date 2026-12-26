import { createContext, use, useEffect, useState } from 'react'

export type ResolvedTheme = 'light' | 'dark'

type ThemeContextType = {
  // 'light', 'dark' or 'system'
  theme: string
  // The theme on screen: 'system' resolved to the system's choice
  resolvedTheme: ResolvedTheme
  setTheme: (theme: string) => void
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'system',
  resolvedTheme: 'light',
  setTheme: () => {},
})

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: string
  storageKey?: string
}

const resolveTheme = (theme: string): ResolvedTheme => {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  }
  return theme === 'dark' ? 'dark' : 'light'
}

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'theme',
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<string>(
    localStorage.getItem(storageKey) ?? defaultTheme,
  )
  const resolvedTheme = resolveTheme(theme)

  useEffect(() => {
    const root = window.document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(resolvedTheme)
    localStorage.setItem(storageKey, resolvedTheme)
  }, [resolvedTheme, storageKey])

  return (
    <ThemeContext value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext>
  )
}

export const useTheme = () => {
  const context = use(ThemeContext)

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }

  return context
}
