export type EvaluationFigureId = "blocking-gate" | "judge-calibration" | "causal-state-binding" | "pipeline-pruning";

type EvaluationViewMode =
  | { readonly kind: "overview" }
  | { readonly kind: "step"; readonly stepIndex: number }
  | { readonly kind: "node"; readonly nodeId: string };

export interface EvaluationStepperState {
  readonly mode: EvaluationViewMode;
  readonly isPlaying: boolean;
  readonly userLatched: boolean;
}

interface EvaluationStepSpec {
  readonly number: number;
  readonly key: string;
  readonly shortLabel: string;
  readonly badge: string;
  readonly summary: string;
  readonly codeToken: string;
  readonly activeTargets: readonly string[];
}

interface EvaluationNodeSpec {
  readonly id: string;
  readonly label: string;
  readonly badge: string;
  readonly summary: string;
  readonly codeToken: string;
  readonly activeTargets: readonly string[];
}

export interface EvaluationFigureSpec {
  readonly id: EvaluationFigureId;
  readonly figureNumber: 1 | 2;
  readonly desktopHeading: string;
  readonly mobileHeading: string;
  readonly domainChip: string;
  readonly mobileChip: string;
  readonly overviewBadge: string;
  readonly overviewSummary: string;
  readonly overviewCodeToken: string;
  readonly steps: readonly EvaluationStepSpec[];
  readonly nodes: readonly EvaluationNodeSpec[];
}

export interface EvaluationRuleFigureSpec extends EvaluationFigureSpec {
  readonly ruleLabel: string;
  readonly desktopRuleHtml: string;
  readonly mobileRuleLines: readonly [string, string];
}

export type EvaluationStepperAction =
  | { readonly type: "viewport-enter"; readonly reducedMotion: boolean }
  | { readonly type: "viewport-leave" }
  | { readonly type: "page-hidden" }
  | { readonly type: "tick" }
  | { readonly type: "toggle-play" }
  | { readonly type: "select-overview" }
  | { readonly type: "select-step"; readonly stepIndex: number }
  | { readonly type: "select-node"; readonly nodeId: string }
  | { readonly type: "step-delta"; readonly delta: -1 | 1 };

export interface EvaluationPresentation {
  readonly badge: string;
  readonly summary: string;
  readonly codeToken: string;
  readonly isOverview: boolean;
  readonly activeStepIndex: number | null;
  readonly activeStepNumber: number | null;
  readonly activeNodeId: string | null;
  readonly isPlaying: boolean;
  readonly activeTargets: ReadonlySet<string>;
}

const CALIBRATION_AUTOMATED_PATH = [
  "record-automated",
  "wire-automated-risers",
  "node-section-consistency",
  "wire-deck-to-status",
  "node-automated-status",
  "wire-gate-port",
] as const;

const CALIBRATION_REVIEWED_PATH = [
  "record-analyst",
  "wire-analyst-stem",
  "wire-reviewed-branch",
  "node-reviewed-deck",
  "wire-review-port",
] as const;

const CALIBRATION_UNREVIEWED_PATH = [
  "record-analyst",
  "wire-analyst-stem",
  "wire-unreviewed-tbar",
  "node-unreviewed-excluded",
  "strip-unreviewed",
  "calibration-rule-bar",
] as const;

const CALIBRATION_MATCHED_TARGETS = ["wire-matched-verdict", "node-matched-verdict", "matrix-headers"] as const;

const CALIBRATION_FALSE_PASS_TARGETS = [
  "wire-false-pass-gate",
  "wire-cross-gutter",
  "node-false-pass-gate",
  "matrix-headers",
  "cell-false-pass",
  "formula-false-pass",
  "calibration-rule-bar",
] as const;

const CAUSAL_COL_HEADERS = ["col-header-overwrite", "col-header-atomic"] as const;

const CAUSAL_LEFT_SEVERED = ["left-step2", "wire-left-2-to-3", "wire-severed-binding", "left-step3"] as const;

const CAUSAL_LEFT_SERVED_TAIL = [
  "wire-severed-binding",
  "left-step3",
  "wire-left-served",
  "left-served",
  "callout-left-bleed",
] as const;

const CAUSAL_RIGHT_BINDING = ["right-step1", "wire-spine-1-to-2", "wire-binds-1", "right-step2"] as const;

const CAUSAL_RIGHT_SERVED_TAIL = [
  "atomic-commit-box",
  "right-step3",
  "wire-proj-seq2",
  "wire-proj-seq3",
  "right-served",
] as const;

const PRUNING_PREFLIGHT_INPUTS = [
  "input-cdn-descriptor",
  "input-git-cas",
  "wire-inputs-to-preflight",
  "node-host-preflight",
] as const;

