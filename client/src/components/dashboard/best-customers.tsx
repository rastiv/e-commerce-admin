import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card'

export function BestCustomers() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Best customers</CardTitle>
        <CardDescription>list of best customers</CardDescription>
      </CardHeader>
      <CardContent className="min-h-24"></CardContent>
    </Card>
  )
}
