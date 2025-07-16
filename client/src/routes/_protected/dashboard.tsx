import { createFileRoute, redirect } from '@tanstack/react-router'
import { PERMISSIONS } from '@/lib/roles'
import { DashboardMessage } from '@/components/dashboard/welcome-message'
import { SalesChard } from '@/components/dashboard/sales-chart'
import { BestCustomers } from '@/components/dashboard/best-customers'
import { BestSellingProducts } from '@/components/dashboard/best-selling-products'

export const Route = createFileRoute('/_protected/dashboard')({
  beforeLoad: ({ context: { auth } }) => {
    if (!auth.hasPermission(PERMISSIONS.VIEW_DASHBOARD)) {
      throw redirect({ to: '/unauthorized' })
    }
  },
  component: DashboardPage,
})

function DashboardPage() {
  return (
    <div className="flex flex-col gap-12">
      <DashboardMessage />
      <div className="flex flex-col gap-4 md:gap-6">
        <SalesChard />
        <div className="flex flex-col md:flex-row gap-4 md:gap-6">
          <BestSellingProducts />
          <BestCustomers />
        </div>
      </div>
    </div>
  )
}
