// Tyr Framework — /docs renderer
// Reads ./data/en.json (written by `tyr doc:build` in the main repo) plus an optional
// ./i18n/<lang>.json translation overlay, and renders the module/command reference client-side.
// Missing translations always fall back to the English base content — a language starts out
// partially translated and gets filled in over time without ever showing a blank page.
document.addEventListener('DOMContentLoaded', () => {
  const navEl = document.getElementById('docsNav');
  const mainEl = document.getElementById('docsMain');
  const langSelect = document.getElementById('langSelect');
  if (!navEl || !mainEl) return;

  const STORAGE_KEY = 'tyr-docs-lang';
  let data = null;
  let dict = {};

  const DEFAULT_UI = {
    'ui.navSystem': 'Framework',
    'ui.navModules': 'TS Modules',
    'ui.navCommands': 'User Commands',
    'ui.noCommands': 'None yet',
    'ui.commandsHeading': 'User Commands',
    'ui.commandsSub': '(~/.tyr/commands/)',
    'ui.noCommandsBody': 'No commands found. Create one with tyr gen <name> "<description>".',
    'ui.example': 'Example',
    'ui.loadError': 'Could not load documentation data (data/en.json).',
  };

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

  function t(key, fallback) {
    return (dict[key] && dict[key].trim()) ? dict[key] : fallback;
  }

  function tUi(key) {
    return t(`ui.${key}`, DEFAULT_UI[`ui.${key}`] || key);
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

  function exampleBlock(label, code) {
    return `
      <div class="code">
        <div class="code__bar">
          <div class="code__dots"><span></span><span></span><span></span></div>
          <span class="code__label">${escapeHtml(label)}</span>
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
        <p class="doc-card__desc">${renderText(t(`module.${mod.name}.description`, mod.description))}</p>
        ${mod.methods.map((m) => `
          <div class="doc-method">
            <h3>${escapeHtml(m.name)}()</h3>
            <p class="doc-method__desc">${renderText(t(`module.${mod.name}.method.${m.name}.description`, m.description))}</p>
            ${m.example ? exampleBlock('example', t(`module.${mod.name}.method.${m.name}.example`, m.example)) : ''}
          </div>
        `).join('')}
      </div>`;
  }

  function commandCardHtml(cmd) {
    const description = cmd.description
      ? renderText(t(`command.${cmd.name}.description`, cmd.description))
      : 'No description.';
    const examples = cmd.examples.map((ex, i) =>
      t(`command.${cmd.name}.example.${i}`, ex)
    );
    return `
      <div id="cmd-${escapeHtml(cmd.name)}" class="doc-card">
        <h2>${escapeHtml(cmd.name)} <span class="doc-card__tag doc-card__tag--cmd">CMD</span></h2>
        <p class="doc-card__desc">${description}</p>
        ${examples.map((ex, i) => `
          <div class="doc-method">
            <h3>${examples.length > 1 ? `${tUi('example')} ${i + 1}` : tUi('example')}</h3>
            ${exampleBlock('example', ex)}
          </div>
        `).join('')}
      </div>`;
  }

  function render() {
    if (!data) return;

    const allModules = [data.systemContext, ...data.modules];

    const navHtml = `
      <h3>${tUi('navSystem')}</h3>
      ${allModules.map((m) => `<a href="#${escapeHtml(m.name)}">📦 ${escapeHtml(m.name)}</a>`).join('')}
      <h3>${tUi('navCommands')}</h3>
      ${data.commands.length > 0
        ? data.commands.map((c) => `<a href="#cmd-${escapeHtml(c.name)}">🧭 ${escapeHtml(c.name)}</a>`).join('')
        : `<span class="docs-nav__empty">${tUi('noCommands')}</span>`}
    `;
    navEl.innerHTML = navHtml;

    const mainHtml = `
      ${allModules.map((m) => moduleCardHtml(m, m === data.systemContext)).join('')}
      <h2 class="doc-section-title">${tUi('commandsHeading')} <span style="font-weight:400;">${tUi('commandsSub')}</span></h2>
      ${data.commands.length > 0
        ? data.commands.map(commandCardHtml).join('')
        : `<p class="docs-loading">${tUi('noCommandsBody')}</p>`}
    `;
    mainEl.innerHTML = mainHtml;

    wireCopyButtons(mainEl);
  }

  async function loadLang(lang) {
    if (lang === 'en') {
      dict = {};
      render();
      return;
    }
    try {
      const res = await fetch(`./i18n/${lang}.json`);
      dict = res.ok ? await res.json() : {};
    } catch {
      dict = {};
    }
    render();
  }

  // The English chrome text is authored directly in the HTML (see `docs/index.html`), so it's
  // captured once here as the fallback — otherwise, once a translation overwrites an element's
  // textContent, there'd be nothing left to restore when switching back to English.
  const originalChrome = new Map();
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    originalChrome.set(el, el.textContent);
  });

  function applyTranslatedChrome() {
    originalChrome.forEach((original, el) => {
      const key = el.getAttribute('data-i18n');
      const translated = dict[key];
      el.textContent = (translated && translated.trim()) ? translated : original;
    });
  }

  const wrappedRender = render;
  render = () => {
    wrappedRender();
    applyTranslatedChrome();
  };

  fetch('./data/en.json')
    .then((res) => {
      if (!res.ok) throw new Error('fetch failed');
      return res.json();
    })
    .then((json) => {
      data = json;
      const savedLang = localStorage.getItem(STORAGE_KEY) || 'en';
      if (langSelect) langSelect.value = savedLang;
      loadLang(savedLang);
    })
    .catch(() => {
      navEl.innerHTML = '';
      mainEl.innerHTML = `<p class="docs-error">${DEFAULT_UI['ui.loadError']}</p>`;
    });

  if (langSelect) {
    langSelect.addEventListener('change', () => {
      const lang = langSelect.value;
      localStorage.setItem(STORAGE_KEY, lang);
      loadLang(lang);
    });
  }
});
