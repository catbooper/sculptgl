import ShaderBase from 'render/shaders/ShaderBase';

var ShaderFlat = ShaderBase.getCopy();
ShaderFlat.vertexName = ShaderFlat.fragmentName = 'FlatColor';

ShaderFlat.uniforms = {};
ShaderFlat.attributes = {};
ShaderFlat.activeAttributes = {
  vertex: true,
  material: true
};

ShaderFlat.uniformNames = ['uColor'];
Array.prototype.push.apply(ShaderFlat.uniformNames, ShaderBase.uniformNames.commonUniforms);

ShaderFlat.vertex = [
  'attribute vec3 aVertex;',
  'attribute vec3 aMaterial;',
  ShaderBase.strings.vertUniforms,
  'varying vec3 vVertex;',
  'void main() {',
  '  vec4 vertex4 = mix(vec4(aVertex, 1.0), uEM * vec4(aVertex, 1.0), aMaterial.z);',
  '  vVertex = vec3(uMV * vertex4);',
  '  gl_Position = uMVP * vertex4;',
  '}'
].join('\n');

ShaderFlat.fragment = [
  'uniform vec3 uColor;',
  'varying vec3 vVertex;',
  ShaderBase.strings.fragColorUniforms,
  'void main() {',
  '  if(uSection == 1 && dot(uPlaneN, vVertex - uPlaneO) < 0.0) discard;',
  '  gl_FragColor = vec4(uColor, 1.0);',
  '}'
].join('\n');

ShaderFlat.updateUniforms = function (mesh, main) {
  mesh.getGL().uniform3fv(this.uniforms.uColor, mesh.getFlatColor());
  ShaderBase.updateUniforms.call(this, mesh, main);
};

export default ShaderFlat;
