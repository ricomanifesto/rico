import assert from "node:assert/strict";
import test from "node:test";

import {
  BLOCKING_GATE_FIGURE_SPEC,
  CAUSAL_STATE_BINDING_FIGURE_SPEC,
  EVALUATION_FIGURE_SPECS,
  JUDGE_CALIBRATION_FIGURE_SPEC,
  PIPELINE_PRUNING_FIGURE_SPEC,
  createInitialStepperState,
  isEvaluationFigureId,
  reduceStepperAction,
  resolveActivePresentation,
} from "../../src/lib/EvaluationFigureModel.ts";

test("initial stepper state starts paused in overview without user latch", () => {
  const initial = createInitialStepperState();
  assert.deepEqual(initial, {
    mode: { kind: "overview" },
    isPlaying: false,
    userLatched: false,
  });

  const presentation = resolveActivePresentation(BLOCKING_GATE_FIGURE_SPEC, initial);
  assert.equal(presentation.isOverview, true);
  assert.equal(presentation.activeStepIndex, null);
  assert.equal(presentation.activeStepNumber, null);
  assert.equal(presentation.activeNodeId, null);
  assert.equal(presentation.isPlaying, false);
  assert.equal(presentation.badge, BLOCKING_GATE_FIGURE_SPEC.overviewBadge);
  assert.equal(presentation.summary, BLOCKING_GATE_FIGURE_SPEC.overviewSummary);
  assert.equal(presentation.codeToken, BLOCKING_GATE_FIGURE_SPEC.overviewCodeToken);
  assert.equal(presentation.activeTargets.size, 0);
});

test("viewport lifecycle respects reduced motion, resumes unlatched steps, and pauses on leave or hidden", () => {
  const spec = BLOCKING_GATE_FIGURE_SPEC;
  const initial = createInitialStepperState();

  // Reduced motion prevents auto-start
  const blockedByMotion = reduceStepperAction(spec, initial, { type: "viewport-enter", reducedMotion: true });
  assert.strictEqual(blockedByMotion, initial);

  // Viewport enter auto-starts at step 0 when motion is allowed
  const started = reduceStepperAction(spec, initial, { type: "viewport-enter", reducedMotion: false });
  assert.deepEqual(started, {
    mode: { kind: "step", stepIndex: 0 },
    isPlaying: true,
    userLatched: false,
  });

  // Duplicate viewport-enter while already playing is a no-op
  assert.strictEqual(reduceStepperAction(spec, started, { type: "viewport-enter", reducedMotion: false }), started);

  // Advance one tick, then leave viewport (pauses without latching)
  const ticked = reduceStepperAction(spec, started, { type: "tick" });
  assert.deepEqual(ticked.mode, { kind: "step", stepIndex: 1 });

  const left = reduceStepperAction(spec, ticked, { type: "viewport-leave" });
  assert.deepEqual(left, {
    mode: { kind: "step", stepIndex: 1 },
    isPlaying: false,
    userLatched: false,
  });

  // Leaving or hiding again while paused is a no-op
  assert.strictEqual(reduceStepperAction(spec, left, { type: "viewport-leave" }), left);
  assert.strictEqual(reduceStepperAction(spec, left, { type: "page-hidden" }), left);

  // Re-entering viewport resumes on the same unlatched step
  const resumed = reduceStepperAction(spec, left, { type: "viewport-enter", reducedMotion: false });
  assert.deepEqual(resumed, {
    mode: { kind: "step", stepIndex: 1 },
    isPlaying: true,
    userLatched: false,
  });

  // Page hidden pauses playback and preserves latch state
  const hidden = reduceStepperAction(spec, resumed, { type: "page-hidden" });
  assert.deepEqual(hidden, {
    mode: { kind: "step", stepIndex: 1 },
    isPlaying: false,
    userLatched: false,
  });

  // Once user latches, viewport-enter never auto-restarts playback
  const latched = reduceStepperAction(spec, hidden, { type: "select-step", stepIndex: 2 });
  assert.equal(latched.userLatched, true);
  assert.equal(latched.isPlaying, false);
  const afterReenter = reduceStepperAction(spec, latched, { type: "viewport-enter", reducedMotion: false });
  assert.strictEqual(afterReenter, latched);
});

