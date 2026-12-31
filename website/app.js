import { arms, imageRows, errors, exportReview } from "./engine.mjs";
const $ = (s) => document.querySelector(s);
let data,
  metric = "ROUGE_L",
  image,
  index = 0,
  arm = "metric_length",
  timer = null,
  loading = false,
  tableKey;
const ns = "http://www.w3.org/2000/svg",
  fmt = (x) => x.toFixed(4);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const ready = () => data && !loading && !$("#workspace").hidden;
function svgEl(parent, name, attrs, text) {
  const e = document.createElementNS(ns, name);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, String(v)));
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
}
function stop() {
  clearInterval(timer);
  timer = null;
  $("#tour").textContent = motion.matches
    ? "Next image fold"
    : "Tour image folds";
}
function noteKey() {
  return "caption-balance-" + image;
}
function save() {
  if (!ready()) return;
  stop();
  try {
    localStorage.setItem(noteKey(), $("#note").value);
    $("#note-status").textContent =
      "Note saved in this browser; export includes it.";
  } catch {
    $("#note-status").textContent =
      "Storage unavailable. Export to keep this note.";
  }
}
function chooseImage(focusTarget, fromTour = false) {
  if (!data) return;
  if (!fromTour) stop();
  image = $("#image").value;
  const rows = imageRows(data, image);
  $("#description").replaceChildren();
  rows.forEach((r, i) =>
    $("#description").add(new Option(i + 1 + ": " + r.context, r.index)),
  );
  index = rows[0].index;
  try {
    const saved = localStorage.getItem(noteKey());
    $("#note").value = saved || "";
    $("#note-status").textContent = saved
      ? "Saved note restored for this image; export includes it."
      : "No saved note for this image. Notes stay in this browser; export includes the current note.";
  } catch {
    $("#note").value = "";
    $("#note-status").textContent =
      "Storage unavailable. Export to keep this note.";
  }
  render();
  focusTarget?.focus({ preventScroll: true });
}
function render() {
  if (!data) return;
  const m = data.calibration.find((m) => m.metric === metric),
    r = data.rows[index],
    pred = m.predictions[arm][index],
    e = Math.abs(pred - r.hypothesis_avg_overall_blv_rating);
  $("#description").value = String(index);
  $("#status").textContent =
    "Verified saved study. " +
    arms[arm] +
    " · " +
    image +
    " held out with all its contexts.";
  $("#context").textContent = r.context;
  $("#caption").textContent = r.hypothesis;
  $("#values").replaceChildren();
  for (const [name, value] of [
    ["Observed BLV mean", fmt(r.hypothesis_avg_overall_blv_rating)],
    ["Observed sighted mean", fmt(r.hypothesis_avg_overall_sighted_rating)],
    ["Held-out prediction", fmt(pred)],
    ["Absolute error", fmt(e)],
    ["Character length", r.hypothesis_length],
  ]) {
    const d = document.createElement("div"),
      dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = name;
    dd.textContent = value;
    d.append(dt, dd);
    $("#values").append(d);
  }
  const fold = m.folds.find((f) => f.image === image);
  $("#partition").textContent =
    "Training: " +
    fold.train_rows.length +
    " descriptions from 17 other images. Test: " +
    fold.test_rows.length +
    " descriptions from this image. No image is split across train and test.";
  document
    .querySelectorAll("#arms button")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.arm === arm)),
    );
  drawScatter();
  $("#error-bars").replaceChildren();
  Object.entries(arms).forEach(([key, label]) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    row.dataset.arm = key;
    const name = document.createElement("span"),
      track = document.createElement("div"),
      fill = document.createElement("div"),
      value = document.createElement("strong");
    name.textContent = label;
    track.className = "bar-track";
    fill.className = "bar-fill";
    fill.style.width = (m.image_mae[key] / 1.1) * 100 + "%";
    track.append(fill);
    value.textContent = fmt(m.image_mae[key]);
    row.append(name, track, value);
    $("#error-bars").append(row);
  });
  $("#bar-scale").textContent =
    "All four bars share a 0–1.1 MAE scale. Ratings and errors are rounded to four decimals; exports retain saved precision.";
  const control = m.image_mae.length - m.image_mae.metric_length;
  $("#control-result").textContent =
    (m.primary ? "Primary ROUGE-L. " : "Secondary, descriptive. ") +
    "Gain versus metric only: " +
    fmt(m.gain) +
    " points. " +
    (control > 0
      ? "Candidate improves on"
      : control < 0
        ? "Candidate is worse than"
        : "Candidate ties") +
    " length alone by " +
    fmt(Math.abs(control)) +
    " points.";
  drawImageErrors();
  if (tableKey !== `${metric}:${arm}`) {
    tableKey = `${metric}:${arm}`;
    $("#prediction-caption").textContent =
      `${metric.replace("_", "-")} · ${arms[arm]}. All 68 saved descriptions; values rounded to four decimals.`;
    $("#prediction-rows").replaceChildren(
      ...errors(data, metric, arm).map((e) => {
        const row = data.rows[e.index];
        return tableRow([
          `${e.index + 1}: ${row.img_id}`,
          row.context,
          fmt(e.observed),
          fmt(e.predicted),
          fmt(e.error),
        ]);
      }),
    );
    $("#image-error-rows").replaceChildren(
      ...data.images.map((img, i) =>
        tableRow([
          img,
          fmt(m.image_errors.metric[i]),
          fmt(m.image_errors.metric_length[i]),
          fmt(m.image_errors.metric[i] - m.image_errors.metric_length[i]),
        ]),
      ),
    );
  }
}
function tableRow(values) {
  const row = document.createElement("tr");
  values.forEach((value, i) => {
    const cell = document.createElement(i ? "td" : "th");
    if (!i) cell.scope = "row";
    cell.textContent = value;
    row.append(cell);
  });
  return row;
}
function drawScatter() {
  if (!data) return;
  const plot = $("#scatter"),
    width = plot.getBoundingClientRect().width;
  if (!width) return;
  const height = Math.max(280, Math.min(460, width * 0.8)),
    left = 36,
    right = width - 14,
    top = 40,
    bottom = height - 50,
    x = (v) => left + ((v - 1) * (right - left)) / 4,
    y = (v) => bottom - ((v - 1) * (bottom - top)) / 4,
    m = data.calibration.find((m) => m.metric === metric);
  plot.setAttribute("viewBox", `0 0 ${width} ${height}`);
  plot.replaceChildren();
  svgEl(
    plot,
    "title",
    { id: "scatter-title" },
    `${arms[arm]}: predicted versus observed BLV means, all 68 held-out descriptions`,
  );
  for (let tick = 1; tick <= 5; tick++) {
    svgEl(plot, "path", {
      d: `M${left} ${y(tick)}H${right}M${x(tick)} ${top}V${bottom}`,
      class: "plot-grid",
    });
    svgEl(
      plot,
      "text",
      { x: left - 14, y: y(tick) + 5, "text-anchor": "middle" },
      tick,
    );
    svgEl(
      plot,
      "text",
      { x: x(tick), y: bottom + 23, "text-anchor": "middle" },
      tick,
    );
  }
  svgEl(plot, "path", {
    d: `M${left} ${bottom}L${right} ${top}`,
    class: "agreement-line",
  });
  for (const [i, row] of data.rows.entries()) {
    const circle = svgEl(plot, "circle", {
      cx: x(row.hypothesis_avg_overall_blv_rating),
      cy: y(m.predictions[arm][i]),
      r: i === index ? 7 : row.img_id === image ? 5 : 3.5,
      "data-row-index": i,
      class: `prediction-dot ${i === index ? "selected-description" : row.img_id === image ? "selected-image" : "other-image"}`,
    });
    svgEl(
      circle,
      "title",
      {},
      `${row.context}: observed ${fmt(row.hypothesis_avg_overall_blv_rating)}, predicted ${fmt(m.predictions[arm][i])}`,
    );
  }
  svgEl(plot, "text", { x: left, y: 20 }, "Predicted rating (1–5)");
  svgEl(
    plot,
    "text",
    { x: width / 2, y: height - 5, "text-anchor": "middle" },
    "Observed BLV mean (1–5)",
  );
}
function drawImageErrors() {
  if (!data) return;
  const plot = $("#image-errors"),
    width = plot.parentElement.getBoundingClientRect().width;
  if (!width) return;
  const m = data.calibration.find((m) => m.metric === metric),
    max = Math.max(
      ...m.image_errors.metric,
      ...m.image_errors.metric_length,
      1,
    ),
    compact = width < 520,
    rowHeight = compact ? 88 : 64,
    left = 8,
    right = width - 8,
    x = (value) => left + (value / max) * (right - left);
  plot.setAttribute(
    "viewBox",
    `0 0 ${width} ${data.images.length * rowHeight + 64}`,
  );
  plot.replaceChildren();
  svgEl(
    plot,
    "title",
    { id: "image-errors-title" },
    "Metric-only and candidate mean absolute errors for all 18 held-out images",
  );
  svgEl(plot, "text", { x: left, y: 20 }, "0 MAE");
  svgEl(
    plot,
    "text",
    { x: right, y: 20, "text-anchor": "end" },
    `${fmt(max)} MAE`,
  );
  data.images.forEach((img, i) => {
    const y = 56 + i * rowHeight,
      rail = y + (compact ? 24 : 20),
      gain = m.image_errors.metric[i] - m.image_errors.metric_length[i],
      group = svgEl(plot, "g", {
        "data-image-index": i,
        class: img === image ? "current-fold" : "",
      });
    svgEl(group, "text", { x: 0, y }, img);
    svgEl(
      group,
      "text",
      {
        x: compact ? 0 : width,
        y: compact ? y + 65 : y,
        "text-anchor": compact ? "start" : "end",
      },
      `Gain ${gain > 0 ? "+" : ""}${fmt(gain)}`,
    );
    svgEl(group, "line", {
      x1: x(m.image_errors.metric[i]),
      x2: x(m.image_errors.metric_length[i]),
      y1: rail,
      y2: rail,
      class: "paired-link",
    });
    svgEl(group, "line", {
      x1: 0,
      x2: width,
      y1: y + (compact ? 76 : 50),
      y2: y + (compact ? 76 : 50),
      class: "error-row-divider",
    });
    svgEl(group, "circle", {
      cx: x(m.image_errors.metric[i]),
      cy: rail,
      r: 5,
      class: "baseline-dot",
    });
    const cx = x(m.image_errors.metric_length[i]);
    svgEl(group, "path", {
      d: `M${cx} ${rail - 6}l6 6-6 6-6-6Z`,
      class: "candidate-diamond",
    });
  });
  $("#image-error-scale").textContent =
    `All 18 rails share a 0–${fmt(max)} MAE scale for this metric. Gain = metric-only error minus candidate error; positive means lower candidate error. Values are rounded to four decimals.`;
}
async function load(focusTarget) {
  if (loading) return;
  loading = true;
  const retry = $("#retry");
  if (focusTarget) retry.setAttribute("aria-disabled", "true");
  stop();
  data = undefined;
  tableKey = undefined;
  for (const id of ["#correlations", "#prediction-rows", "#image-error-rows"])
    $(id).replaceChildren();
  $("#correlation-status").textContent =
    "The correlation table appears after the saved study is verified.";
  $("#workspace").hidden = true;
  $("#loading-layout").hidden = false;
  $("#export").disabled = true;
  if (!focusTarget) retry.hidden = true;
  $("#status").textContent = "Loading and verifying the saved study…";
  try {
    const meta = await fetch("release.json").then((r) => {
        if (!r.ok) throw Error("Release " + r.status);
        return r.json();
      }),
      expected =
        "20bb592636cbd7f096251438069b2a942c65d33069bcbd0149f170739cdb2a68";
    if (meta.sha256 !== expected)
      throw Error("Release does not match the recorded evidence");
    const response = await fetch("data.json");
    if (!response.ok) throw Error("Saved study " + response.status);
    const bytes = await response.arrayBuffer(),
      hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
    if (hash !== meta.sha256) throw Error("Saved study hash mismatch");
    data = JSON.parse(new TextDecoder().decode(bytes));
    if (data.rows.length !== 68 || data.images.length !== 18)
      throw Error("Incomplete saved census");
    $("#metric").replaceChildren();
    data.calibration.forEach((m) =>
      $("#metric").add(new Option(m.metric.replace("_", "-"), m.metric)),
    );
    $("#metric").value = metric;
    $("#image").replaceChildren();
    data.images.forEach((img) => $("#image").add(new Option(img, img)));
    $("#arms").replaceChildren();
    Object.entries(arms).forEach(([key, label]) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.dataset.arm = key;
      b.onclick = () => {
        if (!ready()) return;
        stop();
        arm = key;
        render();
      };
      $("#arms").append(b);
    });
    $("#correlations").replaceChildren();
    data.correlations.forEach((c) => {
      const tr = document.createElement("tr");
      [c.condition, c.metric, c.group, fmt(c.r), c.p.toPrecision(3)].forEach(
        (t) => {
          const td = document.createElement("td");
          td.textContent = t;
          tr.append(td);
        },
      );
      $("#correlations").append(tr);
    });
    chooseImage();
    $("#loading-layout").hidden = true;
    $("#workspace").hidden = false;
    drawScatter();
    drawImageErrors();
    $("#export").disabled = false;
    $("#correlation-status").textContent =
      "All 24 saved correlations. r is rounded to four decimals; p uses three significant digits.";
    if (document.activeElement === retry) focusTarget?.focus({ preventScroll: true });
    retry.hidden = true;
  } catch (e) {
    $("#loading-layout").hidden = true;
    $("#status").textContent =
      "Saved study could not be verified: " +
      e.message +
      ". Stale predictions hidden; export unavailable.";
    $("#retry").hidden = false;
  } finally {
    loading = false;
    retry.removeAttribute("aria-disabled");
  }
}
$("#retry").onclick = () => load($("#metric"));
$("#metric").onchange = () => {
  if (!ready()) return;
  stop();
  metric = $("#metric").value;
  render();
};
$("#image").onchange = () => {
  if (ready()) chooseImage($("#image"));
};
$("#description").onchange = () => {
  if (!ready()) return;
  stop();
  index = Number($("#description").value);
  render();
};
$("#note").oninput = save;
$("#theme").onclick = () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("#theme").textContent = dark ? "Light mode" : "Dark mode";
};
$("#tour").onclick = () => {
  if (!ready()) return;
  if (timer) {
    stop();
    return;
  }
  const advance = () => {
    $("#image").selectedIndex =
      ($("#image").selectedIndex + 1) % data.images.length;
    chooseImage(undefined, true);
  };
  if (motion.matches) {
    advance();
    return;
  }
  $("#scatter").scrollIntoView({ block: "center", behavior: "instant" });
  let steps = 0;
  $("#tour").textContent = "Stop image tour";
  timer = setInterval(() => {
    advance();
    if (++steps === data.images.length) stop();
  }, 700);
};
new IntersectionObserver(
  (es) => {
    if (!es[0].isIntersecting) stop();
  },
  { threshold: 0.05 },
).observe($("#scatter"));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
$("#export").onclick = () => {
  if (!ready()) return;
  stop();
  const b = new Blob(
      [
        JSON.stringify(
          exportReview(data, metric, arm, image, index, $("#note").value),
          null,
          2,
        ) + "\n",
      ],
      { type: "application/json" },
    ),
    u = URL.createObjectURL(b),
    a = document.createElement("a");
  a.href = u;
  a.download = "caption-balance-review.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
};
document.querySelector(".primary").onclick = (event) => {
  if (!ready()) return;
  event.preventDefault();
  history.replaceState(null, "", "#desk");
  $("#metric").focus();
};
for (const id of ["#metric", "#image", "#description", "#note"])
  $(id).addEventListener("focus", stop);
motion.addEventListener("change", stop);
function redrawOnWidthChange(element, redraw) {
  let width;
  let frame = 0;
  new ResizeObserver(([entry]) => {
    const next = entry.contentRect.width;
    if (next === width) return;
    width = next;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(redraw);
  }).observe(element);
}
redrawOnWidthChange($("#scatter").parentElement, drawScatter);
redrawOnWidthChange($("#image-errors").parentElement, drawImageErrors);
stop();
load();
