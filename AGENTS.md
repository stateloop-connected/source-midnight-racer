# Working on Midnight Racer

Use Node 22.13 or newer within the Node 22 LTS line, or Node 24 or newer. Install locked dependencies with `npm ci`.

- Keep simulation state in `src/core`, driving math in `src/physics`, catalogs in `src/data`, drawing in `src/rendering`, and markup in `src/ui`. User settings, audio, and persistence live in `src/systems`.
- Keep simulation deterministic. Take time and input as arguments. Rendering randomness is safe for presentation effects. Test race rules with fixed steps.
- Track measurements use meters and seconds. Player and NPC horizontal position is normalized to the half-width of the road. Setups and results are typed in `RaceTypes.ts`.
- Change profile writes through `SaveManager`. If changing saved fields, update the runtime validator and defaults. Bump the schema and write a migration when older saves require conversion.
- Use original or appropriately licensed static assets with relative URLs. Keep built gameplay self-contained.
- Validate changes with `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build`. For browser changes, run `npm run test:e2e` against a fresh production build. Run `npm run format` before committing.
- Update `docs/IMPLEMENTATION_STATUS.md` after milestones and record material validation changes in `docs/TEST_REPORT.md`. Create a local checkpoint after each validated milestone.
- The Pages workflow publishes only on a manual dispatch. Explicit owner approval is required for any external deployment or creating a remote repository on their behalf.
