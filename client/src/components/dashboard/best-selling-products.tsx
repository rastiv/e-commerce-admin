import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card'

export function BestSellingProducts() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Best selling products</CardTitle>
        <CardDescription>list of best selling products</CardDescription>
      </CardHeader>
      <CardContent className="min-h-24"></CardContent>
    </Card>
  )
}
