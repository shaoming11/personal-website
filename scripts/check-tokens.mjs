// Fails when a page or component uses a raw size, colour or curve instead of a design token.
// Tokens live in app/globals.css; DESIGN.md says which to use. Run: npm run check:tokens
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

// The write-ups keep their own look on purpose, each with its own variables. components/ui is unused shadcn code.
const skip = ["app/mocap", "app/swing", "components/mocap", "components/ui"]
const side = "(?:[trblxyse])?"

const rules = [
  ["colour", /#[0-9a-fA-F]{3,8}\b(?!;)|\b(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]/g],
  ["palette colour", /\b(?:bg|text|border|ring|fill|stroke|from|via|to|shadow|decoration)-(?:white|black|(?:gray|zinc|neutral|slate|stone|red|orange|amber|yellow|green|blue|purple|pink)-\d+)\b/g],
  ["one-off value", /-\[[^\]]*\d(?:px|rem|em|vw|vh|ms|s|deg|%)?[^\]]*\]/g],
  ["spacing step", new RegExp(`(?<![\\w-])-?(?:m${side}|p${side}|gap(?:-[xy])?|space-[xy]|size|w|h|min-[wh]|max-[wh]|top|right|bottom|left|inset(?:-[xy])?)-(?!0\\b)\\d+(?:\\.5)?(?![\\d/])`, "g")],
  ["text size", /(?<![\w-])text-(?:xs|sm|base|lg|\d?xl)\b|(?<![\w-])(?:leading|tracking)-[\w.]+/g],
  ["width", /(?<![\w-])max-w-(?:\d?xs|sm|md|lg|\d?xl|prose)\b/g],
  ["corner", /(?<![\w-])rounded(?:-(?:xs|sm|md|lg|\d?xl))?(?![\w-])/g],
  ["timing", /(?<![\w-])(?:duration|delay)-\d+|(?<![\w-])ease-(?:in|out|in-out)\b/g],
  ["layer", /(?<![\w-])z-\d+/g],
  ["inline style", /\b(?:fontSize|lineHeight|fontFamily|letterSpacing|padding\w*|margin\w*|gap|borderRadius|gridTemplateColumns)\s*:/g],
]

const files = ["app", "components"].flatMap((dir) =>
  readdirSync(dir, { recursive: true })
    .map((f) => join(dir, f))
    .filter((f) => f.endsWith(".tsx") && !skip.some((s) => f.startsWith(s))),
)

let bad = 0
const report = (file, line, kind, text) => {
  bad++
  console.log(`${file}:${line}  ${kind}: ${text}`)
}
for (const file of files) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((text, i) => {
      if (/^\s*(?:\/\/|\*|\{\/\*)/.test(text)) return
      for (const [kind, re] of rules) for (const m of text.matchAll(re)) report(file, i + 1, kind, m[0].trim())
    })
}
// In the stylesheet, colours belong only in the token blocks above @layer base.
const css = readFileSync("app/globals.css", "utf8")
const start = css.indexOf("@layer base")
css.slice(start).split("\n").forEach((text, i) => {
  for (const m of text.matchAll(rules[0][1])) report("app/globals.css", css.slice(0, start).split("\n").length + i, "colour", m[0])
})

console.log(bad ? `\n${bad} raw value${bad === 1 ? "" : "s"} in ${files.length} files` : `No raw values in ${files.length} files`)
process.exit(bad ? 1 : 0)
