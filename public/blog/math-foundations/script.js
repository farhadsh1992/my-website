"use strict";
// Demos of the short topic pages (data-demo charts, conditional probability, Bayes). Each part runs only if its elements are on the page.

const mint = "#659fe5";
const amber = "#ffca89";
const fmt = value => Number.isFinite(value)
  ? new Intl.NumberFormat("en", { maximumFractionDigits: 3 }).format(value)
  : "∞";

function line(x1, y1, x2, y2, color = "#7a8a9d") {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2"/>`;
}

function label(x, y, value) {
  return `<text x="${x}" y="${y}" text-anchor="middle" fill="#e1eaf4" font-size="16" font-family="system-ui">${value}</text>`;
}

function marker(x, y, color = amber) {
  return `<circle cx="${x}" cy="${y}" r="5" fill="${color}"/>`;
}

function bars(values, labels, colors) {
  return line(36, 185, 484, 185) + values.map((value, i) => {
    const x = 36 + (i + .5) * 448 / values.length;
    const height = 145 * value;
    return `<rect x="${x-23}" y="${185-height}" width="46" height="${height}" rx="4" fill="${colors[i]}"/>`
      + label(x, 210, labels[i]) + label(x, 175-height, fmt(value));
  }).join("");
}

function sampleCurve(f, left, right, X, Y, color = mint) {
  const values = Array.from({ length: 101 }, (_, index) => {
    const x = left + (right-left)*index/100;
    return `${X(x)},${Y(f(x))}`;
  });
  return `<polyline points="${values.join(" ")}" fill="none" stroke="${color}" stroke-width="3"/>`;
}

function graph(left, right, low, high, draw) {
  const X = x => 45 + 438*(x-left)/(right-left);
  const Y = y => 184 - 149*(y-low)/(high-low);
  const axes = line(45, 184, 483, 184) + line(45, 184, 45, 34)
    + label(45, 211, fmt(left)) + label(483, 211, fmt(right))
    + label(25, 45, fmt(high)) + label(25, 185, fmt(low));
  return axes + `<svg x="45" y="34" width="438" height="151" viewBox="45 34 438 151" overflow="hidden">${draw(X,Y)}</svg>`;
}

const surprise = (p, q) => p === 0 ? 0 : -p*Math.log2(q);
const quadratic = w => (w-3)**2;

const demonstrations = {
  moments({ p }) {
    const mass = [(1-p)/3, 2*(1-p)/3, p];
    const mean = mass[1]+2*mass[2];
    const variance = Math.max(0, mass[1]+4*mass[2]-mean*mean);
    return [bars(mass, ["0", "1", "2"], [mint,mint,mint]),
      `Mean ${fmt(mean)} · Variance ${fmt(variance)} · Standard deviation ${fmt(Math.sqrt(variance))}`];
  },
  entropy({ p, q }) {
    const h = surprise(p,p)+surprise(1-p,1-p);
    const cross = surprise(p,q)+surprise(1-p,1-q);
    return [bars([p,1-p,q,1-q], ["P₁","P₂","Q₁","Q₂"], [mint,mint,amber,amber]),
      `Entropy ${fmt(h)} bits · Cross-entropy ${fmt(cross)} bits · KL ${fmt(Math.max(0,cross-h))} bits`];
  },
  tangent({ x }) {
    const picture = graph(-2.5, 2.5, -2, 7, (X,Y) =>
      sampleCurve(t => t*t,-2.5,2.5,X,Y)
      + sampleCurve(t => x*x+2*x*(t-x),-2.5,2.5,X,Y,amber)
      + marker(X(x),Y(x*x)));
    return [picture, `f(${fmt(x)}) = ${fmt(x*x)} · Tangent slope ${fmt(2*x)}`];
  },
  descent({ rate, count }) {
    const iterates = [0];
    for (let step = 0; step < count; step++) {
      const current = iterates.at(-1);
      iterates.push(current-rate*2*(current-3));
    }
    const last = iterates.at(-1);
    const left = Math.min(0,...iterates)-.5;
    const right = Math.max(6,...iterates)+.5;
    const high = Math.max(quadratic(left), quadratic(right));
    const picture = graph(left,right,0,high,(X,Y) =>
      sampleCurve(quadratic,left,right,X,Y)
      + iterates.map((w, index) => index > 0
        ? line(X(iterates[index-1]),Y(quadratic(iterates[index-1])),X(w),Y(quadratic(w)),amber)
        : "").join("")
      + iterates.map(w => marker(X(w),Y(quadratic(w)))).join(""));
    return [picture, `Final w ${fmt(last)} · Loss ${fmt(quadratic(last))} · Iterates ${iterates.map(fmt).join(" → ")}`];
  },
  bound({ c }) {
    const x = Math.max(3,c);
    const picture = graph(0,7,0,16,(X,Y) =>
      `<rect x="${X(c)}" y="34" width="${X(7)-X(c)}" height="151" fill="#35465b"/>`
      + sampleCurve(quadratic,0,7,X,Y) + line(X(c),34,X(c),184,amber)
      + marker(X(x),Y(quadratic(x))));
    return [picture, `x* = ${fmt(x)} · Minimum loss ${fmt(quadratic(x))} · KKT multiplier μ = ${fmt(2*(x-3))}`];
  },
  equality({ c }) {
    const x = c/2;
    const scale = 17;
    const X = t => 260 + t*scale;
    const Y = t => 150 - t*scale;
    const circles = [...new Set([2,4,6,Math.SQRT2*x].filter(r => r > 0))].map(r =>
      `<circle cx="${X(0)}" cy="${Y(0)}" r="${r*scale}" fill="none" stroke="${mint}"/>`).join("");
    const picture = line(83,Y(0),437,Y(0)) + line(X(0),35,X(0),205) + circles
      + line(X(c-8),Y(8),X(c+3),Y(-3),amber) + marker(X(x),Y(x))
      + label(450,154,"x") + label(260,25,"y");
    return [picture, `x* = y* = ${fmt(x)} · Minimum loss ${fmt(c*c/2)} · Multiplier λ = ${fmt(-c)}`];
  }
};