test("tick advances sequentially, wraps around, ignores paused state, and starts at 0 from non-step modes", () => {
  const spec = BLOCKING_GATE_FIGURE_SPEC;
  const paused = createInitialStepperState();
  assert.strictEqual(reduceStepperAction(spec, paused, { type: "tick" }), paused);

  // Playing from a non-step mode moves to step 0 on tick
  const playingOverview = { mode: { kind: "overview" }, isPlaying: true, userLatched: false };
  assert.deepEqual(reduceStepperAction(spec, playingOverview, { type: "tick" }).mode, { kind: "step", stepIndex: 0 });

  // Wraparound across all 4 steps
  let state = reduceStepperAction(spec, paused, { type: "viewport-enter", reducedMotion: false });
  const visited = [state.mode.stepIndex];
  for (let i = 0; i < spec.steps.length; i += 1) {
    state = reduceStepperAction(spec, state, { type: "tick" });
    visited.push(state.mode.stepIndex);
  }
  assert.deepEqual(visited, [0, 1, 2, 3, 0]);
});

test("toggle-play latches user intent from overview, step, and node modes", () => {
  const spec = JUDGE_CALIBRATION_FIGURE_SPEC;

  // From overview -> starts playing at step 0
  const fromOverview = reduceStepperAction(spec, createInitialStepperState(), { type: "toggle-play" });
  assert.deepEqual(fromOverview, {
    mode: { kind: "step", stepIndex: 0 },
    isPlaying: true,
    userLatched: true,
  });

  // Toggle while playing -> pauses on current step and keeps latch
  const pausedOnStep = reduceStepperAction(spec, fromOverview, { type: "toggle-play" });
  assert.deepEqual(pausedOnStep, {
    mode: { kind: "step", stepIndex: 0 },
    isPlaying: false,
    userLatched: true,
  });

  // Select step 3 then toggle-play -> resumes from step 3
  const step3 = reduceStepperAction(spec, pausedOnStep, { type: "select-step", stepIndex: 3 });
  const resumedStep3 = reduceStepperAction(spec, step3, { type: "toggle-play" });
  assert.deepEqual(resumedStep3, {
    mode: { kind: "step", stepIndex: 3 },
    isPlaying: true,
    userLatched: true,
  });

  // Select node then toggle-play -> starts playing at step 0
  const onNode = reduceStepperAction(spec, resumedStep3, { type: "select-node", nodeId: "false_pass" });
  assert.deepEqual(onNode, {
    mode: { kind: "node", nodeId: "false_pass" },
    isPlaying: false,
    userLatched: true,
  });
  const fromNode = reduceStepperAction(spec, onNode, { type: "toggle-play" });
  assert.deepEqual(fromNode, {
    mode: { kind: "step", stepIndex: 0 },
    isPlaying: true,
    userLatched: true,
  });
});

test("select-overview, select-step, and select-node handle valid, invalid, and toggle-off transitions", () => {
  const spec = BLOCKING_GATE_FIGURE_SPEC;
  const initial = createInitialStepperState();

  // Out-of-bounds and non-integer step indices are ignored
  assert.strictEqual(reduceStepperAction(spec, initial, { type: "select-step", stepIndex: -1 }), initial);
  assert.strictEqual(reduceStepperAction(spec, initial, { type: "select-step", stepIndex: 4 }), initial);
  assert.strictEqual(reduceStepperAction(spec, initial, { type: "select-step", stepIndex: 1.5 }), initial);

  // Valid step selection
  const step2 = reduceStepperAction(spec, initial, { type: "select-step", stepIndex: 2 });
  assert.deepEqual(step2, {
    mode: { kind: "step", stepIndex: 2 },
    isPlaying: false,
    userLatched: true,
  });

  // Select overview resets mode and pauses
  const overview = reduceStepperAction(spec, step2, { type: "select-overview" });
  assert.deepEqual(overview, {
    mode: { kind: "overview" },
    isPlaying: false,
    userLatched: true,
  });

  // Unknown node ID is ignored
  assert.strictEqual(reduceStepperAction(spec, overview, { type: "select-node", nodeId: "unknown-id" }), overview);

  // Valid node selection
  const nodeSelected = reduceStepperAction(spec, overview, { type: "select-node", nodeId: "concrete-artifacts" });
  assert.deepEqual(nodeSelected, {
    mode: { kind: "node", nodeId: "concrete-artifacts" },
    isPlaying: false,
    userLatched: true,
  });

  // Selecting a different node switches directly
  const otherNode = reduceStepperAction(spec, nodeSelected, { type: "select-node", nodeId: "no-filler" });
  assert.deepEqual(otherNode.mode, { kind: "node", nodeId: "no-filler" });

  // Selecting the active node again toggles back to overview
  const toggledOff = reduceStepperAction(spec, otherNode, { type: "select-node", nodeId: "no-filler" });
  assert.deepEqual(toggledOff, {
    mode: { kind: "overview" },
    isPlaying: false,
    userLatched: true,
  });
});

