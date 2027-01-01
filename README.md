# India Unpacked | Who Actually Picks Who Runs India

<p align="center">
  <img src="public/apple-touch-icon.png" alt="India Unpacked icon" width="76" />
</p>

**India Unpacked** is an interactive map of who appoints whom in India. Move over a 3D Central Vista, pick a building, and follow power from post to post: a ministry to the committee that examines it, the committee to the MPs on it, the MPs to the seats they hold, and every link back to the Article or Act that creates it.

**[Live site (`indiaunpacked.saaryan.com`)](https://indiaunpacked.saaryan.com)** · **[Preview](#preview)** · **[How it works](#how-it-works)** · **[Architecture](#architecture)** · **[Local Development](#local-development)**

---

## Overview

"Appointed by the President" hides who really makes the choice. The President acts on the advice of the Council of Ministers (Art. 74). The Prime Minister chairs the panels that pick the Chief Election Commissioner, the CBI Director and the Lokpal. Presiding officers fill committee seats. India Unpacked lays the full chain out for every office, counts how many of the people choosing sit on the governing side, and cites the law behind each link.

It covers the Lok Sabha (543 seats) and Rajya Sabha (245) seat by seat, 65 parliamentary committees and statutory selection panels, all 28 states and 8 union territories with their Assemblies and the six Legislative Councils, and the Delimitation Commission set up under the Delimitation Act, 2026.

---

## Preview

<table>
  <tr>
    <td colspan="2"><img src="docs/images/home.jpg" alt="The home page: the 3D Central Vista seen from behind Rashtrapati Bhavan, down Kartavya Path to India Gate, with the city around it" /></td>
  </tr>
  <tr>
    <td align="center"><strong>Committees rise from their seats</strong></td>
    <td align="center"><strong>One card per post, committee and ministry</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/parliament.png" alt="The Defence committee rising out of Parliament into its own semicircle, coloured by party" /></td>
    <td width="50%"><img src="docs/images/committee.png" alt="The Defence committee card: party split, members by party and the rule that created it" /></td>
  </tr>
  <tr>
    <td align="center"><strong>The appointment graph</strong></td>
    <td align="center"><strong>Built for phones</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/chain.png" alt="The chain: an animated graph from voters to Parliament, the executive, selection panels and appointed posts" /></td>
    <td width="50%" align="center"><img src="docs/images/phone.jpg" alt="The Sansad Bhavan card on a phone, under the 3D scene" width="300" /></td>
  </tr>
</table>

---

## Key Features

- **3D Central Vista**: 36 places from Rashtrapati Bhavan to the Supreme Court, built in code with Three.js on their real footprints, with the surrounding city out to the horizon. Pick a building for its status, size, design, history and sources, the ministries inside it and who chooses whom there. Switch between the full plan, with all ten Kartavya Bhavans, and what is standing today.
- **Moves like a maps app**: two fingers or a drag to move, pinch or wheel to zoom to the building you point at, right-drag or twist to turn, click or tap to go there. Scrolling past the edge of the map carries on down the page.
- **The rabbit hole**: every office, committee and ministry has its own card showing who picks it, who signs, who advises, how long the term runs and how it can be removed. Each link opens the next card, and a breadcrumb keeps the path you took.
- **Parliament, seat by seat**: both Houses drawn as hemicycles in party colour. Pick a committee and its members rise out of their real seats into a semicircle of their own.
- **Every link cited**: each edge carries the Article of the Constitution, the section of an Act, or the Lok Sabha or Rajya Sabha rule behind it. The build fails if one is missing.
- **States and union territories**: Lok Sabha, Rajya Sabha, Assembly and Council strength by party from each House's own roll, plus the state's appointment chain.
- **Delimitation**: the Commission set up on 30 December 2026, who chooses each member, and every state's seats now, after delimitation and by projected population.
- **Search**: press `/` anywhere to jump to any office, committee, ministry or state. Acronyms such as CEC, LoP and CJI work.

---

## How It Works

1. **Fetch.** `scripts/fetch-sansad.mjs` pulls the sitting members and committee rosters from the Lok Sabha and Rajya Sabha Secretariats' Digital Sansad APIs, and keeps only seats, parties and roles. Raw responses, which carry personal details, stay in an ignored `.cache/`.
2. **Curate.** The appointment structure is entered by hand in `data/curated/`: 90 cited edges between offices, the state template, party colours with dated coalition announcements, the rule behind each of the 59 parliamentary committees, state rolls from each legislature's own site or the National e-Vidhan Application, and the delimitation Acts.
3. **Validate.** `scripts/validate-data.mjs` runs before every build. It fails on an uncited edge, a dangling reference, a committee with no description or rule, or seat totals that stop adding up (543, 233, 824).
4. **Build.** Astro renders 165 static pages: one card per office, committee and ministry, a page per state, the seat maps, the graph, the glossary and sources.
5. **Explore.** In the browser, Three.js draws the Central Vista, plain SVG draws the hemicycles and the graph, and a small script keeps the breadcrumb trail in session storage.

---

## Architecture

```mermaid
graph TD
    subgraph Sources["Official sources"]
        Sansad["Digital Sansad<br/>Lok Sabha and Rajya Sabha Secretariats"]
        Law["Constitution, central Acts,<br/>Rules of Procedure"]
        Rolls["State legislature rolls<br/>(NeVA and Assembly sites)"]
        PRS["PRS Legislative Research<br/>(delimitation tables)"]
    end

    subgraph Data["Data layer"]
        Fetch["fetch-sansad.mjs<br/>name-free seats and rosters"]
        Curated["data/curated/*.json<br/>offices, edges, rules, states"]
        Validate["validate-data.mjs<br/>citations and seat totals"]
    end

    subgraph Site["Astro static site"]
        Explore["lib/explore.ts<br/>one entry per office, committee, ministry"]
        Pages["165 static pages<br/>cards, seat maps, graph, states"]
        Vista["scripts/vista.ts, scripts/vista/<br/>Three.js Central Vista"]
        Disc["sitemap.xml, robots.txt,<br/>llms.txt, llms-full.txt, JSON-LD"]
    end

    Sansad --> Fetch --> Validate
    Law --> Curated
    Rolls --> Curated
    PRS --> Curated
    Curated --> Validate --> Explore
    Explore --> Pages
    Explore --> Disc
    Pages --> Vista
```

### Design decisions

| Decision | Why |
| --- | --- |
| Titles, not names | The site is about how offices are filled, not who fills them. Seats are shown by party and constituency only. |
| Party colour only on political offices | Judges, the Election Commission, the CAG and other independent posts are always drawn without party colour. |
| Formal and real appointment drawn separately | The President's signature is a dotted line; the panel or government that actually chooses is a solid one. |
| Secretariat data over election results | Only the Secretariats track by-elections, resignations and defections, so every count is current and dated. |
| Static site, no tracking | Every page is pre-rendered. No accounts, no cookies, nothing to log in to. |

---

## Tech Stack

- **Framework**: Astro 5 (static output), TypeScript
- **3D**: Three.js 0.170 with instanced meshes, rendering on demand, and HTML labels that never overlap
- **Map data**: OpenStreetMap footprints, roads, parks and trees, © OpenStreetMap contributors (ODbL)
- **Charts**: hand-written SVG hemicycles and appointment graph, no chart library
- **Type**: Bricolage Grotesque, Manrope and JetBrains Mono
- **Discoverability**: per-page canonical URLs, Open Graph and Twitter cards, schema.org `WebSite`, `WebPage`, `BreadcrumbList` and `DefinedTermSet` JSON-LD, `sitemap.xml`, `robots.txt`, [`llms.txt`](https://indiaunpacked.saaryan.com/llms.txt) and [`llms-full.txt`](https://indiaunpacked.saaryan.com/llms-full.txt)
- **Hosting**: Vercel

---

## Project Structure

```plaintext
indiaunpacked/
├── data/
│   ├── curated/                 # Hand-entered, cited structure
│   │   ├── union-graph.json     # Offices and the cited edges between them
│   │   ├── committee-basis.json # What each committee does and the rule that creates it
│   │   ├── state-template.json  # The appointment chain inside a state
│   │   ├── states.json          # Seats per state and UT
│   │   ├── assemblies.json      # Assembly and Council strength from each House's roll
│   │   ├── parties.json         # Party colours and dated coalition membership
│   │   ├── delimitation.json    # The December 2026 Acts and the Commission
│   │   ├── glossary.json        # Terms with the Article behind each
│   │   ├── vista-buildings.json # Central Vista building register: status, size, design, confidence
│   │   ├── vista-ministries.json # Ministry to building, with how firmly each is known
│   │   ├── vista-sources.json   # Source register for both
│   │   └── vista-plots.json     # Which map outlines and traced plots make up each building
│   └── generated/               # Name-free seats and rosters, and the Central Vista site plan in metres
├── scripts/
│   ├── fetch-sansad.mjs         # Refresh seats and rosters
│   ├── validate-data.mjs        # Runs before every build
│   ├── build-vista-site.mjs     # OpenStreetMap extract and plots to data/generated/vista-site.json
│   ├── build-vista-city.mjs     # The wider city, out to the horizon, to data/generated/vista-city.json
│   └── make-images.mjs          # Favicons and the Open Graph image
├── src/
│   ├── components/              # Card, Arc, Trail, Hemicycle, Chambers, AppointmentGraph, Term
│   ├── layouts/Base.astro       # Head, metadata, JSON-LD, nav, search, footer
│   ├── lib/
│   │   ├── data.ts              # Loads and joins the data
│   │   ├── explore.ts           # Builds one card entry per office, committee and ministry
│   │   ├── vista.ts             # Joins buildings, ministries and sources for the 3D view and pages
│   │   ├── seo.ts               # Descriptions, breadcrumbs, author identity
│   │   └── llms.ts              # Shared text for llms.txt and llms-full.txt
│   ├── pages/                   # Routes, plus sitemap, robots, llms and search index
│   ├── scripts/vista.ts         # Central Vista: light, camera, labels, overview map
│   ├── scripts/vista/           # Gestures, materials and geometry kit, building models, ground and trees
│   ├── scripts/vista-panel.ts   # The panel for one building and its ministry chain
│   └── styles/global.css        # Design tokens and base styles
├── public/                      # Icons and the Open Graph image
└── docs/images/                 # README screenshots
```

---

## Local Development

Requires Node.js 20 or newer.

```bash
# Install dependencies
npm install

# Run the dev server (http://localhost:4321)
npm run dev

# Validate the data and build the static site to ./dist
npm run build

# Refresh seats and committee rosters from Digital Sansad
node scripts/fetch-sansad.mjs
```

Set `SITE_URL` to build for a domain other than `https://indiaunpacked.saaryan.com`; canonical URLs, the sitemap and llms.txt follow it.

---

## Sources

The Constitution of India, central Acts on India Code, the Rules of Procedure of both Houses, the Lok Sabha and Rajya Sabha Secretariats (Digital Sansad), each state legislature's own roll, the Central Vista plan, the Gazette of India, OpenStreetMap, and PRS Legislative Research. The full list, with dates, is on the [Sources](https://indiaunpacked.saaryan.com/sources/) page. India Unpacked is an independent project and not a government website.

---

## Author

Designed and built by [Aaryan Sharma](https://www.saaryan.com) ([GitHub](https://github.com/sharmaaaryan4012) · [LinkedIn](https://www.linkedin.com/in/sharmaaaryan)). Corrections are welcome through [saaryan.com](https://www.saaryan.com), with the page and the official source.
