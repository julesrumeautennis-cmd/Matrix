# Eulogy · contribution au dépôt

## Responsabilités

Jules porte les blocs A–J, L et M, du contrat partagé à la soumission. Louis porte le bloc K, la capture et le montage de la vidéo. Le jalon du 23 novembre est fixé à 17h15 à San Francisco. Le gel des fonctionnalités est fixé à 16h30. [Plan](PLAN.md)

## Contrats

Le TypeScript est strict et les entrées HTTP, profils, runs et réponses du modèle sont validés avec Zod. Une réponse de chapitre invalide déclenche une relance, puis un repli déterministe. La provenance reste visible sur chaque chapitre. Les textes du produit et les documents publics sont en anglais. [Schémas](packages/shared/src/schemas.ts) · [Architecture](docs/ARCHITECTURE.md)

## Livraison

Une branche et une PR couvrent un bloc identifié. `scripts/new-branch.sh` crée la branche depuis `origin/main`. Avant chaque push, les contrôles locaux sont `npm run lint && npm run typecheck && npm test && npm run build`. `scripts/ship.sh` publie la branche, ouvre la PR et active son squash-merge à la réussite du check requis `ci`. Les conflits sont résolus par rebase sur `origin/main`. La branche principale reçoit les changements par PR.

Une intégration dégradée porte `DEGRADED` dans le titre de sa PR. Les valeurs affichées viennent d’un run, de son résumé ou des marts exportés. Les secrets locaux restent dans `.env`, exclu de Git. [Preuves](docs/EVIDENCE.md) · [CI](.github/workflows/ci.yml)

## Matrice · blocks N through Q

Start with the [architecture](docs/matrice/ARCHITECTURE.md), [evidence register](docs/matrice/EVIDENCE.md) and [agent contracts](packages/sim/AGENTS.md). Block N defines the engine and contracts, block O covers personal inputs and reports, block P operates the parallel hosted workers, and block Q models first cancer diagnoses with competing risks. The [verified runs](docs/matrice/VERIFICATION.md) record reproducible examples, timings and compute costs. The [project graph](docs/matrice/graph/README.md) indexes design decisions and research documents. Keep private conversations, job inputs, personal reports, model weights and credentials outside it.

## Matrix public simulator · block R

The production visitor path begins at `/forecast` and uses `/api/lab`, ephemeral Vercel Sandboxes and private Blob receipts. Test a real browser submission with synthetic WhatsApp exports through a downloadable report before shipping a provider change. Keep bearer tickets, local aliases and chat contents out of GitHub, logs and the graph. [Public architecture](docs/matrice/ARCHITECTURE.md)

## Matrix guided profile · block U

Verify a direct-chat import, role edits, on-device microphone transcription and a complete six-step visitor flow when changing the profile. Rebuild the project graph when evidence or data boundaries change. [Profile evidence](docs/matrice/EVIDENCE.md)
