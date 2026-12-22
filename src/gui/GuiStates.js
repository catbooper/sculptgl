import TR from 'gui/GuiTR';
import Enums from 'misc/Enums';
import StateManager from 'states/StateManager';

class GuiTablet {

  constructor(guiParent, ctrlGui, historySidebar) {
    this._ctrlGui = ctrlGui; // main gui controller
    this._main = ctrlGui._main; // main application
    this._menu = null; // ui menu
    this._historySidebar = historySidebar;
    this._selectedBundles = [];
    this.init(guiParent);
  }

  init(guiParent) {
    var toggle = this._domToggle = document.createElement('li');
    toggle.textContent = TR('stateTitle');
    toggle.setAttribute('role', 'button');
    toggle.setAttribute('tabindex', '0');
    toggle.setAttribute('aria-label', TR('statePanelToggle'));
    toggle.setAttribute('aria-controls', 'history-sidebar');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('title', TR('statePanelToggle'));
    toggle.setAttribute('onclick', 'void(0)');
    toggle.className = 'history-sidebar-toggle';
    toggle.addEventListener('click', this.toggleHistoryPanel.bind(this));
    toggle.addEventListener('keydown', this.onToggleKeyDown.bind(this));
    guiParent.domUl.appendChild(toggle);

    this._historySidebar.domSidebar.id = 'history-sidebar';
    var menu = this._menu = this._historySidebar.addMenu(TR('stateTitle'));
    menu.addButton(TR('stateUndo'), this, 'onUndo', 'CTRL+Z');
    menu.addButton(TR('stateRedo'), this, 'onRedo', 'CTRL+Y');
    menu.addTitle(TR('stateMaxStack'));
    var states = this._main.getStateManager();
    menu.addSlider('', StateManager.STACK_LENGTH, states.setNewMaxStack.bind(states), 3, 50, 1);
    this._ctrlFuseHistory = menu.addButton(TR('stateFuse'), this, 'onFuseHistory');
    this._ctrlMergeBundles = menu.addButton(TR('stateMergeBundles'), this, 'onMergeBundles');
    this._ctrlMergeBundles.setEnable(false);
    this._ctrlMergeBundles.domButton.title = TR('stateMergeBundlesHint');
    var bundlesLine = this._domBundlesLine = document.createElement('li');
    bundlesLine.className = 'history-bundles-line';
    var bundlesTitle = document.createElement('div');
    bundlesTitle.className = 'history-bundles-title';
    bundlesTitle.textContent = TR('stateBundles');
    bundlesLine.appendChild(bundlesTitle);
    this._domBundles = document.createElement('div');
    this._domBundles.className = 'history-bundles';
    bundlesLine.appendChild(this._domBundles);
    menu.domUl.appendChild(bundlesLine);

    menu.addTitle(TR('stateTimeline'));
    var timelineLine = document.createElement('li');
    timelineLine.className = 'history-timeline-line';
    this._domTimeline = document.createElement('div');
    this._domTimeline.className = 'history-timeline';
    timelineLine.appendChild(this._domTimeline);
    menu.domUl.appendChild(timelineLine);
    states.setHistoryChangeCallback(this.updateHistory.bind(this));
    this.updateHistory();
  }

  toggleHistoryPanel() {
    var visible = this._historySidebar.domSidebar.hidden;
    this._historySidebar.setVisibility(visible);
    this._domToggle.setAttribute('aria-expanded', visible ? 'true' : 'false');
  }

  onToggleKeyDown(event) {
    if (event.which !== 13 && event.which !== 32)
      return;
    event.preventDefault();
    this.toggleHistoryPanel();
  }