test("step-delta cycles across overview and all steps in both directions and resets from node mode", () => {
  const spec = BLOCKING_GATE_FIGURE_SPEC;
  let state = createInitialStepperState();

  // Forward cycle: overview -> 0 -> 1 -> 2 -> 3 -> overview
  const forward = [];
  for (let i = 0; i < spec.steps.length + 1; i += 1) {
    state = reduceStepperAction(spec, state, { type: "step-delta", delta: 1 });
    forward.push(state.mode.kind === "step" ? state.mode.stepIndex : "overview");
    assert.equal(state.isPlaying, false);
    assert.equal(state.userLatched, true);
  }
  assert.deepEqual(forward, [0, 1, 2, 3, "overview"]);

  // Backward cycle from overview: overview -> 3 -> 2 -> 1 -> 0 -> overview
  const backward = [];
  for (let i = 0; i < spec.steps.length + 1; i += 1) {
    state = reduceStepperAction(spec, state, { type: "step-delta", delta: -1 });
    backward.push(state.mode.kind === "step" ? state.mode.stepIndex : "overview");
  }
  assert.deepEqual(backward, [3, 2, 1, 0, "overview"]);

  // From node mode: +1 moves to step 0, -1 moves to last step
  const onNode = reduceStepperAction(spec, state, { type: "select-node", nodeId: "required-fields" });
  assert.deepEqual(reduceStepperAction(spec, onNode, { type: "step-delta", delta: 1 }).mode, {
    kind: "step",
    stepIndex: 0,
  });
  assert.deepEqual(reduceStepperAction(spec, onNode, { type: "step-delta", delta: -1 }).mode, {
    kind: "step",
    stepIndex: spec.steps.length - 1,
  });
});

test("resolveActivePresentation maps step, node, and fallback states cleanly", () => {
  const spec = JUDGE_CALIBRATION_FIGURE_SPEC;

  const stepState = reduceStepperAction(spec, createInitialStepperState(), { type: "select-step", stepIndex: 4 });
  const stepPres = resolveActivePresentation(spec, stepState);
  assert.equal(stepPres.isOverview, false);
  assert.equal(stepPres.activeStepIndex, 4);
  assert.equal(stepPres.activeStepNumber, 5);
  assert.equal(stepPres.activeNodeId, null);
  assert.equal(stepPres.badge, spec.steps[4].badge);
  assert.equal(stepPres.activeTargets.has("cell-false-pass"), true);

  const nodeState = reduceStepperAction(spec, createInitialStepperState(), { type: "select-node", nodeId: "true_pass" });
  const nodePres = resolveActivePresentation(spec, nodeState);
  assert.equal(nodePres.isOverview, false);
  assert.equal(nodePres.activeStepIndex, null);
  assert.equal(nodePres.activeStepNumber, null);
  assert.equal(nodePres.activeNodeId, "true_pass");
  assert.equal(nodePres.badge, "MATRIX CELL · CALIBRATED AGREEMENT");
  assert.equal(nodePres.activeTargets.has("cell-true-pass"), true);

  // Defensive fallback when state carries an unresolvable step or node
  const invalidStepPres = resolveActivePresentation(spec, {
    mode: { kind: "step", stepIndex: 99 },
    isPlaying: false,
    userLatched: true,
  });
  assert.equal(invalidStepPres.isOverview, true);
  assert.equal(invalidStepPres.badge, spec.overviewBadge);

  const invalidNodePres = resolveActivePresentation(spec, {
    mode: { kind: "node", nodeId: "missing" },
    isPlaying: false,
    userLatched: true,
  });
  assert.equal(invalidNodePres.isOverview, true);
  assert.equal(invalidNodePres.badge, spec.overviewBadge);
});