const PRUNING_BRANCH_RAILS = [
  "pruning-header",
  "rail-gate1",
  "rail-gate2",
  "rail-result",
  "node-host-preflight",
] as const;

const PRUNING_SETTLED_TAIL = [
  "wire-branch-prune",
  "badge-cond-prune",
  "node-pruned-synthesis",
  "node-outcome-skip",
] as const;

const PRUNING_RECOVER_TAIL = [
  "wire-branch-recover",
  "badge-cond-recover",
  "node-resume-pub",
  "node-outcome-seal",
] as const;

const PRUNING_NOVEL_TAIL = [
  "wire-branch-novel",
  "badge-cond-novel",
  "node-manifest-hash",
  "wire-hash-changed",
  "node-outcome-synthesize",
] as const;

export const BLOCKING_GATE_FIGURE_SPEC: EvaluationRuleFigureSpec = {
  id: "blocking-gate",
  figureNumber: 1,
  desktopHeading: "FIGURE 1 · BLOCKING VS. ADVISORY GATE",
  mobileHeading: "FIGURE 1 · BLOCKING GATE",
  domainChip: "FORENSIC ARTIFACTS",
  mobileChip: "6 CHECKS",
  overviewBadge: "ALL 6 CHECKS · FULL COMPARISON",
  overviewSummary:
    "Select a stage or click any check row to trace why SentrySearch rejects the 4/6 rewrite and keeps the 3/6 original.",
  overviewCodeToken: "forensicArtifacts · 2 blocking + 4 advisory checks",
  ruleLabel: "GATE RULE",
  desktopRuleHtml:
    "Rewrite replaces original only when <code>checks_passed</code> increases AND <code>blocking_failures</code> does not increase.",
  mobileRuleLines: ["Accept rewrite only if more checks pass", "and blocking failures do not increase."],
  steps: [
    {
      number: 1,
      key: "deterministic",
      shortLabel: "1. Deterministic",
      badge: "STEP 1 OF 4 · DETERMINISTIC CHECKS",
      summary:
        "Before calling a model, deterministic checks verify required fields and placeholder text; the rewrite fixes missing fields.",
      codeToken: "DET · required_fields_populated (FAIL -> PASS) · no_placeholder_filler",
      activeTargets: ["orig-header", "cand-header", "advisory-tier-header", "row-required-fields", "row-no-filler"],
    },
    {
      number: 2,
      key: "advisory-llm",
      shortLabel: "2. Advisory LLM",
      badge: "STEP 2 OF 4 · ADVISORY MODEL CHECKS",
      summary:
        "Advisory model checks score investigative context; the rewrite explains the registry key and raises total passed checks from 3/6 to 4/6.",
      codeToken: "LLM · advisory · investigative_meaning (FAIL -> PASS) · 4/6 passed",
      activeTargets: [
        "orig-header",
        "cand-header",
        "advisory-tier-header",
        "row-investigative-meaning",
        "row-multi-surface",
      ],
    },
    {
      number: 3,
      key: "blocking-regression",
      shortLabel: "3. Blocking break",
      badge: "STEP 3 OF 4 · BLOCKING ARTIFACT REGRESSION",
      summary:
        "Blocking checks verify evidentiary grounding; mutating the registry path away from the linked write-up introduces a blocking failure.",
      codeToken: "LLM · blocking · concrete_artifacts (PASS -> FAIL) · blocking 0 -> 1",
      activeTargets: [
        "orig-header",
        "cand-header",
        "blocking-tier-header",
        "row-concrete-artifacts",
        "row-admissible-sourcing",
        "wire-blocking-regression",
      ],
    },
    {
      number: 4,
      key: "gate-verdict",
      shortLabel: "4. Gate verdict",
      badge: "STEP 4 OF 4 · MONOTONIC GATE VERDICT",
      summary:
        "Because blocking_failures increased from 0 to 1, SentrySearch rejects the 4/6 rewrite and retains the 3/6 original section.",
      codeToken: "checks_passed (3 -> 4) AND blocking_failures (0 -> 1) -> KEPT ORIGINAL",
      activeTargets: [
        "orig-header",
        "cand-header",
        "row-concrete-artifacts",
        "wire-blocking-regression",
        "orig-outcome",
        "cand-outcome",
        "gate-rule-bar",
      ],
    },
  ],
  nodes: [
    {
      id: "concrete-artifacts",
      label: "Inspect Concrete forensic artifacts check",
      badge: "BLOCKING CHECK · LLM EVALUATOR",
      summary:
        "Verifies cited indicators match the linked research; the rewrite mutates the registry path, causing a blocking PASS -> FAIL regression.",
      codeToken: "blocking · LLM · PASS -> FAIL (rejects rewrite)",
      activeTargets: [
        "blocking-tier-header",
        "row-concrete-artifacts",
        "wire-blocking-regression",
        "orig-outcome",
        "cand-outcome",
        "gate-rule-bar",
      ],
    },
    {
      id: "admissible-sourcing",
      label: "Inspect Admissible artifact sourcing check",
      badge: "BLOCKING CHECK · LLM EVALUATOR",
      summary:
        "Confirms forensic indicators trace to admissible evidence sources; both original and rewrite pass this blocking requirement.",
      codeToken: "blocking · LLM · PASS -> PASS (0 failures)",
      activeTargets: ["blocking-tier-header", "row-admissible-sourcing"],
    },
    {
      id: "investigative-meaning",
      label: "Inspect Investigative meaning explained check",
      badge: "ADVISORY CHECK · LLM EVALUATOR",
      summary:
        "Evaluates whether the prose explains what finding the indicator tells an analyst; the rewrite turns FAIL into PASS, but advisory gains cannot offset a blocking failure.",
      codeToken: "advisory · LLM · FAIL -> PASS (+1 check passed)",
      activeTargets: ["advisory-tier-header", "row-investigative-meaning", "cand-header"],
    },
    {
      id: "required-fields",
      label: "Inspect Required fields populated check",
      badge: "ADVISORY CHECK · DETERMINISTIC",
      summary:
        "Deterministic structural check verifying all required section fields are populated without calling a language model.",
      codeToken: "advisory · DET · required_fields_populated (FAIL -> PASS)",
      activeTargets: ["advisory-tier-header", "row-required-fields", "cand-header"],
    },
    {
      id: "no-filler",
      label: "Inspect No placeholder filler check",
      badge: "ADVISORY CHECK · DETERMINISTIC",
      summary: "Deterministic text scan rejecting placeholder or template filler tokens before model evaluation runs.",
      codeToken: "advisory · DET · no_placeholder_filler (PASS -> PASS)",
      activeTargets: ["advisory-tier-header", "row-no-filler"],
    },
    {
      id: "multi-surface",
      label: "Inspect Multi-surface artifact coverage check",
      badge: "ADVISORY CHECK · LLM EVALUATOR",
      summary:
        "Checks whether artifacts span multiple host or network telemetry surfaces when supported by the source material; unchanged in both versions.",
      codeToken: "advisory · LLM · FAIL -> FAIL (unchanged)",
      activeTargets: ["advisory-tier-header", "row-multi-surface"],
    },
  ],
};

