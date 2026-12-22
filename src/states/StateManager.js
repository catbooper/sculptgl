import Utils from 'misc/Utils';
import StAddRemove from 'states/StateAddRemove';
import StColorAndMaterial from 'states/StateColorAndMaterial';
import StGeometry from 'states/StateGeometry';
import StDynamic from 'states/StateDynamic';
import StMultiresolution from 'states/StateMultiresolution';
import StCustom from 'states/StateCustom';
import StBundle from 'states/StateBundle';

class StateManager {

  constructor(main) {
    this._main = main; // main
    this._undos = []; // undo actions
    this._redos = []; // redo actions
    this._curUndoIndex = -1; // current index in undo
    this._bundles = [];
    this._curBundleIndex = -1;
    this._branchHistory = null;
    this._historyChangeCallback = null;
  }

  setHistoryChangeCallback(callback) {
    this._historyChangeCallback = callback;
  }

  notifyHistoryChange() {
    if (this._historyChangeCallback)
      this._historyChangeCallback();
  }

  pushStateCustom(undocb, redocb, squash, label) {
    var st = new StCustom(undocb, redocb);
    st.squash = squash;
    this.pushState(st, label);
  }

  pushStateAddRemove(addMesh, remMesh, squash, label) {
    var st = new StAddRemove(this._main, addMesh, remMesh);
    st.squash = squash;
    this.pushState(st, label);
  }

  pushStateRemove(remMesh, label) {
    this.pushState(new StAddRemove(this._main, [], remMesh), label || 'stateDelete');
  }

  pushStateAdd(addMesh, label) {
    this.pushState(new StAddRemove(this._main, addMesh, []), label || 'stateAddMesh');
  }

  pushStateColorAndMaterial(mesh, label) {
    if (mesh.isDynamic)
      this.pushState(new StDynamic(this._main, mesh), label);
    else
      this.pushState(new StColorAndMaterial(this._main, mesh), label);
  }

  pushStateGeometry(mesh, label) {
    if (mesh.isDynamic)
      this.pushState(new StDynamic(this._main, mesh), label);
    else
      this.pushState(new StGeometry(this._main, mesh), label);
  }

  pushStateMultiresolution(multimesh, type, label) {
    this.pushState(new StMultiresolution(this._main, multimesh, type), label);
  }

  setNewMaxStack(maxStack) {
    StateManager.STACK_LENGTH = maxStack;
    this._bundleOldHistory();
    this.notifyHistoryChange();
  }

  pushState(state, label) {
    ++Utils.STATE_FLAG;
    if ((!this._branchHistory || this._branchHistory.restored) && this._curUndoIndex === -1 &&
        (this._branchHistory || this._curBundleIndex < this._bundles.length - 1 || this._undos.length > 0)) {
      this._startHistoryBranch();
    }
    var undos = this._undos;
    if (this._curUndoIndex < undos.length - 1)
      undos.length = this._curUndoIndex + 1;
    this._redos.length = 0;
    if (this._curBundleIndex < this._bundles.length - 1)
      this._bundles.length = this._curBundleIndex + 1;

    if (this._curUndoIndex === -1)
      undos.length = 0;

    ++this._curUndoIndex;
    state._historyLabel = label || state._historyLabel || this.getDefaultLabel(state);
    undos.push(state);
    this._bundleOldHistory();
    this.notifyHistoryChange();
  }

  _startHistoryBranch() {
    this._branchHistory = {
      bundleIndex: this._curBundleIndex,
      futureBundles: this._bundles.slice(this._curBundleIndex + 1),
      futureUndos: this._undos.slice(),
      futureRedos: this._redos.slice(),
      branchBundles: [],
      branchUndos: [],
      branchRedos: [],
      branchCursor: -1,
      restored: false
    };
    this._bundles.length = this._curBundleIndex + 1;
    this._undos.length = 0;
    this._redos.length = 0;
    this._curUndoIndex = -1;
  }