test("reducer guards empty-step figure specs safely", () => {
  const emptySpec = { ...BLOCKING_GATE_FIGURE_SPEC, steps: [] };
  const initial = createInitialStepperState();

  assert.strictEqual(reduceStepperAction(emptySpec, initial, { type: "viewport-enter", reducedMotion: false }), initial);
  const playingEmpty = { ...initial, isPlaying: true };
  assert.strictEqual(reduceStepperAction(emptySpec, playingEmpty, { type: "tick" }), playingEmpty);

  const toggledEmpty = reduceStepperAction(emptySpec, initial, { type: "toggle-play" });
  assert.deepEqual(toggledEmpty, {
    mode: { kind: "overview" },
    isPlaying: false,
    userLatched: true,
  });
});

test("isEvaluationFigureId validates all registered figure IDs and rejects invalid inputs", () => {
  for (const validId of ["blocking-gate", "judge-calibration", "causal-state-binding", "pipeline-pruning"]) {
    assert.equal(isEvaluationFigureId(validId), true, `Expected valid figure ID: ${validId}`);
  }

  for (const invalidId of [undefined, "", "unknown-figure", "toString", "constructor", "__proto__"]) {
    assert.equal(isEvaluationFigureId(invalidId), false, `Expected invalid figure ID: ${String(invalidId)}`);
  }
});

test("writing figure specs drive full step cycles and node inspections cleanly", () => {
  const writingCases = [
    {
      spec: CAUSAL_STATE_BINDING_FIGURE_SPEC,
      expectedStepCount: 4,
      expectedNodeIds: [
        "severed_overwrite",
        "stale_served_view",
        "backward_binding",
        "atomic_commit",
        "synced_read_view",
      ],
    },
    {
      spec: PIPELINE_PRUNING_FIGURE_SPEC,
      expectedStepCount: 5,
      expectedNodeIds: ["host_preflight", "settled_prune", "crash_recovery", "novel_feed_hash"],
    },
  ];

  for (const { spec, expectedStepCount, expectedNodeIds } of writingCases) {
    const initial = createInitialStepperState();
    const overview = resolveActivePresentation(spec, initial);
    assert.equal(overview.isOverview, true);
    assert.equal(overview.badge, spec.overviewBadge);
    assert.equal(overview.summary, spec.overviewSummary);
    assert.equal(overview.codeToken, spec.overviewCodeToken);

    let state = reduceStepperAction(spec, initial, { type: "viewport-enter", reducedMotion: false });
    for (let idx = 0; idx < expectedStepCount; idx += 1) {
      const pres = resolveActivePresentation(spec, state);
      assert.equal(pres.isOverview, false);
      assert.equal(pres.activeStepIndex, idx);
      assert.equal(pres.activeStepNumber, idx + 1);
      assert.equal(pres.badge, spec.steps[idx].badge);
      assert.equal(pres.codeToken, spec.steps[idx].codeToken);
      assert.ok(pres.activeTargets.size > 0);
      state = reduceStepperAction(spec, state, { type: "tick" });
    }
    assert.deepEqual(state.mode, { kind: "step", stepIndex: 0 });

    assert.deepEqual(
      spec.nodes.map((node) => node.id),
      expectedNodeIds,
    );

    for (const node of spec.nodes) {
      const selected = reduceStepperAction(spec, initial, { type: "select-node", nodeId: node.id });
      const nodePres = resolveActivePresentation(spec, selected);
      assert.equal(nodePres.isOverview, false);
      assert.equal(nodePres.activeNodeId, node.id);
      assert.equal(nodePres.badge, node.badge);
      assert.equal(nodePres.codeToken, node.codeToken);
      for (const target of node.activeTargets) {
        assert.equal(nodePres.activeTargets.has(target), true);
      }

      const toggledOff = reduceStepperAction(spec, selected, { type: "select-node", nodeId: node.id });
      assert.deepEqual(toggledOff.mode, { kind: "overview" });
    }
  }
});

