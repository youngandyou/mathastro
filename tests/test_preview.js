// Run with: quarto run tests/test_preview.js
// Regression checks use temporary projects and never edit the real articles.
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";

const project = new URL("../", import.meta.url);
const navbar = Deno.readTextFileSync(new URL("assets/navbar-submenus.html", project));
const scripts = ["update_category_counts.js", "update_category_counts.py"];
const configFiles = ["_quarto.yml", "assets/navbar-submenus.html"];
const generated = [...configFiles, "assets/category-counts.json"];

async function checkCounts() {
  const dir = Deno.makeTempDirSync({ prefix: "mathastro-counts-" });
  try {
    for (const subdir of ["scripts", "assets", "posts/example", "posts/draft"]) {
      Deno.mkdirSync(`${dir}/${subdir}`, { recursive: true });
    }
    for (const script of scripts) {
      Deno.copyFileSync(new URL(`scripts/${script}`, project), `${dir}/scripts/${script}`);
    }
    for (const file of configFiles) {
      Deno.copyFileSync(new URL(file, project), `${dir}/${file}`);
    }
    const article = "---\ncategories:\n  - Math > Calculus > Vector Calculus\n---\n\nUnchanged article.\n";
    Deno.writeTextFileSync(`${dir}/posts/example/index.qmd`, article);
    Deno.writeTextFileSync(`${dir}/posts/draft/index.qmd`, article.replace("categories:", "draft: true\ncategories:"));

    async function run(script) {
      const js = script.endsWith(".js");
      const command = js ? Deno.execPath() : (Deno.build.os === "windows" ? "python" : "python3");
      const args = js ? ["run", "--no-config", "--no-lock", "--allow-read", "--allow-write", `${dir}/scripts/${script}`]
        : [`${dir}/scripts/${script}`];
      // A different working directory also checks project-root resolution.
      const result = await new Deno.Command(command, {
        args, cwd: `${dir}/posts/example`, stdout: "piped", stderr: "piped",
      }).output();
      assert.equal(result.code, 0, new TextDecoder().decode(result.stderr));
    }

    const readCounts = () => JSON.parse(Deno.readTextFileSync(`${dir}/assets/category-counts.json`));
    for (const script of scripts) {
      // Recover a damaged JSON file, then leave every unchanged file untouched.
      Deno.writeTextFileSync(`${dir}/assets/category-counts.json`, "{broken");
      await run(script);
      assert.equal(readCounts().totalPosts, 1);
      assert.equal(readCounts().counts["Math > Calculus"], 1);
      assert.match(Deno.readTextFileSync(`${dir}/_quarto.yml`), /All Math\) \(1\)/);
      assert.match(Deno.readTextFileSync(`${dir}/assets/navbar-submenus.html`), /key: "Vector Calculus"[^\n]*count: 1/);

      const before = generated.map(file => {
        Deno.utimeSync(`${dir}/${file}`, new Date(0), new Date(0));
        return Deno.readTextFileSync(`${dir}/${file}`);
      });
      // Both implementations must agree, even if JSON key order differs.
      for (const other of scripts) await run(other);
      generated.forEach((file, i) => {
        assert.equal(Deno.readTextFileSync(`${dir}/${file}`), before[i], file);
        assert.equal(Deno.statSync(`${dir}/${file}`).mtime.getTime(), 0, `${file} was rewritten`);
      });

      // Adding and removing a post must still refresh category numbers.
      Deno.writeTextFileSync(`${dir}/posts/added.qmd`, article);
      await run(script);
      assert.equal(readCounts().totalPosts, 2);
      assert.equal(readCounts().counts["Math > Calculus"], 2);
      Deno.removeSync(`${dir}/posts/added.qmd`);
      await run(script);
      assert.equal(readCounts().totalPosts, 1);
      assert.equal(Deno.readTextFileSync(`${dir}/posts/example/index.qmd`), article);

      const newCategory = "---\ncategories: [Astronomy > AGN > Jets, New Field > Topic]\n---\n";
      Deno.writeTextFileSync(`${dir}/posts/new-category.qmd`, newCategory);
      await run(script);
      assert.equal(readCounts().totalPosts, 2);
      assert.equal(readCounts().counts["Astronomy > AGN"], 1);
      assert.equal(readCounts().counts["Astronomy > AGN > Jets"], 1);
      assert.equal(readCounts().counts["New Field > Topic"], 1);
      Deno.removeSync(`${dir}/posts/new-category.qmd`);
      await run(script);
      assert.equal(readCounts().counts["Astronomy > AGN"], undefined);
    }
    console.log("PASS: category updates, draft exclusion, unchanged file contents/mtimes, JS/Python parity");
  } finally {
    Deno.removeSync(dir, { recursive: true });
  }
}