  _restoreBranchedHistory() {
    var branch = this._branchHistory;
    if (!branch || branch.restored || this._curUndoIndex !== -1 ||
        this._curBundleIndex !== branch.bundleIndex)
      return;

    branch.branchBundles = this._bundles.slice(branch.bundleIndex + 1);
    branch.branchUndos = this._undos.slice();
    branch.branchRedos = this._redos.slice();
    branch.branchCursor = this._curUndoIndex;

    this._bundles.length = branch.bundleIndex + 1;
    for (var i = 0; i < branch.futureBundles.length; ++i)
      this._bundles.push(branch.futureBundles[i]);
    this._curBundleIndex = branch.bundleIndex;
    this._undos = branch.futureUndos.slice();
    this._redos = branch.futureRedos.slice();
    branch.restored = branch.branchBundles.length > 0 || branch.branchUndos.length > 0;
    if (!branch.restored)
      this._branchHistory = null;
  }

  _activateHistoryBranch() {
    var branch = this._branchHistory;
    if (!branch || !branch.restored)
      return;

    this._bundles.length = branch.bundleIndex + 1;
    for (var i = 0; i < branch.branchBundles.length; ++i)
      this._bundles.push(branch.branchBundles[i]);
    this._curBundleIndex = branch.bundleIndex;
    this._undos = branch.branchUndos.slice();
    this._redos = branch.branchRedos.slice();
    this._curUndoIndex = branch.branchCursor;
    branch.restored = false;
  }

  canFuseHistory() {
    return this._curUndoIndex >= StateManager.BUNDLE_SIZE - 1;
  }

  fuseHistory() {
    if (!this.canFuseHistory())
      return false;
    this._bundleOldHistory(true);
    this.notifyHistoryChange();
    return true;
  }

  _bundleOldHistory(force) {
    var undos = this._undos;
    if (force) {
      if (this._curUndoIndex >= StateManager.BUNDLE_SIZE - 1)
        this._createHistoryBundle();
      return;
    }
    while (undos.length > StateManager.STACK_LENGTH &&
        this._curUndoIndex >= StateManager.BUNDLE_SIZE - 1) {
      this._createHistoryBundle();
    }
  }

  _createHistoryBundle() {
    var states = this._undos.splice(0, StateManager.BUNDLE_SIZE);
    var bundle = new StBundle(states);
    bundle.squash = false;
    this._bundles.push(bundle);
    this._curUndoIndex -= StateManager.BUNDLE_SIZE;
    this._curBundleIndex++;
  }

  canMergeHistoryBundles(indices) {
    if (this._branchHistory && !this._branchHistory.restored)
      return false;
    if (!indices || indices.length < 2)
      return false;
    var sorted = indices.slice().sort(function (a, b) {
      return a - b;
    });
    var active = sorted[0] <= this._curBundleIndex;
    for (var i = 0; i < sorted.length; ++i) {
      if (sorted[i] < 0 || sorted[i] >= this._bundles.length ||
          sorted[i] !== sorted[0] + i ||
          (sorted[i] <= this._curBundleIndex) !== active)
        return false;
    }
    return true;
  }

  mergeHistoryBundles(indices) {
    if (!this.canMergeHistoryBundles(indices))
      return false;
    this._branchHistory = null;
    var sorted = indices.slice().sort(function (a, b) {
      return a - b;
    });
    var start = sorted[0];
    var selected = this._bundles.splice(start, sorted.length);
    this._bundles.splice(start, 0, new StBundle(selected));
    if (start <= this._curBundleIndex)
      this._curBundleIndex -= sorted.length - 1;
    this.notifyHistoryChange();
    return true;
  }

  getDefaultLabel(state) {
    if (state instanceof StGeometry || state instanceof StDynamic)
      return 'stateSculpt';
    if (state instanceof StColorAndMaterial)
      return 'statePaint';
    if (state instanceof StMultiresolution) {
      switch (state._type) {
      case StMultiresolution.SUBDIVISION:
        return 'stateSubdivide';
      case StMultiresolution.REVERSION:
        return 'stateReverse';
      case StMultiresolution.SELECTION:
        return 'stateResolution';
      case StMultiresolution.DELETE_LOWER:
      case StMultiresolution.DELETE_HIGHER:
        return 'stateDeleteResolution';
      }
    }
    return 'stateAction';
  }