test("canonical figure specs satisfy structure, target, punctuation, and no-percentage invariants", () => {
  const ruleSpecs = [BLOCKING_GATE_FIGURE_SPEC, JUDGE_CALIBRATION_FIGURE_SPEC];
  const writingSpecs = [CAUSAL_STATE_BINDING_FIGURE_SPEC, PIPELINE_PRUNING_FIGURE_SPEC];
  const specs = [...ruleSpecs, ...writingSpecs];

  assert.deepEqual(Object.keys(EVALUATION_FIGURE_SPECS).sort(), [
    "blocking-gate",
    "causal-state-binding",
    "judge-calibration",
    "pipeline-pruning",
  ]);
  assert.strictEqual(EVALUATION_FIGURE_SPECS["blocking-gate"], BLOCKING_GATE_FIGURE_SPEC);
  assert.strictEqual(EVALUATION_FIGURE_SPECS["judge-calibration"], JUDGE_CALIBRATION_FIGURE_SPEC);
  assert.strictEqual(EVALUATION_FIGURE_SPECS["causal-state-binding"], CAUSAL_STATE_BINDING_FIGURE_SPEC);
  assert.strictEqual(EVALUATION_FIGURE_SPECS["pipeline-pruning"], PIPELINE_PRUNING_FIGURE_SPEC);

  assert.equal(BLOCKING_GATE_FIGURE_SPEC.steps.length, 4);
  assert.equal(BLOCKING_GATE_FIGURE_SPEC.nodes.length, 6);
  assert.equal(JUDGE_CALIBRATION_FIGURE_SPEC.steps.length, 5);
  assert.equal(JUDGE_CALIBRATION_FIGURE_SPEC.nodes.length, 5);
  assert.equal(CAUSAL_STATE_BINDING_FIGURE_SPEC.steps.length, 4);
  assert.equal(CAUSAL_STATE_BINDING_FIGURE_SPEC.nodes.length, 5);
  assert.equal(PIPELINE_PRUNING_FIGURE_SPEC.steps.length, 5);
  assert.equal(PIPELINE_PRUNING_FIGURE_SPEC.nodes.length, 4);

  for (const spec of writingSpecs) {
    assert.equal("ruleLabel" in spec, false);
    assert.equal("desktopRuleHtml" in spec, false);
    assert.equal("mobileRuleLines" in spec, false);
  }

  const emDashPattern = new RegExp("\\u2014|&" + "mdash;|&#8212;|&#x2014;", "i");
  const forbiddenExternalPattern = new RegExp(
    "https?://|\\b(?:c" + "pu|compil" + "er|code[ -]mo" + "de)\\b",
    "i",
  );

  for (const spec of specs) {
    const allStrings = [
      spec.desktopHeading,
      spec.mobileHeading,
      spec.domainChip,
      spec.mobileChip,
      spec.overviewBadge,
      spec.overviewSummary,
      spec.overviewCodeToken,
    ];

    if ("ruleLabel" in spec) {
      allStrings.push(spec.ruleLabel, spec.desktopRuleHtml, ...spec.mobileRuleLines);
    }

    const stepKeys = new Set();
    spec.steps.forEach((step, idx) => {
      assert.equal(step.number, idx + 1);
      assert.ok(step.key.length > 0);
      assert.equal(stepKeys.has(step.key), false, `Duplicate step key: ${step.key}`);
      stepKeys.add(step.key);
      assert.ok(step.shortLabel.length > 0);
      assert.ok(step.badge.length > 0);
      assert.ok(step.summary.length > 0);
      assert.ok(step.codeToken.length > 0);
      assert.ok(step.activeTargets.length > 0);
      for (const target of step.activeTargets) {
        assert.ok(target.trim().length > 0);
      }
      allStrings.push(step.key, step.shortLabel, step.badge, step.summary, step.codeToken, ...step.activeTargets);
    });

    const nodeIds = new Set();
    for (const node of spec.nodes) {
      assert.ok(node.id.length > 0);
      assert.equal(nodeIds.has(node.id), false, `Duplicate node id: ${node.id}`);
      nodeIds.add(node.id);
      assert.ok(node.label.length > 0);
      assert.ok(node.badge.length > 0);
      assert.ok(node.summary.length > 0);
      assert.ok(node.codeToken.length > 0);
      assert.ok(node.activeTargets.length > 0);
      for (const target of node.activeTargets) {
        assert.ok(target.trim().length > 0);
      }
      allStrings.push(node.id, node.label, node.badge, node.summary, node.codeToken, ...node.activeTargets);
    }

    for (const value of allStrings) {
      assert.equal(emDashPattern.test(value), false, `Forbidden em-dash in: ${value}`);
      assert.equal(/\d+(?:\.\d+)?%/.test(value), false, `Forbidden percentage in: ${value}`);
      assert.equal(forbiddenExternalPattern.test(value), false, `Forbidden external reference in: ${value}`);
    }
  }
});
