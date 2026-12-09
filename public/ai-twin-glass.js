// AI Twin page: arranges the page for the chosen style (html[data-twin-style], "glass" = default or "old").
// Glass (ai-twin-glass.css): the model choice, top_k and temperature move into the ⚙ "Model settings" dialog,
// the status dot into the chat head, and the credit under the workspace. Old: everything goes back where
// ai-twin.html has it. The panel (/panel/ai-twin) can switch styles live, so this follows the attribute.
(function () {
  var root = document.documentElement;
  var parts = ['model-select', 'model-status'].map(function (id) { return document.getElementById(id); })
    .concat([document.querySelector('.t801-settings'), document.querySelector('.twin-credit')]);
  if (parts.some(function (el) { return !el; })) return;
  var home = parts.map(function (el) { return { el: el, parent: el.parentNode, next: el.nextSibling }; });
  var modelSelect = parts[0], statusDot = parts[1], settings = parts[2], credit = parts[3];

  var dialog = document.getElementById('twin-settings');
  var modelRow = dialog.querySelector('.twin-settings-model');
  var sliders = dialog.querySelector('.twin-settings-sliders');
  var head = document.querySelector('.twin-glass-head');
  var workspace = document.querySelector('.twin-workspace');
  var modelName = document.querySelector('.twin-glass-model');

  function showModel() {
    if (modelName) modelName.textContent = modelSelect.options[modelSelect.selectedIndex].textContent;
  }
  function arrange() {
    var glass = root.getAttribute('data-twin-style') !== 'old';
    if (glass) {
      modelRow.appendChild(modelSelect);
      sliders.appendChild(settings);
      head.insertBefore(statusDot, head.firstChild);
      workspace.parentNode.insertBefore(credit, workspace.nextSibling);
    } else {
      if (dialog.open) dialog.close();
      home.forEach(function (h) {
        if (h.next && h.next.parentNode === h.parent) h.parent.insertBefore(h.el, h.next);
        else h.parent.appendChild(h.el);
      });
    }
    showModel();
  }

  document.getElementById('twin-settings-open').addEventListener('click', function () { dialog.showModal(); });
  document.getElementById('twin-settings-close').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  document.getElementById('twin-glass-info').addEventListener('click', function () {
    var open = document.getElementById('twin-info-open');
    if (open) open.click();
  });
  modelSelect.addEventListener('change', showModel);

  arrange();
  new MutationObserver(arrange).observe(root, { attributes: true, attributeFilter: ['data-twin-style'] });
})();
