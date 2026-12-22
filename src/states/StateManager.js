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
    var undos = this._undos;
    var redos = this._redos;
    while (this._curUndoIndex >= maxStack)
      this._fuseHistory(Math.min(StateManager.BUNDLE_SIZE, this._curUndoIndex));
    while (undos.length > maxStack) {
      undos.pop();
      redos.shift();
    }
    this.notifyHistoryChange();
  }

  pushState(state, label) {
    ++Utils.STATE_FLAG;
    var undos = this._undos;
    if (this._curUndoIndex < undos.length - 1)
      undos.length = this._curUndoIndex + 1;
    this._redos.length = 0;

    if (this._curUndoIndex === -1) {
      undos.length = 0;
    } else if (undos.length >= StateManager.STACK_LENGTH) {
      this._fuseHistory(Math.min(StateManager.BUNDLE_SIZE, this._curUndoIndex));
    }

    ++this._curUndoIndex;
    state._historyLabel = label || state._historyLabel || this.getDefaultLabel(state);
    undos.push(state);
    while (undos.length > StateManager.STACK_LENGTH)
      this._fuseHistory(Math.min(StateManager.BUNDLE_SIZE, this._curUndoIndex));
    this.notifyHistoryChange();
  }

  canFuseHistory() {
    return this._curUndoIndex > 0;
  }

  fuseHistory() {
    if (!this.canFuseHistory())
      return false;
    this._fuseHistory(Math.min(StateManager.BUNDLE_SIZE, this._curUndoIndex + 1));
    this.notifyHistoryChange();
    return true;
  }

  _fuseHistory(count) {
    if (count < 2 || count > this._curUndoIndex + 1)
      return false;

    var undos = this._undos;
    var states = undos.splice(0, count);
    var bundle = new StBundle(states);
    bundle.squash = false;
    undos.unshift(bundle);
    this._curUndoIndex -= count - 1;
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
    var undos = this._undos;
    for (var i = 0; i < undos.length; ++i) {
      var state = undos[i];
      if (i > 0 && state.squash === true) {
        history[history.length - 1].index = i;
      } else {
        history.push({
          index: i,
          label: state instanceof StBundle ? state._isFused ? 'stateFusedBundle' : 'stateBundle' : state._historyLabel || 'stateAction',
          count: state instanceof StBundle ? state._actionCount : 1
        });
      }
    }
    return history;
  }

  getCurrentStateIndex() {
    return this._curUndoIndex;
  }

  goToState(index) {
    if (index < -1 || index >= this._undos.length || index % 1 !== 0)
      return;

    while (index >= 0 && this._undos[index].squash === true && index + 1 < this._undos.length && this._undos[index + 1].squash === true)
      ++index;

    while (this._curUndoIndex > index)
      this.undo();
    while (this._curUndoIndex < index)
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
    if (!this._undo())
      return;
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

  redo() {
    if (!this._redo())
      return;
    this.notifyHistoryChange();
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
    if (changed)
      this.notifyHistoryChange();
  }
}

StateManager.STACK_LENGTH = 15;
StateManager.BUNDLE_SIZE = 10;

export default StateManager;
