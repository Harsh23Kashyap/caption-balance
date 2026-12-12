import { arms, imageRows, errors, exportReview } from "./engine.mjs";
const $ = (s) => document.querySelector(s);
let data,
  metric = "ROUGE_L",
  image,
  index = 0,
  arm = "metric_length",
  timer = null,
  loading = false;
const ns = "http://www.w3.org/2000/svg",
  fmt = (x) => x.toFixed(3);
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
  $("#tour").textContent = "Tour image folds";
}
function noteKey() {
  return "caption-balance-" + image;
}
function save() {
  try {
    localStorage.setItem(noteKey(), $("#note").value);
    $("#note-status").textContent =
      "Note saved in this browser; export includes it.";
  } catch {
    $("#note-status").textContent =
      "Storage unavailable. Export to keep this note.";
  }
}
function chooseImage() {
  stop();
  image = $("#image").value;
  const rows = imageRows(data, image);
  $("#description").replaceChildren();
  rows.forEach((r, i) =>
    $("#description").add(new Option(i + 1 + ": " + r.context, r.index)),
  );
  index = rows[0].index;
  try {
    $("#note").value = localStorage.getItem(noteKey()) || "";
  } catch {
    $("#note").value = "";
  }
  render();
}
function render() {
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
  const plot = $("#scatter");
  plot.replaceChildren();
  svgEl(
    plot,
    "title",
    { id: "scatter-title" },
    arms[arm] +
      ": predicted versus observed BLV means, all 68 held-out descriptions",
  );
  const x = (v) => 70 + (v - 1) * 120,
    y = (v) => 400 - (v - 1) * 85;
  for (let t = 1; t <= 5; t++) {
    svgEl(plot, "path", {
      d: `M70 ${y(t)}H550M${x(t)} 60V400`,
      stroke: "#b9c3b1",
      "stroke-width": 1,
    });
    svgEl(plot, "text", { x: 42, y: y(t) + 5 }, t);
    svgEl(plot, "text", { x: x(t) - 4, y: 427 }, t);
  }
  svgEl(plot, "path", {
    d: "M70 400L550 60",
    stroke: "#915c67",
    "stroke-width": 2,
    "stroke-dasharray": "6 6",
  });
  data.rows.forEach((row, i) => {
    const circle = svgEl(plot, "circle", {
      cx: x(row.hypothesis_avg_overall_blv_rating),
      cy: y(m.predictions[arm][i]),
      r: i === index ? 8 : 4,
      fill: i === index ? "#915c67" : "#4a6754",
      "fill-opacity": row.img_id === image ? 1 : 0.4,
      stroke: row.img_id === image ? "#26372d" : "none",
      "stroke-width": 2,
    });
    svgEl(
      circle,
      "title",
      {},
      row.context +
        ": observed " +
        fmt(row.hypothesis_avg_overall_blv_rating) +
        ", predicted " +
        fmt(m.predictions[arm][i]),
    );
  });
  svgEl(plot, "text", { x: 210, y: 465 }, "Observed BLV mean rating");
  svgEl(plot, "text", { x: 8, y: 27 }, "Predicted rating");
  $("#error-bars").replaceChildren();
  Object.entries(arms).forEach(([key, label]) => {
    const row = document.createElement("div");
    row.className = "bar-row";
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
  const control = m.image_mae.length - m.image_mae.metric_length;
  $("#control-result").textContent =
    (m.primary ? "Primary ROUGE-L. " : "Secondary, descriptive. ") +
    "Gain versus metric only: " +
    fmt(m.gain) +
    " points. " +
    (control > 0 ? "Candidate improves on" : "Candidate is worse than") +
    " length alone by " +
    fmt(Math.abs(control)) +
    " points.";
  const ip = $("#image-errors");
  ip.replaceChildren();
  svgEl(
    ip,
    "title",
    { id: "image-errors-title" },
    "Metric-only and candidate mean absolute errors, each of 18 held-out images",
  );
  svgEl(
    ip,
    "text",
    { x: 295, y: 24 },
    "Metric only: moss dot. Metric + length: rose dot. Lower error is left.",
  );
  const max = Math.max(
    ...m.image_errors.metric,
    ...m.image_errors.metric_length,
    1,
  );
  data.images.forEach((img, i) => {
    const yy = 55 + i * 27,
      xx = (v) => 300 + (v / max) * 490;
    svgEl(ip, "text", { x: 0, y: yy + 5 }, img);
    svgEl(ip, "path", {
      d: `M${xx(m.image_errors.metric[i])} ${yy}H${xx(m.image_errors.metric_length[i])}`,
      stroke: "#a4b09e",
      "stroke-width": 3,
    });
    for (const [key, color] of [
      ["metric", "#4a6754"],
      ["metric_length", "#915c67"],
    ])
      svgEl(ip, "circle", {
        cx: xx(m.image_errors[key][i]),
        cy: yy,
        r: 5,
        fill: color,
      });
    svgEl(
      ip,
      "text",
      { x: 810, y: yy + 5 },
      fmt(m.image_errors.metric[i] - m.image_errors.metric_length[i]),
    );
  });
  svgEl(ip, "text", { x: 300, y: 560 }, "0");
  svgEl(ip, "text", { x: 735, y: 560 }, fmt(max) + " MAE");
}
async function load() {
  if (loading) return;
  loading = true;
  stop();
  $("#workspace").hidden = true;
  $("#export").disabled = true;
  $("#retry").hidden = true;
  $("#status").textContent = "Loading and verifying the saved study…";
  try {
    const meta = await fetch("release.json").then((r) => {
        if (!r.ok) throw Error("Release " + r.status);
        return r.json();
      }),
      response = await fetch("data.json");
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
    $("#workspace").hidden = false;
    $("#export").disabled = false;
  } catch (e) {
    $("#status").textContent =
      "Saved study could not be verified: " +
      e.message +
      ". Stale predictions hidden; export unavailable.";
    $("#retry").hidden = false;
  } finally {
    loading = false;
  }
}
$("#retry").onclick = load;
$("#metric").onchange = () => {
  stop();
  metric = $("#metric").value;
  render();
};
$("#image").onchange = chooseImage;
$("#description").onchange = () => {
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
  if (timer) {
    stop();
    return;
  }
  const advance = () => {
    $("#image").selectedIndex =
      ($("#image").selectedIndex + 1) % data.images.length;
    chooseImage();
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    advance();
    return;
  }
  let n = 0;
  const step = () => {
    const next = (data.images.indexOf(image) + 1) % data.images.length;
    $("#image").value = data.images[next];
    const old = timer;
    timer = null;
    chooseImage();
    timer = old;
    $("#tour").textContent = "Stop tour";
    if (++n >= 18) stop();
  };
  $("#tour").textContent = "Stop tour";
  timer = setInterval(step, 700);
};
new IntersectionObserver(
  (es) => {
    if (!es[0].isIntersecting) stop();
  },
  { threshold: 0.05 },
).observe($("#desk"));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
$("#export").onclick = () => {
  if (!data || $("#workspace").hidden) return;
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
load();
