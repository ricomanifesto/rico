// Turns the RSS feed at /rss.xml into a readable page. Feed readers ignore this script.
(function () {
  "use strict";

  var TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light dark">
    <title></title>
  </head>
  <body>
    <main class="shell">
      <header class="topbar">
        <a class="brand" href="https://ricomanifesto.com/">Rico Manifesto</a>
        <button id="theme-toggle" type="button" aria-label="Toggle color theme" class="theme-toggle">
          <svg class="theme-icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
          </svg>
          <svg class="theme-icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </svg>
        </button>
      </header>
      <p class="eyebrow">RSS feed</p>
      <h1></h1>
      <p class="intro">Paste this address into an RSS reader, or browse recent posts below.</p>
      <code class="feed-url">https://ricomanifesto.com/rss.xml</code>
      <section class="archive" aria-label="Latest articles"></section>
      <footer>Standard RSS 2.0 XML feed for Rico Manifesto.</footer>
    </main>
    <template>
      <article>
        <p class="meta"></p>
        <h2><a></a></h2>
        <p class="description"></p>
        <p class="topics"></p>
        <a class="article-link">Read the article →</a>
      </article>
    </template>
  </body>
</html>`;

  // Direct RSS children only: extension elements such as atom:link have a namespace.
  function values(parent, name) {
    return Array.from(parent.children)
      .filter(function (child) { return child.localName === name && !child.namespaceURI; })
      .map(function (child) { return child.textContent; });
  }

  function value(parent, name) {
    return values(parent, name)[0] || "";
  }

  function storedTheme() {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  }

  // Set on the feed itself first, so a saved theme applies before the page is built.
  var theme = storedTheme();
  if (theme !== "dark" && theme !== "light") theme = null;
  if (theme) document.documentElement.setAttribute("data-theme", theme);

  function render() {
    var channel = document.querySelector("rss > channel");
    if (!channel) return;

    var page = new DOMParser().parseFromString(TEMPLATE, "text/html");
    var root = page.documentElement;
    var title = value(channel, "title");
    page.title = title + " | RSS";
    page.querySelector("h1").textContent = "Subscribe to " + title;

    var template = page.querySelector("template");
    var archive = page.querySelector(".archive");
    channel.querySelectorAll("item").forEach(function (item) {
      var article = template.content.firstElementChild.cloneNode(true);
      var heading = article.querySelector("h2 a");
      var link = value(item, "link");
      heading.textContent = value(item, "title");
      if (link) {
        heading.href = link;
        article.querySelector(".article-link").href = link;
      } else {
        article.querySelector(".article-link").remove();
      }
      // "Sun, 06 Dec 2026 00:00:00 GMT" becomes "06 Dec 2026".
      article.querySelector(".meta").textContent = value(item, "pubDate").slice(5, 16);
      article.querySelector(".description").textContent = value(item, "description");
      values(item, "category").forEach(function (category) {
        var topic = page.createElement("span");
        topic.textContent = category;
        article.querySelector(".topics").append(topic);
      });
      archive.append(article);
    });
    template.remove();

    if (theme) root.dataset.theme = theme;
    page.getElementById("theme-toggle").addEventListener("click", function () {
      var current = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      var next = current === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });

    document.documentElement.replaceWith(document.adoptNode(root));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
