# Forking Paths of Ideas — Architecture

A personal learning tool for exploring ideologies, schools of thought, and intellectual lineages across Philosophy, Political Science, Economics, and Art & Literature.

---

## System Architecture

```mermaid
flowchart TD

    %% ── User ──────────────────────────────────────────────────────────────
    User(["👤 User"])

    %% ── Hosting ───────────────────────────────────────────────────────────
    subgraph Vercel["☁️  Vercel (Static CDN)"]
        HTML["index.html\nApp shell · Tailwind CSS\nSettings modal · Search bar\nOverview / Person tabs"]
    end

    %% ── Frontend App ──────────────────────────────────────────────────────
    subgraph Frontend["🖥️  Browser — Frontend"]
        AppJS["js/app.js\n─────────────────\nrenderDomainNav()\nrenderTimeline()\nrenderSchoolGrid()\nopenSchoolDetail()\nrenderVennDiagram()\nsearchPerson()\nrenderProfile()"]
        ApiJS["js/api.js\n─────────────────\nlookupPersonWithClaude()\n· Structured JSON prompt\n· claude-sonnet-4-6\n· Error handling"]
    end

    %% ── Data Layer ────────────────────────────────────────────────────────
    subgraph Data["📦  Static Data (JSON)"]
        Tax["data/taxonomy.json\n─────────────────\n4 domains\n50+ schools / movements\nTimeline periods\nLineage (parent → child)\nCore ideas · SEP links"]
        Figs["data/figures.json\n─────────────────\n137 thinkers\nSchool affiliations\nConfidence scores (1–3)\nInfluences · Key works\nBirth / death years"]
    end

    %% ── Browser Storage ───────────────────────────────────────────────────
    subgraph Storage["🗄️  Browser Storage"]
        LS["localStorage\nAnthropic API key"]
        SS["sessionStorage\nClaude lookup cache\n(per session, by name)"]
    end

    %% ── External Services ─────────────────────────────────────────────────
    subgraph External["🌐  External Services"]
        Claude["Anthropic API\nclaude-sonnet-4-6\nPOST /v1/messages\nReturns structured JSON\nfor unknown thinkers"]
        SEP["Stanford Encyclopedia\nof Philosophy\nSEP links per school"]
    end

    %% ── Flows ─────────────────────────────────────────────────────────────
    User -->|"opens app"| Vercel
    Vercel -->|"serves"| HTML
    HTML -->|"loads scripts"| Frontend

    AppJS -->|"fetch on init (cache-busted)"| Tax
    AppJS -->|"fetch on init (cache-busted)"| Figs

    AppJS -->|"name found in DB"| Figs
    AppJS -->|"name NOT in DB"| ApiJS
    ApiJS -->|"check cache first"| SS
    ApiJS -->|"cache miss → POST"| Claude
    Claude -->|"JSON figure object"| ApiJS
    ApiJS -->|"store result"| SS

    AppJS -->|"read/write key"| LS
    ApiJS -->|"read key"| LS

    HTML -->|"SEP ↗ button"| SEP
```

---

## Data Flow — Person Lookup

```mermaid
sequenceDiagram
    actor User
    participant UI as app.js
    participant DB as figures.json
    participant Cache as sessionStorage
    participant API as api.js
    participant Claude as Anthropic API

    User->>UI: types name, hits Enter
    UI->>DB: search by name (case-insensitive)
    alt found in local DB
        DB-->>UI: figure object
        UI->>UI: renderProfile(figure)
    else not found
        UI->>Cache: check claude_figure_<name>
        alt cached
            Cache-->>UI: figure object
            UI->>UI: renderProfile(figure)
        else not cached
            UI->>API: lookupPersonWithClaude(name, apiKey)
            API->>Claude: POST /v1/messages (structured JSON prompt)
            Claude-->>API: JSON { name, schools, era, influences… }
            API->>Cache: store result
            API-->>UI: figure object
            UI->>UI: renderProfile(figure)
        end
    end
```

---

## File Structure

```
Ideology Explorer/
├── index.html              ← Single-page app shell
├── vercel.json             ← Vercel static config + cache headers
├── ARCHITECTURE.md         ← This file
│
├── js/
│   ├── app.js              ← All UI logic (~650 lines)
│   └── api.js              ← Claude API client (~80 lines)
│
└── data/
    ├── taxonomy.json       ← School/movement hierarchy per domain
    └── figures.json        ← 137 pre-built thinker profiles
```

---

## Key Design Decisions

| Decision | Choice | Reason |
|----------|--------|--------|
| Hosting | Vercel static | Zero backend, instant deploy |
| Styling | Tailwind CSS (CDN) | No build step needed |
| AI model | claude-sonnet-4-6 | Best accuracy for intellectual history |
| API key storage | localStorage | Stays in user's browser, never hits server |
| Lookup cache | sessionStorage | Avoids redundant API calls per session |
| Venn diagram | SVG circles + absolute HTML chips | Clean rendering without canvas or charting libs |
| Data format | Static JSON | Editable, version-controllable, zero infra |