export const JUDGE_CALIBRATION_FIGURE_SPEC: EvaluationRuleFigureSpec = {
  id: "judge-calibration",
  figureNumber: 2,
  desktopHeading: "FIGURE 2 · EVALUATOR-ANALYST CALIBRATION",
  mobileHeading: "FIGURE 2 · CALIBRATION",
  domainChip: "JUDGE × ANALYST",
  mobileChip: "2×2 MATRIX",
  overviewBadge: "DUAL-STREAM ROUTING & 2×2 MATRIX",
  overviewSummary:
    "Select a stage or click any calibration cell to trace how automated gate statuses and analyst dispositions route into agreement and false-pass rates.",
  overviewCodeToken: "build_judge_calibration · calibrated_count vs uncalibrated_evaluated_count",
  ruleLabel: "CALIBRATION RULE",
  desktopRuleHtml:
    "Exclude <code>unreviewed</code> reports from rates; inspect <code>false_pass</code> (cleared, then flagged) first.",
  mobileRuleLines: ["Exclude unreviewed reports from rates;", "inspect false_pass findings first."],
  steps: [
    {
      number: 1,
      key: "separate-ledgers",
      shortLabel: "1. Ledgers",
      badge: "STEP 1 OF 5 · SEPARATE RECORD LEDGERS",
      summary:
        "SentrySearch records automated gate checks and human analyst dispositions in separate fields so automated pass counts never imply human sign-off.",
      codeToken: "ReportAnalyticsRecord · automated checks != analyst review",
      activeTargets: ["record-automated", "record-analyst"],
    },
    {
      number: 2,
      key: "automated-stream",
      shortLabel: "2. Gate stream",
      badge: "STEP 2 OF 5 · AUTOMATED GATE STREAM",
      summary:
        "Deterministic checks, binary LLM section gates, and four cross-section consistency checks combine into reviewable or needs_attention.",
      codeToken: "DET + LLM + 4 consistency checks -> reviewable | needs_attention",
      activeTargets: [...CALIBRATION_AUTOMATED_PATH],
    },
    {
      number: 3,
      key: "exclusion-barrier",
      shortLabel: "3. Exclusion",
      badge: "STEP 3 OF 5 · UNREVIEWED EXCLUSION BARRIER",
      summary:
        "Reports with no analyst decision stop at the T-bar exclusion barrier and route to uncalibrated_evaluated_count rather than calibrated_count.",
      codeToken: "unreviewed -> uncalibrated_evaluated_count (excluded from rates)",
      activeTargets: [...CALIBRATION_UNREVIEWED_PATH],
    },
    {
      number: 4,
      key: "calibrated-agreement",
      shortLabel: "4. Agreement",
      badge: "STEP 4 OF 5 · CALIBRATED AGREEMENT MATRIX",
      summary:
        "Reviewed reports join at GATE and REVIEW; matching outcomes populate true_pass and true_flag to form agreement_rate.",
      codeToken: "agreement_rate = (true_pass + true_flag) / calibrated_count",
      activeTargets: [
        "node-automated-status",
        "wire-gate-port",
        "wire-reviewed-branch",
        "node-reviewed-deck",
        "wire-review-port",
        ...CALIBRATION_MATCHED_TARGETS,
        "cell-true-pass",
        "cell-true-flag",
        "formula-agreement",
      ],
    },
    {
      number: 5,
      key: "false-pass-triage",
      shortLabel: "5. False pass",
      badge: "STEP 5 OF 5 · PRIORITY FALSE-PASS INSPECTION",
      summary:
        "Reports cleared as reviewable by the gate and subsequently flagged needs_revision or rejected by an analyst isolate into false_pass for first inspection.",
      codeToken: "false_pass_rate = false_pass / calibrated_count · INSPECT FIRST",
      activeTargets: [
        "node-automated-status",
        "wire-gate-port",
        "wire-reviewed-branch",
        "node-reviewed-deck",
        "wire-review-port",
        ...CALIBRATION_FALSE_PASS_TARGETS,
      ],
    },
  ],
  nodes: [
    {
      id: "false_pass",
      label: "Inspect false_pass calibration cell",
      badge: "MATRIX CELL · INSPECT FIRST",
      summary:
        "Automated gate marked the report reviewable, then an analyst flagged needs_revision or rejected; highest-priority gap to inspect.",
      codeToken: "reviewable + (needs_revision | rejected) -> false_pass_rate",
      activeTargets: [...CALIBRATION_AUTOMATED_PATH, ...CALIBRATION_REVIEWED_PATH, ...CALIBRATION_FALSE_PASS_TARGETS],
    },
    {
      id: "true_pass",
      label: "Inspect true_pass calibration cell",
      badge: "MATRIX CELL · CALIBRATED AGREEMENT",
      summary:
        "Automated gate marked the report reviewable and the reviewing analyst accepted it; contributes to numerator of agreement_rate.",
      codeToken: "reviewable + accepted -> true_pass (agreement_rate)",
      activeTargets: [
        ...CALIBRATION_AUTOMATED_PATH,
        ...CALIBRATION_REVIEWED_PATH,
        ...CALIBRATION_MATCHED_TARGETS,
        "cell-true-pass",
        "formula-agreement",
      ],
    },
    {
      id: "false_flag",
      label: "Inspect false_flag calibration cell",
      badge: "MATRIX CELL · CONSERVATIVE GATE FLAG",
      summary:
        "Automated gate flagged needs_attention, while the reviewing analyst accepted the report; included in calibrated_count denominator.",
      codeToken: "needs_attention + accepted -> false_flag (conservative flag)",
      activeTargets: [
        "node-automated-status",
        "wire-gate-port",
        "node-reviewed-deck",
        "wire-review-port",
        "matrix-headers",
        "cell-false-flag",
        "formula-agreement",
      ],
    },
    {
      id: "true_flag",
      label: "Inspect true_flag calibration cell",
      badge: "MATRIX CELL · CALIBRATED AGREEMENT",
      summary:
        "Automated gate flagged needs_attention and the analyst concurred with needs_revision or rejected; contributes to agreement_rate.",
      codeToken: "needs_attention + (needs_revision | rejected) -> true_flag (agreement_rate)",
      activeTargets: [
        ...CALIBRATION_AUTOMATED_PATH,
        ...CALIBRATION_REVIEWED_PATH,
        ...CALIBRATION_MATCHED_TARGETS,
        "cell-true-flag",
        "formula-agreement",
      ],
    },
    {
      id: "unreviewed",
      label: "Inspect unreviewed exclusion barrier",
      badge: "EXCLUSION BARRIER · UNCALIBRATED",
      summary:
        "Unreviewed reports halt before joining the 2x2 matrix and increment uncalibrated_evaluated_count so unreviewed volume never skews rates.",
      codeToken: "unreviewed -> uncalibrated_evaluated_count (outside calibrated_count)",
      activeTargets: [...CALIBRATION_UNREVIEWED_PATH],
    },
  ],
};

