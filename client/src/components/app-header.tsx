import {
  ChevronsUpDown,
  CircleUserRound,
  LoaderCircleIcon,
  Repeat,
  User,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useChangeRole } from '@/hooks/use-change-role'
import { Logo } from './common/logo'
import { LanguageSwitcher } from './common/language-switcher'
import { ThemeSwitcher } from './common/theme-switcher'
import { SidebarTrigger } from './ui/sidebar'
import { Button } from './ui/button'
import { Avatar } from './common/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { Separator } from './ui/separator'
import { Breadcrumbs } from './breadcrumbs'

export function AppHeader() {
  const { t } = useTranslation()
  const { currentUser } = useAuth()
  const { changeRole, isLoading } = useChangeRole()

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
        <ThemeSwitcher />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="flex gap-2 items-center pl-1 pr-1 font-normal"
              />
            }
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
            <DropdownMenuLinkItem render={<Link to="/profile" />}>
              <CircleUserRound />
              {t('userMenu.profile')}
            </DropdownMenuLinkItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={changeRole} disabled={isLoading}>
              <Repeat />
              {t('userMenu.changeRole')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
