/* uchat.cn 站点行为：区域显隐、动态版权年份、语言切换提示、App Store 区域适配 */

(function () {
  const isCnDomain = window.location.hostname.endsWith(".cn");
  document
    .querySelectorAll(isCnDomain ? ".is-cn" : ".is-intl")
    .forEach(function (el) {
      el.style.setProperty("display", "inline-flex", "important");
    });
})();

/* ===== 版权年份（起始年 – 当前年） ===== */
(function () {
  const START = 2026;
  const NOW = new Date().getFullYear();
  const label = NOW > START ? START + "\u2013" + NOW : String(START);
  document.querySelectorAll("[data-copyright-year]").forEach(function (el) {
    el.textContent = label;
  });
})();

/* ===== 语言切换提示条（JS 注入） ===== */
(function () {
  const LS_KEY = "uchat.langPrompt.dismissed";
  const SS_KEY = "uchat.langPrompt.session";

  let dismissed = false;
  try {
    dismissed =
      !!sessionStorage.getItem(SS_KEY) || !!localStorage.getItem(LS_KEY);
  } catch (e) {
    /* 隐私模式下 storage 不可用 */
  }

  const COUNTRY_LANG = {
    CN: "/zh-hans/",
    TW: "/zh-hant/",
    HK: "/zh-hant/",
    MO: "/zh-hant/",
    SG: "/zh-hans/",
    MY: "/zh-hans/",
    JP: "/ja/",
    DE: "/de/",
    AT: "/de/",
    CH: "/de/",
    RU: "/ru/",
    BY: "/ru/",
    ES: "/es/",
    FR: "/fr/",
    KR: "/ko/",
    BR: "/pt-br/",
    PT: "/pt-br/",
    US: "/",
    GB: "/",
    AU: "/",
    CA: "/",
    NZ: "/",
    IE: "/",
  };

  // 语言切换提示：msg 里的 {lang} 会替换为 name
  const COPY = {
    en: {
      name: "English",
      msg: "Your region recommends the English version. Would you like to switch?",
      go: "Go to English version",
      dismiss: "Don't show again",
      close: "Close",
    },
    "zh-hans": {
      name: "简体中文",
      msg: "检测到您当前所在地区推荐使用{lang}版本，是否切换？",
      go: "前往简体中文版",
      dismiss: "不再提示",
      close: "关闭",
    },
    "zh-hant": {
      name: "繁體中文",
      msg: "偵測到您目前所在地區推薦使用{lang}版本，是否切換？",
      go: "前往繁體中文版",
      dismiss: "不再提示",
      close: "關閉",
    },
    ja: {
      name: "日本語",
      msg: "お住まいの地域では{lang}版が推奨されています。切り替えますか？",
      go: "日本語版へ",
      dismiss: "今後表示しない",
      close: "閉じる",
    },
    de: {
      name: "Deutsch",
      msg: "Für Ihren Standort wird die {lang}-Version empfohlen. Möchten Sie wechseln?",
      go: "Zur deutschen Version",
      dismiss: "Nicht mehr anzeigen",
      close: "Schließen",
    },
    ru: {
      name: "Русский",
      msg: "Для вашего региона рекомендуется {lang}-версия. Переключить?",
      go: "Перейти на русскую версию",
      dismiss: "Больше не показывать",
      close: "Закрыть",
    },
    es: {
      name: "Español",
      msg: "Para tu región recomendamos la versión en {lang}. ¿Deseas cambiar?",
      go: "Ir a la versión en español",
      dismiss: "No volver a mostrar",
      close: "Cerrar",
    },
    fr: {
      name: "Français",
      msg: "Pour votre région, la version en {lang} est recommandée. Voulez-vous changer ?",
      go: "Passer à la version française",
      dismiss: "Ne plus afficher",
      close: "Fermer",
    },
    ko: {
      name: "한국어",
      msg: "현재 지역에서는 {lang} 버전이 권장됩니다. 전환하시겠습니까?",
      go: "한국어 버전으로",
      dismiss: "다시 표시하지 않음",
      close: "닫기",
    },
    "pt-br": {
      name: "Português",
      msg: "Para sua região, recomendamos a versão em {lang}. Deseja mudar?",
      go: "Ir para a versão em português",
      dismiss: "Não mostrar novamente",
      close: "Fechar",
    },
  };

  function createBanner() {
    const box = document.createElement("div");
    box.id = "lang-prompt";
    box.className = "lang-prompt";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-live", "polite");
    box.setAttribute("aria-label", "Language suggestion");
    box.hidden = true;
    box.innerHTML =
      '<div class="lang-prompt-card">' +
      '<img class="lang-prompt-logo" src="/assets/uchat-ai.png" alt="" />' +
      '<p id="lang-prompt-msg" class="lang-prompt-msg"></p>' +
      '<div class="lang-prompt-actions">' +
      '<a id="lang-prompt-go" class="lang-prompt-btn lang-prompt-btn-primary" href="#"></a>' +
      '<button id="lang-prompt-dismiss" type="button" class="lang-prompt-btn lang-prompt-btn-ghost"></button>' +
      "</div>" +
      '<button id="lang-prompt-close" type="button" class="lang-prompt-close" aria-label="Close">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M6 6l12 12M18 6L6 18"></path>' +
      "</svg>" +
      "</button>" +
      "</div>";
    document.body.appendChild(box);
    return box;
  }

  function showBanner(box, msg, goText, goHref, t) {
    const msgEl = document.getElementById("lang-prompt-msg");
    const goEl = document.getElementById("lang-prompt-go");
    const dismissEl = document.getElementById("lang-prompt-dismiss");
    const closeEl = document.getElementById("lang-prompt-close");
    if (!msgEl || !goEl || !dismissEl || !closeEl) return;
    msgEl.textContent = msg;
    goEl.textContent = goText;
    goEl.href = goHref;
    dismissEl.textContent = t.dismiss;
    closeEl.setAttribute("aria-label", t.close);
    dismissEl.addEventListener("click", function () {
      try {
        localStorage.setItem(LS_KEY, "1");
      } catch (e) {
        /* ignore */
      }
      box.hidden = true;
    });
    closeEl.addEventListener("click", function () {
      try {
        sessionStorage.setItem(SS_KEY, "1");
      } catch (e) {
        /* ignore */
      }
      box.hidden = true;
    });
    box.hidden = false;
  }

  function isOnPath(path) {
    const pathname = window.location.pathname;
    if (path === "/") {
      return (
        pathname === "/" ||
        pathname === "/index.html" ||
        !/^\/[a-z]{2}(?:-[a-z]{2,})?\//.test(pathname)
      );
    }
    return pathname.startsWith(path);
  }

  // 只替换语言目录，保留当前页面的剩余路径与查询串
  function buildLangUrl(targetPath) {
    const pathname = window.location.pathname;
    const search = window.location.search;
    const match = pathname.match(/^\/([a-z]{2}(?:-[a-z]{2,})?)\//);
    let rest;
    if (match) {
      rest = pathname.slice(match[0].length);
    } else if (pathname === "/" || pathname === "/index.html") {
      rest = "";
    } else {
      rest = pathname.slice(1);
    }
    return targetPath + rest + search;
  }

  // 把 App Store 链接指向访客所在区域的商店。Apple 的 /us/ 链接会把中国用户
  // 重定向到 CN 商店首页，带本地化中文名的 App 页面会因此无法从该链接到达。
  function applyStorefront(cc) {
    const storefront = String(cc || "").toLowerCase();
    if (!/^[a-z]{2}$/.test(storefront)) return;
    document
      .querySelectorAll('a[href*="apps.apple.com"]')
      .forEach(function (a) {
        try {
          const url = new URL(a.getAttribute("href"), window.location.href);
          if (!/\/id\d+/.test(url.pathname)) return;
          const path = url.pathname.replace(
            /^\/[a-z]{2}(?=\/|$)/i,
            "/" + storefront,
          );
          if (!/^\/[a-z]{2}(?=\/|$)/i.test(path))
            url.pathname = "/" + storefront + path;
          else url.pathname = path;
          a.setAttribute("href", url.origin + url.pathname + url.search);
        } catch (e) {
          /* ignore malformed links */
        }
      });
  }

  async function init() {
    let cc = null;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(function () {
        ctrl.abort();
      }, 1000);
      // 地理信息由本仓库的 edge-functions/geo 提供，同源请求
      const res = await fetch("/geo", { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const raw = data && data.geo && data.geo.countryCodeAlpha2;
        cc = raw ? String(raw).toUpperCase() : null;
      }
    } catch (e) {
      /* geo 不可用则不提示 */
    }

    if (!cc) return;

    // 语言提示条是否关闭都要执行，确保 App Store 链接按地区适配。
    applyStorefront(cc);
    if (dismissed) return;

    const targetPath = COUNTRY_LANG[cc] || "/";

    // 1) 地区语言与当前页不符：先建议切换本站语言
    if (!isOnPath(targetPath)) {
      const t = COPY[targetPath === "/" ? "en" : targetPath.slice(1, -1)];
      if (!t) return;
      const box = createBanner();
      showBanner(
        box,
        t.msg.replace(/\{lang\}/g, t.name),
        t.go,
        buildLangUrl(targetPath),
        t,
      );
      return;
    }

    // 2) 语言已匹配：无需再提示
  }

  init();
})();

/* ===== 产品预览：平台 + 功能页签切换 ===== */
(function () {
  var dataEl = document.getElementById("preview-data");
  var image = document.getElementById("preview-image");
  var stage = document.getElementById("preview-panel");
  var featureTabs = Array.prototype.slice.call(
    document.querySelectorAll("[data-preview-tab]"),
  );
  var platformButtons = Array.prototype.slice.call(
    document.querySelectorAll("[data-preview-platform]"),
  );
  if (!dataEl || !image || !featureTabs.length || !platformButtons.length)
    return;

  var data = {};
  try {
    data = JSON.parse(dataEl.textContent || "{}");
  } catch (error) {
    return;
  }
  // 初始状态读取模板里已标记的选中项（默认 Mac + 轨迹），避免与静态 HTML 不一致
  var initialPlatform = stage ? stage.getAttribute("data-platform") : "";
  var initialTab = featureTabs.filter(function (tab) {
    return tab.getAttribute("aria-selected") === "true";
  })[0];
  var state = {
    platform: initialPlatform || "mac",
    feature: initialTab
      ? Number(initialTab.getAttribute("data-preview-tab")) || 0
      : 4,
  };

  function platformButton() {
    return platformButtons.filter(function (button) {
      return button.getAttribute("data-preview-platform") === state.platform;
    })[0];
  }

  function show() {
    var set = data[state.platform];
    var item = set && set[state.feature];
    if (!item) return;
    var selectedTab = featureTabs[state.feature];
    var label = selectedTab.querySelector(".preview-tab-label");
    var featureText = label ? label.textContent.trim() : "";
    var activeButton = platformButton();
    var platformText = activeButton
      ? activeButton.getAttribute("data-alt") || ""
      : "";
    image.alt = (
      featureText +
      " — UChat AI 2.0" +
      (platformText ? " · " + platformText : "")
    ).trim();
    image.style.opacity = "0";
    image.onload = function () {
      image.style.opacity = "1";
    };
    image.setAttribute("sizes", item.sizes);
    image.setAttribute("srcset", item.srcset);
    image.setAttribute("src", item.src);
    image.setAttribute("width", String(item.width));
    image.setAttribute("height", String(item.height));
    if (image.complete) image.style.opacity = "1";
    if (stage) {
      stage.setAttribute("data-platform", state.platform);
      stage.setAttribute("aria-labelledby", selectedTab.id);
    }
    featureTabs.forEach(function (tab, index) {
      var active = index === state.feature;
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    platformButtons.forEach(function (button) {
      button.setAttribute(
        "aria-pressed",
        button.getAttribute("data-preview-platform") === state.platform
          ? "true"
          : "false",
      );
    });
  }

  platformButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      state.platform = button.getAttribute("data-preview-platform");
      show();
    });
  });

  featureTabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      state.feature = index;
      show();
    });
    tab.addEventListener("keydown", function (event) {
      var next = null;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        next = (index + 1) % featureTabs.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        next = (index - 1 + featureTabs.length) % featureTabs.length;
      } else if (event.key === "Home") {
        next = 0;
      } else if (event.key === "End") {
        next = featureTabs.length - 1;
      }
      if (next !== null) {
        event.preventDefault();
        state.feature = next;
        show();
        featureTabs[next].focus();
      }
    });
  });
})();

/* ===== Engineering Advisory card: pointer-tracked spotlight ===== */
(function () {
  var cards = document.querySelectorAll("[data-advisory-card]");
  if (!cards.length) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  cards.forEach(function (card) {
    var frame = 0;
    var nextX = "72%";
    var nextY = "18%";

    card.addEventListener("pointermove", function (event) {
      var rect = card.getBoundingClientRect();
      nextX =
        (((event.clientX - rect.left) / rect.width) * 100).toFixed(1) + "%";
      nextY =
        (((event.clientY - rect.top) / rect.height) * 100).toFixed(1) + "%";
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = 0;
        card.style.setProperty("--advisory-x", nextX);
        card.style.setProperty("--advisory-y", nextY);
      });
    });

    card.addEventListener("pointerleave", function () {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      card.style.removeProperty("--advisory-x");
      card.style.removeProperty("--advisory-y");
    });
  });
})();