async function checkUrls() {
  const source = navbar.match(/<script>([\s\S]*?)<\/script>/)[1];
  const cases = [
    ["http://localhost:4782/", "", "http://localhost:4782/assets/category-counts.json"],
    ["http://localhost:4782/posts/Astronomy/SSA/index.html", "../../../", "http://localhost:4782/assets/category-counts.json"],
    ["https://example.test/mathastro/", "./", "https://example.test/mathastro/assets/category-counts.json"],
    ["https://example.test/mathastro/posts/Astronomy/SSA/", "../../../", "https://example.test/mathastro/assets/category-counts.json"],
    ["https://example.test/another-prefix/posts/Math/Abstract_Algebra/Group_Theory/group/index.html", "../../../../../", "https://example.test/another-prefix/assets/category-counts.json"],
  ];
  for (const [page, offset, expected] of cases) {
    for (const ok of [true, false]) {
      const requests = [];
      const counts = { Math: 184, Astronomy: 19 };
      const window = { addEventListener() {} };
      const document = {
        readyState: "complete", baseURI: page,
        addEventListener() {},
        querySelector(selector) {
          return selector === 'meta[name="quarto:offset"]' ? { content: offset } : null;
        },
        querySelectorAll(selector) {
          return selector === ".navbar-nav .dropdown-menu a.dropdown-item"
            ? [{ getAttribute: () => "index.html" }] : [];
        },
      };
      runInNewContext(source, {
        window, document, URL,
        fetch: async url => {
          requests.push(url.href);
          return { ok, status: ok ? 200 : 404, json: async () => ({ counts }) };
        },
      });
      await new Promise(resolve => setTimeout(resolve, 0));
      assert.deepEqual(requests, [expected]);
      assert.equal(window.__categoryCounts, ok ? counts : undefined);
    }
  }
  console.log("PASS: one category request per page at root, nested paths, and deployment prefixes; no retry cascade");
}

function checkCategoryTree() {
  const source = navbar.match(/<script>([\s\S]*?)<\/script>/)[1];
  const window = {};
  runInNewContext(source.replace('  if (document.readyState === "loading")',
    '  window.buildCategoryTree = buildCategoryTree;\n  if (document.readyState === "loading")'), {
    window, document: { readyState: "loading", addEventListener() {} },
  });
  const counts = {
    Astronomy: 3,
    "Astronomy > AGN": 2,
    "Astronomy > AGN > Jets": 1,
    "Astronomy > Radio Astronomy": 1,
    "Astronomy > Radio Astronomy > Jets": 1,
    "새 분야": 1,
    "새 분야 > 새 하위 분야": 1,
    "Astronomy > Removed": 0,
  };
  const tree = window.buildCategoryTree(counts);
  const nodes = new Map();
  function collect(children) {
    children.forEach(node => { nodes.set(node.key, node); collect(node.subcategories); });
  }
  collect(tree);
  assert.equal(nodes.get("Astronomy > AGN").count, 2);
  assert.equal(nodes.get("Astronomy > AGN > Jets").count, 1);
  assert.equal(nodes.get("Astronomy > Radio Astronomy > Jets").count, 1);
  assert.equal(nodes.get("새 분야 > 새 하위 분야").name, "새 하위 분야");
  assert.equal(nodes.has("Astronomy > Removed"), false);
  assert.equal(tree.length, 2);
  assert.equal(window.buildCategoryTree({}).length, 0);
  console.log("PASS: automatic categories, arbitrary depth, new roots, Unicode labels, distinct paths, removed categories");
}

