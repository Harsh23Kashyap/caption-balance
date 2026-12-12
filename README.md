# Caption Balance

An image-held-out evaluation desk related to Rhea Kapur and Elisa Kreiss’s work on blind and low-vision users’ description preferences. Inspect source descriptions, aggregate ratings, held-out predictions and the stronger controls before drawing a conclusion.

[Interactive study](https://harsh23kashyap.github.io/caption-balance/) · [Paper](https://aclanthology.org/2024.nlp4pi-1.26/)

## Actual finding

On all 68 released descriptions, grouped by18 distinct source images, the fixed primary ROUGE-L calibration has image-weighted MAE0.7184. Adding log character length reduces it to0.5482: gain0.1702, conditional95% paired-image bootstrap interval[0.0650,0.2759], exact sign-flip p0.00607,14image wins/4losses. Length-only reaches0.5467, slightly better than the candidate. This does not establish a better combined metric or a deployable accessibility evaluator.

The six-metric extension performs324 ridge solves. Training-only scaling and all contexts of a held-out image remain outside training. An independent augmented least-squares checker validates predictions, grouping, errors, correlations, bootstrap and all262144 sign assignments. Fresh records/summary are byte-identical. IMAGE_PROVENANCE.json verifies18distinct source filenames; it does not establish participant-level independence. Public artifacts contain aggregate description ratings, not individual participant records or image files.

## Reproduce

Use Python3.14 and Node24. There is no model download or paid service.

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

Both released workbooks contain68matched descriptions; the paper reports250 context-insensitive examples. This is a numerical reanalysis/extension of released metric values, not full paper reproduction, fresh BLEU/METEOR generation, native R execution or a new participant study. See PROTOCOL.md, READING_NOTES.md and RESEARCH_STATE.md. Required MIT attribution is retained in THIRD_PARTY_NOTICE.txt. Local private QA, upstream checkout and downloaded paper are not included in the website.

Small Wikipedia-only data, correlated judgments and conditional resampling limit generalization. Length is not a substitute for factuality, context or BLV evaluation. The five non-primary metrics are descriptive secondary analyses; they were not used to select the primary result.
