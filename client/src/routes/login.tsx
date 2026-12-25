import { zodResolver } from '@hookform/resolvers/zod'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'
import { LoaderCircleIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { login } from '@/api/auth'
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
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const { login: authLogin, checkCredential } = useAuth()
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
      const auth = await login(values.email, values.password)
      if (auth) {
        if (!auth.user.isActive) {
          toast.error(t('login.inactive'))
        } else {
          authLogin(auth)
          navigate({ to: '/dashboard' })
        }
      } else {
        toast.error(t('login.failed'))
        form.reset()
      }
      setIsLoading(false)
    } catch (err: any) {
      toast(t('common:error.title'), {
        description: err.message,
      })
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (checkCredential()) navigate({ to: '/dashboard' })
  }, [])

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
