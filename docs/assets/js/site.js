/* Weavero's site: "On this page" and the sections under the current page, the mark of the section being read,
   heading anchors, wide tables (cards on phones), the theme switch, the pages list on phones, and the search.
   Plain JavaScript, no library; the pages read the same without it. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var content = doc.getElementById("content");
  if (!content) return;

  /* ---- headings: anchors, and the lists of sections ---- */
  var heads = [].slice.call(content.querySelectorAll("h2[id], h3[id]")).filter(function (h) { return !h.closest(".pfoot"); });
  [].slice.call(content.querySelectorAll("h1[id], h2[id], h3[id], h4[id]")).forEach(function (h) {
    var a = doc.createElement("a");
    a.className = "hl"; a.href = "#" + h.id; a.textContent = "#";
    a.setAttribute("aria-label", "Link to this section");
    h.appendChild(a);
  });
  function label(h) {
    var c = h.cloneNode(true), x = c.querySelector(".hl");
    if (x) x.remove();
    return c.textContent.trim();
  }
  var toc = doc.getElementById("wv-toc"), sec = doc.getElementById("wv-sec"), links = [];
  if (heads.length >= 2) {
    var tt = doc.createElement("div");
    tt.className = "tt"; tt.textContent = "On this page";
    var ul = doc.createElement("ul"), cur2 = null;
    heads.forEach(function (h) {
      var li = doc.createElement("li"), a = doc.createElement("a");
      a.href = "#" + h.id; a.textContent = label(h);
      li.appendChild(a); links.push([h, a]);
      if (h.tagName === "H3" && cur2) {
        var sub = cur2.querySelector("ul") || cur2.appendChild(doc.createElement("ul"));
        sub.appendChild(li);
      } else { ul.appendChild(li); cur2 = li; }
      if (sec && h.tagName === "H2") {
        var li2 = doc.createElement("li"), a2 = doc.createElement("a");
        a2.href = a.href; a2.textContent = a.textContent;
        li2.appendChild(a2); sec.appendChild(li2); links.push([h, a2]);
      }
    });
    toc.appendChild(tt); toc.appendChild(ul); toc.hidden = false;
  }
  /* the section being read: the last heading above a quarter of the window */
  var ticking = false;
  function spy() {
    ticking = false;
    var y = innerHeight * 0.25, best = null;
    for (var i = 0; i < heads.length; i++) { if (heads[i].getBoundingClientRect().top <= y) best = heads[i]; else break; }
    if (!best && heads.length) best = heads[0];
    links.forEach(function (p) {
      var on = p[0] === best || (p[1].closest("#wv-sec") && best && best.tagName === "H3" && p[0] === lastH2(best));
      p[1].classList.toggle("act", !!on);
    });
  }
  function lastH2(h) {
    var k = heads.indexOf(h);
    while (k >= 0 && heads[k].tagName !== "H2") k--;
    return heads[k];
  }
  if (links.length) {
    addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    spy();
  }

  /* ---- tables: the column's full width; on phones a table with long rows becomes one card per row ---- */
  [].slice.call(content.querySelectorAll("table")).forEach(function (t) {
    if (!t.parentNode.classList.contains("wide")) {
      var w = doc.createElement("div");
      w.className = "wide";
      t.parentNode.insertBefore(w, t); w.appendChild(t);
    }
    var head = [].slice.call(t.querySelectorAll("thead th")).map(function (th) { return th.textContent.trim(); });
    var longest = 0;
    [].slice.call(t.querySelectorAll("tbody tr")).forEach(function (tr) {
      [].slice.call(tr.children).forEach(function (td, k) {
        if (head[k]) td.setAttribute("data-label", head[k]);
        longest = Math.max(longest, td.textContent.length);
      });
    });
    if (head.length >= 3 || longest > 120) t.classList.add("cards");
  });

  /* ---- theme: the browser's choice by default; the switch overrides it and is remembered ---- */
  var sysDark = matchMedia("(prefers-color-scheme: dark)");
  var btn = doc.getElementById("wv-theme");
  function forced() { var f = root.getAttribute("data-theme-forced"); return f === "dark" || f === "light" ? f : null; }
  function pictures() {
    /* a screenshot has a dark twin in a <source media="(prefers-color-scheme: dark)">: follow the switch */
    var f = forced();
    [].slice.call(doc.querySelectorAll("picture source[media]")).forEach(function (s) {
      var m = s.getAttribute("data-media") || s.getAttribute("media");
      s.setAttribute("data-media", m);
      if (!/prefers-color-scheme/.test(m)) return;
      var wantsDark = /dark/.test(m);
      s.setAttribute("media", f ? ((f === "dark") === wantsDark ? "all" : "not all") : m);
    });
  }
  function apply() {
    var t = forced() || (sysDark.matches ? "dark" : "light");
    root.setAttribute("data-theme", t);
    var next = t === "dark" ? "Light theme" : "Dark theme";
    if (btn) { btn.setAttribute("aria-label", next); btn.title = next; }
    pictures();
  }
  if (btn) btn.addEventListener("click", function () {
    var now = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    var sys = sysDark.matches ? "dark" : "light";
    /* choosing the browser's own theme again goes back to following the browser */
    if (now === sys) { root.removeAttribute("data-theme-forced"); try { localStorage.removeItem("wv-theme"); } catch (e) {} }
    else { root.setAttribute("data-theme-forced", now); try { localStorage.setItem("wv-theme", now); } catch (e) {} }
    apply();
  });
  if (sysDark.addEventListener) sysDark.addEventListener("change", apply);
  apply();

  /* ---- phones: the pages list opens from the button ---- */
  var menu = doc.getElementById("wv-menu");
  if (menu) menu.addEventListener("click", function () {
    var open = doc.body.classList.toggle("nav-open");
    menu.setAttribute("aria-expanded", open ? "true" : "false");
  });

  /* ---- search over every page (search.json, loaded at the first use) ---- */
  var box = doc.getElementById("wv-search"), out = doc.getElementById("wv-results"), tree = doc.getElementById("wv-tree");
  if (!box) return;
  var index = null, loading = null;
  var base = (doc.querySelector('link[rel="stylesheet"][href*="assets/css/site.css"]') || {}).href || "";
  var url = base.replace(/assets\/css\/site\.css.*$/, "search.json");
  function load() {
    if (!loading) loading = fetch(url).then(function (r) { return r.json(); }).then(function (d) { index = d; return d; })
      .catch(function () { index = []; });
    return loading;
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function render() {
    var q = box.value.trim().toLowerCase();
    if (!q) { out.hidden = true; tree.hidden = false; return; }
    var words = q.split(/\s+/);
    var hits = (index || []).map(function (p) {
      var t = (p.t || "").toLowerCase(), c = (p.c || "").toLowerCase(), score = 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i], inT = t.indexOf(w) >= 0, inC = c.indexOf(w);
        if (!inT && inC < 0) return null;
        score += (inT ? 10 : 0) + (inC >= 0 ? 1 : 0);
      }
      return { p: p, s: score, at: c.indexOf(words[0]) };
    }).filter(Boolean).sort(function (a, b) { return b.s - a.s; }).slice(0, 12);
    out.innerHTML = "";
    if (!hits.length) { out.innerHTML = "<p>No page has all of these words.</p>"; }
    hits.forEach(function (h) {
      var a = doc.createElement("a"), c = h.p.c || "", at = Math.max(0, h.at - 50);
      var snip = (at ? "…" : "") + c.slice(at, at + 150) + "…";
      var re = new RegExp("(" + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "gi");
      a.href = h.p.u;
      a.innerHTML = "<b>" + esc(h.p.t) + "</b><span>" + esc(snip).replace(re, "<mark>$1</mark>") + "</span>";
      out.appendChild(a);
    });
    out.hidden = false; tree.hidden = true;
  }
  box.addEventListener("focus", load);
  box.addEventListener("input", function () { load().then(render); });
  box.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { var a = out.querySelector("a"); if (a) location.href = a.href; }
    if (e.key === "Escape") { box.value = ""; render(); }
  });
})();
