# tldraw-mermaid

Paste mermaid diagrams, get editable tldraw shapes with auto-layout.

## How it works

```
Mermaid text
  → @statelyai/graph/mermaid   (parse to Graph)
  → elkjs                       (auto-layout positions)
  → tldraw Editor API           (create shapes + bindings)
```

### Parsing ([`src/lib/parseMermaid.ts`](src/lib/parseMermaid.ts))

`parseMermaid(input)` detects the diagram type from the first line and delegates to the corresponding `@statelyai/graph` converter:

| Mermaid keyword | Parser |
|---|---|
| `flowchart` / `graph` | `fromMermaidFlowchart` |
| `stateDiagram-v2` | `fromMermaidState` |
| `sequenceDiagram` | `fromMermaidSequence` |
| `classDiagram` | `fromMermaidClass` |
| `erDiagram` | `fromMermaidER` |
| `mindmap` | `fromMermaidMindmap` |
| `block-beta` | `fromMermaidBlock` |

All return a `Graph` with typed `nodes[]` and `edges[]`.

### Layout ([`src/lib/elkLayout.ts`](src/lib/elkLayout.ts))

**Most diagrams** use ELK's layered algorithm (`elkjs`):

```ts
const elkGraph = {
  children: graph.nodes.map(n => ({ id: n.id, width: 160, height: 60 })),
  edges: graph.edges.map(e => ({ id: e.id, sources: [e.sourceId], targets: [e.targetId] })),
};
const result = await elk.layout(elkGraph); // nodes get x, y
```

- Mindmaps use ELK's `mrtree` algorithm instead of `layered`
- Sequence diagrams skip ELK entirely — custom layout places actors in columns with lifelines and stacks messages vertically

### Rendering to tldraw ([`src/lib/renderToTldraw.ts`](src/lib/renderToTldraw.ts))

Nodes become `geo` shapes. The graph node `shape` maps to tldraw geo types:

| Graph shape | tldraw geo |
|---|---|
| `diamond`, `choice` | diamond |
| `circle`, `start`, `end` | ellipse |
| `stadium`, `rounded` | oval |
| `hexagon` | hexagon |
| `trapezoid` | trapezoid |
| everything else | rectangle |

Edges become `arrow` shapes with `bindings` connecting them to source/target nodes. Edge metadata controls style:

- Flowchart: `stroke` → dash style, `arrowType` → arrowhead
- Class diagram: `relationType` → arrowhead (triangle for inheritance, diamond for composition)
- ER diagram: cardinality labels rendered on the arrow
- Sequence: `stroke` solid/dotted + `arrowType` filled/open

### Sequence diagram renderer ([`src/lib/renderSequence.ts`](src/lib/renderSequence.ts))

Separate from the generic renderer. Algorithm:

1. Assign each actor a column, compute column gaps from message label widths
2. Create actor boxes (geo rectangles) across the top
3. Draw dashed vertical lifelines (line shapes) from each actor
4. Stack messages as arrows between lifelines, top to bottom in order

## Setup

```sh
pnpm install
pnpm dev
```

Open `http://localhost:5173`, click **Import Mermaid**, paste a diagram or pick an example.
