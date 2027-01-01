# Company Line playtest sheet

[Handbook](../README.md) · [Automated baseline](../company-line.md) · [Developer commands](../developer-walkthrough.md) · [Previous 32-site rehearsal](next-build.md)

Run on a disposable profile or [export progress](../player-walkthrough.md#protect-your-save) first. Keep Workshop exports separately. These are **open human checks**. Leave an item unchecked until a person has observed the result. Automated coverage is recorded in the [journal](../journal.md).

## First session

- [ ] Give a new player Break Room without coaching. Record where they first discover digging, an automatic rescue, a flag, planting and extraction. Note if they try to use a Remote charge at the spire.
- [ ] Have them clear Timber! and explain the difference between the booth contract and the three billboards. Ask which part of the results screen they would use to retry.
- [ ] Use a physical controller on 11, 16, 26 and 32. Note warning visibility, deaths before and after the boss, reserves remaining and the time to locate the ship. Repeat a warning with audio muted.
- [ ] On a touch device in portrait, preview a mission, cancel, reopen it and play. In Site workshop pan to a far cell, paint, undo, duplicate a saved slot and complete a test from spawn. Check for accidental paints while scrolling.

## Railway

- [ ] **42**. Let a new player discover a route. On a fresh run try the other route. Rescue the underground worker first in one trial. Only the signal operator before release should satisfy the bonus. Check that cutting the last crane arm drops its load clear of the column.
- [ ] **43 and 44**. Break a light or ladder after a flag. Retry. Terrain returns, but the bonus stays missed. Try the Turnstile with reduced motion, then practice a chosen phase and retry after the kill.
- [ ] **45**. Rescue an optional worker and two train passengers. Check for 2/3 and a locked exit. Rescue the last passenger. In a second run, wipe once and compare the bonus.
- [ ] **46**. Compare high-first and low-first routes, then retry after one and two switches. Time the regroup at the box. Try escaping the trench beside the first freight crossing. Solo NG+ seed 212 is an [automated navigation case](../developer-walkthrough.md#reproduce-a-campaign-case). Record human results separately.
- [ ] **47 and 48**. Retry after restoring all three links before boarding. Watch the rig resume its chase. In the last arena compare damage with the couplers intact and gone. Confirm the final return to Home Turf.

## Crew and persistence

- [ ] On a dedicated protocol 12 relay, keep the guest roster open during host departure. Check launch, map sharing, readiness changes and preservation of a guest's own campaign history. Compare a desktop-hosted room, which ends when its relay closes.
- [ ] Let a spectator take a free seat in Home Turf. Try a full room recovery after a temporary network loss. Verify that a new occupant gets no delayed credit for the departed guest's work.
- [ ] Compare rank III reserve and alternate special before and after a hero swap. Use the same hero on two devices with different choices. Check that the correct uniform and attacks follow each seat.
- [ ] Export a progress file and a separate map, restore both on a test device and check the counts before confirming. In a session-only game, verify that starting over offers an export before discarding unsaved work.

## Record one observation

Copy this block into the playtest log for each issue. Use the exact commit and remove invite codes, passwords and personal save data from any attachment.

```text
Commit and protocol
OS, browser or package, input device and viewport
Site, difficulty, modifiers, hero and number of players
Starting state and actions
Expected result
Observed result
Frequency across attempts
Deaths, wipes, time or position if relevant
Evidence and follow-up
```
