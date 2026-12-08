(() => {
  "use strict";

  async function linkifyArticleBody() {
    const body = document.querySelector(".article-body");
    if (!body) return;

    let data;
    try {
      data = await LinkUtils.fetchJson("../data/articles.json");
    } catch (e) {
      return;
    }

    const currentId = document.body.dataset.articleId;
    const keywordMap = LinkUtils.buildKeywordMap(data.articles, currentId);
    keywordMap.forEach((file, keyword) => {
      keywordMap.set(keyword, file.replace(/^articles\//, ""));
    });
    const regex = LinkUtils.buildKeywordRegex(keywordMap);
    if (!regex) return;

    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement && node.parentElement.closest("a")) continue;
      textNodes.push(node);
    }

    textNodes.forEach((textNode) => {
      const text = textNode.nodeValue;
      regex.lastIndex = 0;
      if (!regex.test(text)) return;

      const frag = document.createDocumentFragment();
      let lastIndex = 0;
      let match;
      regex.lastIndex = 0;
      while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
          frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        }
        const a = document.createElement("a");
        a.href = keywordMap.get(match[0]);
        a.className = "article-crosslink";
        a.textContent = match[0];
        frag.appendChild(a);
        lastIndex = match.index + match[0].length;
      }
      if (lastIndex < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex)));
      }
      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  linkifyArticleBody();
})();
