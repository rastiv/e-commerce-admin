// The text a search column holds: the value in lower case. SQLite's lower(),
// LIKE and NOCASE fold only ASCII letters, so the app folds the case itself,
// before a write and for the search text. toLowerCase() follows Unicode.
//
// This file has no imports, so the seed script, which runs in Node, can
// import it.
export const toSearch = (text: string) => text.toLowerCase()
