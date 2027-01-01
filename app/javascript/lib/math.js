// "$" must hug its content and not be followed by a digit, so "$5 and $10" stays text.
// Inline math cannot contain a backtick, so a stray "$" never pairs with one inside a code span.
export const INLINE_MATH = /^\$(?![\s$])((?:\\[\s\S]|[^\\$`])+?)(?<!\s)\$(?!\d)/
export const DISPLAY_MATH = /^\$\$((?:(?!\$\$|\n[ \t]*\n)[\s\S])+)\$\$/
