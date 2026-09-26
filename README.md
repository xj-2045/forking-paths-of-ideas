# 🧭 Forking Paths of Ideas

> *Named after Borges' The Garden of Forking Paths — every ideology is a path that diverges, loops back, or dead-ends, and every thinker stands at an intersection of branching traditions.*

A personal learning tool for exploring ideologies, schools of thought, and intellectual lineages across **Philosophy**, **Political Science**, **Economics**, and **Art & Literature**.

- Browse 50+ movements on an interactive timeline, from Ancient Greece to the contemporary era
- Click any school to see its core idea, lineage (evolved from / led to / in tension with), and a **Venn diagram** of thinkers shared with overlapping schools
- Search any thinker — 137 pre-built profiles, with **Claude AI fallback** for anyone not in the database
- Fully static — no backend, no login, works entirely in the browser

---

## Architecture

```mermaid
flowchart TD

    User(["👤 User"])

    subgraph Vercel["☁️  Vercel (Static CDN)"]
        HTML["index.html\nApp shell · Tailwind CSS\nSettings modal · Search bar\nOverview / Person tabs"]
    end

    subgraph Frontend["🖥️  Browser — Frontend"]
        AppJS["js/app.js\n─────────────────\nrenderDomainNav()\nrenderTimeline()\nrenderSchoolGrid()\nopenSchoolDetail()\nrenderVennDiagram()\nsearchPerson()\nrenderProfile()"]
        ApiJS["js/api.js\n─────────────────\nlookupPersonWithClaude()\n· Structured JSON prompt\n· claude-sonnet-4-6\n· Error handling"]
    end

    subgraph Data["📦  Static Data"]
        Tax["data/taxonomy.json\n─────────────────\n4 domains · 50+ schools\nTimeline periods\nLineage (parent → child)\nCore ideas · SEP links"]
        Figs["data/figures.json\n─────────────────\n137 thinkers\nSchool affiliations\nConfidence scores 1–3\nInfluences · Key works"]
    end

    subgraph Storage["🗄️  Browser Storage"]
        LS["localStorage\nAnthropic API key"]
        SS["sessionStorage\nClaude lookup cache"]
    end

    subgraph External["🌐  External"]
        Claude["Anthropic API\nclaude-sonnet-4-6\nUnknown thinker lookup\nReturns structured JSON"]
        SEP["Stanford Encyclopedia\nof Philosophy\nPer-school reference links"]
    end

    User -->|"opens app"| Vercel
    Vercel -->|"serves"| HTML
    HTML -->|"loads"| Frontend

    AppJS -->|"fetch on init"| Tax
    AppJS -->|"fetch on init"| Figs

    AppJS -->|"found in DB"| Figs
    AppJS -->|"not in DB"| ApiJS
    ApiJS -->|"check cache"| SS
    ApiJS -->|"cache miss"| Claude
    Claude -->|"JSON figure"| ApiJS
    ApiJS -->|"store"| SS
    ApiJS -->|"read key"| LS
    AppJS -->|"read/write key"| LS
    HTML -->|"SEP ↗"| SEP
```

---

## Stack

| Layer | Choice |
|-------|--------|
| Hosting | Vercel (static) |
| Styling | Tailwind CSS via CDN |
| AI fallback | Anthropic API · `claude-sonnet-4-6` |
| API key storage | `localStorage` — stays in your browser |
| Lookup cache | `sessionStorage` — per session |
| Venn diagram | SVG circles + absolute-positioned HTML |
| Data | Static JSON — version-controlled, no database |

## License

MIT — see [LICENSE](LICENSE).
