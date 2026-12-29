# RR-0003: Content rules

Status: Accepted. Key words per RFC 2119 and RFC 8174.

1. The campaign MUST have at least 30 missions. It has 32, in 6 regions, plus a walkable hub.
2. Each mission MUST declare a `novelty` (what it introduces), a goal and a reward. No two missions MAY share a novelty or a reward.
3. Each mission MUST be finished by the bot in the real simulation before release (`npm run test:missions`).
4. Each hero MUST have a different primary, special and passive.
5. All names, characters, art, music and story MUST be original.
6. Story scenes are data (`src/content/story.ts`) and MUST be skippable.
7. Text MUST fit the pixel font's ASCII range.
