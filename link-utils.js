(() => {
  "use strict";

  async function fetchJson(path) {
    const res = await fetch(path);
    if (!res.ok) {
      throw new Error(`Failed to load ${path}: ${res.status}`);
    }
    return res.json();
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Builds a keyword -> file map from articles.json's `articles` array.
  // Pass excludeId to leave out an article's own keywords (e.g. when
  // linking cross-references from within that same article's page).
  function buildKeywordMap(articles, excludeId) {
    const map = new Map();
    articles.forEach((article) => {
      if (excludeId && article.id === excludeId) return;
      (article.keywords || []).forEach((keyword) => {
        if (!map.has(keyword)) {
          map.set(keyword, article.file);
        }
      });
    });
    return map;
  }

  // Longer keywords first, so a longer match wins over a shorter substring of it.
  function buildKeywordRegex(keywordMap) {
    if (keywordMap.size === 0) return null;
    const keywords = Array.from(keywordMap.keys()).sort((a, b) => b.length - a.length);
    return new RegExp(keywords.map(escapeRegExp).join("|"), "g");
  }

  window.LinkUtils = { fetchJson, escapeHtml, buildKeywordMap, buildKeywordRegex };
})();
