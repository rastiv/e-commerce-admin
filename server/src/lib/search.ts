// The text a search column holds: the value in lower case. SQLite's lower(),
// LIKE and NOCASE fold only ASCII letters, so the app folds the case itself,
// before a write and for the search text. toLowerCase() follows Unicode.
//
// This file has no imports, so the seed script, which runs in Node, can
// import it.
export const toSearch = (text: string) => text.toLowerCase()

// Of a user, a customer or an order: the first and the last name together, so
// "Ada Love" finds Ada Lovelace, and the email
export const personSearch = ({
  firstName,
  lastName,
  email,
}: {
  firstName: string
  lastName: string
  email: string
}) => toSearch(`${firstName} ${lastName} ${email}`)
