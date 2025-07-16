import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card'

export function SalesChard() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Sales chart</CardTitle>
        <CardDescription>Sales data will be displayed here.</CardDescription>
      </CardHeader>
      <CardContent className="min-h-24"></CardContent>
    </Card>
  )
}
