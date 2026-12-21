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
  '  if(uInspectSection == 1 && dot(uInspectN, vVertex - uInspectO) < 0.0) discard;',
  '  if(uXInspectSection == 1 && dot(uXInspectN, vVertex - uXInspectO) < 0.0) discard;',
  '  if(uZInspectSection == 1 && dot(uZInspectN, vVertex - uZInspectO) < 0.0) discard;',
  '  vec3 col = uColor;',
  '  if((uXInspectLine == 1 && abs(dot(uXInspectN, vVertex - uXInspectO)) < 0.15) ||',
  '      (uInspectLine == 1 && abs(dot(uInspectN, vVertex - uInspectO)) < 0.15) ||',
  '      (uZInspectLine == 1 && abs(dot(uZInspectN, vVertex - uZInspectO)) < 0.15)) col = min(col * 1.5, 1.0);',
  '  gl_FragColor = vec4(col, 1.0);',
  '}'
].join('\n');

ShaderFlat.updateUniforms = function (mesh, main) {
  mesh.getGL().uniform3fv(this.uniforms.uColor, mesh.getFlatColor());
  ShaderBase.updateUniforms.call(this, mesh, main);
};

export default ShaderFlat;
