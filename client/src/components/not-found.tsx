import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '@/context/auth-context'
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from '@/components/ui/card'

export function NotFound() {
  const { currentUser, accessToken } = useAuth()

  return (
    <div className="flex justify-center mt-12">
      <Card className="bg-card-gradient min-w-[90%] sm:min-w-sm rounded-md">
        <CardContent>
          <div className="space-y-4">
            <CardTitle className="text-xl text-center">404</CardTitle>
            <CardDescription className="text-red-500 text-center">
              Page not found
            </CardDescription>
            <Link
              to={currentUser && accessToken ? '/dashboard' : '/login'}
              className="text-blue-600 flex gap-2 items-center justify-center"
            >
              <ArrowLeft size={16} /> Go back to{' '}
              {currentUser && accessToken ? 'Dasboard' : 'Login'}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
