# Isolated comparison – 2026-12-21

Technical verification of the already existing policies, with no changes to game
rules, deck contents, or opponent decisions in this change set.

- Candidate: `a7e56cf44a70be454ed51bb06dbe54334ead7b7f`
- Immutable baseline: `c58dd5bb2d965528d3a2d1b6277e15a879ea217d`
- Both sides use the candidate rules engine. Opponents always use the baseline policy.
- 23 historical decks, 22 opponents per focused deck, 58 games per opponent
  (29 seed pairs with alternating starting player), 4 focus decks, 2 policy variants.
- Original deck lists compared for exact equality before execution.
- Completed: **10,208 / 10,208**; failures: **0**.
- Verified no duplicate match keys and exact equality of the baseline/candidate
  match keys per focus deck. Card conservation checked after every completed game.

| Focus deck | Baseline wins | Candidate wins | Baseline losses | Candidate losses | Baseline draws | Candidate draws | Baseline deck-out losses | Candidate deck-out losses |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Pidgeot Control | 600 | 654 | 673 | 620 | 3 | 2 | 65 | 60 |
| Regigigas | 476 | 501 | 796 | 773 | 4 | 2 | 36 | 32 |
| Zoroark Toolbox | 405 | 403 | 867 | 866 | 4 | 7 | 88 | 84 |
| Banette | 564 | 548 | 711 | 726 | 1 | 2 | 123 | 138 |

Each row represents 1,276 games per policy. These paired results describe only the
specific pre-existing test policies and seeds; zero failures does not prove
complete rules correctness or optimal opponent behaviour.

## Reproduction

Check out the candidate and immutable baseline into separate directories. Run
from the candidate project with a separate output file for each focus/variant:

```sh
for mode in baseline candidate; do
  for focus in pidgeot-control regigigas zoroark-toolbox banette; do
    node scripts/historical-isolated.mjs /path/to/baseline/site/src 58 \
      "${mode}-${focus}.json" "$mode" "$focus"
  done
done
```

The optional focus argument is supplied by the harness update in this change
set; the rules and policy source remain identical to the candidate SHA.
Output is written atomically, and construction errors are recorded in failure
traces. Each shard may run in a separate process with a unique output path.
