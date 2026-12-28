# ConstructIQ — Construction Twin Lab
**Digital Agency OS · v0.7 research prototype**

An interactive, dependency-free synthetic construction scheduling and perspective 3D project twin. Built for contractor walkthroughs and engineering scenario exploration.

## Run locally
```sh
python3 -m http.server 8000 --directory dist
```
Open http://localhost:8000. No package installations, API keys, paid services or build step are required. Use a current browser.

## Try it
- Select a common site problem or enter your real conditions, then generate ranked recovery suggestions. The recommended option is automatically previewed; choose any candidate or the no-action baseline.
- Drag the model to orbit; Shift-drag to pan; use zoom/reset controls. Pick a zone by clicking a model face or using the floor selector.
- Scrub or play the timeline. Colours reflect simulated structural activity status.
- Switch to Engineer view to adjust the timing, labour output, delivery and weather assumptions. Inspect the Gantt chart and export the JSON scenario or CSV schedule.
- Create a custom project (1–8 floors, 4–30 workers, four template pacing options). The latest project configuration is stored locally when browser storage permits; project type is descriptive only.

## Architecture
- `dist/engine.mjs`: deterministic day-step simulator, template generator, finish-to-start dependencies, shared crew capacity and recovery options.
- `dist/planner.mjs`: rule-generated interventions, exhaustive candidate simulation, schedule-based ranking, cautious scenarios and actionable preconditions.
- `dist/viewer.mjs`: original perspective Canvas 3D geometry, orbit/pan/zoom and picking.
- `dist/app.mjs`: interaction, browser-local project settings, dashboard and exports.
- `dist/index.html`, `dist/style.css`: responsive interface.
- `tests/engine.test.mjs`: deterministic, dependency, resource, progress, completion and projection tests.

## Test
```sh
node --test tests/engine.test.mjs
```

## Research boundaries
Project data is original and synthetic. No SCOPE dataset or proprietary model is bundled. This is a conceptual 3D schematic, not BIM, a sensor-connected twin, an empirically validated ML predictor, or a verified construction planning tool. Template durations and recovery assumptions are illustrative; professional planners must validate them. No intervention cost model or live site data. Browser storage is not a database.

## Future milestones
CSV schedule import/validation, Next.js/FastAPI migration if justified, real site progress updates, costs, richer constraints, BIM integration, licensed data and predictive evaluation. Review code and third-party dataset licensing separately before distribution.

## v0.4 — Manual site-condition and recovery simulator

In the site overview, enter the actual remaining crew, shortage duration, individual productivity, material delay and affected activity group, weather stoppage, equipment downtime, approval hold, and quality-correction hold. Enter the assumed improvements from adding workers, accelerating material delivery, restoring equipment, coordinating legitimate approval clearance, or completing quality corrections. Compare each action and the combined plan, then apply an option to the linked schedule and 3D model.

Results are deterministic what-if calculations, not trained ML forecasts. Conditions share one start day. A manual crew recovery restores at most the planned crew; material and other hold reductions cannot exceed the entered disruption. Adverse weather is not bypassed. No safety, quality, cost or operational feasibility validation is performed. The SCOPE and slope-stability datasets are not used, bundled or published.

### v0.4.1 — Architectural project twin
The conceptual building now includes segmented exterior walls with door and window openings, glazed windows and frames, interior partitions and doors, floor slabs and finishes, structural columns and beams, a stair core, service conduits and roof parapets. Four selectable modes show construction progress, a completed design preview, structural frame or interior cutaway. Component inspection is tied to the corresponding stage in the existing schedule; it does not independently track installation or imply measured BIM dimensions, structural adequacy or a real building design.


## v0.5 — Automatic predictive recovery assistant

The site-condition form no longer asks contractors to enter possible solutions or their expected improvements. Instead the local model:

1. Diagnoses simulated activity-day blockers from the disrupted schedule.
2. Generates applicable actions from the entered workforce availability/productivity, material, equipment, approval and quality holds.
3. Simulates individual actions and every combination (up to 64 candidates, including no intervention), keeping the original finish-to-start dependencies and crew limits. It displays the individual options and strongest useful combination.
4. Ranks by earliest simulated completion, then fewer actions, then cautious completion; the highest-ranked plan is automatically previewed on the schedule and architectural twin. If nothing improves the finish date, it recommends no schedule intervention.
5. Shows the assumed improvement and practical verification steps for each proposed action, including a cautious scenario with smaller improvements. The scenario export includes generated assumptions, ranked options and selected simulation.

Rules are intentionally transparent: replacement staffing restores the planned headcount (cautious: half missing crew, rounded down); productivity coordination restores half the lost percentage points (cautious: one quarter); material, equipment, approval and quality holds are reduced by half (cautious: one quarter, rounded down), subject to original hold limits. These are scenario assumptions, not learned predictions or confidence intervals. Actions are assumed available at the disruption start; no costs, market availability, real-site feasibility or safety certification are calculated. Weather holds, required inspections and quality acceptance cannot be bypassed. Weather advice is qualitative and no weather reduction is assumed.

