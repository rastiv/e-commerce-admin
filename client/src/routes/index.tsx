import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import {
  ArrowRight,
  Briefcase,
  Eye,
  KeyRound,
  Languages,
  LoaderCircleIcon,
  ServerCog,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useLabels } from '@/hooks/use-labels'
import { PERMISSIONS, ROLE_IDS, ROLE_PERMISSIONS } from '@/lib/roles'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Logo } from '@/components/common/logo'
import { LanguageSwitcher } from '@/components/common/language-switcher'
import { ThemeSwitcher } from '@/components/common/theme-switcher'
import type { Role } from '@/lib/roles'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

const ROLE_ICONS: Record<Role, React.ComponentType<{ className?: string }>> = {
  administrator: ShieldCheck,
  manager: Briefcase,
  employee: Wrench,
  guest: Eye,
}

const FEATURES = [
  { key: 'session', icon: KeyRound },
  { key: 'permissions', icon: ServerCog },
  { key: 'languages', icon: Languages },
] as const

const PERMISSION_TOTAL = Object.keys(PERMISSIONS).length

// The start page of the demo. There is no login form: each button signs
// the visitor in as the demo account of one role, and the server then
// checks every request against that role's permissions.
function LandingPage() {
  const { t, i18n } = useTranslation(['auth', 'common'])
  const { roleLabel } = useLabels()
  // A role in the middle of a sentence, such as "Sign in as manager"
  const roleInText = (role: string) =>
    roleLabel(role).toLocaleLowerCase(i18n.resolvedLanguage)
  const { currentUser, signIn } = useAuth()
  const apiErrorMessage = useApiErrorMessage()
  const navigate = useNavigate()
  const [pendingRole, setPendingRole] = useState<Role | null>(null)

  const handleSignIn = async (role: Role) => {
    setPendingRole(role)
    try {
      await signIn(role)
      navigate({ to: '/dashboard' })
    } catch (error) {
      toast(t('common:error.title'), { description: apiErrorMessage(error) })
    } finally {
      setPendingRole(null)
    }
  }

  return (
    <div className="bg-muted/50 flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 md:px-6">
        <Logo />
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-8 md:px-6 md:py-16">
        <section className="flex flex-col items-center gap-6 text-center">
          <p className="bg-background text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm">
            <span aria-hidden="true" className="bg-brand size-2 rounded-full" />
            {t('landing.badge')}
          </p>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance md:text-5xl">
            {t('landing.title')}
          </h1>
          <p className="text-muted-foreground max-w-2xl text-lg text-balance">
            {t('landing.intro')}
          </p>
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm">
            {FEATURES.map(({ key, icon: Icon }) => (
              <li key={key} className="flex items-center gap-2">
                <Icon aria-hidden="true" className="text-brand size-4" />
                {t(`landing.features.${key}`)}
              </li>
            ))}
          </ul>
        </section>

        {/* Hidden while a role button signs in, which then opens the dashboard */}
        {currentUser && !pendingRole && (
          <Card className="mx-auto w-full max-w-2xl flex-row flex-wrap items-center justify-between gap-4 px-6 py-4">
            <p>
              {t('landing.signedInAs', { role: roleInText(currentUser.role) })}
            </p>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to="/dashboard" />}
            >
              {t('landing.continue')} <ArrowRight />
            </Button>
          </Card>
        )}

        <section aria-labelledby="choose-role" className="flex flex-col gap-6">
          <div className="flex flex-col gap-2 text-center">
            <h2
              id="choose-role"
              className="text-2xl font-semibold tracking-tight"
            >
              {t('landing.chooseRole')}
            </h2>
            <p className="text-muted-foreground mx-auto max-w-2xl text-balance">
              {t('landing.rbac')}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_IDS.map((role) => {
              const Icon = ROLE_ICONS[role]
              const count = ROLE_PERMISSIONS[role].length
              return (
                <Card key={role} className="transition-shadow hover:shadow-md">
                  {/* The header takes the free space, so the permission bars
                      line up whatever the length of the description */}
                  <CardHeader className="flex-1 gap-3">
                    <span className="bg-brand/10 text-brand grid size-10 place-items-center rounded-lg">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <CardTitle className="text-lg">{roleLabel(role)}</CardTitle>
                    <CardDescription>
                      {t(`landing.roles.${role}`)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <p className="text-muted-foreground text-sm">
                      {t('landing.permissionShare', {
                        granted: count,
                        total: PERMISSION_TOTAL,
                      })}
                    </p>
                    <div
                      aria-hidden="true"
                      className="bg-muted h-1.5 overflow-hidden rounded-full"
                    >
                      <div
                        className="bg-brand h-full rounded-full"
                        style={{
                          width: `${(count / PERMISSION_TOTAL) * 100}%`,
                        }}
                      />
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button
                      className="w-full"
                      disabled={pendingRole !== null}
                      onClick={() => handleSignIn(role)}
                    >
                      {pendingRole === role && (
                        <LoaderCircleIcon className="animate-spin" />
                      )}
                      {t('landing.signIn', { role: roleInText(role) })}
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="text-muted-foreground mx-auto max-w-3xl px-4 pb-8 text-center text-sm text-balance">
        {t('landing.shared')}
      </footer>
    </div>
  )
}
