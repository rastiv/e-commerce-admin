const messagesOf = (error: unknown) => {
  const messages: Array<string> = []
  for (let current = error; current instanceof Error; current = current.cause) {
    messages.push(current.message)
  }
  return messages.join('\n')
}

// Drizzle wraps the D1 error, so the SQLite message is in the cause chain,
// such as "UNIQUE constraint failed: users.email"
export const isUniqueViolation = (error: unknown, column: string) =>
  messagesOf(error).includes(`UNIQUE constraint failed: ${column}`)

// The name of a check, such as 'product_variants_stock_check'
export const isCheckViolation = (error: unknown, check: string) =>
  messagesOf(error).includes(`CHECK constraint failed: ${check}`)

export const isNotNullViolation = (error: unknown, column: string) =>
  messagesOf(error).includes(`NOT NULL constraint failed: ${column}`)
