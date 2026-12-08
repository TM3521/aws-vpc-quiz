(() => {
  "use strict";

  const STORAGE_KEY = "vpcQuizStats_v1";

  const views = {
    top: document.getElementById("view-top"),
    quiz: document.getElementById("view-quiz"),
    result: document.getElementById("view-result"),
  };

  const el = {
    categoryList: document.getElementById("category-list"),
    btnRandom: document.getElementById("btn-random"),
    quizCategoryName: document.getElementById("quiz-category-name"),
    quizProgress: document.getElementById("quiz-progress"),
    quizQuestion: document.getElementById("quiz-question"),
    quizChoices: document.getElementById("quiz-choices"),
    quizFeedback: document.getElementById("quiz-feedback"),
    quizFeedbackResult: document.getElementById("quiz-feedback-result"),
    quizExplanation: document.getElementById("quiz-explanation"),
    btnQuit: document.getElementById("btn-quit"),
    btnNext: document.getElementById("btn-next"),
    resultScore: document.getElementById("result-score"),
    resultWrongList: document.getElementById("result-wrong-list"),
    btnRetry: document.getElementById("btn-retry"),
    btnTop: document.getElementById("btn-top"),
    btnResetStats: document.getElementById("btn-reset-stats"),
  };

  let categories = [];
  let categoryQuestionCache = {};
  let articleKeywordRegex = null;
  let articleKeywordMap = new Map();

  let quizState = null;

  function showView(name) {
    Object.values(views).forEach((v) => v.classList.add("hidden"));
    views[name].classList.remove("hidden");
  }

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveStats(stats) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  }

  function resetStats() {
    if (!confirm("すべてのカテゴリの正答状況をリセットします。よろしいですか?")) {
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    renderTop();
  }

  function getCategoryStats(stats, categoryId) {
    if (!stats[categoryId]) {
      stats[categoryId] = { answered: 0, correct: 0, wrongIds: [] };
    }
    return stats[categoryId];
  }

  function recordAnswer(categoryId, questionId, isCorrect) {
    const stats = loadStats();
    const cat = getCategoryStats(stats, categoryId);
    cat.answered += 1;
    if (isCorrect) {
      cat.correct += 1;
      cat.wrongIds = cat.wrongIds.filter((id) => id !== questionId);
    } else {
      if (!cat.wrongIds.includes(questionId)) {
        cat.wrongIds.push(questionId);
      }
    }
    saveStats(stats);
  }

  async function fetchJson(path) {
    const res = await fetch(path);
    if (!res.ok) {
      throw new Error(`Failed to load ${path}: ${res.status}`);
    }
    return res.json();
  }

  async function loadCategories() {
    const data = await fetchJson("data/categories.json");
    categories = data.categories;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  async function loadArticleKeywords() {
    try {
      const data = await fetchJson("data/articles.json");
      const entries = [];
      data.articles.forEach((article) => {
        (article.keywords || []).forEach((keyword) => {
          entries.push({ keyword, file: article.file });
          articleKeywordMap.set(keyword, article.file);
        });
      });
      entries.sort((a, b) => b.keyword.length - a.keyword.length);
      if (entries.length > 0) {
        const pattern = entries.map((e) => escapeRegExp(e.keyword)).join("|");
        articleKeywordRegex = new RegExp(pattern, "g");
      }
    } catch (e) {
      articleKeywordRegex = null;
    }
  }

  function linkifyExplanation(text) {
    const escaped = escapeHtml(text);
    if (!articleKeywordRegex) {
      return escaped;
    }
    return escaped.replace(articleKeywordRegex, (match) => {
      const file = articleKeywordMap.get(match);
      return `<a href="${file}" target="_blank" rel="noopener" class="explanation-link">${match}</a>`;
    });
  }

  async function loadCategoryQuestions(category) {
    if (categoryQuestionCache[category.id]) {
      return categoryQuestionCache[category.id];
    }
    const data = await fetchJson(category.file);
    const questions = data.questions.map((q) => ({
      ...q,
      _categoryId: category.id,
      _categoryName: category.name,
    }));
    categoryQuestionCache[category.id] = questions;
    return questions;
  }

  async function loadAllQuestions() {
    const all = [];
    for (const cat of categories) {
      const qs = await loadCategoryQuestions(cat);
      all.push(...qs);
    }
    return all;
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function renderTop() {
    const stats = loadStats();
    el.categoryList.innerHTML = "";

    categories.forEach((cat) => {
      const catStats = stats[cat.id] || { answered: 0, correct: 0, wrongIds: [] };
      const accuracy =
        catStats.answered > 0
          ? Math.round((catStats.correct / catStats.answered) * 100)
          : null;

      const card = document.createElement("div");
      card.className = "category-card-wrap";

      const btn = document.createElement("button");
      btn.className = "category-card";
      btn.innerHTML = `
        <div class="cat-name">${escapeHtml(cat.name)}</div>
        <div class="cat-desc">${escapeHtml(cat.description)}</div>
        <div class="cat-stats">
          <span>正答率: ${accuracy === null ? "―" : accuracy + "%"}</span>
          <span>回答数: ${catStats.answered}問</span>
        </div>
      `;
      btn.addEventListener("click", () => startCategoryQuiz(cat));
      card.appendChild(btn);

      if (catStats.wrongIds && catStats.wrongIds.length > 0) {
        const reviewBtn = document.createElement("button");
        reviewBtn.className = "btn btn-secondary btn-wide review-btn";
        reviewBtn.textContent = `復習モード(間違えた${catStats.wrongIds.length}問)`;
        reviewBtn.addEventListener("click", () => startReviewQuiz(cat, catStats.wrongIds));
        card.appendChild(reviewBtn);
      }

      el.categoryList.appendChild(card);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  async function startCategoryQuiz(category) {
    const questions = await loadCategoryQuestions(category);
    beginQuiz(shuffle(questions), category.name);
  }

  async function startReviewQuiz(category, wrongIds) {
    const questions = await loadCategoryQuestions(category);
    const reviewQuestions = questions.filter((q) => wrongIds.includes(q.id));
    if (reviewQuestions.length === 0) {
      renderTop();
      return;
    }
    beginQuiz(shuffle(reviewQuestions), `${category.name}(復習)`);
  }

  async function startRandomQuiz() {
    const all = await loadAllQuestions();
    beginQuiz(shuffle(all), "ランダム出題");
  }

  function beginQuiz(questions, label) {
    quizState = {
      questions,
      index: 0,
      correctCount: 0,
      wrongQuestions: [],
      label,
    };
    showView("quiz");
    renderQuestion();
  }

  function renderQuestion() {
    const { questions, index } = quizState;
    const q = questions[index];

    el.quizCategoryName.textContent = quizState.label;
    el.quizProgress.textContent = `第${index + 1}問 / 全${questions.length}問`;
    el.quizQuestion.textContent = q.question;
    el.quizFeedback.classList.add("hidden");
    el.btnNext.classList.add("hidden");

    el.quizChoices.innerHTML = "";
    q.choices.forEach((choice, i) => {
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.textContent = choice;
      btn.addEventListener("click", () => selectChoice(i));
      el.quizChoices.appendChild(btn);
    });
  }

  function selectChoice(choiceIndex) {
    const { questions, index } = quizState;
    const q = questions[index];
    const isCorrect = choiceIndex === q.answerIndex;

    const buttons = el.quizChoices.querySelectorAll(".choice-btn");
    buttons.forEach((btn, i) => {
      btn.disabled = true;
      if (i === q.answerIndex) {
        btn.classList.add("reveal-correct");
      }
      if (i === choiceIndex && i !== q.answerIndex) {
        btn.classList.add("selected-wrong");
      }
      if (i === choiceIndex && i === q.answerIndex) {
        btn.classList.add("selected-correct");
      }
    });

    if (isCorrect) {
      quizState.correctCount += 1;
    } else {
      quizState.wrongQuestions.push(q);
    }

    recordAnswer(q._categoryId, q.id, isCorrect);

    el.quizFeedbackResult.textContent = isCorrect ? "正解!" : "不正解";
    el.quizFeedbackResult.className =
      "quiz-feedback-result " + (isCorrect ? "correct" : "wrong");
    el.quizExplanation.innerHTML = linkifyExplanation(q.explanation);
    el.quizFeedback.classList.remove("hidden");

    const isLast = index === questions.length - 1;
    el.btnNext.textContent = isLast ? "結果を見る" : "次へ";
    el.btnNext.classList.remove("hidden");
  }

  function goToNext() {
    quizState.index += 1;
    if (quizState.index >= quizState.questions.length) {
      renderResult();
    } else {
      renderQuestion();
    }
  }

  function renderResult() {
    const { questions, correctCount, wrongQuestions } = quizState;
    showView("result");
    el.resultScore.textContent = `${correctCount} / ${questions.length} 問正解`;

    el.resultWrongList.innerHTML = "";
    if (wrongQuestions.length === 0) {
      const p = document.createElement("p");
      p.textContent = "全問正解です!お疲れさまでした。";
      el.resultWrongList.appendChild(p);
    } else {
      const heading = document.createElement("p");
      heading.textContent = "間違えた問題:";
      heading.style.fontWeight = "600";
      el.resultWrongList.appendChild(heading);

      wrongQuestions.forEach((q) => {
        const item = document.createElement("div");
        item.className = "result-wrong-item";
        item.innerHTML = `
          <p class="q-text">${escapeHtml(q.question)}</p>
          <p class="q-explanation">${linkifyExplanation(q.explanation)}</p>
        `;
        el.resultWrongList.appendChild(item);
      });
    }
  }

  function backToTop() {
    quizState = null;
    renderTop();
    showView("top");
  }

  function retryQuiz() {
    if (!quizState) {
      backToTop();
      return;
    }
    const { questions, label } = quizState;
    beginQuiz(shuffle(questions), label);
  }

  el.btnRandom.addEventListener("click", startRandomQuiz);
  el.btnNext.addEventListener("click", goToNext);
  el.btnQuit.addEventListener("click", backToTop);
  el.btnTop.addEventListener("click", backToTop);
  el.btnRetry.addEventListener("click", retryQuiz);
  el.btnResetStats.addEventListener("click", resetStats);

  async function init() {
    await loadCategories();
    await loadArticleKeywords();
    renderTop();
    showView("top");
  }

  init();
})();
