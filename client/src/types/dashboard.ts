// All amounts in cents of the shop's currency, and only what the customers kept
export type SalesColumn = { start: string; sales: number; orderCount: number }

export type TopProduct = {
  id: number
  name: string
  imageUrl: string | null
  quantity: number
  sales: number
}

export type TopCustomer = {
  id: number
  firstName: string
  lastName: string
  orderCount: number
  sales: number
}

export type Sales = {
  columns: Array<SalesColumn>
  products: Array<TopProduct>
  customers: Array<TopCustomer>
}

export type DashboardTasks = {
  orders: {
    new: number
    processing: number
    packed: number
    refundDue: number
  }
  // null for a role that may not see the products
  lowStock: number | null
}
