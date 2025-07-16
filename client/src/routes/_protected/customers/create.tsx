import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useMutation } from '@tanstack/react-query'
import type { CustomerCreateFormType } from '@/schemas/customer-form'
import { PERMISSIONS } from '@/lib/roles'
import { customerCreateFormSchema } from '@/schemas/customer-form'
import { Form } from '@/components/ui/form'
import { FormFooter } from '@/components/common/form-footer'
import { CustomerForm } from '@/components/customers/customer-form'
import { removeKeys } from '@/lib/utils'
import { createCustomer } from '@/api/customers'

export const Route = createFileRoute('/_protected/customers/create')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.ADD_CUSTOMER)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => {
    const tableState = JSON.parse(
      window.localStorage.getItem('tableState') ?? '{}',
    )
    return {
      crumbs: [
        {
          pathname: '/customers',
          label: 'Customers',
          ...(tableState?.pathname === '/customers' && tableState.search
            ? { search: tableState.search }
            : {}),
        },
        { pathname: '/customers/create', label: 'Create customer' },
      ],
    }
  },
  component: CustomerCreatePage,
})

const initialValues = {
  email: '',
  firstName: '',
  lastName: '',
  country: '',
  city: '',
  address: '',
  phone: '',
  gender: undefined,
  birthDate: undefined,
  isActive: true,
  password: '',
  confirmPassword: '',
}

function CustomerCreatePage() {
  const navigate = useNavigate()

  const form = useForm<CustomerCreateFormType>({
    resolver: zodResolver(customerCreateFormSchema),
    defaultValues: initialValues,
  })

  const customerIsActive = form.watch('isActive')

  const { mutate, isPending } = useMutation({
    mutationFn: createCustomer,
    onSuccess: (data) => {
      form.reset()
      toast.success('Customer added successfully')
      if (data.id !== undefined) {
        navigate({
          to: '/customers/$customerId',
          params: { customerId: String(data.id) },
        })
      } else {
        toast.error('Customer ID is missing in response.')
      }
    },
    onError: (err) => {
      toast.error(`Failed to add customer. ${err.message}`)
    },
  })

  const handleSubmit = form.handleSubmit((values: CustomerCreateFormType) => {
    const customerData = removeKeys(values, ['confirmPassword'])
    const formattedCustomerData = {
      ...customerData,
      birthDate: customerData.birthDate
        ? customerData.birthDate instanceof Date
          ? customerData.birthDate.toISOString().split('T')[0]
          : customerData.birthDate
        : undefined,
    }
    mutate(formattedCustomerData)
  })

  return (
    <div className="max-w-md mx-auto flex flex-col gap-4">
      <h3 className="text-2xl font-semibold мб-4">Create customer</h3>
      <Form {...form}>
        <form onSubmit={handleSubmit} className="space-y-6 mb-6">
          <CustomerForm customerIsActive={customerIsActive} />
          <FormFooter form={form} isLoading={isPending} />
        </form>
      </Form>
    </div>
  )
}
