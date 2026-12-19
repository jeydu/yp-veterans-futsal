# Design notes

Club homepage (`/`), tournament site (`/veterans/`) and organiser portal (`/veterans/admin.html`).
Most visitors are on phones: check 320, 360 and 390 px, in English and Dhivehi (RTL).

- **Styles:** each page keeps its inline `<style>`, then loads `veterans/css/club.css`
  (shared type and colour) and its page sheets. Tournament: `tournament.css`, `matchdesk.css`, then
  `stream.css` (loads last, wins). Club homepage: `home.css`, then `club-stream.css`. Portal: `organiser.css`.
- **Look (Dec 2026):** a sports-streaming layout the user picked from a reference: near-black page, club red
  for what is live or chosen, rounded pills and cards (18px), a hero card with a floating score card and a play
  button, a score strip, match cards in a row, key plays (goal clips), team tiles. Tokens `--s-*` in stream.css
  and club-stream.css; change colours there.
- **Type:** one family. Barlow (Google Fonts, 400–800) for text, Barlow Condensed ExtraBold
  (self-hosted, `veterans/fonts`) for headings, uppercase. Barlow because it is the text cut
  of the condensed headline face. Dhivehi: MV Waheed for headings, Faruma / MV Faseyha for text.
- **Colour (portal):** club red `--club-red #c8102e`, ink `--club-ink #111419`, page `--club-paper #f5f6f8`,
  rules `--club-rule #dfe2e7`. Red is for actions, the live state and season labels; dark ink
  panels for champions and the footer. WhatsApp buttons keep WhatsApp green.
- **Radius:** cards 10px, controls 6px.
- **Icons:** the inline SVG sprite (`#i-*`), stroke icons at text size.
- **Not used on purpose:** small caps labels above headings, coloured side bars on cards,
  scroll fade-ins and number count-ups, cards lifting on hover, bounce easing, decorative stripes.
- **Exception:** the league table keeps the red bar beside qualifying positions; that is the
  standard football-table marker and carries meaning.
- **Season labels** above Match Centre, table, knockout, scorers and champions stay, as plain
  red text, because they say which season is shown.
