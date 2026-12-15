import { BUBBLES, BASE } from "./data/bubbles/index.js";
import { GUIDED_TASKS } from "./data/guided-finder-data.js";

const documents = [];

// Collect all links from the Information Tree
function collectDocuments(node, path = []) {
  if (node.leaf && node.u) {
    documents.push({
      title: node.t,
      url: node.u,
      keywords: node.k || "",
      path: path.join(" > "),
    });
  } else {
    (node.c || []).forEach((child) => {
      collectDocuments(child, [...path, node.t]);
    });
  }
}

BUBBLES.forEach((bubble) => collectDocuments(bubble));

// Find and rank relevant documents
function findDocuments(terms) {
  const results = documents
    .map((doc) => {
      const title = doc.title.toLowerCase();
      const keywords = doc.keywords.toLowerCase();

      let score = 0;

      terms.forEach((term) => {
        term = term.toLowerCase();

        if (title.includes(term)) score += 5;
        if (keywords.includes(term)) score += 2;
      });

      return { ...doc, score };
    })
    .filter((doc) => doc.score > 0)
    .sort((a, b) => b.score - a.score);

  const seen = new Set();

  return results
    .filter((doc) => {
      if (seen.has(doc.url)) return false;
      seen.add(doc.url);
      return true;
    })
    .slice(0, 8);
}

const panel = document.getElementById("gf-panel");
const openButton = document.getElementById("gf-open");

// Create selectable buttons
function addButton(label, action) {
  const button = document.createElement("button");

  button.type = "button";
  button.className = "gf-option";
  button.textContent = label;
  button.addEventListener("click", action);

  panel.appendChild(button);
}

// Create headings
function heading(text) {
  const h = document.createElement("h3");
  h.textContent = text;
  panel.appendChild(h);
}

// Step 1: Display categories
function showCategories() {
  panel.replaceChildren();

  heading("What do you need help with?");

  GUIDED_TASKS.forEach((category) => {
    addButton(category.category, () => {
      showTasks(category);
    });
  });
}

// Step 2: Display tasks
function showTasks(category) {
  panel.replaceChildren();

  heading("What are you trying to accomplish?");

  category.tasks.forEach((task) => {
    addButton(task.name, () => {
      showResults(category, task);
    });
  });

  addButton("Back", showCategories);
}

// Step 3: Display relevant documents
function showResults(category, task) {
  panel.replaceChildren();

  heading(task.name);

  const results = findDocuments(task.terms);

  if (!results.length) {
    const message = document.createElement("p");
    message.textContent =
      "No matching resources found. Try the main search bar.";
    panel.appendChild(message);
  }

  results.forEach((doc) => {
    let url;

    try {
      url = new URL(doc.url, BASE);
    } catch {
      return;
    }

    if (!["http:", "https:"].includes(url.protocol)) return;

    const link = document.createElement("a");

    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "gf-result";

    const title = document.createElement("strong");
    title.textContent = doc.title;

    const path = document.createElement("small");
    path.textContent = doc.path;

    link.append(title, path);
    panel.appendChild(link);
  });

  addButton("Back", () => showTasks(category));
  addButton("Start over", showCategories);
}

// Open and close the Guided Document Finder
openButton.addEventListener("click", () => {
  panel.hidden = !panel.hidden;

  openButton.setAttribute("aria-expanded", String(!panel.hidden));

  if (!panel.hidden) showCategories();
});