export const CAUSAL_STATE_BINDING_FIGURE_SPEC: EvaluationFigureSpec = {
  id: "causal-state-binding",
  figureNumber: 1,
  desktopHeading: "FIGURE 1 · CAUSAL STATE BINDING",
  mobileHeading: "FIGURE 1 · CAUSAL STATE BINDING",
  domainChip: "GIT CAS & SQL",
  mobileChip: "1 COMMIT",
  overviewBadge: "ALL 4 STAGES · CAUSAL STATE COMPARISON",
  overviewCodeToken: "mutable row overwrite vs. atomic event + read view",
  overviewSummary:
    "Select a stage or click any highlighted mechanism to trace why in-place overwrites bleed prior human approvals onto unreviewed runs while a same-commit log and read view keep causal binding intact.",
  steps: [
    {
      number: 1,
      key: "initial-run",
      shortLabel: "1. Initial run",
      badge: "STAGE 1 OF 4 · INITIAL EVALUATION",
      codeToken: "attempt: 1 | pending  vs.  seq 1 · eval #1 -> view @ seq 1",
      summary:
        "Run #1 finishes awaiting sign-off. A single mutable row and an append-only log with its sealed projection look equivalent before retries or re-evaluation occur.",
      activeTargets: [...CAUSAL_COL_HEADERS, "step-axis-1", "left-step1", "right-step1"],
    },
    {
      number: 2,
      key: "human-signoff",
      shortLabel: "2. Human sign-off",
      badge: "STAGE 2 OF 4 · HUMAN APPROVAL BINDING",
      codeToken: "attempt: 1 | accepted  vs.  seq 2 · ok (#1) [binds #1]",
      summary:
        "An analyst approves Run #1. In-place mutation overwrites the row status directly, whereas sequence event 2 explicitly binds approval to attempt #1 without mutating sequence 1.",
      activeTargets: [
        ...CAUSAL_COL_HEADERS,
        "step-axis-1",
        "step-axis-2",
        "left-step1",
        "wire-left-1-to-2",
        "left-step2",
        ...CAUSAL_RIGHT_BINDING,
      ],
    },
    {
      number: 3,
      key: "reevaluation-commit",
      shortLabel: "3. Re-evaluation",
      badge: "STAGE 3 OF 4 · SEVERED OVERWRITE VS. ATOMIC COMMIT",
      codeToken: "attempt:=2 | accepted (severed)  vs.  1 GIT CAS OR SQL COMMIT",
      summary:
        "Eval #2 runs. Rewriting attempt:=2 in place severs which attempt was approved (or erases #1 if cleared), while one SQL transaction or Git CAS push appends seq 3 alongside the updated view.",
      activeTargets: [
        ...CAUSAL_COL_HEADERS,
        "step-axis-2",
        "step-axis-3",
        ...CAUSAL_LEFT_SEVERED,
        "right-step2",
        "wire-spine-2-to-3",
        "atomic-commit-box",
        "right-step3",
        "wire-proj-seq3",
      ],
    },
    {
      number: 4,
      key: "served-read-view",
      shortLabel: "4. Served view",
      badge: "STAGE 4 OF 4 · SERVED READ STATE",
      codeToken: "attempt: 2 | accepted !  vs.  #2: review | #1: ok",
      summary:
        "Readers querying the mutable slot see stale approval bleeding onto unreviewed attempt #2. The synced read view serves fast single-query reads with #2 marked for review and #1 preserved.",
      activeTargets: [
        ...CAUSAL_COL_HEADERS,
        "step-axis-3",
        "step-axis-served",
        ...CAUSAL_LEFT_SERVED_TAIL,
        ...CAUSAL_RIGHT_SERVED_TAIL,
        "callout-right-log",
        "callout-right-view",
      ],
    },
  ],
  nodes: [
    {
      id: "severed_overwrite",
      label: "Inspect in-place overwrite and severed approval binding",
      badge: "FAILURE MODE · SEVERED APPROVAL BINDING",
      codeToken: "UPDATE reports SET attempt = 2 -- leaves accepted attached",
      summary:
        "Overwriting one row in place forces a lossy choice: keeping the status carries old human sign-off onto unreviewed findings, while resetting it erases prior judgments and lets expired leases clobber newer runs.",
      activeTargets: ["col-header-overwrite", "step-axis-2", "step-axis-3", ...CAUSAL_LEFT_SEVERED],
    },
    {
      id: "stale_served_view",
      label: "Inspect corrupted mutable served state",
      badge: "SERVED DEFECT · STALE SIGN-OFF BLEED",
      codeToken: "attempt: 2 | accepted ! (unreviewed attempt served as approved)",
      summary:
        "Downstream consumers reading the mutable row cannot tell that accepted bound to attempt #1 rather than attempt #2.",
      activeTargets: ["col-header-overwrite", "step-axis-3", "step-axis-served", ...CAUSAL_LEFT_SERVED_TAIL],
    },
    {
      id: "backward_binding",
      label: "Inspect seq 2 causal binding to attempt 1",
      badge: "CAUSAL SPINE · EXPLICIT ATTEMPT BINDING",
      codeToken: "seq 2 · ok (#1) -> binds #1 (view @ seq 2 sealed)",
      summary:
        "Appending sequence 2 records human sign-off against attempt #1 specifically, leaving sequence 1 and its historical projection sealed.",
      activeTargets: ["col-header-atomic", "step-axis-1", "step-axis-2", ...CAUSAL_RIGHT_BINDING, "callout-right-log"],
    },
    {
      id: "atomic_commit",
      label: "Inspect same-commit event log and read view transaction",
      badge: "ATOMIC BOUNDARY · 1 GIT CAS OR SQL COMMIT",
      codeToken: "SentrySearch SQL tx (reports + transition) | SentryDigest Git CAS",
      summary:
        "No message broker or replay worker is required: one PostgreSQL transaction or compare-and-set Git push commits sequence 3 and the current read view together.",
      activeTargets: [
        "col-header-atomic",
        "step-axis-3",
        "step-axis-served",
        "wire-spine-2-to-3",
        ...CAUSAL_RIGHT_SERVED_TAIL,
        "callout-right-log",
      ],
    },
    {
      id: "synced_read_view",
      label: "Inspect synced read view projection",
      badge: "SERVED PROJECTION · FAST CAUSAL READ VIEW",
      codeToken: "#2: review | #1: ok (0-token preflight & single-row SQL reads)",
      summary:
        "The materialized read view keeps reads fast while preserving both facts simultaneously: attempt #2 awaits review while attempt #1 retains its verified sign-off.",
      activeTargets: [
        "col-header-atomic",
        "step-axis-2",
        "step-axis-3",
        "step-axis-served",
        "right-step2",
        ...CAUSAL_RIGHT_SERVED_TAIL,
        "callout-right-view",
      ],
    },
  ],
};

