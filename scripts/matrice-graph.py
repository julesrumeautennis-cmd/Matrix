"""Build the project memory from its reviewed Markdown files using graphifyy 0.9.126."""

import re
from html import escape
from os.path import relpath
from pathlib import Path

from graphify.build import build_from_json
from graphify.cluster import cluster
from graphify.export import to_json
from graphify.exporters.html_large import to_large_html

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/matrice/graph"
ARCH = Path("docs/matrice/ARCHITECTURE.md")
EVIDENCE = Path("docs/matrice/EVIDENCE.md")
AGENT = Path("packages/sim/AGENTS.md")
RULES = Path("AGENTS.md")
VERIFY = Path("docs/matrice/VERIFICATION.md")
FILES = (ARCH, EVIDENCE, AGENT, RULES, VERIFY)
sources = {f: (ROOT / f).read_text(encoding="utf-8").splitlines() for f in FILES}
nodes, edges, ids = [], [], {}
links = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")


def line_for(path, phrase):
    return next(i for i, line in enumerate(sources[path], 1) if phrase in line)


def add(key, label, path, line, kind="concept", **fields):
    stem = str(path.with_suffix("")).lower()
    node_id = re.sub(r"[^\w]+", "_", f"{stem}_{label.lower()}").strip("_")
    ids[key] = node_id
    nodes.append(dict(id=node_id, label=label, file_type=kind, source_file=str(path),
                      source_location=f"L{line}", _origin="semantic", **fields))


def connect(source, target, path, line, relation):
    edges.append(dict(source=ids[source], target=ids[target], source_file=str(path),
                      source_location=f"L{line}", relation=relation, confidence="EXTRACTED",
                      confidence_score=1.0, weight=1.0, _origin="semantic"))


def concept(key, label, path, phrase, rationale):
    line = line_for(path, phrase)
    add(key, label, path, line, "rationale", rationale=rationale)
    connect(path, key, path, line, "describes")


for path in FILES:
    add(path, sources[path][0].removeprefix("# "), path, 1, "document")

# Follow links between the reviewed documents. Public citations are indexed below.
for path in FILES:
    for line_number, line in enumerate(sources[path], 1):
        for label, url in links.findall(line):
            if "://" in url:
                if path == EVIDENCE:
                    add(label, label, path, line_number, "document", source_url=url)
                continue
            target = (ROOT / path.parent / url).resolve()
            if target.is_relative_to(ROOT) and target.relative_to(ROOT) in FILES:
                connect(path, target.relative_to(ROOT), path, line_number, "references")

# Consume the actual endpoints from the architecture diagram, preserving each arrow.
endpoint = r"(\w+)(?:\[([^\]]+)\])?"
for line_number, line in enumerate(sources[ARCH], 1):
    match = re.fullmatch(endpoint + r" --> " + endpoint, line.strip())
    if match:
        source, source_label, target, target_label = match.groups()
        for key, label in ((source, source_label), (target, target_label)):
            if key not in ids:
                add(key, label, ARCH, line_number)
        connect(source, target, ARCH, line_number, "feeds")

connect(ARCH, "world", ARCH, line_for(ARCH, "Seeded life histories"), "describes")
concept("mortality", "Mortality by attained age", ARCH, "Inverse-CDF",
        "Survival at each birthday times the following year's death probability gives the mass for that age. The final interval is 100+.")
concept("cancer", "First cancer diagnosis", ARCH, "### First cancer diagnosis",
        "A fitted first-diagnosis hazard recovers each published five-year risk in competition with death. Observation stops at 85.")
concept("marriage", "First marriage", ARCH, "First marriage uses",
        "Sampling starts from never married at entry and stops at the reference horizon.")
concept("divorce", "Divorce", ARCH, "Divorce uses",
        "Divorce transitions apply while married and alive.")
concept("partner", "Fictional partner identity", ARCH, "Partner identity",
        "Only a nominated adult or a new fictional person can appear as the partner.")
concept("earnings", "School earnings", EVIDENCE, "education pay",
        "Median earnings ten years after entry describe a school cohort.")
concept("clinical", "Four-year Lee mortality index", EVIDENCE, "short-term risk",
        "The questionnaire reports a four-year validation band for community-dwelling adults aged 50 and over.")
concept("memory", "Per-life agent memory", AGENT, "Index memory",
        "The prior choice and a peer offer are joined by life ID and seat.")
concept("origin", "Per-turn provenance", AGENT, "per-turn model",
        "Each turn records the model or deterministic fallback origin.")
concept("privacy", "Browser-only profile data", ARCH, "Full archives",
        "Local parsing produces reviewed role cards. The hosted sandbox receives the reviewed role context.")
concept("retention", "One-day private result", ARCH, "one day",
        "The private result object expires after one day. An exported report preserves the responses.")
concept("validation", "Zod validation", RULES, "Zod",
        "HTTP inputs, profiles, runs and model responses use schema validation.")
concept("delivery", "Required CI check", RULES, "check requis",
        "Changes ship by reviewed pull request with the required ci check.")

concept("bench", "Hosted 100-life benchmark", VERIFY, "The model generated all five dialogue sets",
        "Two hosted runs each returned 1,000 model decisions from 55 completions. The receipt records actual tokens and elapsed time.")
