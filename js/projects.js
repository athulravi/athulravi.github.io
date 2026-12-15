// Work panels, built from data/projects.json.
// The same markup is written into index.html (so the page works without JS); this
// file rebuilds it from the data when JS runs, so the JSON stays the one place to
// edit. renderProject() is a plain string function, also used from Node to
// regenerate the static HTML:  node -e "..." (see the comment in index.html).
(function (root) {
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function titleHtml(p) {
    var i = p.emphasis ? p.title.indexOf(p.emphasis) : -1;
    if (i < 0) return esc(p.title);
    return esc(p.title.slice(0, i)) + '<em>' + esc(p.emphasis) + '</em>' + esc(p.title.slice(i + p.emphasis.length));
  }

  function renderProject(p) {
    var n = p.number;
    var out = [];
    out.push('        <article class="panel panel--' + p.theme + '" data-filter="' + p.filter + '" aria-labelledby="p' + n + '-title" data-reveal>');
    out.push('          <p class="folder-tab" aria-hidden="true">Project ' + n + '</p>');
    out.push('          <div class="panel-body">');
    out.push('            <div class="panel-text">');
    out.push('              <span class="num">No. ' + n + '</span>');
    out.push('              <p class="label">' + esc(p.category) + '</p>');
    out.push('              <h3 id="p' + n + '-title">' + titleHtml(p) + '</h3>');
    if (p.description) out.push('              <p class="panel-desc">' + esc(p.description) + '</p>');
    out.push('              <dl class="facts" style="--n:' + p.facts.length + '">');
    p.facts.forEach(function (f) {
      out.push('                <div><dt>' + esc(f.label) + '</dt><dd>' + esc(f.value) + '</dd></div>');
    });
    out.push('              </dl>');
    if (p.bullets && p.bullets.length) {
      out.push('              <ul class="feats">');
      p.bullets.forEach(function (b) { out.push('                <li>' + esc(b) + '</li>'); });
      out.push('              </ul>');
    }
    var acts = p.actions.filter(function (a) { return a.href; });
    if (acts.length) {
      out.push('              <p class="actions">');
      acts.forEach(function (a) {
        var cls = a.primary ? 'btn' : 'btn btn--secondary';
        out.push('                <a class="' + cls + '" href="' + esc(a.href) + '">' + esc(a.label) +
          (a.arrow ? ' <span aria-hidden="true">↗</span>' : '') +
          '<span class="visually-hidden">: ' + esc(p.title) + '</span></a>');
      });
      out.push('              </p>');
    }
    out.push('              <ul class="tags">');
    p.tags.forEach(function (t) { out.push('                <li class="tag">' + esc(t) + '</li>'); });
    out.push('              </ul>');
    out.push('            </div>');
    var im = p.image;
    // WebP first, the JPG listed in the data is the fallback (same name, .webp)
    out.push('            <div class="shot-frame"><div class="shot-clip"><picture><source type="image/webp" srcset="' + esc(im.src.replace(/\.jpg$/, '.webp')) + '"><img class="shot' + (im.wide ? ' shot--wide' : '') + '" src="' + esc(im.src) +
      '" alt="' + esc(im.alt) + '" width="' + im.width + '" height="' + im.height + '" loading="lazy" decoding="async"></picture></div></div>');
    out.push('          </div>');
    out.push('        </article>');
    return out.join('\n');
  }

  root.renderProject = renderProject;
  if (typeof module !== 'undefined' && module.exports) module.exports = { renderProject: renderProject };

  // ---- browser only ----
  if (typeof document === 'undefined') return;

  var stack = document.querySelector('.panel-stack');
  if (!stack || !window.fetch) return;

  // Text + links + images + filters of a block, ignoring whitespace and how the browser serialises tags
  function signature(el) {
    var links = Array.prototype.map.call(el.querySelectorAll('a[href]'), function (a) { return a.getAttribute('href'); });
    var imgs = Array.prototype.map.call(el.querySelectorAll('img'), function (i) { return i.getAttribute('src') + '|' + i.getAttribute('alt'); });
    var filters = Array.prototype.map.call(el.querySelectorAll('.panel'), function (a) { return a.getAttribute('data-filter') + a.className.replace(/\s*is-\S+/g, ''); });
    return [el.textContent.replace(/\s+/g, ' ').trim(), links.join(), imgs.join(), filters.join()].join('\n');
  }

  fetch('data/projects.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var html = data.projects.map(renderProject).join('\n');
      var fresh = document.createElement('div');
      fresh.innerHTML = html;
      if (signature(fresh) === signature(stack)) return; // page already matches the data: leave it alone
      stack.innerHTML = '\n' + html + '\n      ';
      document.dispatchEvent(new CustomEvent('projects:rendered'));
    })
    .catch(function () { /* keep the HTML that is already on the page */ });
})(typeof window !== 'undefined' ? window : globalThis);