  getHistory() {
    var history = [{
      index: -1,
      label: 'stateInitial'
    }];
    var bundles = this._bundles;
    for (var b = 0; b < bundles.length; ++b) {
      history.push({
        index: b,
        label: 'stateBundle',
        count: bundles[b]._actionCount,
        type: 'bundle',
        bundleIndex: b
      });
    }
    var undos = this._undos;
    for (var i = 0; i < undos.length; ++i) {
      var state = undos[i];
      var index = bundles.length + i;
      if (i > 0 && state.squash === true) {
        history[history.length - 1].index = index;
      } else {
        history.push({
          index: index,
          label: state._historyLabel || 'stateAction'
        });
      }
    }
    return history;
  }

  getCurrentStateIndex() {
    return this._curUndoIndex >= 0 ? this._bundles.length + this._curUndoIndex : this._curBundleIndex;
  }

  goToState(index) {
    if (index < -1 || index >= this._bundles.length + this._undos.length || index % 1 !== 0)
      return;
    if (this._branchHistory && this._branchHistory.restored && index !== this.getCurrentStateIndex())
      this._branchHistory = null;

    var normalIndex = index - this._bundles.length;
    while (normalIndex >= 0 && this._undos[normalIndex].squash === true &&
        normalIndex + 1 < this._undos.length && this._undos[normalIndex + 1].squash === true) {
      ++index;
      ++normalIndex;
    }

    while (this.getCurrentStateIndex() > index)
      this.undo();
    while (this.getCurrentStateIndex() < index)
      this.redo();
  }

  getCurrentState() {
    return this._undos[this._curUndoIndex];
  }

  pushVertices(iVerts) {
    if (iVerts && iVerts.length > 0)
      this.getCurrentState().pushVertices(iVerts);
  }

  pushFaces(iFaces) {
    if (iFaces && iFaces.length > 0)
      this.getCurrentState().pushFaces(iFaces);
  }

  undo() {
    if (this._branchHistory && this._branchHistory.restored)
      this._branchHistory = null;
    var changed = this._undo();
    if (!changed)
      changed = this._undoBundle();
    if (!changed)
      return;
    this._restoreBranchedHistory();
    this.notifyHistoryChange();
  }

  _undo() {
    if (!this._undos.length || this._curUndoIndex < 0)
      return false;

    var state = this.getCurrentState();
    var redoState = state.createRedo();
    redoState.squash = state.squash;
    redoState._historyLabel = state._historyLabel;
    this._redos.push(redoState);
    state.undo();

    this._curUndoIndex--;
    if (state.squash === true)
      this._undo();
    return true;
  }

  _undoBundle() {
    if (this._curUndoIndex >= 0 || this._curBundleIndex < 0)
      return false;
    this._bundles[this._curBundleIndex].undo();
    this._curBundleIndex--;
    return true;
  }

  redo() {
    if (this._branchHistory && this._branchHistory.restored)
      this._activateHistoryBranch();
    if (!this._redoBundle() && !this._redo())
      return;
    this.notifyHistoryChange();
  }

  _redoBundle() {
    if (this._curUndoIndex >= 0 || this._curBundleIndex >= this._bundles.length - 1)
      return false;
    var bundle = this._bundles[this._curBundleIndex + 1];
    bundle.createRedo().redo();
    this._curBundleIndex++;
    return true;
  }

  _redo() {
    if (!this._redos.length)
      return false;

    var state = this._redos[this._redos.length - 1];
    state.redo();
    this._curUndoIndex++;
    this._redos.pop();
    if (this._redos.length && this._redos[this._redos.length - 1].squash === true)
      this._redo();
    return true;
  }

  reset() {
    this._undos.length = 0;
    this._redos.length = 0;
    this._curUndoIndex = -1;
    this._bundles.length = 0;
    this._curBundleIndex = -1;
    this._branchHistory = null;
    this.notifyHistoryChange();
  }

  cleanNoop() {
    var changed = false;
    while (this._curUndoIndex >= 0 && this.getCurrentState().isNoop()) {
      this._undos.length--;
      this._curUndoIndex--;
      this._redos.length = 0;
      changed = true;
    }
    if (changed) {
      this._restoreBranchedHistory();
      this.notifyHistoryChange();
    }
  }
}

StateManager.STACK_LENGTH = 15;
StateManager.BUNDLE_SIZE = 10;

export default StateManager;
