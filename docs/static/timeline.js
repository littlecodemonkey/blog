(function () {
  "use strict";
  var el = document.getElementById("timeline");
  var dataEl = document.getElementById("graph");
  if (!el || !dataEl) return;
  var g = JSON.parse(dataEl.textContent);
  var NS = "http://www.w3.org/2000/svg";
  var PAD = 24, LANE = 46, TOP = 90, CHAR = 6.6, NARROW = 700, MAX_LANES = 4, DOT_GAP = 16;

  function add(parent, tag, attrs, text) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    parent.appendChild(n);
    return n;
  }

  var srcs = g.sources.slice().sort(function (a, b) { return a.x - b.x; });
  var svg = null, width = 0;

  function focus(slug) {
    if (svg) svg.classList.toggle("focus", !!slug);
    el.querySelectorAll("[data-theme]").forEach(function (n) {
      n.classList.toggle("on", n.getAttribute("data-theme") === slug);
    });
  }
  function bind(n) {
    var slug = n.getAttribute("data-theme");
    n.addEventListener("mouseenter", function () { focus(slug); });
    n.addEventListener("mouseleave", function () { focus(null); });
    n.addEventListener("focus", function () { focus(slug); });
    n.addEventListener("blur", function () { focus(null); });
  }

  // The legend is built once, so its hover and focus survive a redraw.
  var legend = document.createElement("ul");
  legend.className = "legend";
  g.themes.forEach(function (t) {
    if (!srcs.some(function (s) { return s.feeds.indexOf(t.slug) !== -1; })) return;
    var li = document.createElement("li"), a = document.createElement("a");
    a.href = t.url; a.textContent = t.title; a.setAttribute("data-theme", t.slug);
    a.style.setProperty("--c", t.color);
    bind(a);
    li.appendChild(a); legend.appendChild(li);
  });
  el.appendChild(legend);

  // Width in CSS pixels of a label, styled as it will be drawn.
  function measure(cls, inner, text) {
    var holder = add(svg, "g", { "class": cls });
    var n = add(holder, "text", inner, text);
    var w = n.getComputedTextLength() || text.length * CHAR;
    svg.removeChild(holder);
    return w;
  }

  // Give each source a lane where its label fits. On a narrow screen the lanes are
  // capped; a label that still would overlap is hidden and only its dot is drawn.
  function place(W) {
    var maxLanes = W < NARROW ? MAX_LANES : Infinity;
    var lanes = [];
    function open() { lanes.push({ label: -Infinity, dot: -Infinity }); return lanes.length - 1; }
    var placed = srcs.map(function (s) {
      var cx = PAD + s.x * (W - 2 * PAD);
      var w = measure("src", {}, s.title);
      // Keep a label near either edge inside the drawing.
      var tx = Math.min(Math.max(cx, w / 2), W - w / 2);
      var left = tx - w / 2 - 6, right = tx + w / 2 + 6;
      var show = w <= W;
      function dotFree(l) { return cx - l.dot >= DOT_GAP; }
      var lane = show ? lanes.findIndex(function (l) { return left > l.label && dotFree(l); }) : -1;
      if (lane === -1 && show && lanes.length < maxLanes) lane = open();
      if (lane === -1) {
        show = false;
        lane = lanes.findIndex(dotFree);
        if (lane === -1) lane = open();
      }
      lanes[lane].dot = cx;
      if (show) lanes[lane].label = right;
      return { s: s, x: cx, y: TOP + lane * LANE, tx: tx, show: show };
    });
    return { sources: placed, height: TOP + Math.max(1, lanes.length) * LANE + 30 };
  }

  // Which tick labels fit: always the first and last, then any that clear both.
  function tickLabels(W) {
    var spans = g.ticks.map(function (t) {
      var x = PAD + t.x * (W - 2 * PAD), half = measure("ticks", { "class": "tick" }, t.label) / 2;
      return { left: x - half, right: x + half };
    });
    var end = spans.length - 1, used = -Infinity;
    return spans.map(function (sp, i) {
      var keep = i === 0 || i === end || (sp.left > used + 6 && sp.right + 6 < spans[end].left);
      if (keep) used = sp.right;
      return keep;
    });
  }

  function draw() {
    var W = el.clientWidth;
    if (!W) return;
    width = W;
    var active = document.activeElement;
    var key = svg && active && svg.contains(active) ? active.getAttribute("data-key") : null;
    if (svg) el.removeChild(svg);
    svg = document.createElementNS(NS, "svg");
    el.insertBefore(svg, legend);

    var layout = place(W), H = layout.height, labelled = tickLabels(W);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "Sources placed by when they were written, with a colored thread for each theme");
    g.ticks.forEach(function (t, i) {
      var x = PAD + t.x * (W - 2 * PAD);
      add(svg, "line", { x1: x, x2: x, y1: 10, y2: H - 24, "class": "grid" });
      if (labelled[i]) add(svg, "text", { x: x, y: H - 6, "class": "tick", "text-anchor": "middle" }, t.label);
    });

    var threads = add(svg, "g", { "class": "threads" });
    g.themes.forEach(function (t, i) {
      var pts = layout.sources.filter(function (p) { return p.s.feeds.indexOf(t.slug) !== -1; });
      if (!pts.length) return;
      var lift = 22 + (i % 4) * 9, d;
      if (pts.length === 1) {
        var p = pts[0];
        d = "M" + (p.x - 30) + "," + p.y + " Q" + p.x + "," + (p.y - lift * 1.6) + " " + (p.x + 30) + "," + p.y;
      } else {
        d = "M" + pts[0].x + "," + pts[0].y;
        for (var k = 1; k < pts.length; k++) {
          var a = pts[k - 1], b = pts[k], mx = (a.x + b.x) / 2;
          d += " C" + mx + "," + (a.y - lift * 2) + " " + mx + "," + (b.y - lift * 2) + " " + b.x + "," + b.y;
        }
      }
      // The legend links the same themes, so keyboards and screen readers skip these.
      var link = add(threads, "a", { href: t.url, "data-theme": t.slug, "data-key": "t:" + t.slug, "class": "thread",
        tabindex: "-1", "aria-hidden": "true" });
      add(link, "title", {}, t.title);
      add(link, "path", { d: d, stroke: t.color });
      bind(link);
    });

    layout.sources.forEach(function (p) {
      var s = p.s, name = s.title + ", " + s.yearLabel;
      var a = add(svg, "a", { href: s.url, "class": "src", "data-key": "s:" + s.slug, "aria-label": name });
      add(a, "title", {}, name);
      add(a, "circle", { cx: p.x, cy: p.y, r: 6, fill: s.color });
      if (p.show) add(a, "text", { x: p.tx, y: p.y + 22, "text-anchor": "middle" }, s.title);
    });

    if (key) {
      svg.querySelectorAll("[data-key]").forEach(function (n) {
        if (n.getAttribute("data-key") === key) n.focus({ preventScroll: true });
      });
    }
    var on = el.querySelector("[data-theme]:hover, [data-theme]:focus");
    focus(on ? on.getAttribute("data-theme") : null);
  }

  draw();
  var timer;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { if (el.clientWidth !== width) draw(); }, 150);
  });
  // Label widths change once the web fonts arrive.
  if (document.fonts) document.fonts.ready.then(draw);
})();
