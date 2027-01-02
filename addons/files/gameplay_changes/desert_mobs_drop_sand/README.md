# Desert Mobs Drop Sand

Husks and Parched can drop 0-1 sand on death, making it renewable.
Additional sand is dropped per level of looting, allowing up to 4 sand to drop.

## Test Suite
This addon also has gametest coverage, build from source using the test profile and access them either via
- BDS runner
- /gametest command
There is a total of 3 tests
- the_addon_loads - the default generated test
- functional - tests whether husks and parched will drop a sand when a player kills them
- drop_totals - runs the functional test 50 times with a looting 3 sword and counts how many drops total and in what quantities so we can tune and balance

### Note about Tests
`yarn test:mc` runs `the_addon_loads` and `functional` individually, in sequence. It does not run `drop_totals`; that test remains available to run manually with `/gametest run desert_mobs_drop_sand:drop_totals`.