for (const demo of document.querySelectorAll("[data-demo]")) {
  const controls = [...demo.querySelectorAll('input[type="range"]')];
  const chart = demo.querySelector("svg");
  const output = demo.querySelector("output");

  function update() {
    const values = Object.fromEntries(controls.map(input => [input.name, Number(input.value)]));
    for (const [key, value] of Object.entries(values)) {
      demo.querySelector(`[data-value="${key}"]`).textContent = fmt(value);
    }
    const [picture, description] = demonstrations[demo.dataset.demo](values);
    chart.innerHTML = '<rect width="520" height="230" rx="12" fill="#101b28"/>' + picture;
    chart.setAttribute("aria-label", description);
    output.textContent = description;
  }

  demo.addEventListener("input", update);
  update();
}

// The one-page layout had a Contents menu with a scroll spy; topic pages use the shared side menu instead.
if (document.querySelector(".menu")) {
const contents = document.querySelector(".menu");
const compact = matchMedia("(max-width: 720px)");
function adjustContents(event) {
  contents.open = !event.matches;
}
compact.addEventListener("change", adjustContents);
adjustContents(compact);

// Highlight the topic being read in the Contents menu (scroll spy).
const menuLinks = [...contents.querySelectorAll("nav a")].filter(link => link.hash.length > 1);
const topics = menuLinks.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);
const menuBox = document.querySelector("aside");
let currentTopic = null;

function revealInMenu(link) {
  if (menuBox.scrollHeight <= menuBox.clientHeight) return;
  const box = menuBox.getBoundingClientRect();
  const item = link.getBoundingClientRect();
  if (item.top < box.top + 40 || item.bottom > box.bottom - 40) {
    menuBox.scrollTop += item.top - box.top - box.height / 3;
  }
}

function markCurrentTopic() {
  const line = Math.min(innerHeight * 0.33, 260);
  let active = null;
  for (const topic of topics) {
    if (topic.getBoundingClientRect().top <= line) active = topic;
    else break;
  }
  if (active === currentTopic) return;
  currentTopic = active;
  contents.querySelector("[aria-current]")?.removeAttribute("aria-current");
  if (!active) return;
  const link = menuLinks.find(item => item.hash === "#" + active.id);
  link.setAttribute("aria-current", "location");
  const group = link.closest(".nav-group");
  if (group && !group.open) group.open = true;
  revealInMenu(link);
}

