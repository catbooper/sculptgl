import { vec3 } from 'gl-matrix';
import ShaderBase from 'render/shaders/ShaderBase';

var ShaderWireframe = ShaderBase.getCopy();
ShaderWireframe.vertexName = ShaderWireframe.fragmentName = 'Wireframe';

ShaderWireframe.uniforms = {};
ShaderWireframe.attributes = {};
ShaderWireframe.activeAttributes = {
  vertex: true,
  material: true
};

ShaderWireframe.uniformNames = ['uMVP', 'uEM', 'uMV', 'uPlaneO', 'uPlaneN', 'uSection'];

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
  'uniform vec3 uPlaneO;',
  'uniform vec3 uPlaneN;',
  'uniform int uSection;',
  'varying vec3 vVertex;',
  'void main() {',
  '  if(uSection == 1 && dot(uPlaneN, vVertex - uPlaneO) < 0.0) discard;',
  '  gl_FragColor = vec4(0.0, 0.0, 0.0, 0.4);',
  '}'
].join('\n');

ShaderWireframe.getOrCreate = ShaderBase.getOrCreate;
var tmp = [0.0, 0.0, 0.0];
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
  gl.uniform3fv(this.uniforms.uPlaneO, vec3.transformMat4(tmp, mesh.getSymmetryOrigin(), mesh.getMV()));
  gl.uniform3fv(this.uniforms.uPlaneN, vec3.normalize(tmp, vec3.transformMat3(tmp, mesh.getSymmetryNormal(), mesh.getN())));
  var useSection = ShaderBase.showCrossSection && main.getMesh() && mesh.getID() === main.getMesh().getID();
  gl.uniform1i(this.uniforms.uSection, useSection ? 1 : 0);
};

export default ShaderWireframe;
