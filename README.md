# Caption Balance

An image-held-out evaluation desk related to Rhea Kapur and Elisa Kreiss’s work on blind and low-vision users’ description preferences. Inspect source descriptions, aggregate ratings, held-out predictions and the stronger controls before drawing a conclusion.

[Interactive study](https://harsh23kashyap.github.io/caption-balance/) · [Paper](https://aclanthology.org/2024.nlp4pi-1.26/)

## Finding

On all 68 released descriptions, grouped by 18 distinct source images, the fixed primary ROUGE-L calibration has image-weighted MAE 0.7184. Adding log character length reduces it to 0.5482, a gain of 0.1702. The conditional 95% paired-image bootstrap interval is [0.0650, 0.2759], with exact sign-flip p = 0.00607 and 14 image wins to 4 losses. Length-only reaches 0.5467, slightly better than the candidate. This does not establish a better combined metric or a deployable accessibility evaluator.

The six-metric extension performs 324 ridge solves. Each fold fits scaling on its training data and excludes every context for the held-out image from training. An independent augmented least-squares checker validates predictions, grouping, errors, correlations, bootstrap and all 262144 sign assignments. Fresh records/summary are byte-identical. IMAGE_PROVENANCE.json verifies 18 distinct source filenames; it does not establish participant-level independence. Public artifacts contain aggregate description ratings, not individual participant records or image files.

## Reproduce

Use Python 3.14 and Node 24. There is no model download or paid service.

```sh
python -m pip install -r requirements.txt
python study/check_seals.py
python study/acquire.py
python study/check_source.py
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python study/run.py results/fresh
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python study/check.py results/fresh
cmp results/first/records.json results/fresh/records.json
cmp results/first/summary.json results/fresh/summary.json
node study/check_site.mjs
python -m http.server 4514 --directory website
```

Both released workbooks contain 68 matched descriptions; the paper reports 250 context-insensitive examples. This is a numerical reanalysis/extension of released metric values, not full paper reproduction, fresh BLEU/METEOR generation, native R execution or a new participant study. See PROTOCOL.md, READING_NOTES.md and RESEARCH_STATE.md. Required MIT attribution is retained in THIRD_PARTY_NOTICE.txt. Local private QA, upstream checkout and downloaded paper are not included in the website.

Small Wikipedia-only data, correlated judgments and conditional resampling limit generalization. Length is not a substitute for factuality, context or BLV evaluation. The five non-primary metrics are descriptive secondary analyses; they were not used to select the primary result.
