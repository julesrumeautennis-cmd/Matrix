# Matrice project memory

Open the [interactive graph](graph.html) locally, search for a concept and select it to see connected nodes. **Source documents** opens the original files and publications. The canvas also works offline. External publications require an internet connection. The [graph report](GRAPH_REPORT.md) lists communities and their sizes. Graphify queries use [graph.json](graph.json).

The graph covers the architecture, evidence register, five-agent contract, hosted verification and repository contributor instructions. Following “Mortality by attained age” leads to the NCHS period tables. Following “WhatsApp export” leads through local author selection to the offers and replies that agents exchange. Each link carries its source file, line number and confidence. The evidence nodes give the survey population and observation window.

## Query

Run these commands from the repository root.

```sh
graphify path 'Mortality by attained age' 'US life tables' --graph docs/matrice/graph/graph.json
graphify path 'WhatsApp export' 'Five replies using memory' --graph docs/matrice/graph/graph.json
graphify query 'agent memory' --graph docs/matrice/graph/graph.json --budget 450
```

## Refresh

The [builder](../../../scripts/matrice-graph.py) reads five named Markdown files, resolves their internal links, follows the architecture diagram and traces reviewed decisions to cited research. The inputs are [architecture](../ARCHITECTURE.md), [evidence](../EVIDENCE.md), [agent contracts](../../../packages/sim/AGENTS.md), [hosted verification](../VERIFICATION.md) and [repository instructions](../../../AGENTS.md). When adding a new evidence row or changing a decision's meaning, update its mapping in the builder and regenerate both outputs. A prose anchor that has been removed must be updated in the builder.

The refresh commands below run from the repository root with Python 3.11.5 or later.

```sh
python3 -m venv .local/graphify
.local/graphify/bin/python -m pip install graphifyy==0.9.126
.local/graphify/bin/python scripts/matrice-graph.py
.local/graphify/bin/graphify path 'Mortality by attained age' 'US life tables' --graph docs/matrice/graph/graph.json
```

The builder needs no model key or network access after installation.