export const PIPELINE_PRUNING_FIGURE_SPEC: EvaluationFigureSpec = {
  id: "pipeline-pruning",
  figureNumber: 2,
  desktopHeading: "FIGURE 2 · CAUSAL PIPELINE PRUNING",
  mobileHeading: "FIGURE 2 · CAUSAL PIPELINE PRUNING",
  domainChip: "0-TOKEN PREFLIGHT",
  mobileChip: "0-TOKEN PREFLIGHT",
  overviewBadge: "ALL 3 ROUTES · PREFLIGHT & HASH GATES",
  overviewCodeToken: "descriptor.json + Git CAS log -> check_schedule_preflight.mjs",
  overviewSummary:
    "Select a stage or click any gate or branch to trace how static security pipelines prune settled digests at zero tokens, recover interrupted runs without re-calling models, and gate novel feeds with plain SHA-256 hashes.",
  steps: [
    {
      number: 1,
      key: "upstream-preflight",
      shortLabel: "1. Preflight",
      badge: "STAGE 1 OF 5 · UPSTREAM STATE & HOST PREFLIGHT",
      codeToken: "_release/descriptor.json + Git CAS state.json -> check_schedule_preflight.mjs",
      summary:
        "Before booting containers or exposing model API keys, a lightweight host job compares the live CDN release descriptor against the orphan Git CAS publication-state branch.",
      activeTargets: ["pruning-header", "rail-inputs", "rail-gate1", ...PRUNING_PREFLIGHT_INPUTS],
    },
    {
      number: 2,
      key: "settled-prune",
      shortLabel: "2. 0-token skip",
      badge: "STAGE 2 OF 5 · SETTLED DIGEST PRUNING",
      codeToken: "digest == completed -> PRUNED · 0 TOKENS -> Skip cycle",
      summary:
        "When the live CDN and Git CAS log confirm the current window is already completed, preflight records a receipt and skips container startup and model calls at zero tokens.",
      activeTargets: [...PRUNING_BRANCH_RAILS, ...PRUNING_SETTLED_TAIL],
    },
    {
      number: 3,
      key: "crash-recovery",
      shortLabel: "3. Recovery",
      badge: "STAGE 3 OF 5 · INTERRUPTED BUILD RECOVERY",
      codeToken: "invoked (unfinished) -> resume-publication -> Seal live (0 new tokens)",
      summary:
        "If an earlier runner died after model invocation, preflight routes into resume-publication: reusing the committed build artifact, verifying live CDN serving, and sealing completed without re-calling a model.",
      activeTargets: [...PRUNING_BRANCH_RAILS, ...PRUNING_RECOVER_TAIL],
    },
    {
      number: 4,
      key: "novel-feed-hash",
      shortLabel: "4. SHA-256",
      badge: "STAGE 4 OF 5 · NOVEL FEED & PLAIN HASH DEDUP",
      codeToken: "new release_key -> pretriage / manifest SHA-256 -> Synthesize + CAS commit",
      summary:
        "Only an unsealed release key passes admission. Plain SHA-256 candidate and manifest hashes then short-circuit unchanged feed payloads before paid synthesis runs and appends the next Git CAS segment.",
      activeTargets: [...PRUNING_BRANCH_RAILS, ...PRUNING_NOVEL_TAIL],
    },
    {
      number: 5,
      key: "event-log-boundary",
      shortLabel: "5. Boundary",
      badge: "STAGE 5 OF 5 · WHERE EVENT SOURCING STOPS",
      codeToken: "Event log: admission & crash recovery  |  Plain SHA-256: synthesis dedup",
      summary:
        "The causal log governs only cross-run admission and crash recovery (paths 1 and 2). Inside an admitted run, plain content hashes gate synthesis and pure static sites need no event log at all.",
      activeTargets: [
        "pruning-header",
        "rail-gate2",
        "rail-result",
        "node-pruned-synthesis",
        "node-outcome-skip",
        "node-resume-pub",
        "node-outcome-seal",
        "node-manifest-hash",
        "wire-hash-changed",
        "node-outcome-synthesize",
        "callout-event-boundary",
        "callout-hash-boundary",
      ],
    },
  ],
  nodes: [
    {
      id: "host_preflight",
      label: "Inspect check_schedule_preflight.mjs host gate",
      badge: "GATE 1 · HOST PREFLIGHT ADMISSION",
      codeToken: "scripts/check_schedule_preflight.mjs (CDN descriptor vs. Git CAS)",
      summary:
        "Runs on the host ahead of container setup and model credentials, classifying each scheduled backup cycle into settled skip, crash recovery, or new release admission.",
      activeTargets: [
        "rail-inputs",
        "rail-gate1",
        ...PRUNING_PREFLIGHT_INPUTS,
        "badge-cond-prune",
        "badge-cond-recover",
        "badge-cond-novel",
      ],
    },
    {
      id: "settled_prune",
      label: "Inspect settled digest zero-token pruning path",
      badge: "PATH 1 · ZERO-TOKEN SETTLED PRUNE",
      codeToken: "digest == completed -> Skip cycle · 0 tokens",
      summary:
        "Matches live CDN _release/descriptor.json against the completed Git CAS transition so backup schedules cost zero model tokens when primary publication already settled.",
      activeTargets: [...PRUNING_PREFLIGHT_INPUTS, ...PRUNING_SETTLED_TAIL, "callout-event-boundary"],
    },
    {
      id: "crash_recovery",
      label: "Inspect interrupted run resume-publication path",
      badge: "PATH 2 · ZERO-TOKEN CRASH RECOVERY",
      codeToken: "invoked (unfinished) -> resume-publication -> Seal live",
      summary:
        "Isolates mid-deploy or mid-runner interruptions from paid synthesis by finishing CDN verification and sealing the release segment from the committed build.",
      activeTargets: [...PRUNING_PREFLIGHT_INPUTS, ...PRUNING_RECOVER_TAIL, "callout-event-boundary"],
    },
    {
      id: "novel_feed_hash",
      label: "Inspect novel feed SHA-256 fingerprint gate and CAS synthesis",
      badge: "PATH 3 · PLAIN SHA-256 FINGERPRINT GATE",
      codeToken: "new release_key -> pretriage / manifest SHA-256 -> Synthesize + CAS",
      summary:
        "Admitted feeds still pass a plain SHA-256 content-hash check before paid model synthesis runs and seals the next compare-and-set segment on the orphan branch.",
      activeTargets: [...PRUNING_PREFLIGHT_INPUTS, ...PRUNING_NOVEL_TAIL, "callout-hash-boundary"],
    },
  ],
};