  updateHistory() {
    var timeline = this._domTimeline;
    while (timeline.firstChild)
      timeline.removeChild(timeline.firstChild);
    var bundles = this._domBundles;
    while (bundles.firstChild)
      bundles.removeChild(bundles.firstChild);

    this._selectedBundles.length = 0;
    var states = this._main.getStateManager();
    var history = states.getHistory();
    var currentIndex = states.getCurrentStateIndex();
    this._ctrlFuseHistory.setEnable(states.canFuseHistory());
    this._ctrlMergeBundles.setEnable(false);
    var currentButton = null;
    var currentList = null;
    for (var i = 0; i < history.length; ++i) {
      var entry = history[i];
      var button = document.createElement('button');
      button.className = 'history-entry';
      button.textContent = TR(entry.label, entry.count);
      button.addEventListener('click', this.onHistorySelect.bind(this, entry.index));
      var container = button;
      if (entry.type === 'bundle') {
        button.classList.add('history-entry-bundle');
        container = document.createElement('div');
        container.className = 'history-bundle-entry';
        var select = document.createElement('input');
        select.type = 'checkbox';
        select.className = 'history-bundle-select';
        select.setAttribute('aria-label', TR('stateSelectBundle', entry.count));
        select.addEventListener('change', this.onBundleSelectionChange.bind(this, entry.bundleIndex));
        container.appendChild(select);
        container.appendChild(button);
      }
      if (entry.index === currentIndex) {
        button.classList.add('history-entry-current');
        button.setAttribute('aria-current', 'step');
        currentButton = button;
        currentList = entry.type === 'bundle' ? bundles : timeline;
      }
      (entry.type === 'bundle' ? bundles : timeline).appendChild(container);
    }
    this._domBundlesLine.hidden = bundles.childNodes.length === 0;
    if (currentButton) {
      var currentTop = currentButton.offsetTop - currentList.offsetTop;
      var currentBottom = currentTop + currentButton.offsetHeight;
      if (currentTop < currentList.scrollTop)
        currentList.scrollTop = currentTop;
      else if (currentBottom > currentList.scrollTop + currentList.clientHeight)
        currentList.scrollTop = currentBottom - currentList.clientHeight;
    }
  }

  onHistorySelect(index) {
    this._main._action = Enums.Action.NOTHING;
    this._main.getSculptManager().end();
    this._main.getStateManager().goToState(index);
    this._main.render();
    this._ctrlGui.updateMesh();
  }

  onFuseHistory() {
    this._main._action = Enums.Action.NOTHING;
    this._main.getSculptManager().end();
    this._main.getStateManager().fuseHistory();
  }

  onBundleSelectionChange(index, event) {
    if (event.target.checked)
      this._selectedBundles.push(index);
    else
      this._selectedBundles = this._selectedBundles.filter(function (selected) {
        return selected !== index;
      });
    this._ctrlMergeBundles.setEnable(this._main.getStateManager().canMergeHistoryBundles(this._selectedBundles));
  }

  onMergeBundles() {
    this._main._action = Enums.Action.NOTHING;
    this._main.getSculptManager().end();
    this._main.getStateManager().mergeHistoryBundles(this._selectedBundles);
  }

  onUndo() {
    this._main._action = Enums.Action.NOTHING;
    this._main.getSculptManager().end(); // abort current sculpting operation
    this._main.getStateManager().undo();
    this._main.render();
    this._ctrlGui.updateMesh();
  }

  onRedo() {
    this._main.getStateManager().redo();
    this._main.render();
    this._ctrlGui.updateMesh();
  }

  removeEvents() {
    this._main.getStateManager().setHistoryChangeCallback(null);
  }

  /////////////
  // KEY EVENTS
  ///////////// 
  onKeyDown(event) {
    if (event.handled === true)
      return;

    event.stopPropagation();
    if (!this._main._focusGui)
      event.preventDefault();

    var key = event.which;
    if (event.ctrlKey && key === 90) { // z key
      this.onUndo();
      event.handled = true;
    } else if (event.ctrlKey && key === 89) { // y key
      this.onRedo();
      event.handled = true;
    }
  }
}

export default GuiTablet;
