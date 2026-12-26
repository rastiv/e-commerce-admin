import {
  ChevronsUpDown,
  CircleUserRound,
  KeyRound,
  LoaderCircleIcon,
  LogOut,
  Moon,
  Sun,
  User,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme-context'
import { useAuth } from '@/context/auth-context'
import { Logo } from './common/logo'
import { LanguageSwitcher } from './common/language-switcher'
import { SidebarTrigger } from './ui/sidebar'
import { Button } from './ui/button'
import { Avatar } from './common/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { Separator } from './ui/separator'
import { Breadcrumbs } from './breadcrumbs'
import { useChangePasswordDialog } from './users/use-change-password-dialog'

export function AppHeader() {
  const { t } = useTranslation()
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const { currentUser, logout } = useAuth()
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()
  const { dialog: changePasswordDialog, openDialog } = useChangePasswordDialog()

  const handleLogout = async () => {
    setIsLoading(true)
    await logout()
    setIsLoading(false)
    navigate({ to: '/login' })
  }

  return (
    <header className="bg-background sticky z-10 top-0 h-15 flex shrink-0 justify-between items-center border-b px-3">
      <div className="flex items-center h-4 gap-2">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="hidden ml-1 md:block" />
        <Breadcrumbs className="hidden ml-1 md:block" />
      </div>

      <div className="md:hidden">
        <Logo />
      </div>

      <div className="flex items-center gap-1">
        <LanguageSwitcher />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex gap-2 items-center pl-1 pr-1 font-normal"
            >
              <Avatar
                name={currentUser?.avatar ?? ''}
                fallback={`${currentUser?.firstName.charAt(0) ?? 'U'}${currentUser?.lastName.charAt(0) ?? 'N'}`}
                size="sm"
              />
              <div className="hidden items-center gap-1 lg:flex">
                <div className="flex flex-col items-start mt-0.5">
                  <span className="leading-3.5">{`${currentUser?.firstName} ${currentUser?.lastName}`}</span>
                  <span className="text-xs text-neutral-400">
                    {currentUser?.email ?? ''}
                  </span>
                </div>
                {isLoading ? (
                  <LoaderCircleIcon className="animate-spin" />
                ) : (
                  <ChevronsUpDown className="ml-auto size-4 hidden md:block" />
                )}
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-52 rounded-lg" sideOffset={4}>
            <DropdownMenuItem className="flex lg:hidden">
              <User />
              <div className="flex flex-col items-start mt-0.5">
                <span className="leading-3.5">{`${currentUser?.firstName} ${currentUser?.lastName}`}</span>
                <span className="text-xs text-neutral-400">
                  {currentUser?.email ?? ''}
                </span>
              </div>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="block lg:hidden" />
            <DropdownMenuItem
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun /> : <Moon />}
              {theme === 'dark'
                ? t('userMenu.lightMode')
                : t('userMenu.darkMode')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />

            <DropdownMenuItem>
              <Link to="/profile" className="flex items-center gap-2">
                <CircleUserRound />
                {t('userMenu.profile')}
              </Link>
            </DropdownMenuItem>
            {/* A demo account keeps its password */}
            {!currentUser?.isDefault && (
              <DropdownMenuItem
                onClick={() =>
                  openDialog({
                    userId: currentUser?.id ?? 0,
                    email: currentUser?.email ?? '',
                  })
                }
              >
                <KeyRound />
                {t('userMenu.changePassword')}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} disabled={isLoading}>
              <LogOut />
              {t('userMenu.logOut')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {changePasswordDialog}
    </header>
  )
}