let spyQueued = false;
addEventListener("scroll", () => {
  if (spyQueued) return;
  spyQueued = true;
  requestAnimationFrame(() => { spyQueued = false; markCurrentTopic(); });
}, { passive: true });
addEventListener("resize", markCurrentTopic);
addEventListener("hashchange", () => requestAnimationFrame(markCurrentTopic));
markCurrentTopic();
}

function initConditionalProbability() {
  const get = id => document.getElementById(`conditional-${id}`);
  const sizeB = get('size-b');
  const overlap = get('overlap');
  const focusB = get('focus-b');
  const cells = Array.from({ length: 100 }, () => document.createElement('span'));
  get('grid').append(...cells);

  function render() {
    const countB = Number(sizeB.value);
    const aBeforeClamp = Number(overlap.value);
    overlap.max = countB;
    overlap.value = Math.min(aBeforeClamp, countB);
    const both = Number(overlap.value);
    const aOnly = Math.min(20, 100 - countB);
    get('size-b-value').textContent = countB;
    get('overlap-value').textContent = both;
    cells.forEach((cell, index) => {
      let category = 'neither';
      if (index < both) category = 'both';
      else if (index < countB) category = 'b-only';
      else if (index < countB + aOnly) category = 'a-only';
      const dim = focusB.checked && index >= countB ? ' dim' : '';
      cell.className = 'cell ' + category + dim;
    });
    get('counts').textContent = `${both} in both, ${countB - both} in B only, ${aOnly} in A only, and ${100 - countB - aOnly} in neither.`;
    get('result').textContent = countB === 0
      ? 'P(A | B) is undefined because P(B) = 0.'
      : `P(A | B) = ${both} / ${countB} ≈ ${(100 * both / countB).toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;
  }

  const form = document.querySelector("#conditional-probability form");
  form.addEventListener('input', render);
  form.addEventListener('reset', () => {
    overlap.max = sizeB.defaultValue;
    requestAnimationFrame(render);
  });
  render();
}

if (document.querySelector("#conditional-probability form")) initConditionalProbability();

function initBayesTheorem() {
  const get = id => document.getElementById(`bayes-${id}`);
  const percent = value => value.toLocaleString(undefined, {
    style: 'percent', maximumFractionDigits: 2
  });

  function readProbability(id) {
    const probability = Number(get(id).value) / 100;
    get(id + '-value').textContent = percent(probability);
    return probability;
  }

  function drawBar(id, first, second) {
    const [firstSegment, secondSegment] = get(id).children;
    firstSegment.style.width = 100 * first + '%';
    secondSegment.style.width = 100 * second + '%';
  }

  function render() {
    const priorOne = readProbability('prior');
    const priorTwo = 1 - priorOne;
    const jointOne = priorOne * readProbability('likelihood-one');
    const jointTwo = priorTwo * readProbability('likelihood-two');
    const evidence = jointOne + jointTwo;
    const posteriorOne = evidence ? jointOne / evidence : 0;
    const posteriorTwo = evidence ? jointTwo / evidence : 0;
    drawBar('prior-bar', priorOne, priorTwo);
    drawBar('evidence-bar', jointOne, jointTwo);
    drawBar('posterior-bar', posteriorOne, posteriorTwo);
    get('prior-label').textContent = `Prior shares · b₁ ${percent(priorOne)} · b₂ ${percent(priorTwo)}`;
    get('evidence-label').textContent = `Contributions to P(A) · b₁ ${percent(jointOne)} · b₂ ${percent(jointTwo)}`;
    get('posterior-label').textContent = evidence
      ? `Shares given A · b₁ ${percent(posteriorOne)} · b₂ ${percent(posteriorTwo)}`
      : 'Shares given A are undefined.';
    get('result').textContent = evidence
      ? `P(b₁ | A) = ${percent(jointOne)} / ${percent(evidence)} ≈ ${percent(posteriorOne)}`
      : 'P(b₁ | A) is undefined because P(A) = 0.';
  }

  const form = document.querySelector("#bayes-theorem form");
  form.addEventListener('input', render);
  form.addEventListener('reset', () => requestAnimationFrame(render));
  render();
}

if (document.querySelector("#bayes-theorem form")) initBayesTheorem();
