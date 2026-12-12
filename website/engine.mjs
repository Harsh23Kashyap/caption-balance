export const arms = {
  metric: "Metric only",
  metric_length: "Metric + length",
  length: "Length only",
  mean: "Training mean",
};
export function imageRows(data, image) {
  return data.rows
    .map((r, i) => ({ ...r, index: i }))
    .filter((r) => r.img_id === image);
}
export function errors(data, metric, arm, image = null) {
  const model = data.calibration.find((r) => r.metric === metric);
  const selected = data.rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => image === null || r.img_id === image);
  return selected.map(({ r, i }) => ({
    index: i,
    observed: r.hypothesis_avg_overall_blv_rating,
    predicted: model.predictions[arm][i],
    error: Math.abs(
      model.predictions[arm][i] - r.hypothesis_avg_overall_blv_rating,
    ),
  }));
}
export function exportReview(data, metric, arm, image, index, note) {
  const model = data.calibration.find((r) => r.metric === metric),
    row = data.rows[index];
  return {
    study: "Caption Balance: image-held-out calibration",
    source_commit: "da2bb5df120816f52d55a0caab878468643103a9",
    metric,
    arm,
    image,
    description: row,
    predictions: Object.fromEntries(
      Object.keys(arms).map((k) => [k, model.predictions[k][index]]),
    ),
    fold: model.folds.find((f) => f.image === image),
    review_note: note,
    limits:
      "68 released aggregate rows/18 images; not a new human study or deployed caption metric. Length-only slightly outperforms the primary candidate.",
  };
}
