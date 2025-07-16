import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/_protected/unauthorized')({
  loader: () => ({
    crumbs: [{ pathname: '/unauthorized', label: 'Unauthorized' }],
  }),
  component: UnauthorizedPage,
})

function UnauthorizedPage() {
  return (
    <div className="flex justify-center mt-12">
      <Card className="bg-card-gradient min-w-[90%] sm:min-w-sm rounded-md">
        <CardContent>
          <div className="space-y-4">
            <CardTitle className="text-xl text-center">Unauthorized</CardTitle>
            <CardDescription className="text-red-500  text-center">
              You don't have permission to access this page!
            </CardDescription>
            <Link
              to="/dashboard"
              className="text-blue-600 flex gap-2 items-center justify-center"
            >
              <ArrowLeft size={16} /> Go back to Dasboard
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
