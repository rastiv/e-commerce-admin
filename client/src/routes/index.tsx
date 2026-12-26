import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import {
  ArrowRight,
  Briefcase,
  Eye,
  LoaderCircleIcon,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useLabels } from '@/hooks/use-labels'
import { ROLE_IDS, ROLE_PERMISSIONS } from '@/lib/roles'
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
    <div className="bg-muted min-h-svh">
      <header className="flex items-center justify-between px-4 py-3 md:px-8">
        <Logo />
        <LanguageSwitcher />
      </header>

      <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 md:py-14">
        <section className="flex flex-col gap-4 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">
            {t('landing.title')}
          </h1>
          <p className="text-muted-foreground mx-auto max-w-2xl text-lg text-balance">
            {t('landing.intro')}
          </p>
          <p className="text-muted-foreground mx-auto max-w-2xl text-balance">
            {t('landing.rbac')}
          </p>
        </section>

        {currentUser && (
          <Card className="flex-row items-center justify-between gap-4 px-6 py-4">
            <p>
              {t('landing.signedInAs', { role: roleInText(currentUser.role) })}
            </p>
            <Button asChild variant="outline">
              <Link to="/dashboard">
                {t('landing.continue')} <ArrowRight />
              </Link>
            </Button>
          </Card>
        )}

        <section aria-labelledby="choose-role" className="flex flex-col gap-4">
          <h2 id="choose-role" className="text-xl font-semibold">
            {t('landing.chooseRole')}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {ROLE_IDS.map((role) => {
              const Icon = ROLE_ICONS[role]
              return (
                <Card key={role} className="justify-between">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Icon className="text-muted-foreground size-5" />
                      {roleLabel(role)}
                    </CardTitle>
                    <CardDescription>
                      {t(`landing.roles.${role}`)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-muted-foreground text-sm">
                    {t('landing.permissionCount', {
                      count: ROLE_PERMISSIONS[role].length,
                    })}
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

        <p className="text-muted-foreground text-center text-sm text-balance">
          {t('landing.shared')}
        </p>
      </main>
    </div>
  )
}
