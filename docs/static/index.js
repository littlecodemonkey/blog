(function () {
  "use strict";
  var root = document.getElementById("matrix");
  var dataEl = document.getElementById("graph");
  if (!root || !dataEl) return;
  var g = JSON.parse(dataEl.textContent);
  var OTHER = "other", OTHER_TITLE = "Outside any journey";
  var state = { open: new Set(), journey: "all", tag: "all", closed: new Set() };
  if (g.themes.length <= 12) g.groups.forEach(function (x) { state.open.add(x); });

  function h(tag, attrs) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === "class") n.className = v;
      else if (k.indexOf("on") === 0) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) {
      [].concat(arguments[i]).forEach(function (c) { if (c != null && c !== "") n.append(c); });
    }
    return n;
  }
  function themesIn(grp) { return g.themes.filter(function (t) { return t.group === grp; }); }
  function journeyOf(slug) { return g.journeys.find(function (j) { return j.slug === slug; }); }
  var tags = Array.from(new Set([].concat.apply([], g.sources.map(function (s) { return s.tags; })))).sort();

  function draw(focusKey) {
    var cols = [];
    g.groups.forEach(function (grp) {
      if (state.open.has(grp)) themesIn(grp).forEach(function (t) { cols.push({ kind: "theme", theme: t }); });
      else cols.push({ kind: "group", group: grp, themes: themesIn(grp) });
    });

    var jsel = h("select", { "aria-label": "Journey", "data-key": "sel:j",
      onchange: function (e) { state.journey = e.target.value; draw("sel:j"); } },
      h("option", { value: "all" }, "All journeys"),
      g.journeys.map(function (j) { return h("option", { value: j.slug }, j.title); }),
      h("option", { value: OTHER }, OTHER_TITLE));
    jsel.value = state.journey;
    var tsel = h("select", { "aria-label": "Tag", "data-key": "sel:t",
      onchange: function (e) { state.tag = e.target.value; draw("sel:t"); } },
      h("option", { value: "all" }, "All tags"),
      tags.map(function (t) { return h("option", { value: t }, t); }));
    tsel.value = state.tag;

    var groupRow = h("tr", { "class": "groups" }, h("td", { colspan: 2 }),
      g.groups.map(function (grp) {
        var n = themesIn(grp).length, open = state.open.has(grp);
        return h("th", { colspan: open ? n : 1, scope: "colgroup" },
          h("button", { "aria-expanded": String(open), "data-key": "g:" + grp,
            onclick: function () { if (open) state.open.delete(grp); else state.open.add(grp); draw("g:" + grp); } },
            h("span", { "aria-hidden": "true" }, open ? "\u25be " : "\u25b8 "), grp + " (" + n + ")"));
      }));
    var nameRow = h("tr", { "class": "names" },
      h("th", { scope: "col" }, "Source"), h("th", { scope: "col", "class": "yr" }, "Written"),
      cols.map(function (c) {
        return h("th", { scope: "col", "class": c.kind },
          c.kind === "theme" ? h("div", {}, h("a", { href: c.theme.url }, c.theme.title)) : "");
      }));

    var tbody = h("tbody");
    g.journeys.map(function (j) { return j.slug; }).concat([OTHER]).forEach(function (js) {
      var rows = g.sources.filter(function (s) {
        return s.journey === js && (state.journey === "all" || state.journey === js) &&
          (state.tag === "all" || s.tags.indexOf(state.tag) !== -1);
      });
      if (!rows.length) return;
      var j = journeyOf(js), closed = state.closed.has(js);
      tbody.append(h("tr", { "class": "journey" }, h("th", { colspan: cols.length + 2, scope: "rowgroup" },
        h("button", { "aria-expanded": String(!closed), "data-key": "j:" + js,
          onclick: function () { if (closed) state.closed.delete(js); else state.closed.add(js); draw("j:" + js); } },
          h("span", { "class": "swatch", style: "background:" + (j ? j.color : "#6f7378") }),
          (j ? j.title : OTHER_TITLE) + " (" + rows.length + ")"))));
      if (closed) return;
      rows.forEach(function (s) {
        tbody.append(h("tr", {},
          h("th", { scope: "row", "class": "src" }, h("a", { href: s.url }, s.title), h("span", { "class": "au" }, s.author)),
          h("td", { "class": "yr" }, s.yearLabel),
          cols.map(function (c) {
            if (c.kind === "theme") {
              return h("td", {}, s.feeds.indexOf(c.theme.slug) !== -1
                ? h("span", { "class": "dot", role: "img", "aria-label": "feeds " + c.theme.title,
                    title: s.title + " feeds " + c.theme.title, style: "background:" + c.theme.color })
                : "");
            }
            var n = c.themes.filter(function (t) { return s.feeds.indexOf(t.slug) !== -1; }).length;
            return h("td", {}, n ? h("span", { "class": "count", title: n + " theme(s) in " + c.group }, String(n)) : "");
          })));
      });
    });

    if (!tbody.children.length) {
      tbody.append(h("tr", {}, h("td", { colspan: cols.length + 2 }, "No sources match.")));
    }

    root.replaceChildren(h("div", { "class": "controls" }, jsel, tsel),
      h("div", { "class": "scroll" }, h("table", { "class": "matrix" }, h("thead", {}, groupRow, nameRow), tbody)));
    if (focusKey) {
      var f = root.querySelector('[data-key="' + focusKey.replace(/"/g, '\\"') + '"]');
      if (f) f.focus();
    }
  }

  draw();
  document.body.classList.add("has-matrix");
})();
