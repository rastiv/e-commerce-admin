import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'

export const Route = createFileRoute('/_protected/products/')({
  beforeLoad: ({ context }) => {
    if (!context.auth.hasPermission(PERMISSIONS.VIEW_PRODUCTS)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  loader: () => {
    return { crumbs: [{ pathname: '/products', label: 'Products' }] }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-semibold">Products</h3>
      </div>
      <div className="font-semibold text-teal-600">UNDER CONSTRUCTION</div>
      <div className="text-sm text-muted-foreground">
        This page is currently under development.
      </div>
    </div>
  )
}
