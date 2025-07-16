import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from './ui/button'
import { Card, CardContent, CardTitle } from './ui/card'

type FallbackComponentProps = {
  error: { message: string; status: number }
  resetErrorBoundary: () => void
}

export const FallbackComponent = ({
  error,
  resetErrorBoundary,
}: FallbackComponentProps) => {
  return (
    <div className="max-w-md mx-auto flex justify-center mt-12">
      <Card className="bg-card-gradient min-w-[90%] sm:min-w-sm rounded-md">
        <CardContent>
          <div className="flex flex-col gap-6">
            <CardTitle className="text-xl text-center">
              Something went wrong
            </CardTitle>
            <code className="bg-muted relative rounded px-2 py-1 font-mono text-sm">
              {error.message}
            </code>
            {error.status === 401 ? (
              <Link
                to="/login"
                className="text-blue-600 flex gap-2 items-center justify-center"
              >
                <ArrowLeft size={16} /> Go to Login page
              </Link>
            ) : (
              <Button onClick={resetErrorBoundary}>Reload page</Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