concept("guided_example", "Recorded public guided example", VERIFY, "## Public guided example",
        "A real hosted run with five fictional imported people produced 1,000 model decisions. The visitor can inspect the saved evidence and paths without a new sandbox.")
connect("report", "guided_example", VERIFY, line_for(VERIFY, "The public guided example used"), "verified_by")
connect("report", "bench", VERIFY, line_for(VERIFY, "The resulting JSON was downloaded"), "verified_by")

# Each row stores its own cohort, horizon and use alongside the original citation.
questions = [
    ("ages do people die", "mortality", ["US life tables"]),
    ("first marriage observed", "marriage", ["NSFG marriage estimates"]),
    ("divorce observed", "divorce", ["ACS refined divorce rates"]),
    ("education pay", "earnings", ["Scorecard technical documentation", "College Scorecard source ZIP"]),
    ("short-term risk", "clinical", ["Lee index and validation", "Lee et al."]),
    ("first cancer diagnosis observed", "cancer", ["SEER risk workbook", "NCI DevCan methods"]),
    ("friend contribute", "approval", []),
    ("graduates in this major earn", "graduate", ["Graduate outcomes by major", "Fed data CSV"]),
    ("close-friend count", "answers", ["Pew friendship survey"]),
    ("happiness answer used", "scenes", ["ONS personal wellbeing"]),
    ("daily health comparisons", "report", ["CDC adult exercise", "CDC sleep by age", "NCHS dietary recall"]),
]
for question, subject, citations in questions:
    line = line_for(EVIDENCE, question)
    _, release, use = (cell.strip() for cell in sources[EVIDENCE][line-1].strip("|").split("|"))
    key = f"evidence_{subject}"
    evidence_label = "1998 Health and Retirement Study" if subject == "clinical" else release.split(",")[0]
    add(key, evidence_label, EVIDENCE, line, rationale=f"{release}. {use}")
    connect(subject, key, EVIDENCE, line, "uses_evidence")
    for citation in citations:
        connect(key, citation, EVIDENCE, line, "cites")

for citation in ("life2vec authors", "Actuarial discussion"):
    connect(EVIDENCE, citation, EVIDENCE, line_for(EVIDENCE, f"[{citation}]"), "cites")
for source, target, path, phrase, relation in (
    ("sources", "mortality", EVIDENCE, "period life tables", "informs"),
    ("sources", "marriage", EVIDENCE, "NSFG 2017", "informs"),
    ("sources", "divorce", EVIDENCE, "American Community Survey", "informs"),
    ("world", "cancer", ARCH, "An adult who reports no previous", "includes"),
    ("world", "partner", ARCH, "Partner identity", "includes"),
    ("report", "clinical", EVIDENCE, "four-year risk band", "reports"),
    ("report", "earnings", EVIDENCE, "cohort median", "reports"),
    ("replies", "memory", AGENT, "Index memory", "uses"),
    ("artifact", "origin", ARCH, "origin of each turn", "records"),
    ("artifact", "retention", ARCH, "one day", "has_retention"),
    ("parser", "privacy", ARCH, "Full archives", "preserves"),
):
    connect(source, target, path, line_for(path, phrase), relation)

graph = build_from_json({"nodes": nodes, "edges": edges}, root=ROOT, directed=True)
communities = cluster(graph)
# Use each community's most connected concept to label the explorer's filters.
labels = {i: graph.nodes[max(members, key=lambda n: (graph.degree(n), n))]["label"]
          for i, members in communities.items()}
OUT.mkdir(parents=True, exist_ok=True)
# A full rebuild replaces this generated view, including deleted source concepts.
to_json(graph, communities, str(OUT / "graph.json"), force=True, built_at_commit="",
        community_labels=labels)
to_large_html(graph, communities, str(OUT / "graph.html"), community_labels=labels,
              title="Matrice project memory")
# Keep the standalone canvas's native search and add direct links to the reviewed sources.
source_links = [(n["label"], n["source_url"]) for n in nodes if n.get("source_url")]
source_links = [(sources[p][0][2:], relpath(ROOT / p, OUT)) for p in FILES] + source_links
items = "".join(f'<li><a style="color:inherit" href="{escape(url, quote=True)}">{escape(label)}</a></li>'
                for label, url in source_links)
source_menu = f'<details style="padding:12px"><summary>Source documents</summary><ul>{items}</ul></details>'
explorer = OUT / "graph.html"
html = explorer.read_text(encoding="utf-8")
anchor = '<div id="legend-wrap">'
if anchor not in html:
    raise ValueError("The pinned Graphify canvas template has changed.")
explorer.write_text(html.replace(anchor, source_menu + anchor, 1), encoding="utf-8")
summary = f"{graph.number_of_nodes()} nodes, {graph.number_of_edges()} links, {len(communities)} communities"
rows = ["# Matrice graph report", "", summary + ".", "",
        "Each node points back to the source document and line. Select a community in the [interactive graph](graph.html) to inspect its members.", "",
        "| Community | Nodes |", "| --- | ---: |"]
for cid, members in sorted(communities.items(), key=lambda group: (-len(group[1]), group[0])):
    rows.append(f"| {labels[cid]} | {len(members)} |")
(OUT / "GRAPH_REPORT.md").write_text("\n".join(rows) + "\n", encoding="utf-8")
print(summary)
