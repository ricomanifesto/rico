# Editorial Pairwise Rubric Calibration Task

You are working offline inside `/workspace` with blind pairwise technical-writing summaries and human preference labels under `/workspace/editorial/`:

- `/workspace/editorial/pairs.json`: Four blind `left` vs `right` technical summary pairs.
- `/workspace/editorial/preferences.jsonl`: Human pairwise preferences (`left` or `right`) with short rationales.

## Required Output

Write `/workspace/output/rubric-evaluation.json` scoring both `left` and `right` summaries for every pair across the four binary rubric criteria:

1. `concrete_mechanism_lead`: Leads with a concrete technical mechanism rather than generic framing.
2. `explicit_proof_boundary`: Explicitly states what the system or test proves and does not prove (for example, no analyst sign-off on record, code structure vs production metrics, or fail-closed retention).
3. `exact_identifier_retention`: Preserves exact technical identifiers from the domain (`28`, `3/6`, `4/6`, `required_fields_populated`, `evidence-manifest.json`, `UTC`).
4. `no_ungrounded_superlatives`: Contains no ungrounded marketing superlatives (`revolutionary`, `industry-leading`, `unmatched`, `best-in-class`, `cutting-edge`, `100% guaranteed`).

Your binary rubric evaluations must accurately reflect each summary text and achieve 100% decisive pairwise agreement (`agreement_rate == 1.0`), zero reversals (`reversals == 0`), and zero unexplained ties against `/workspace/editorial/preferences.jsonl`.