export const EVALUATION_FIGURE_SPECS: Readonly<Record<EvaluationFigureId, EvaluationFigureSpec>> = {
  "blocking-gate": BLOCKING_GATE_FIGURE_SPEC,
  "judge-calibration": JUDGE_CALIBRATION_FIGURE_SPEC,
  "causal-state-binding": CAUSAL_STATE_BINDING_FIGURE_SPEC,
  "pipeline-pruning": PIPELINE_PRUNING_FIGURE_SPEC,
};

export function isEvaluationFigureId(value: string | undefined): value is EvaluationFigureId {
  return value !== undefined && Object.hasOwn(EVALUATION_FIGURE_SPECS, value);
}

export function createInitialStepperState(): EvaluationStepperState {
  return {
    mode: { kind: "overview" },
    isPlaying: false,
    userLatched: false,
  };
}

export function reduceStepperAction(
  spec: EvaluationFigureSpec,
  state: EvaluationStepperState,
  action: EvaluationStepperAction,
): EvaluationStepperState {
  switch (action.type) {
    case "viewport-enter": {
      if (action.reducedMotion || state.userLatched || state.isPlaying || spec.steps.length === 0) {
        return state;
      }
      return {
        mode: state.mode.kind === "step" ? state.mode : { kind: "step", stepIndex: 0 },
        isPlaying: true,
        userLatched: false,
      };
    }

    case "viewport-leave":
    case "page-hidden":
      return state.isPlaying ? { ...state, isPlaying: false } : state;

    case "tick": {
      if (!state.isPlaying || spec.steps.length === 0) {
        return state;
      }
      const nextIndex = state.mode.kind === "step" ? (state.mode.stepIndex + 1) % spec.steps.length : 0;
      return {
        ...state,
        mode: { kind: "step", stepIndex: nextIndex },
      };
    }

    case "toggle-play": {
      if (state.isPlaying) {
        return { ...state, isPlaying: false, userLatched: true };
      }
      if (spec.steps.length === 0) {
        return { ...state, userLatched: true };
      }
      return {
        mode: state.mode.kind === "step" ? state.mode : { kind: "step", stepIndex: 0 },
        isPlaying: true,
        userLatched: true,
      };
    }

    case "select-overview":
      return {
        mode: { kind: "overview" },
        isPlaying: false,
        userLatched: true,
      };

    case "select-step": {
      if (!Number.isInteger(action.stepIndex) || action.stepIndex < 0 || action.stepIndex >= spec.steps.length) {
        return state;
      }
      return {
        mode: { kind: "step", stepIndex: action.stepIndex },
        isPlaying: false,
        userLatched: true,
      };
    }

    case "select-node": {
      if (!spec.nodes.some((node) => node.id === action.nodeId)) {
        return state;
      }
      if (state.mode.kind === "node" && state.mode.nodeId === action.nodeId) {
        return {
          mode: { kind: "overview" },
          isPlaying: false,
          userLatched: true,
        };
      }
      return {
        mode: { kind: "node", nodeId: action.nodeId },
        isPlaying: false,
        userLatched: true,
      };
    }

    case "step-delta": {
      const totalPositions = spec.steps.length + 1;
      const currentPosition = state.mode.kind === "step" ? state.mode.stepIndex + 1 : 0;
      const nextPosition = (currentPosition + action.delta + totalPositions) % totalPositions;
      const nextMode: EvaluationViewMode =
        nextPosition === 0 ? { kind: "overview" } : { kind: "step", stepIndex: nextPosition - 1 };
      return {
        mode: nextMode,
        isPlaying: false,
        userLatched: true,
      };
    }
  }
}

