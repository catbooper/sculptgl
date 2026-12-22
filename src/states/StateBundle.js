class StateBundle {

  constructor(states) {
    this._states = [];
    this._redoStates = null;
    this._isFused = states.some(function (state) {
      return state instanceof StateBundle;
    });
    this.squash = states[0].squash;

    for (var i = 0; i < states.length; ++i) {
      var state = states[i];
      if (state instanceof StateBundle) {
        for (var j = 0; j < state._states.length; ++j)
          this._states.push(state._states[j]);
      } else {
        this._states.push(state);
      }
    }
    this._actionCount = this._states.length;
  }

  isNoop() {
    return false;
  }

  undo() {
    var states = this._states;
    var redoStates = this._redoStates = new Array(states.length);
    for (var i = states.length - 1; i >= 0; --i) {
      redoStates[i] = states[i].createRedo();
      redoStates[i].squash = states[i].squash;
      redoStates[i]._historyLabel = states[i]._historyLabel;
      states[i].undo();
    }
  }

  createRedo() {
    return new StateBundleRedo(this);
  }
}

class StateBundleRedo {

  constructor(bundle) {
    this._bundle = bundle;
  }

  redo() {
    var redoStates = this._bundle._redoStates;
    for (var i = 0; i < redoStates.length; ++i)
      redoStates[i].redo();
  }
}

export default StateBundle;
