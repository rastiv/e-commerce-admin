// Drizzle wraps the D1 error, so the SQLite message is in the cause chain,
// such as "UNIQUE constraint failed: users.email"
export const isUniqueViolation = (error: unknown, column: string) => {
  for (let current = error; current instanceof Error; current = current.cause) {
    if (current.message.includes(`UNIQUE constraint failed: ${column}`)) {
      return true
    }
  }
  return false
}
