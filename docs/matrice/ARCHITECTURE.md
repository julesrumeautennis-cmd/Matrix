# Matrice architecture

Matrice follows 100 possible futures for one adult and five influential people. The browser owns the profile, writes the population report and opens any individual life. Private GitHub Actions runners host Qwen for the duration of the job. The shared seed identifies the same fictional situations in the browser and on the runners. A laptop runs the interface and needs no model weights. The original Matrix film remains accessible from setup.

```mermaid
flowchart LR
  profile[Age, reference population, family situation] --> world[Seeded life histories]
  sources[Versioned NCHS, NSFG, ACS and SEER tables] --> world
  export[WhatsApp export] --> parser[Local sender selection and style counts]
  parser --> approval[Five reviewed role cards]
  approval --> api[Server dispatch]
  api --> runner[Private GitHub runner with Qwen and llama.cpp]
  world --> scenes[Numbered fictional situations]
  scenes --> api
  runner --> offers[Five independent offers per life]
  offers --> replies[Five replies using memory and a peer's offer]
  replies --> artifact[Validated decisions and provenance]
  artifact --> report[Age distribution and individual timelines]
  world --> report
```

## Statistical contract

Start at the last birthday. For each attained age x, the unconditional mass conditional on being alive at entry is S(x) times q(x). The next survival is S(x) times (1 − q(x)). Inverse-CDF sampling generates independent life histories. Age 100+ is an open interval. The report displays both the normalized table and counts with their denominator. A 100-life run has one-percentage-point resolution and sampling noise. A period table holds the rates of its calendar year fixed into the future. It does not establish an individual's age at death.

Social transitions use forward simulation. First marriage uses piecewise-constant hazards between published cumulative probabilities, conditional on being never married at entry. Divorce uses rates among married people by attained age. Death ends observation. Each transition has a source, eligible population and observation horizon. Partner identity is a fictional draw among a newcomer and only the adults explicitly nominated. Agents' prior choices can affect the named partner and support storyline. They have no authority to change the death distribution. MCMC would be appropriate for estimating an unknown posterior with data and a likelihood. These released transition probabilities can be sampled directly.

### First cancer diagnosis

An adult who reports no previous invasive cancer can opt into an additional transition before age 85. NCI DevCan publishes five-year probabilities conditional on being alive and cancer-free at each five-year starting age. For each age band and selected population, fit a constant first-diagnosis hazard that recovers that published probability in competition with the 2024 NCHS all-cause mortality hazards. In year x the first-diagnosis mass equals the probability of remaining alive and cancer-free to x, times λ/(λ+μ) × (1−exp(−λ−μ)). Sample a separate latent diagnosis time and stop observing at the simulated death or age 85. The independence of the two latent times and constant diagnosis hazard within each band are modeling assumptions. A diagnosis in a story does not forecast cancer survival. The clinical history flag stays in the browser.

## Five agent sessions

An agent has a reviewed role card and a separate memory for every life. For each group of life IDs it first chooses a response to each opening situation. In the next round it receives its own choice and the offer made by another named seat in that same life. A rotated peer assignment gives each agent an incoming and an outgoing message. Constrained choices and short model-written voice lines keep CPU decoding cheap. The timeline identifies the origin of each turn. Each malformed completion gets one retry and then a deterministic, labeled replacement. A missing model or failed job must surface as an error. A report records verified model turns, fallback turns, tokens, elapsed time and the model revision.

## Transport and data lifetime

The browser derives role cards from either manual descriptions or a selected author in a one-to-one WhatsApp text export. It previews the outgoing role cards. Full archives, names entered as labels, clinical answers and school selections stay in the browser. The GitHub job receives compact scene data and reviewed role text, which can contain whatever a user types. Its inputs are visible to private repository collaborators. The report artifact expires after one day. The job URL is visible in the UI. A saved JSON report can be opened locally. Research uses versioned public releases and never searches for an individual.

## Operation

The control server dispatches a fixed workflow and fetches its private artifact. The normal local route uses the signed-in GitHub CLI. Hosted control servers need a repository-scoped credential and a private access code. The voices job generates five dialogue sets once. Five Linux runners each process 20 disjoint life IDs, sharing those voice sets. Each verifies the inference binary and model weights and binds llama.cpp to loopback. A final job checks all IDs, merges token counts and publishes the result. Aggregate agent-processing time sums worker durations. The wall clock includes queueing and setup. Timing includes queueing, model download, inference and artifact transfer. The reference size is 100 lives. Changing the seed changes the sampled worlds. Saving the report preserves the exact model responses for replay.

[Hosted verification](VERIFICATION.md) · [Evidence and input selection](EVIDENCE.md) · [Agent contracts](../../packages/sim/AGENTS.md) · [Project memory](../../AGENTS.md)
