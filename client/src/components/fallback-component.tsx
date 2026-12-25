import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from './ui/button'
import { Card, CardContent, CardTitle } from './ui/card'
import type { FallbackProps } from 'react-error-boundary'

// Anything can be thrown, so read the message and the status defensively
function getErrorDetails(error: unknown) {
  if (typeof error === 'object' && error !== null) {
    const { message, status } = error as { message?: unknown; status?: unknown }
    return {
      message: typeof message === 'string' ? message : 'Unknown error',
      status: typeof status === 'number' ? status : undefined,
    }
  }
  return { message: String(error), status: undefined }
}

export const FallbackComponent = ({
  error: thrown,
  resetErrorBoundary,
}: FallbackProps) => {
  const error = getErrorDetails(thrown)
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
