import type { DiscountRefusal } from 'shopdesk-shared/discounts'

// Why an order cannot be made or changed. The functions in this folder return
// it, and routes/orders.ts turns it into a response, so they know nothing
// about HTTP.
export type OrderRefusal =
  | { error: 'not_found' }
  | { error: 'invalid_request'; fields: Array<string> }
  | { error: 'discount_refused'; reason: DiscountRefusal }
  // With the items that are short, where they are known
  | { error: 'out_of_stock'; fields?: Array<string> }
  | {
      error:
        | 'order_changed'
        | 'order_locked'
        | 'order_not_cancelled'
        | 'has_payments'
        | 'status_not_allowed'
        | 'return_expired'
        | 'nothing_due'
    }
