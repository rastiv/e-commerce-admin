import { zodResolver } from '@hookform/resolvers/zod'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'
import { LoaderCircleIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { ApiError } from '@/lib/api-client'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { loginFormSchema } from '@/schemas/login-form'
import { LogoIcon, LogoText } from '@/components/common/logo'
import { CMInput } from '@/components/common/cm-input'
import { LanguageSwitcher } from '@/components/common/language-switcher'
import type { LoginFormType } from '@/schemas/login-form'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

function LoginPage() {
  const { t } = useTranslation(['auth', 'common'])
  const apiErrorMessage = useApiErrorMessage()
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const { login, currentUser } = useAuth()
  const navigate = useNavigate()

  const form = useForm<LoginFormType>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const handleSubmit = async (values: LoginFormType) => {
    setIsLoading(true)
    try {
      // Sets currentUser, and the effect below opens the dashboard
      await login(values.email, values.password)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'account_inactive') {
        toast.error(t('login.inactive'))
      } else if (
        error instanceof ApiError &&
        error.code === 'invalid_credentials'
      ) {
        toast.error(t('login.failed'))
        form.resetField('password')
      } else {
        toast(t('common:error.title'), {
          description: apiErrorMessage(error),
        })
      }
    }
    setIsLoading(false)
  }

  // Navigates once the router has the signed-in user in its context, also
  // when a signed-in user opens this page
  useEffect(() => {
    if (currentUser) navigate({ to: '/dashboard' })
  }, [currentUser])

  return (
    <div className="bg-muted relative flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
      <LanguageSwitcher className="absolute top-4 right-4" />
      <div className="w-full max-w-sm md:max-w-3xl">
        <div className="flex flex-col gap-6">
          <Card className="overflow-hidden p-0">
            <CardContent className="grid p-0 md:grid-cols-2">
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(handleSubmit)}
                  className="p-6 md:p-8"
                >
                  <div className="flex flex-col gap-6">
                    <div className="mx-auto md:hidden">
                      <LogoIcon size={64} className="opacity-75" />
                    </div>
                    <div className="flex flex-col items-center text-center">
                      <h1 className="text-2xl font-bold">
                        <LogoText className="font-semibold text-3xl" />
                      </h1>
                      <p className="text-muted-foreground text-balance">
                        {t('login.title')}
                      </p>
                    </div>
                    <div className="space-y-6">
                      <CMInput label={t('login.email')} inputName="email" />
                      <CMInput
                        label={t('login.password')}
                        inputName="password"
                        type="password"
                      />
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={isLoading}
                      >
                        {isLoading && (
                          <LoaderCircleIcon className="animate-spin" />
                        )}
                        {t('login.submit')}
                      </Button>
                    </div>
                  </div>
                </form>
              </Form>
              <div className="bg-muted relative hidden md:flex items-center justify-center">
                <LogoIcon size={84} className="opacity-75" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
