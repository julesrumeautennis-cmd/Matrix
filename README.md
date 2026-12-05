# Matrix

[Open the public life simulator](https://matrix-three-delta.vercel.app/) · [Explore a recorded fictional report](https://matrix-three-delta.vercel.app/forecast?example=1)

Enter a starting profile, describe five influential people and run 100 lives. A hosted Qwen2.5-1.5B-Instruct model plays all five people. Each agent makes two decisions in every life. The report shows the US population curve, the outcomes actually drawn and the conversation behind each of the 100 paths. The simulation runs on the host and visitors can use it without an account.

## Using Matrix

The six-step profile asks short questions about work or study, daily life, relationships and five influential people. Choose a degree field to see published US earnings, or a school for a separate College Scorecard median. Select up to five one-to-one WhatsApp text or ZIP exports without media. Matrix matches the other speakers to cards and suggests a relationship and description. Review the match and edit any card, including the Best friend option. Each description has a microphone for English or French dictation. The optional first use downloads Whisper to the browser. Instagram, iMessage, Snapchat and Gmail are shown as unavailable.

Open the recorded example to explore a completed guided report immediately, or choose **Use fictional profile** to start with the same five people and edit any answer.

Review the outgoing role notes and launch the simulation. The live display advances as the server validates decisions. Refreshing the same tab resumes the job. In the report you can inspect a single age, select any life, replay each agent’s offers and replies, print a PDF or download all histories as JSON. The downloadable file contains the full local profile and any optional clinical answers.

## Architecture and evidence

The simulation samples directly from published transition probabilities. The US 2024 life table gives an age-at-death distribution conditional on being alive at entry. The report shows finite-sample counts alongside that distribution. NSFG, ACS, SEER, the Lee index and College Scorecard each have their own population and observation window. Named relationships follow an explicitly fictional partner rule. The agents influence these stories. Health and school comparisons use the cited studies. [Statistical design](docs/matrice/ARCHITECTURE.md) · [Sources and input selection](docs/matrice/EVIDENCE.md)

A Vercel Function allocates one ephemeral four-vCPU Sandbox, starting from a reusable image containing only the pinned model and inference runtime. Five role cards produce five dialogue sets. Five concurrent batches of 20 lives share them and exchange actual peer messages within each life. The private write grant is limited to that job's result. A private Blob object holds progress and the validated decisions for one day. The model receives the reviewed social and study answers, role cards, style counts, free context and seed. A personal detail typed into these notes will be included. Raw chats, microphone recordings, file names, local aliases, ages, birth region, chosen mortality table, sleep, exercise, sugary drinks, school and clinical fields stay in the browser. A random bearer ticket in this tab authorizes reads.

Qwen is Apache 2.0 and has no per-token fee in this setup. Hosting consumes the project's Sandbox CPU, memory, snapshot storage and Blob allowance. The run receipt gives actual calls, input/output token counts, elapsed time and the source of each decision. [Model card](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) · [Sandbox usage and pricing](https://vercel.com/docs/sandbox/pricing) · [Measured examples](docs/matrice/VERIFICATION.md)

## Development and delivery

Use Node 24 and npm. Run `npm ci` followed by `npm run demo`. The homepage and saved example work offline after the assets load. To run fresh hosted simulations locally, link the Vercel project and pull its development environment into the ignored root `.env.local`. The project uses Vercel OIDC for Sandbox and a linked private Blob store. A maintainer can run `node --env-file=.env.local scripts/snapshot-matrix-model.mjs` and set the returned snapshot ID as `MATRIX_MODEL_SNAPSHOT`. Without a configured image, each new session verifies and installs the pinned public assets before inference. [Sandbox authentication](https://vercel.com/docs/vercel-sandbox/concepts/authentication)

Run `npm run lint && npm run typecheck && npm test && npm run build` before a push. GitHub CI also validates and runs the Bruin pipeline. The production job deploys the tested main commit to the existing Vercel project using repository-scoped workload OIDC. The GitHub Actions model benchmark remains available to maintainers for synthetic runs. [Delivery workflow](.github/workflows/ci.yml) · [Graphify project memory](docs/matrice/graph/README.md) · [Original cinematic prototype](docs/matrice/ORIGINAL-MATRIX.md)
