# Matrice

Simulate 100 lives with five people you choose. The report shows an age-by-age US population distribution, the observed frequencies in your simulation, and the two decisions made by every social agent in every life. The five agents run Qwen2.5-1.5B-Instruct on a temporary GitHub-hosted CPU. No model is installed on your computer.

## Run your simulation

Use Node 22 or later and the GitHub CLI signed into an account with Actions access to this private repository.

```sh
git clone https://github.com/julesrumeautennis-cmd/matrice-simulator.git
cd matrice-simulator
npm ci
gh auth status
npm run demo
```

Open `/forecast` on the local URL shown by Vite. Enter your age, choose a US population table, and describe five people. Optionally import a WhatsApp text or ZIP export from a one-to-one chat and select its author. Inspect the role notes and communication-style counts, then select **Run 100 lives**. Keep the tab open or return to it after a refresh. **Print / PDF** prints the selected life and its population report. **Download report** saves the individual histories, exact population curve, clinical comparison if completed, model decisions, sources and usage for later viewing. **Read the verified example** works without GitHub credentials.

The runner receives the scenario context, reviewed role notes, aggregate language-style counts and seed. Personal labels, school selections, clinical answers and complete chat files stay in the browser. Collaborators with repository access can see the submitted workflow inputs. These persist with the GitHub run. Result artifacts expire after one day. The profile and ticket for a pending personal run live in session storage on the originating tab. Downloaded personal reports include labels and optional health answers.

Two hosted runs of 100 lives each took **7 min 43 s** and **7 min 57 s**. Each produced 1,000 model decisions with zero fallbacks. The first used 37,208 input and 4,354 output tokens. At the standard Linux rate the estimated cost was **$0.20 per run** after the included Actions minutes. [Measured runs](docs/matrice/VERIFICATION.md) · [Example PDF](output/pdf/matrice-100-lives.pdf) · [All 100 histories](apps/web/public/data/matrice-benchmark.json)

## Model, timing and cost

The runner verifies and loads the publisher’s 4-bit Qwen weights with llama.cpp. Each agent authors six lines of dialogue. For each life the model chooses one opening action and then a reply after reading its own memory and one other agent’s actual message. Twenty independent life contexts share a single model request. A voice job supplies all five workers, each handling 20 lives. A final job merges their artifacts. The nominal workload is 55 completions and 1,000 individual decisions. Each invalid completion is retried once. Every decision and every dialogue set carries provenance. The receipt lists actual input/output tokens and elapsed time. GitHub bills runner minutes once the account’s included allowance runs out. The model has no per-token fee. [Qwen model and license](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) · [GitHub Actions pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing)

## Sources and reproducibility

US NCHS 2024 life tables give conditional death probabilities by age. NSFG gives a historical first-marriage reference up to age 40 for selected populations. ACS-based age-specific divorce rates supply an approximate married-to-divorced transition. Adults with no prior invasive cancer can opt into a first-diagnosis scenario before age 85 using SEER 21 five-year probabilities and competing mortality. The published example had 32 such diagnoses in 100 lives. An optional Lee score applies only to the four-year clinical comparison. The November 2026 College Scorecard release supplies searchable ten-year earnings medians for 5,289 US institutions. `python3 scripts/refresh-matrice-colleges.py` reproduces the local index from the pinned release. A named partner’s identity comes from an explicit fictional selection rule with user-nominated candidates. Each personal report states the denominators and observation windows. [Architecture](docs/matrice/ARCHITECTURE.md) · [Evidence register](docs/matrice/EVIDENCE.md) · [Graphify memory and offline viewer](docs/matrice/graph/README.md)

`python3 scripts/refresh-matrice-tables.py` rebuilds the three conditional-risk arrays from the official spreadsheets. With Python and openpyxl, `python3 scripts/refresh-matrice-cancer.py` rebuilds the 42 five-year risk values from the pinned NCI archive. Age 100+ is an open interval. The seed fixes the population draws independently of agent output. The exported JSON preserves the realized dialogue and choices. On the GitHub Actions tab, the **Matrice agents** workflow also accepts an empty payload and a unique ticket for a synthetic inference benchmark.

## Server configuration

The Vite server uses `gh auth token` for requests from localhost. A hosted control server requires `MATRICE_GITHUB_TOKEN` scoped to this repository (Actions read/write and metadata read) and `MATRICE_ACCESS_TOKEN` for browser authorization. Set both as server secrets. Enter the latter in **Hosted server access**. The supplied checkout starts a local control server. [GitHub workflow dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)

## Original film and checks

The original Matrix film setup is available at `/you`. It has its own sample archives and historical simulation. [Original project](docs/matrice/ORIGINAL-MATRIX.md)

Run `npm run lint && npm run typecheck && npm test && npm run build`. GitHub CI also validates the Bruin pipeline and its exported marts.