The prior v0.4 manual solution section is superseded by this workflow. Legacy simulation functions remain for reproducible tests. No external API, training dataset or paid service is needed for this prototype.


## v0.6 — Double DQN recovery model

A genuine trained, dependency-free-at-inference reinforcement-learning model now proposes recovery plans. The finite-horizon Markov decision process is a **planning** environment: each step adds one applicable intervention or stops. It does not claim to simulate live adaptive daily control; all chosen actions are still modeled as available from their disruption start. Invalid, repeated and unavailable actions are masked.

- State: project parameters, entered disruptions, simulated blockers, current recovery mask, and schedule duration.
- Six selectable intervention actions plus stop. Reward per addition is simulated finish-day improvement / 10 minus 0.015 (small action-count penalty, not actual money). The finite horizon permits gamma = 1.
- Double DQN: 40 input features, 64 and 32 ReLU hidden units, seven Q outputs; masked Bellman targets, target network, Huber loss and Adam. The network trains through experience replay generated with real transitions from the same JS simulation. No optimum action labels are supplied.
- The trained browser weights are in `dist/rl-weights.mjs`; inference is plain JavaScript. Deterministic post-processing removes redundant actions without increasing the finish estimate. The existing exhaustive optimizer remains the verification baseline. The learned proposal is only adopted if its finish day, number of interventions and cautious outcome meet the baseline objective; otherwise the exhaustive plan is shown. The browser exposes both results, provenance, training details and the learned decision sequence.
- Synthetic benchmark: 320 training scenarios, 24,170 replay transitions, 5,000 gradient updates; 120 held-out scenarios with a separate random seed. Raw DQN matched the exhaustive finish date in 117/120 (97.5%), but matched the full objective in only 31/120 before removing redundant actions. With pruning, 117/120 met the full baseline objective. Mean raw recovery 10.483 days versus exhaustive 10.775 days; mean finish regret 0.292 days, worst 27 days. Fallback protects the selected plan in the remaining cases. These are **synthetic simulation results**, not construction-field accuracy or measured cost savings. The exhaustive planner has at most 64 combinations, so this demonstrates RL integration rather than a speedup or superior optimizer.

### Reproduce training (locally)
```sh
python3 -m pip install numpy
node research/generate-replay.mjs 320
OPENBLAS_NUM_THREADS=1 python3 research/train_dqn.py --steps 5000 --seed 42
node research/evaluate-rl.mjs 120
node --test tests/engine.test.mjs tests/rl.test.mjs
```
Training data is generated locally and ignored by Git. Evaluation results are in `research/benchmark.json`; weights and benchmark summary are included for static GitHub Pages inference. No SCOPE data, external AI API, PyTorch or paid compute is required. NumPy replaces the originally suggested PyTorch/SB3 stack for this lightweight reproducible prototype. No model is trained on real construction project outcomes, and no recommendations can authorize site work.


## v0.7 — Geotechnical slope research and review-hold integration

The new Slope research tab accepts a user-supplied local `constructiq-slope-regressor-v1` JSON artifact. The browser validates tree structure, finite inputs, feature schema, categories and per-feature training bounds, then calculates a research estimate for Factor of Safety and a dataset-style label. The output is not engineering clearance, a probability of slope failure, or a physical design criterion. Being in the marginal training ranges does not establish validity or applicability.

A separate manual geotechnical review hold is entered in the Site conditions form using the common scenario start day. It blocks eligible excavation and foundation work for the entered planning duration; no simulated intervention shortens it. The slope research output does not automatically set or release the hold. Since the existing DQN was not trained with this condition, scenarios with a positive geotechnical hold use the exhaustive recovery planner instead of DQN inference. Real decisions require qualified site-specific assessment; the simulator cannot certify safety.

### Train a model privately

```sh
python3 -m pip install numpy pandas scikit-learn
python3 research/train_slope.py /path/to/authorized-slope-dataset.csv
node --test tests/engine.test.mjs tests/rl.test.mjs tests/slope.test.mjs
```

The training script uses a held-out stratified row split, excludes the identifier and target-derived label from the regression features, preserves literal categorical values, evaluates a mean-predictor baseline, and exports portable histogram-gradient-boosting trees. It verifies exported predictions against scikit-learn. The script writes model and benchmark artifacts under `research/generated/`, already excluded from Git. The public project does not include user-provided slope data or derived model weights or metrics. Only load artifacts that you are authorized to use; obtain dataset source, license and any distribution conditions before public or commercial release. Random row-split metrics do not establish geographical, temporal, site-level or field generalization, particularly when the original data-generation process is unknown.
