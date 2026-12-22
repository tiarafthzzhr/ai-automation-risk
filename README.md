# Predicting Occupational Automation Risk

**An interpretable model with seed-aware validation for reskilling policy · Data Science IGNITE 2026**

[![Live site](https://img.shields.io/badge/live%20site-ai--automation--risk.vercel.app-0b1f3a?style=flat-square)](https://ai-automation-risk.vercel.app)
![Python](https://img.shields.io/badge/python-3.13-338ced?style=flat-square)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.6-338ced?style=flat-square)
![LightGBM](https://img.shields.io/badge/LightGBM-4.6-338ced?style=flat-square)
![PyTorch](https://img.shields.io/badge/PyTorch-2.11-338ced?style=flat-square)

This is an end-to-end machine learning study on 40,000 synthetic job profiles. We found that the data consists of hidden clusters of near-duplicate profiles and built leak-free validation around them. We then compared 13 models and turned an interpretable one into a reskilling budget tool for a fictional national ministry.

**[Read the full write-up and try the interactive scorecard →](https://ai-automation-risk.vercel.app)**

---

## Highlights

| | |
|---|---|
| **0.0758** | Holdout RMSE (R² 0.934). A predict-the-mean baseline scores 0.294 |
| **0.0750** | CV RMSE of the policy GLM, inside the simulated best-possible range of 0.0748–0.0756 |
| **13** | Models compared across five families; one passed the decision gate against the GLM |
| **90.3%** | Coverage of the 90% conformal prediction interval |
| **3.6×** | More risk reduction from an optimized budget than from "highest risk first" |

## Key findings

**1. The data is clustered, and random K-fold leaks.**
The 32,000 training rows come from about 2,400 seed profiles, each copied about 13 times with small jitter. The 8,000 test rows come from 600 *new* seeds, with zero overlap. Random K-fold understated LightGBM's true holdout error by about 33%. An adversarial classifier separates train from test perfectly under random folds (AUC 1.000) but drops to chance under seed-grouped folds (AUC 0.514). Every model is therefore validated on unseen seeds.

**2. Eight signals explain the structure.**
Risk is driven by one category effect, four feature interactions, and three sharp thresholds (signals F1–F8). All eight passed ablation and placebo tests, and hypothesis-free methods (Friedman's H, SHAP interactions) independently ranked them 1–6 out of 190 pairs. A screen of 266 extra candidate features confirmed none. The screen can detect effects as small as 0.00019 RMSE, so this is a measured result, not missing evidence.

**3. A penalized spline GLM beats the tree models.**
Once the signals are encoded as B-spline, tensor-product, and hinge features, a fractional-logit GLM beats every standalone gradient-boosting model and the neural network. A simulation with known ground truth shows that the trees lose because they estimate less efficiently, not because they miss signal.

**4. Smart budgeting matters more than targeting the highest risk.**
93% of high-risk profiles (≥ 0.70) can leave the high-risk zone through training, and 77% need just one module, usually communication or social-interaction training. Funding "highest risk first" is worse than random because of sigmoid saturation. An optimized allocation delivers 3.6× the risk reduction, and enforcing fairness quotas costs less than 0.3% of total benefit.

<p align="center">
  <img src="site/assets/figs/fig09_seed_structure.png" alt="Nearest-neighbour distances and seed cluster sizes" width="85%">
  <br><em>Train rows always have a near-duplicate in train. Test rows never do.</em>
</p>

## Methodology

```
Data audit ─► Seed recovery ─► Signal EDA (F1–F8) ─► Feature builder ─► 13 models ─► Decision gate ─► Policy analysis
              (radius-0.2       (heatmaps, placebo,   (269 columns:      (5 families,   (paired, fold-
               graph)            ablation)             splines, tensors,  803 Optuna     wise, ≥ 0.2%
                                                       hinges, one-hot)   trials)        gain, t ≥ 2)
```

**Validation protocol**

| Split | Contents | Used for |
|---|---|---|
| DEV | 80% of train seeds, 3 repeats × 5 seed-grouped folds | EDA, screening, tuning, gating, blend weights |
| HOLDOUT | 20% of train seeds, never used to choose a model | Final score that mirrors the test set |
| TEST | 8,000 rows from 600 new seeds | Submission (model refit on 100% of train) |

Every decision goes through a **paired fold-wise gate**: an RMSE gain of at least 0.2%, a win in at least 80% of folds, and t ≥ 2. The gate uses only repeats that were not used for tuning, so selection bias never grades itself.

## Results

| Model | Family | DEV RMSE | Holdout RMSE | Holdout R² | Gate |
|---|---|---:|---:|---:|---|
| **bbeta** | Bayesian beta regression | **0.07487** | 0.07584 | 0.9335 | ✅ pass (8/10, t = 4.0) · *submission* |
| **glm** | Spline fractional-logit GLM | 0.07505 | **0.07578** | **0.9336** | reference · *policy model* |
| glm2 | GAM / linear | 0.07502 | 0.07580 | 0.9336 | fail |
| glmlgb | GLM + LightGBM residual | 0.07510 | 0.07579 | 0.9336 | fail |
| ridge | GAM / linear | 0.07520 | 0.07597 | 0.9333 | fail |
| huber | GAM / linear | 0.07528 | 0.07602 | 0.9332 | fail |
| mlp | Neural network (PyTorch) | 0.07573 | 0.07617 | 0.9329 | fail |
| xgb | XGBoost | 0.07697 | 0.07717 | 0.9312 | fail |
| lgb | LightGBM | 0.07695 | 0.07734 | 0.9309 | fail |
| cat | CatBoost | 0.08055 | 0.08004 | 0.9259 | fail |
| ebm | Explainable Boosting Machine | 0.09698 | 0.09553 | 0.8945 | fail |
| et | Extra Trees | 0.15789 | 0.15405 | 0.7256 | fail |
| rf | Random Forest | 0.16249 | 0.16070 | 0.7014 | fail |

`bbeta` and `glm` are statistically tied on the holdout (difference +0.00006, 95% CI −0.00020 to 0.00028). `bbeta` was chosen for submission because it passed the pre-registered DEV gate. `glm` is used for interpretation and policy work because it is deterministic, fast to refit, and every component maps to a named signal.

## Policy insights

- **Most exposed occupations:** Customer Support (0.646) and Accountant (0.632). **Least exposed:** Electrician (0.326) and Plumber (0.344).
- **Strongest levers:** raising communication or social interaction to ≥ 0.80 cuts predicted risk by about 16 percentage points.
- **What drives risk:** trainable skills account for 38% of each prediction, job context for 36%, and AI technology for 26%.
- **About 7% of high-risk profiles cannot be helped by training alone.** They need other support, such as career transitions or social protection.
- **Individual uncertainty is large:** one profile's 90% prediction interval (0.33 wide) is about as wide as the whole gap between occupations, so targeting should use task profiles, not job titles.

> Program effects are model-based counterfactuals on synthetic data, not proven causal effects. Program costs are assumptions, and their sensitivity was tested.

## Repository structure

```
ai-automation-risk/
├── ai-automation-risk.ipynb    # Final notebook: audit → validation → 13 models → policy
├── site/                       # Static project site (deployed on Vercel)
│   ├── index.html
│   ├── styles.css
│   ├── app.js                  # Navigation, interactive charts, scorecard calculator
│   ├── assets/figs/            # 37 figures exported from the notebook run
│   └── vercel.json
└── README.md
```

> The notebook is written in **Bahasa Indonesia**. The project site is in English.

## Reproducing

1. Download `train.csv`, `test.csv`, and `sample_submission.csv` from the Data Science IGNITE 2026 competition. The dataset is not redistributed in this repository.
2. Open `ai-automation-risk.ipynb` on Kaggle with a **T4 GPU**, or locally with the libraries listed below.
3. Set `SMOKE = True` for a quick pipeline check (about 15 minutes), or `SMOKE = False` for the full run (3.5–4 hours).

All randomness is seeded (`SEED = 42`), PyTorch runs in deterministic mode, and each section is wrapped in a guard so that one failure does not stop the rest.

**Stack:** Python 3.13 · NumPy 2.1 · pandas 2.3 · scikit-learn 1.6 · LightGBM 4.6 · XGBoost 3.4 · CatBoost 1.2 · InterpretML 0.7 · PyTorch 2.11 · Optuna

## Running the site locally

The site needs no build step.

```bash
cd site
python3 -m http.server 8000   # then open http://localhost:8000
```

## Limitations

- The data is synthetic, with sharp generator rules. Real-world effects are likely smaller and more gradual.
- The model depends heavily on precise 0–1 scores. Measurement noise with SD 0.01 raises RMSE by about 16%.
- The 0.70 high-risk threshold is a policy choice. A Gaussian mixture found no natural cut in the data.

See the [Conclusions section of the site](https://ai-automation-risk.vercel.app/#conclusions) for the full list.

## Team

**HabisinLimitClaude** · Institut Teknologi Sepuluh Nopember (ITS), Information Technology

- Furqon Aryadana (lead)
- Tiara Fatimah Azzahra

## Acknowledgements

The problem framing follows Frey & Osborne (2017), *The future of employment*, and Eloundou et al. (2023), *GPTs are GPTs*. The full reference list (50+ sources) is on the [project site](https://ai-automation-risk.vercel.app/#references).
