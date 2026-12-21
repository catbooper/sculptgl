import TR from 'gui/GuiTR';
import ShaderBase from 'render/shaders/ShaderBase';

class GuiInspect {

  constructor(guiParent, ctrlGui) {
    this._main = ctrlGui._main;
    this._menu = null;
    this._ctrlSymmetryLine = null;
    this._ctrlSymmetryOffset = null;
    this._ctrlXSectionLine = null;
    this._ctrlXSectionPosition = null;
    this._ctrlYSectionLine = null;
    this._ctrlLayerHeight = null;
    this._ctrlZSectionLine = null;
    this._ctrlZSectionPosition = null;
    this.init(guiParent);
  }

  init(guiParent) {
    var menu = this._menu = guiParent.addMenu(TR('inspectTitle'));
    menu.close();
    menu.addTitle(TR('inspectMirrorTitle')).domText.classList.add('inspect-primary-title');
    this._ctrlSymmetryLine = menu.addCheckbox(TR('renderingSymmetryLine'), ShaderBase.showSymmetryLine, this.onShowSymmetryLine.bind(this));
    this._ctrlSymmetryOffset = menu.addSlider(TR('inspectSymmetryOffset'), 0.0, this.onOffsetSymmetry.bind(this), -1.0, 1.0, 0.001);

    menu.addTitle(TR('inspectCrossSectionTitle')).domText.classList.add('inspect-primary-title');

    menu.addTitle(TR('inspectXAxisTitle'));
    menu.addCheckbox(TR('renderingCrossSection'), ShaderBase.showXSection, this.onShowXSection.bind(this));
    this._ctrlXSectionLine = menu.addCheckbox(TR('inspectXSectionLine'), ShaderBase.showXSectionLine, this.onShowXSectionLine.bind(this));
    menu.addCheckbox(TR('inspectFlipXSection'), ShaderBase.flipXSection, this.onFlipXSection.bind(this));
    this._ctrlXSectionPosition = menu.addSlider(TR('inspectXSectionPosition'), ShaderBase.xSectionPosition * 100, this.onXSectionPosition.bind(this), 0, 100, 1);

    menu.addTitle(TR('inspectYAxisTitle'));
    menu.addCheckbox(TR('inspectHorizontalSection'), ShaderBase.showHorizontalSection, this.onShowHorizontalSection.bind(this));
    this._ctrlYSectionLine = menu.addCheckbox(TR('inspectYSectionLine'), ShaderBase.showHorizontalSectionLine, this.onShowHorizontalSectionLine.bind(this));
    menu.addCheckbox(TR('inspectFlipHorizontalSection'), ShaderBase.flipHorizontalSection, this.onFlipHorizontalSection.bind(this));
    this._ctrlLayerHeight = menu.addSlider(TR('inspectLayerHeight'), ShaderBase.horizontalSectionHeight * 100, this.onLayerHeight.bind(this), 0, 100, 1);

    menu.addTitle(TR('inspectZAxisTitle'));
    menu.addCheckbox(TR('inspectZCrossSection'), ShaderBase.showZSection, this.onShowZSection.bind(this));
    this._ctrlZSectionLine = menu.addCheckbox(TR('inspectZSectionLine'), ShaderBase.showZSectionLine, this.onShowZSectionLine.bind(this));
    menu.addCheckbox(TR('inspectFlipZSection'), ShaderBase.flipZSection, this.onFlipZSection.bind(this));
    this._ctrlZSectionPosition = menu.addSlider(TR('inspectZSectionPosition'), ShaderBase.zSectionPosition * 100, this.onZSectionPosition.bind(this), 0, 100, 1);
  }

  updateMesh() {
    var mesh = this._main.getMesh();
    this._ctrlSymmetryOffset.setValue(mesh ? mesh.getSymmetryOffset() : 0, true);
  }

  onOffsetSymmetry(val) {
    ShaderBase.showSymmetryLine = true;
    this._ctrlSymmetryLine.setValue(true, true);
    var mesh = this._main.getMesh();
    if (mesh) {
      mesh.setSymmetryOffset(val);
      this._main.render();
    }
  }

  onShowXSection(val) {
    ShaderBase.showXSection = val;
    this._main.render();
  }

  onFlipXSection(val) {
    ShaderBase.flipXSection = val;
    this._main.render();
  }

  onShowXSectionLine(val) {
    ShaderBase.showXSectionLine = val;
    this._main.render();
  }

  onXSectionPosition(val) {
    ShaderBase.xSectionPosition = val / 100;
    ShaderBase.showXSectionLine = true;
    this._ctrlXSectionLine.setValue(true, true);
    this._main.render();
  }

  onShowSymmetryLine(val) {
    ShaderBase.showSymmetryLine = val;
    this._main.render();
  }

  onShowHorizontalSection(val) {
    ShaderBase.showHorizontalSection = val;
    this._main.render();
  }

  onShowHorizontalSectionLine(val) {
    ShaderBase.showHorizontalSectionLine = val;
    this._main.render();
  }

  onFlipHorizontalSection(val) {
    ShaderBase.flipHorizontalSection = val;
    this._main.render();
  }

  onLayerHeight(val) {
    ShaderBase.horizontalSectionHeight = val / 100;
    ShaderBase.showHorizontalSectionLine = true;
    this._ctrlYSectionLine.setValue(true, true);
    this._main.render();
  }

  onShowZSection(val) {
    ShaderBase.showZSection = val;
    this._main.render();
  }

  onShowZSectionLine(val) {
    ShaderBase.showZSectionLine = val;
    this._main.render();
  }

  onFlipZSection(val) {
    ShaderBase.flipZSection = val;
    this._main.render();
  }

  onZSectionPosition(val) {
    ShaderBase.zSectionPosition = val / 100;
    ShaderBase.showZSectionLine = true;
    this._ctrlZSectionLine.setValue(true, true);
    this._main.render();
  }
}

export default GuiInspect;