function checkSubjectPanelHeader() {
  const source = navbar.match(/<script>([\s\S]*?)<\/script>/)[1];
  function makeEl(tag) {
    const el = {
      tagName: tag.toUpperCase(),
      className: "",
      href: "",
      textContent: "",
      children: [],
      childNodes: [],
      style: {},
      parentElement: null,
      appendChild(child) {
        if (child.nodeType !== 3) this.children.push(child);
        this.childNodes.push(child);
        child.parentElement = this;
        return child;
      },
      append(...nodes) {
        nodes.forEach(n => this.appendChild(n));
      },
      replaceChildren(...nodes) {
        this.children = [];
        this.childNodes = [];
        this.append(...nodes);
      },
      cloneNode(deep) {
        const copy = makeEl(tag);
        copy.className = this.className;
        copy.href = this.href;
        copy.textContent = this.textContent;
        if (deep) {
          this.childNodes.forEach(c => copy.appendChild(c.cloneNode ? c.cloneNode(true) : { ...c }));
        }
        return copy;
      },
      querySelector(selector) {
        if (selector === ".nav-link") return this._navLink || null;
        if (selector === ".menu-text") return this._menuText || null;
        if (selector === ".nav-count-badge") return this._countBadge || null;
        return null;
      },
      querySelectorAll() {
        return [];
      },
    };
    return el;
  }

  const window = {};
  const document = {
    readyState: "loading",
    addEventListener() {},
    createElement: makeEl,
    createTextNode(text) {
      return { nodeType: 3, textContent: text, cloneNode() { return { nodeType: 3, textContent: text }; } };
    },
  };

  runInNewContext(source.replace('  if (document.readyState === "loading")',
    '  window.renderSubjectPanel = renderSubjectPanel;\n  if (document.readyState === "loading")'), {
    window, document,
  });

  const subjects = [
    { label: "Mathematics (수학)", href: "https://example.test/index.html#category=Math", count: "(196)", sub: "미적분학 (Calculus)" },
    { label: "Astronomy (천문학)", href: "https://example.test/index.html#category=Astronomy", count: "(26)", sub: "전파천문학 (Radio Astronomy)" },
    { label: "Physics (물리학)", href: "https://example.test/index.html#category=Physics", count: "(1)", sub: "열역학 (Thermodynamics)" },
    { label: "Computer Science (컴퓨터 과학)", href: "https://example.test/index.html#category=Computer", count: "(5)", sub: "강화학습 (Reinforcement Learning)" },
  ];

  for (const subject of subjects) {
    const section = makeEl("div");
    const item = makeEl("li");
    const navLink = makeEl("a");
    const menuText = makeEl("span");
    menuText.textContent = subject.label;
    navLink._menuText = menuText;
    navLink.textContent = subject.label;
    item._navLink = navLink;

    const allLink = makeEl("a");
    allLink.href = subject.href;
    const badge = makeEl("span");
    badge.className = "nav-count-badge";
    badge.textContent = subject.count;
    allLink._countBadge = badge;
    allLink.textContent = `전체보기 ${subject.count}`;

    const subLink = makeEl("a");
    subLink.href = subject.href + "%20%3E%20Sub";
    subLink.textContent = subject.sub;
    const subLi = makeEl("li");
    subLi.appendChild(subLink);

    window.renderSubjectPanel(section, item, [allLink, subLink]);

    const container = section.children[0];
    const header = container.children[0];
    assert.equal(header.className, "cat-dropdown-header");
    assert.equal(header.children.length, 1, "should not render separate top-right view-all link");

    const titleLink = header.children[0];
    assert.equal(titleLink.tagName, "A");
    assert.equal(titleLink.className, "cat-dropdown-title cat-dropdown-title-link");
    assert.equal(titleLink.href, subject.href);
    assert.equal(titleLink.children[0].textContent, subject.label);
    assert.equal(titleLink.children[1].className, "nav-count-badge");
    assert.equal(titleLink.children[1].textContent, subject.count);
  }
  console.log("PASS: subject panel header title links directly to full category without separate view-all button");
}

await checkCounts();
await checkUrls();
checkCategoryTree();
checkSubjectPanelHeader();
