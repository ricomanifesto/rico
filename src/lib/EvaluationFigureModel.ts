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
    "Why would I keep the version that passed three checks when the rewrite passed four? Select a row to see what changed.",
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
      summary: "I can check for missing fields and placeholder text without calling a model.",
      codeToken: "DET · required_fields_populated (FAIL -> PASS) · no_placeholder_filler",
      activeTargets: ["orig-header", "cand-header", "advisory-tier-header", "row-required-fields", "row-no-filler"],
    },
    {
      number: 2,
      key: "advisory-llm",
      shortLabel: "2. Advisory LLM",
      badge: "STEP 2 OF 4 · ADVISORY MODEL CHECKS",
      summary: "The rewrite explains what finding that registry key would tell me.",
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
      summary: "But I can’t find the path in the rewrite anywhere in the original research.",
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
      summary: "That new blocking failure is why SentrySearch keeps the original.",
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
        "I can find the original registry path in the research. If I search for the one in the rewrite and come up empty, what have I ruled out?",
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
        "Both versions cite a source I can use. I still have to check whether that source actually mentions the registry path.",
      codeToken: "blocking · LLM · PASS -> PASS (0 failures)",
      activeTargets: ["blocking-tier-header", "row-admissible-sourcing"],
    },
    {
      id: "investigative-meaning",
      label: "Inspect Investigative meaning explained check",
      badge: "ADVISORY CHECK · LLM EVALUATOR",
      summary:
        "Say I find the key on a machine. What have I learned? The rewrite answers that question, which is why it picks up an advisory check.",
      codeToken: "advisory · LLM · FAIL -> PASS (+1 check passed)",
      activeTargets: ["advisory-tier-header", "row-investigative-meaning", "cand-header"],
    },
    {
      id: "required-fields",
      label: "Inspect Required fields populated check",
      badge: "ADVISORY CHECK · DETERMINISTIC",
      summary:
        "The original leaves required fields blank. I don’t need a language model to tell me the rewrite filled them in.",
      codeToken: "advisory · DET · required_fields_populated (FAIL -> PASS)",
      activeTargets: ["advisory-tier-header", "row-required-fields", "cand-header"],
    },
    {
      id: "no-filler",
      label: "Inspect No placeholder filler check",
      badge: "ADVISORY CHECK · DETERMINISTIC",
      summary: "I can also check for leftover template text before I call a model. Both versions pass.",
      codeToken: "advisory · DET · no_placeholder_filler (PASS -> PASS)",
      activeTargets: ["advisory-tier-header", "row-no-filler"],
    },
    {
      id: "multi-surface",
      label: "Inspect Multi-surface artifact coverage check",
      badge: "ADVISORY CHECK · LLM EVALUATOR",
      summary:
        "If the research gives me something to look for on a host and on the network, I’d like to see both. Neither version passes this check.",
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
    "How often does an analyst disagree with the evaluator? Select a cell to see how I count each outcome.",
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
      summary: "I record the automated checks and the analyst’s decision separately.",
      codeToken: "ReportAnalyticsRecord · automated checks != analyst review",
      activeTargets: ["record-automated", "record-analyst"],
    },
    {
      number: 2,
      key: "automated-stream",
      shortLabel: "2. Gate stream",
      badge: "STEP 2 OF 5 · AUTOMATED GATE STREAM",
      summary: "I also run four checks to see whether the sections agree with each other.",
      codeToken: "DET + LLM + 4 consistency checks -> reviewable | needs_attention",
      activeTargets: [...CALIBRATION_AUTOMATED_PATH],
    },
    {
      number: 3,
      key: "exclusion-barrier",
      shortLabel: "3. Exclusion",
      badge: "STEP 3 OF 5 · UNREVIEWED EXCLUSION BARRIER",
      summary: "If nobody’s reviewed a report, I leave it out of both rates.",
      codeToken: "unreviewed -> uncalibrated_evaluated_count (excluded from rates)",
      activeTargets: [...CALIBRATION_UNREVIEWED_PATH],
    },
    {
      number: 4,
      key: "calibrated-agreement",
      shortLabel: "4. Agreement",
      badge: "STEP 4 OF 5 · CALIBRATED AGREEMENT MATRIX",
      summary: "How often do the analyst and the evaluator reach the same conclusion?",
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
      summary: "I’d start with the reports the evaluator cleared and an analyst flagged.",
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
        "SentrySearch cleared this report for review. The analyst wanted changes or rejected it. What did the evaluator miss?",
      codeToken: "reviewable + (needs_revision | rejected) -> false_pass_rate",
      activeTargets: [...CALIBRATION_AUTOMATED_PATH, ...CALIBRATION_REVIEWED_PATH, ...CALIBRATION_FALSE_PASS_TARGETS],
    },
    {
      id: "true_pass",
      label: "Inspect true_pass calibration cell",
      badge: "MATRIX CELL · CALIBRATED AGREEMENT",
      summary: "SentrySearch marked the report ready for review and the analyst accepted it. That counts as agreement.",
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
        "SentrySearch flagged the report, but the analyst accepted it. That’s a disagreement I’d want to look into.",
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
        "SentrySearch flagged the report and the analyst sent it back or rejected it. I count that as agreement.",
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
        "I still count how many reports are waiting for review. Including them in either rate would mean guessing what the analyst would have decided.",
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
    "Say an analyst signs off on a report and I run the evaluation again. Select a stage to see which version looks approved.",
  steps: [
    {
      number: 1,
      key: "initial-run",
      shortLabel: "1. Initial run",
      badge: "STAGE 1 OF 4 · INITIAL EVALUATION",
      codeToken: "attempt: 1 | pending  vs.  seq 1 · eval #1 -> view @ seq 1",
      summary: "When I pull up Run #1, both versions show it’s waiting for review.",
      activeTargets: [...CAUSAL_COL_HEADERS, "step-axis-1", "left-step1", "right-step1"],
    },
    {
      number: 2,
      key: "human-signoff",
      shortLabel: "2. Human sign-off",
      badge: "STAGE 2 OF 4 · HUMAN APPROVAL BINDING",
      codeToken: "attempt: 1 | accepted  vs.  seq 2 · ok (#1) [binds #1]",
      summary: "An analyst signs off. I record which run they approved in the log.",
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
      summary: "If I just change the run number, Run #2 still says “accepted.”",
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
      summary: "With the log, Run #1 stays approved and Run #2 still needs review.",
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
        "If I leave “accepted” in the row, it looks like someone approved Run #2. If I clear it, how do I know anyone approved Run #1?",
      activeTargets: ["col-header-overwrite", "step-axis-2", "step-axis-3", ...CAUSAL_LEFT_SEVERED],
    },
    {
      id: "stale_served_view",
      label: "Inspect corrupted mutable served state",
      badge: "SERVED DEFECT · STALE SIGN-OFF BLEED",
      codeToken: "attempt: 2 | accepted ! (unreviewed attempt served as approved)",
      summary:
        "I pull up the report and see “accepted” next to Run #2. There’s no way to tell from that row that the analyst reviewed Run #1.",
      activeTargets: ["col-header-overwrite", "step-axis-3", "step-axis-served", ...CAUSAL_LEFT_SERVED_TAIL],
    },
    {
      id: "backward_binding",
      label: "Inspect seq 2 causal binding to attempt 1",
      badge: "CAUSAL SPINE · EXPLICIT ATTEMPT BINDING",
      codeToken: "seq 2 · ok (#1) -> binds #1 (view @ seq 2 sealed)",
      summary:
        "The first entry tells me Run #1 finished. The second records the analyst’s approval of that run without changing the first entry.",
      activeTargets: ["col-header-atomic", "step-axis-1", "step-axis-2", ...CAUSAL_RIGHT_BINDING, "callout-right-log"],
    },
    {
      id: "atomic_commit",
      label: "Inspect same-commit event log and read view transaction",
      badge: "ATOMIC BOUNDARY · 1 GIT CAS OR SQL COMMIT",
      codeToken: "SentrySearch SQL tx (reports + transition) | SentryDigest Git CAS",
      summary:
        "I save the new entry and the current status together, in one SQL transaction in SentrySearch or one compare-and-set push in SentryDigest.",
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
        "I can still get the current status with one query. Run #2 needs review, and I haven’t lost the approval for Run #1.",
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
    "If a job dies halfway through publishing a digest, do I have to pay to generate it again? Select a path to see what the backup job does.",
  steps: [
    {
      number: 1,
      key: "upstream-preflight",
      shortLabel: "1. Preflight",
      badge: "STAGE 1 OF 5 · UPSTREAM STATE & HOST PREFLIGHT",
      codeToken: "_release/descriptor.json + Git CAS state.json -> check_schedule_preflight.mjs",
      summary: "I compare what’s live on the CDN with the release recorded in Git.",
      activeTargets: ["pruning-header", "rail-inputs", "rail-gate1", ...PRUNING_PREFLIGHT_INPUTS],
    },
    {
      number: 2,
      key: "settled-prune",
      shortLabel: "2. 0-token skip",
      badge: "STAGE 2 OF 5 · SETTLED DIGEST PRUNING",
      codeToken: "digest == completed -> PRUNED · 0 TOKENS -> Skip cycle",
      summary: "Git shows the live digest is complete, so I skip the model call.",
      activeTargets: [...PRUNING_BRANCH_RAILS, ...PRUNING_SETTLED_TAIL],
    },
    {
      number: 3,
      key: "crash-recovery",
      shortLabel: "3. Recovery",
      badge: "STAGE 3 OF 5 · INTERRUPTED BUILD RECOVERY",
      codeToken: "invoked (unfinished) -> resume-publication -> Seal live (0 new tokens)",
      summary: "I can finish publishing a saved build without calling the model again.",
      activeTargets: [...PRUNING_BRANCH_RAILS, ...PRUNING_RECOVER_TAIL],
    },
    {
      number: 4,
      key: "novel-feed-hash",
      shortLabel: "4. SHA-256",
      badge: "STAGE 4 OF 5 · NOVEL FEED & PLAIN HASH DEDUP",
      codeToken: "new release_key -> pretriage / manifest SHA-256 -> Synthesize + CAS commit",
      summary: "If the hashes match, I don’t need to generate the same content again.",
      activeTargets: [...PRUNING_BRANCH_RAILS, ...PRUNING_NOVEL_TAIL],
    },
    {
      number: 5,
      key: "event-log-boundary",
      shortLabel: "5. Boundary",
      badge: "STAGE 5 OF 5 · WHERE EVENT SOURCING STOPS",
      codeToken: "Event log: admission & crash recovery  |  Plain SHA-256: synthesis dedup",
      summary: "I use the log for recovery and hashes to check what changed.",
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
        "If we’ve already processed the digest that’s live, I can skip generation before I start a container or need a model key.",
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
        "A successful push doesn’t tell me what’s live. I check that the CDN is serving the same digest Git shows as complete before I skip the run.",
      activeTargets: [...PRUNING_PREFLIGHT_INPUTS, ...PRUNING_SETTLED_TAIL, "callout-event-boundary"],
    },
    {
      id: "crash_recovery",
      label: "Inspect interrupted run resume-publication path",
      badge: "PATH 2 · ZERO-TOKEN CRASH RECOVERY",
      codeToken: "invoked (unfinished) -> resume-publication -> Seal live",
      summary:
        "If I already have the build in Git, I can reuse it. I mark the release complete once I’ve verified the CDN is serving it.",
      activeTargets: [...PRUNING_PREFLIGHT_INPUTS, ...PRUNING_RECOVER_TAIL, "callout-event-boundary"],
    },
    {
      id: "novel_feed_hash",
      label: "Inspect novel feed SHA-256 fingerprint gate and CAS synthesis",
      badge: "PATH 3 · PLAIN SHA-256 FINGERPRINT GATE",
      codeToken: "new release_key -> pretriage / manifest SHA-256 -> Synthesize + CAS",
      summary:
        "I compare SHA-256 hashes of the candidates and manifest. When the inputs change, the job calls the model and records the new release in Git.",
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
