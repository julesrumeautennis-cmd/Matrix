# Matrice architecture

Matrice follows 100 possible futures for one adult and five influential people. The browser owns the profile, writes the population report and opens any individual life. An isolated Vercel Sandbox runs Qwen for the current visitor. A shared seed recreates each fictional situation on the server and in the browser. The public page can also open a prerecorded example with its own receipt.

```mermaid
flowchart LR
  profile[Age, reference population, family situation] --> world[Seeded life histories]
  sources[Versioned NCHS, NSFG, ACS and SEER tables] --> world
  export[WhatsApp export] --> parser[Local speaker matching and communication counts]
  microphone[One person’s dictated description] --> whisper[On-device Whisper transcription]
  whisper --> approval[Five reviewed role cards]
  answers[Guided work, family and relationship answers] --> scenes[Numbered fictional situations]
  field[Chosen field of study] --> graduate[New York Fed graduate outcomes by major]
  graduate --> report[Age distribution and individual timelines]
  parser --> approval[Five reviewed role cards]
  approval --> api[Private ticket and run claim]
  api --> runner[Ephemeral Vercel Sandbox with Qwen and llama.cpp]
  world --> scenes[Numbered fictional situations]
  scenes --> api
  runner --> offers[Five independent offers per life]
  offers --> replies[Five replies using memory and a peer's offer]
  replies --> artifact[Validated decisions and provenance]
  artifact --> state[Private Blob progress and results]
  state --> report[Age distribution and individual timelines]
  world --> report
```

## Statistical contract

Start at the last birthday. For each attained age x, the unconditional mass conditional on being alive at entry is S(x) times q(x). The next survival is S(x) times (1 − q(x)). Inverse-CDF sampling generates independent life histories. Age 100+ is an open interval. The report displays both the normalized table and counts with their denominator. A 100-life run has one-percentage-point resolution and sampling noise. A period table holds the rates of its calendar year fixed into the future. It does not establish an individual's age at death.

Social transitions use forward simulation. First marriage uses piecewise-constant hazards between published cumulative probabilities, conditional on being never married at entry. Divorce uses rates among married people by attained age. Death ends observation. Each transition has a source, eligible population and observation horizon. Partner identity is a fictional draw among a newcomer and only the adults explicitly nominated. Agents' prior choices can affect the named partner and support storyline. They have no authority to change the death distribution. MCMC would be appropriate for estimating an unknown posterior with data and a likelihood. These released transition probabilities can be sampled directly.

### First cancer diagnosis

An adult who reports no previous invasive cancer and selects a national all-origin table can opt into an additional transition before age 85. NCI DevCan publishes five-year probabilities conditional on being alive and cancer-free at each five-year starting age. For each age band and selected population, fit a constant first-diagnosis hazard that recovers that published probability in competition with the 2024 NCHS all-cause mortality hazards. In year x the first-diagnosis mass equals the probability of remaining alive and cancer-free to x, times λ/(λ+μ) × (1−exp(−λ−μ)). Sample a separate latent diagnosis time and stop observing at the simulated death or age 85. The independence of the two latent times and constant diagnosis hazard within each band are modeling assumptions. A diagnosis in a story does not forecast cancer survival. The clinical history flag stays in the browser.

## Five agent sessions

An agent has a reviewed role card and a separate memory for every life. For each group of life IDs it first chooses a response to each opening situation. In the next round it receives its own choice and the offer made by another named seat in that same life. A rotated peer assignment gives each agent an incoming and an outgoing message. Constrained choices and short model-written voice lines keep CPU decoding cheap. The timeline identifies the origin of each turn. Each malformed completion gets one retry and then a deterministic, labeled replacement. A missing model or failed job must surface as an error. A report records verified model turns, fallback turns, tokens, elapsed time and the model revision.

## Transport and data lifetime

The browser identifies the common sender across two-party exports and previews the other speaker, matching contact labels or an available card. A visitor can choose their own sender or map each export explicitly. Direct relationship wording and contact labels can suggest Best friend, Parent or another role. Uncertain cases start as Friend. Direction matters for family roles. Suggestions describe observed questions, plans, offers of help and topic counts. Reviewers can edit the role or description. An imported person has an unknown age until the visitor supplies one.

The microphone on each card records at most 30 seconds, then runs quantized multilingual Whisper tiny with Transformers.js in a dedicated browser worker. The first recording fetches the pinned public library, WASM runtime and model assets. Audio is decoded to mono 16 kHz in memory. The visitor can correct the transcript before a simulation. [Speech model and revision](https://huggingface.co/onnx-community/whisper-tiny/tree/ff4177021cc41f7db950912b73ea4fdf7d01d8e7)

A six-step profile accepts 18 optional structured background and daily-life answers. The hosted model receives a reviewed subset. The browser selects distinct, seeded social situations and the sandbox regenerates the same situations for its decisions. An independently seeded scene choice preserves historical sample streams. Matched local comparisons use 73 fields of study, the school reference and survey or guideline lookups. Optional US 2024 race and Hispanic-origin tables describe population mortality under observed rates. The default covers all residents. The chosen mortality table, birth region, individual daily-health answers, local aliases and microphone samples stay on the device.

Full archives, file names, local aliases, clinical answers and school selections stay in the browser. Users preview the exact JSON sent to the model, including any personal details they put into free text. A client-generated, unguessable bearer ticket is hashed for storage. A fixed run claim prevents duplicate work across retries and binds a ticket to one input signature. The worker receives a grant limited to writing that single result. Private Blob progress, the result and run claim expire after one day. Tab session storage supports refresh and report recovery. Users can download their own complete report.

## Operation

The public function allocates an ephemeral four-vCPU sandbox, writes a fixed worker and reviewed input, and starts inference asynchronously. An optional clean snapshot contains verified public model weights, llama.cpp and its CPU runtime. The model listens only on loopback. Five concurrent batches each process 20 life IDs. A repeated scene or utterance appears once in a numbered glossary for each request. JSON-constrained output maps one action to each life. Each reply receives the actual offer from its assigned peer and its own remembered offer. The UI polls authenticated state to animate the five batches and reconstructs the report from the verified decisions. Completed reads stop the worker VM, which also has a hard lifetime limit. A hashed network time slot limits repeated anonymous launches. GitHub Actions hosts the separate synthetic benchmark and deploys the tested main commit with OIDC.

## Interface references

Matrix uses a branching field to make the 100 trajectories legible, and an exchange player to let a visitor select the speaker and inspect remembered dialogue. Live paths advance in response to completed worker batches. The home page opens with the original centered orb and three timed lines. “Simulate your life” opens the profile form. The interaction design takes inspiration from the inspectable characters in AI Town and the role of memory and observation in the Smallville research prototype. [AI Town](https://github.com/a16z-infra/ai-town) · [Generative Agents](https://arxiv.org/abs/2304.03442)

[Hosted verification](VERIFICATION.md) · [Evidence and input selection](EVIDENCE.md) · [Agent contracts](../../packages/sim/AGENTS.md) · [Project memory](../../AGENTS.md)
