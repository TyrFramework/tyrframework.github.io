// Tyr Framework — /docs renderer
// Reads ./data/en.json (written by `tyr doc:build` in the main repo, which excludes any local
// `~/.tyr/commands/` — this page only ever documents the framework's own Managers) and renders
// the module/method reference client-side.
document.addEventListener('DOMContentLoaded', () => {
  const navEl = document.getElementById('docsNav');
  const mainEl = document.getElementById('docsMain');
  if (!navEl || !mainEl) return;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Turns a JSDoc {@link Something} tag into an in-page cross-reference link, same convention as
  // the live `tyr doc` server (sys/doc.ts) — run after escapeHtml() since curly braces survive it.
  function linkifyJSDoc(escaped) {
    return escaped.replace(/\{@link\s+([^\s}|]+)(?:[|\s][^}]*)?\}/g, '<a href="#$1" class="xref">$1</a>');
  }

  function renderText(text) {
    return linkifyJSDoc(escapeHtml(text));
  }

  function wireCopyButtons(root) {
    root.querySelectorAll('.code__copy').forEach((btn) => {
      btn.addEventListener('click', () => {
        const codeEl = btn.closest('.code')?.querySelector('pre code');
        const text = codeEl?.innerText;
        if (!text) return;
        navigator.clipboard.writeText(text).then(() => {
          const original = btn.textContent;
          btn.textContent = 'Copied!';
          setTimeout(() => (btn.textContent = original), 1600);
        });
      });
    });
  }

  function exampleBlock(code) {
    return `
      <div class="code">
        <div class="code__bar">
          <div class="code__dots"><span></span><span></span><span></span></div>
          <span class="code__label">example</span>
          <button class="code__copy">Copy</button>
        </div>
        <pre><code>${escapeHtml(code)}</code></pre>
      </div>`;
  }

  function moduleCardHtml(mod, isSystem) {
    const tag = isSystem ? 'Kernel' : 'TS';
    return `
      <div id="${escapeHtml(mod.name)}" class="doc-card">
        <h2>${escapeHtml(mod.name)} <span class="doc-card__tag">${tag}</span></h2>
        <p class="doc-card__desc">${renderText(mod.description)}</p>
        ${mod.methods.map((m) => `
          <div class="doc-method">
            <h3>${escapeHtml(m.name)}()</h3>
            <p class="doc-method__desc">${renderText(m.description)}</p>
            ${m.example ? exampleBlock(m.example) : ''}
          </div>
        `).join('')}
      </div>`;
  }

  function render(data) {
    const allModules = [data.systemContext, ...data.modules];

    navEl.innerHTML = `
      <h3>Framework</h3>
      ${allModules.map((m) => `<a href="#${escapeHtml(m.name)}">📦 ${escapeHtml(m.name)}</a>`).join('')}
    `;

    mainEl.innerHTML = allModules.map((m) => moduleCardHtml(m, m === data.systemContext)).join('');

    wireCopyButtons(mainEl);
  }

  fetch('./data/en.json')
    .then((res) => {
      if (!res.ok) throw new Error('fetch failed');
      return res.json();
    })
    .then(render)
    .catch(() => {
      navEl.innerHTML = '';
      mainEl.innerHTML = '<p class="docs-error">Could not load documentation data (data/en.json).</p>';
    });

  /* ---------- Back to top ---------- */
  const backToTop = document.getElementById('backToTop');
  if (backToTop) {
    window.addEventListener('scroll', () => {
      backToTop.classList.toggle('is-visible', window.scrollY > 400);
    });
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
});
