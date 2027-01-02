# Rubble Republic handbook

[Game overview and download instructions](../README.md) · [What changed](journal.md) · [Company Line verification](company-line.md)

**Company Line baseline** · [45b5056](https://github.com/Protonmatter/rubble-republic/commit/45b5056d170f68c3162ee36d7343e6196addd45b) · 48 sites across eight regions · 18 heroes · 13 bosses · multiplayer protocol 12

## Play

| I want to… | Start here |
| --- | --- |
| Get through my first run | [First launch, controls and Break Room](player-walkthrough.md) |
| Check a mission or unlock | [48 routes, contracts and rewards](campaign-walkthrough.md) |
| Choose a hero or learn a boss | [Loadouts, mastery and boss practice](crew.md) |
| Play with friends | [Same screen, home networks and internet](play-together.md) |
| Set up an Xbox or PlayStation controller | [Pairing](play-together.md#pair-a-controller) and [button map](play-together.md#button-guide) |
| Join on mobile | [Phone and tablet setup](play-together.md#open-the-game) and [touch controls](play-together.md#touch-controls) |
| Test a custom map | [Site workshop](player-walkthrough.md#build-and-share-a-practice-site) |
| Move to a different device | [Save, export and recovery](player-walkthrough.md#protect-your-save) |
| Return after Docklands | [Railway changes and compatibility](company-line.md) |

## Host and release

- [Run a multiplayer relay](hosting.md) compares a fixed-price VM, Compute Engine and Cloud Run and includes deployment and recovery steps.
- [Five Archify diagrams](archify/README.md) trace input, rollback, online rooms, hosting and the release pipeline to source.
- [Release review](release-readiness.md) lists test evidence, remaining checks and launch criteria.

## Develop and test

1. [Run the game and follow one change](developer-walkthrough.md). The example traces site 46 from its builder through a checkpoint to a regression test.
2. [Check the gameplay contracts](rfc/RR-0001-simulation.md), [rollback and relay](rfc/RR-0002-netcode.md), [mission and record rules](rfc/RR-0003-content.md) and [art pipeline](rfc/RR-0004-art-pipeline.md).
3. [Rebuild the art and printable guide](republic-art.md). [Reproduce the full campaign matrices](company-line.md#balance-and-validation) before comparing balance figures.
4. [Run a human playtest](playtests/company-line.md) and record the platform, seed or mission and observed result. Separate measured bot results from human feedback.

## Records and older designs

The [project journal](journal.md) maps the seven merged pull requests to their source revisions. Use the historical documents below to understand a decision or reproduce its original test. Their counts and old protocols describe that revision.

| Milestone | Design and implementation records |
| --- | --- |
| Original campaign | [Design](superpowers/specs/2026-12-28-rubble-republic-design.md) · [Implementation](superpowers/plans/2026-12-28-rubble-republic.md) |
| Demolition and co-op | [Playtest plan](superpowers/plans/2026-12-29-demolition-playtest.md) · [Weight and chaos](superpowers/specs/2026-12-29-weight-and-chaos-design.md) |
| Recovery and contract fixes | [32-site rehearsal and timing reports](playtests/next-build.md) |
| Docklands and Republic Art | [40-site plan](superpowers/plans/2026-12-30-docklands.md) · [Art comparison](republic-art.md#campaign-comparison-against-e9b22c6) |
| Company Line and railway expansion | [48-site comparison](company-line.md) · [Latest playtest sheet](playtests/company-line.md) |
