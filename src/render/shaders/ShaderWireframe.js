import ShaderBase from 'render/shaders/ShaderBase';

var ShaderWireframe = ShaderBase.getCopy();
ShaderWireframe.vertexName = ShaderWireframe.fragmentName = 'Wireframe';

ShaderWireframe.uniforms = {};
ShaderWireframe.attributes = {};
ShaderWireframe.activeAttributes = {
  vertex: true,
  material: true
};

ShaderWireframe.uniformNames = ['uMVP', 'uEM', 'uMV', 'uInspectO', 'uInspectN', 'uInspectSection', 'uInspectLine', 'uXInspectO', 'uXInspectN', 'uXInspectSection', 'uXInspectLine', 'uZInspectO', 'uZInspectN', 'uZInspectSection', 'uZInspectLine'];

ShaderWireframe.vertex = [
  'attribute vec3 aVertex;',
  'attribute vec3 aMaterial;',
  'uniform mat4 uMVP;',
  'uniform mat4 uEM;',
  'uniform mat4 uMV;',
  'varying vec3 vVertex;',
  'void main() {',
  '  vec4 vertex4 = vec4(aVertex, 1.0);',
  '  vec4 editedVertex = mix(vertex4, uEM * vertex4, aMaterial.z);',
  '  vVertex = vec3(uMV * editedVertex);',
  '  vec4 pos = uMVP * editedVertex;',
  '  pos[3] += 0.0001;',
  '  gl_Position = pos;',
  '}'
].join('\n');

ShaderWireframe.fragment = [
  'uniform vec3 uInspectO;',
  'uniform vec3 uInspectN;',
  'uniform int uInspectSection;',
  'uniform int uInspectLine;',
  'uniform vec3 uXInspectO;',
  'uniform vec3 uXInspectN;',
  'uniform int uXInspectSection;',
  'uniform int uXInspectLine;',
  'uniform vec3 uZInspectO;',
  'uniform vec3 uZInspectN;',
  'uniform int uZInspectSection;',
  'uniform int uZInspectLine;',
  'varying vec3 vVertex;',
  'void main() {',
  '  if(uInspectSection == 1 && dot(uInspectN, vVertex - uInspectO) < 0.0) discard;',
  '  if(uXInspectSection == 1 && dot(uXInspectN, vVertex - uXInspectO) < 0.0) discard;',
  '  if(uZInspectSection == 1 && dot(uZInspectN, vVertex - uZInspectO) < 0.0) discard;',
  '  bool onInspectLine = (uXInspectLine == 1 && abs(dot(uXInspectN, vVertex - uXInspectO)) < 0.15) ||',
  '      (uInspectLine == 1 && abs(dot(uInspectN, vVertex - uInspectO)) < 0.15) ||',
  '      (uZInspectLine == 1 && abs(dot(uZInspectN, vVertex - uZInspectO)) < 0.15);',
  '  vec3 col = onInspectLine ? vec3(0.9) : vec3(0.0);',
  '  gl_FragColor = vec4(col, 0.4);',
  '}'
].join('\n');

ShaderWireframe.getOrCreate = ShaderBase.getOrCreate;
ShaderWireframe.draw = function (mesh, main) {
  var gl = mesh.getGL();
  gl.useProgram(this.program);
  this.bindAttributes(mesh);
  this.updateUniforms(mesh, main);
  mesh.getWireframeBuffer().bind();

  gl.drawElements(gl.LINES, mesh.getRenderNbEdges() * 2, gl.UNSIGNED_INT, 0);
};
ShaderWireframe.updateUniforms = function (mesh, main) {
  var gl = mesh.getGL();
  gl.uniformMatrix4fv(this.uniforms.uMVP, false, mesh.getMVP());
  gl.uniformMatrix4fv(this.uniforms.uEM, false, mesh.getEditMatrix());
  gl.uniformMatrix4fv(this.uniforms.uMV, false, mesh.getMV());
  this.updateInspectionUniforms(mesh, main);
};

export default ShaderWireframe;