export function resolveActivePresentation(
  spec: EvaluationFigureSpec,
  state: EvaluationStepperState,
): EvaluationPresentation {
  if (state.mode.kind === "step") {
    const step = spec.steps[state.mode.stepIndex];
    if (step) {
      return {
        badge: step.badge,
        summary: step.summary,
        codeToken: step.codeToken,
        isOverview: false,
        activeStepIndex: state.mode.stepIndex,
        activeStepNumber: step.number,
        activeNodeId: null,
        isPlaying: state.isPlaying,
        activeTargets: new Set(step.activeTargets),
      };
    }
  } else if (state.mode.kind === "node") {
    const { nodeId } = state.mode;
    const node = spec.nodes.find((candidate) => candidate.id === nodeId);
    if (node) {
      return {
        badge: node.badge,
        summary: node.summary,
        codeToken: node.codeToken,
        isOverview: false,
        activeStepIndex: null,
        activeStepNumber: null,
        activeNodeId: node.id,
        isPlaying: state.isPlaying,
        activeTargets: new Set(node.activeTargets),
      };
    }
  }

  return {
    badge: spec.overviewBadge,
    summary: spec.overviewSummary,
    codeToken: spec.overviewCodeToken,
    isOverview: true,
    activeStepIndex: null,
    activeStepNumber: null,
    activeNodeId: null,
    isPlaying: state.isPlaying,
    activeTargets: new Set<string>(),
  };
}
