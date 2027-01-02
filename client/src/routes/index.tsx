import { useState } from 'react'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import {
  ArrowDown,
  BookOpen,
  Briefcase,
  Calculator,
  CodeXml,
  KeyRound,
  Languages,
  LoaderCircleIcon,
  ServerCog,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { I18nextProvider, useTranslation } from 'react-i18next'
import dashboardDark from '@/assets/dashboard-dark.webp'
import dashboardLight from '@/assets/dashboard-light.webp'
import { useAuth } from '@/context/auth-context'
import { useTheme } from '@/context/theme-context'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useLabels } from '@/hooks/use-labels'
import { englishI18n } from '@/lib/i18n'
import { PERMISSIONS, ROLE_IDS, ROLE_PERMISSIONS } from '@/lib/roles'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Logo } from '@/components/common/logo'
import { ThemeSwitcher } from '@/components/common/theme-switcher'
import type { Role } from '@/lib/roles'

export const Route = createFileRoute('/')({
  // A signed-in visitor goes on to the dashboard. "Change role" in the
  // header ends the session and brings them back here.
  beforeLoad: ({ context }) => {
    if (context.auth.currentUser) {
      throw redirect({ to: '/dashboard' })
    }
  },
  // Only in English, whatever the language of the panel. The provider covers
  // the shared texts, such as the names of the roles and the error messages.
  component: () => (
    <I18nextProvider i18n={englishI18n}>
      <LandingPage />
    </I18nextProvider>
  ),
})

const ROLE_CARDS: Record<
  Role,
  { icon: React.ComponentType<{ className?: string }>; text: string }
> = {
  administrator: {
    icon: ShieldCheck,
    text: 'Full access, including the users, the settings and the languages of the catalog.',
  },
  manager: {
    icon: Briefcase,
    text: 'Runs the shop: products, orders, payments, customers and discounts. Can view the users and the settings.',
  },
  moderator: {
    icon: Wrench,
    text: 'Handles products, orders and returns, but not the money. Can view the customers.',
  },
  accountant: {
    icon: Calculator,
    text: 'Settles payments and refunds, and exports them with the VAT. Can view the orders and the customers.',
  },
}

const FEATURES = [
  { text: 'Real server sessions', icon: KeyRound },
  { text: 'Permissions checked on every request', icon: ServerCog },
  { text: 'Panel in English and Bulgarian', icon: Languages },
]

const LINKS = [
  // A page of its own, outside the router
  { text: 'API documentation', href: '/docs', icon: BookOpen },
  {
    text: 'Source code',
    href: 'https://github.com/rastiv/shopdesk',
    icon: CodeXml,
  },
]

const PERMISSION_TOTAL = Object.keys(PERMISSIONS).length

// The start page of the demo. There is no login form: each button signs
// the visitor in as the demo account of one role, and the server then
// checks every request against that role's permissions.
function LandingPage() {
  const { t } = useTranslation()
  const { roleLabel } = useLabels()
  const { signIn } = useAuth()
  const { resolvedTheme } = useTheme()
  const apiErrorMessage = useApiErrorMessage()
  const navigate = useNavigate()
  const [pendingRole, setPendingRole] = useState<Role | null>(null)

  const handleSignIn = async (role: Role) => {
    setPendingRole(role)
    try {
      await signIn(role)
    } catch (error) {
      toast(t('error.title'), { description: apiErrorMessage(error) })
      setPendingRole(null)
      return
    }
    // The button keeps its spinner until the dashboard, a separate chunk,
    // replaces this page
    await navigate({ to: '/dashboard' })
  }

  return (
    <div lang="en" className="bg-muted/50 flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 md:px-6">
        <Logo />
        <ThemeSwitcher />
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 pt-4 pb-8 md:px-6 md:pb-16">
        <section className="flex flex-col items-center gap-6 text-center">
          <p className="bg-background text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm">
            <span aria-hidden="true" className="bg-brand size-2 rounded-full" />
            Live demo · no sign-up needed
          </p>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-balance md:text-5xl">
            An admin panel for an online shop
          </h1>
          <p className="text-muted-foreground max-w-2xl text-lg text-balance">
            The back office of a shop for sports shoes and clothing: the
            catalog, orders, payments, customers and discounts, with a dashboard
            of the sales.
          </p>
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm">
            {FEATURES.map(({ text, icon: Icon }) => (
              <li key={text} className="flex items-center gap-2">
                <Icon aria-hidden="true" className="text-brand size-4" />
                {text}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-center gap-3">
            {/* The roles are below the picture, out of sight on a laptop. On a
                phone this is a line of its own, under the other two. */}
            <div className="max-sm:order-last max-sm:w-full">
              <a href="#choose-role" className={buttonVariants()}>
                <ArrowDown aria-hidden="true" />
                Try the demo
              </a>
            </div>
            {LINKS.map(({ text, href, icon: Icon }) => (
              <a
                key={href}
                href={href}
                className={buttonVariants({ variant: 'outline' })}
              >
                <Icon aria-hidden="true" />
                {text}
              </a>
            ))}
          </div>
        </section>

        {/* Only the picture of the current theme loads */}
        <img
          src={resolvedTheme === 'dark' ? dashboardDark : dashboardLight}
          alt="The dashboard of the panel: what there is to do, and a chart of the sales of the last 30 days"
          width={1920}
          height={1086}
          className="h-auto w-full rounded-xl border shadow-lg"
        />

        <section aria-labelledby="choose-role" className="flex flex-col gap-6">
          <div className="flex flex-col gap-2 text-center">
            <h2
              id="choose-role"
              className="scroll-mt-6 text-2xl font-semibold tracking-tight"
            >
              Choose a role
            </h2>
            <p className="text-muted-foreground mx-auto max-w-2xl text-balance">
              Each button signs you in as the demo account of that role. The
              server checks every request against the role's permissions, so
              each role sees and can do different things.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_IDS.map((role) => {
              const { icon: Icon, text } = ROLE_CARDS[role]
              const count = ROLE_PERMISSIONS[role].length
              return (
                <Card key={role} className="transition-shadow hover:shadow-md">
                  {/* The header takes the free space, so the permission bars
                      line up whatever the length of the description */}
                  <CardHeader className="flex-1 content-start gap-3">
                    <span className="bg-brand/10 text-brand grid size-10 place-items-center rounded-lg">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <CardTitle className="text-lg">{roleLabel(role)}</CardTitle>
                    <CardDescription>{text}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <p className="text-muted-foreground text-sm">
                      Permissions: {count} of {PERMISSION_TOTAL}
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
                      Sign in as {roleLabel(role).toLowerCase()}
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="text-muted-foreground mx-auto max-w-3xl px-4 pb-8 text-center text-sm text-balance">
        All visitors share the demo data, so you may see what others changed. It
        is put back every night. All names, brands and contact details are made
        up.
      </footer>
    </div>
  )
}
