# Design system

The site is one quiet column of text with dithered pictures. Every size, space, colour and curve is
a token in [`app/globals.css`](app/globals.css). Pages and components use tokens only:

```bash
npm run check:tokens
```

It fails on any raw value. If nothing fits, add a token and a line here instead of a one-off.

## Layout

- **One column, one width, every page.** `PageShell` sets it: `max-w-column` (600px), `px-gutter` at
  the sides, `py-page` above and below. Moving between pages never changes the width.
- To widen the site, change `--container-column`. The mountain's quiet band follows it.
- **One header, every page.** `PageShell` draws it: the name (links home) on the left, the pages on the
  right, the current page underlined. Pages add content only.
- **Tiles go in a `.tile-grid`.** Two columns, dropping to one when a tile would be under
  `--container-tile` (240px). No breakpoints needed.
- Only things pinned to a corner of the window leave the column. They use `dock` spacing and need
  `lg` (1024px) or wider, so they never cover text.

## Space

Space shows what belongs together. Go up one step each time you move out a level.

| Token | Size | Between |
|---|---|---|
| `stack-2xs` | 2px | a title and its blurb |
| `stack-xs` | 8px | parts of one control, wrapped links |
| `stack-sm` | 12px | a picture and its caption |
| `stack-md` | 20px | paragraphs, links in a row |
| `stack-lg` | 24–28px | one block and the next, grid columns |
| `stack-xl` | 36–48px | grid rows, sections |
| `gutter` | 20–40px | window edge and column |
| `page` | 48–88px | window top or bottom and content |

Space goes above a block (`mt-stack-lg`) or in a `gap`, not below it. Anything tappable that stands
alone is at least `tap` (44px) high.

## Text

Hanken Grotesk throughout. Each token carries its own line height.

| Token | Size | For |
|---|---|---|
| `text-title` | 28px, semibold | the page's name, once |
| `text-body` | 15px | reading text, navigation |
| `text-label` | 14px | tiles, lists, filters, rows of links |
| `text-caption` | 13px | pop-up notes |
| `text-micro` | 12px | the clock and credits. Nothing goes smaller |
| `text-hand` | 34px, Reenie Beanie | the note on the mountain only |

Rank text by colour before size: `text-foreground` for names, links and the words that matter,
`text-muted-foreground` for the rest. Bold is for the name of a thing.

## Colour

| Token | For |
|---|---|
| `background` | the page, and the ground of every picture |
| `foreground` | important text, ink in pictures |
| `muted-foreground` | everything else you read |
| `border` | hairlines between rows |
| `sun` | the one accent: light falling on something. Never text |
| `highlight` | selected text |

Set dark and light together. No gradients.

## Pictures

Drawn pictures match the mountain: 2px dots (`--dither-cell`) in an 8×8 Bayer pattern, ink
on the page's own background, `sun` on lit faces, thin lines at edges.

- **Projects on the home page:** `<ProjectSlideshow>`, the real footage in its own colours. No dither, tint
  or dark version. Captions along the bottom of a clip need room under them for the page markers
  (`scripts/slide-clips.py` makes that room).
- **Project in a grid:** `<ProjectTile>`, picture above the text.
  It shows the 3D model in `lib/dither/models/<project id>.ts`. It moves by itself and cannot be
  dragged. Whatever is behind it shows through.
- **Experience:** `<Tile>` holding a `<DitherLogo>`.
- Pictures are `aspect-tile` (4:3), square-cornered, with no frame.
- Links out of a tile are icons (`<LinkIcon>`), never words.

## Motion

`--duration-quick` for colour and pop-ups, `--duration-trace` for underlines, `--duration-reveal` for
pictures. `ease-settle` for things arriving, `ease-trace` for lines being drawn. With reduced motion
on, everything holds still.

## Exceptions

`/mocap` and `/swing` are write-ups with their own look and their own variables. The check skips them.
