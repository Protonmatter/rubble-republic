# Weight and chaos: design

**Design history** · Approved on 2026-12-29 and implemented in [PR #3](https://github.com/Protonmatter/rubble-republic/pull/3) at `9c105be`. The goals below describe the pre-change build. Later changes to attribution, tools and protected objectives are in the [journal](../../journal.md), [simulation rules](../../rfc/RR-0001-simulation.md) and [current contract rules](../../rfc/RR-0003-content.md).

## Why
The game has the parts of a demolition run and gun, but each part feels flat next to the genre leader: towers drop straight down, enemies never react, every hero hits things the same way, and most rooms are empty. The goal is that every ten seconds something falls over, runs away, or sets off something else.

## Goals
1. Tall structures topple sideways, crush what is under them, and knock over the next one.
2. Shots start chains: hanging loads, fuel tanks, rolling pipes, gas bottles.
3. Enemies react: they jump when surprised, panic, trip, shoot wildly and hit each other.
4. Hits have weight: a short freeze, bodies that tumble, scorch marks, bigger flashes, a low thump.
5. Fourteen heroes with different outlines, gaits and melee moves.
6. Every one of the 32 missions has at least one built-in set piece, weak crowds, and furnished rooms.
7. A closer camera, a smaller HUD, a name splash on hero swap, a drawn mission map.

## Limits
- Same inputs still give the same hash. Rollback, late join and retry keep working.
- 60 frames per second, and a simulation step far below its 1 ms budget.
- A bot still finishes all 32 missions.
- Original names, art, words and sounds only.

## Approaches considered
- **A. Rigid body physics library.** Most freedom, but floating point solvers are hard to keep identical across machines, and rollback would have to copy their whole state. Rejected.
- **B. Cosmetic toppling.** Tiles vanish and the client plays an animation. Cheap, but a falling tower would not hurt anyone. Rejected.
- **C. One rotating group per structure, in the simulation (chosen).** A falling group gains a pivot and an angle. Rotation uses the existing sine table, so it is exact everywhere. Cells crush, then become rubble.

## Rules
### Toppling
- A structure is a connected set of built tiles (wood, brick, steel, glass, concrete, grate, bounce, crate, TNT, oil). Natural ground, bedrock and doors anchor it.
- After a tile breaks, the part above the break is checked. If it is slender (at least 5 rows, taller than 1.2 times its width, 6 to 260 tiles) and its centre of mass is outside its remaining supports, it topples towards that side.
- If a slender structure loses all support at once, it topples away from the nearest hero. Anything wider still drops straight down.
- A structure over a marked booth never topples. That contract needs both feet cut.
- Topple starts slowly, with a creak, so there is time to move. It is lethal only after it is moving.
- It breaks weaker tiles it hits. If it hits another slender structure, that one topples the same way.
- It ends when it is flat or meets something it cannot break. About half its tiles stay as loose rubble.
- People standing on it are thrown.

### Chains
- `load`: a hanging crate on a rope. Shooting the rope or the crate drops it. It crushes and breaks the floor.
- `tank`: a fuel tank. When hit it hisses for under a second, then explodes with a large radius.
- `roller`: strapped pipes. When hit they roll away from the shooter and flatten enemies only.
- A `porter` enemy carries a gas bottle that flies off lit when he dies.

### Enemies
- `fear` counts down a panic. A nearby death by blast, an explosion, fire, or a falling structure causes it. People only: machines, bugs, bosses and guards behind shields keep their nerve.
- A panicking enemy runs from the cause, ignores ledges, sometimes trips, and sometimes fires wildly. Wild shots hurt anyone, including friends.
- `temp` is a new one-hit crowd enemy with a slow, short-range shot.

### Grab and throw
- Tap Melee to strike. Hold it for 6 ticks beside a small enemy to lift him. Release to throw. Up throws high.
- A thrown enemy hurts what he hits. Carrying lasts 2 seconds at most.

### Hero melee
Each hero has one entry in a table: reach, damage, tile damage, launch, and one special effect. All can dig.

### Freeze
- A counter `stop` skips the simulation for 2 to 4 ticks after a large blast, a throw hit, a melee kill or a boss phase, at most once every 24 ticks. It is part of the state, so online play agrees.

### Client only
Bodies, blood and scorch marks, furniture, plants, flashes, dust, camera kick. None of it feeds back into the simulation.

## Checks
Unit tests per rule, clone and hash tests with all systems active, all missions by bot, the Normal difficulty report against the previous one, the online test, frame cost, and before and after screenshots.
