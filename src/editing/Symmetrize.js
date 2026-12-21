import Utils from 'misc/Utils';
import MeshStatic from 'mesh/meshStatic/MeshStatic';
import MeshDynamic from 'mesh/dynamic/MeshDynamic';

class Symmetrize {

  static create(mesh, copyFromNegativeX) {
    var vertices = mesh.getVertices();
    var colors = mesh.getColors();
    var materials = mesh.getMaterials();
    var faces = mesh.getFaces();
    var facesUV = mesh.hasUV() ? mesh.getFacesTexCoord() : null;
    var texCoords = mesh.hasUV() ? mesh.getTexCoords() : null;
    var origin = mesh.getSymmetryOrigin();
    var normal = mesh.getSymmetryNormal();
    var normalLength = Math.sqrt(normal[0] * normal[0] + normal[1] * normal[1] + normal[2] * normal[2]);
    if (normalLength === 0)
      return null;

    var nx = normal[0] / normalLength;
    var ny = normal[1] / normalLength;
    var nz = normal[2] / normalLength;
    var side = copyFromNegativeX ? -1 : 1;
    var radius = mesh.computeLocalRadius();
    var epsilon = Math.max(radius * 1e-7, 1e-12);
    var areaEpsilon2 = epsilon * epsilon * epsilon * epsilon;
    var nbVertices = mesh.getNbVertices();
    var distances = new Float64Array(nbVertices);
    var oldToNew = new Int32Array(nbVertices);
    oldToNew.fill(-1);
    var edgeToNew = Object.create(null);
    var outVertices = [];
    var outColors = [];
    var outMaterials = [];
    var outFaces = [];
    var outTexCoords = [];
    var outFacesUV = [];
    var uvIds = Object.create(null);
    var clippedTriangles = [];

    for (var i = 0; i < nbVertices; ++i) {
      var i3 = i * 3;
      distances[i] = side * ((vertices[i3] - origin[0]) * nx +
        (vertices[i3 + 1] - origin[1]) * ny +
        (vertices[i3 + 2] - origin[2]) * nz);
    }

    var ensureOriginal = function (id) {
      var mapped = oldToNew[id];
      if (mapped !== -1)
        return mapped;

      var index = outVertices.length / 3;
      var id3 = id * 3;
      var distance = distances[id];
      var x = vertices[id3];
      var y = vertices[id3 + 1];
      var z = vertices[id3 + 2];
      if (Math.abs(distance) <= epsilon) {
        x -= nx * distance;
        y -= ny * distance;
        z -= nz * distance;
      }
      outVertices.push(x, y, z);
      outColors.push(colors[id3], colors[id3 + 1], colors[id3 + 2]);
      outMaterials.push(materials[id3], materials[id3 + 1], materials[id3 + 2]);
      oldToNew[id] = index;
      return index;
    };

    var ensureIntersection = function (id0, id1) {
      var minId = Math.min(id0, id1);
      var maxId = Math.max(id0, id1);
      var key = minId + '_' + maxId;
      var mapped = edgeToNew[key];
      if (mapped !== undefined)
        return mapped;

      var d0 = distances[id0];
      var d1 = distances[id1];
      var t = d0 / (d0 - d1);
      var id03 = id0 * 3;
      var id13 = id1 * 3;
      var invT = 1.0 - t;
      var x = vertices[id03] * invT + vertices[id13] * t;
      var y = vertices[id03 + 1] * invT + vertices[id13 + 1] * t;
      var z = vertices[id03 + 2] * invT + vertices[id13 + 2] * t;
      var distance = (x - origin[0]) * nx + (y - origin[1]) * ny + (z - origin[2]) * nz;

      mapped = outVertices.length / 3;
      outVertices.push(x - nx * distance, y - ny * distance, z - nz * distance);
      outColors.push(
        colors[id03] * invT + colors[id13] * t,
        colors[id03 + 1] * invT + colors[id13 + 1] * t,
        colors[id03 + 2] * invT + colors[id13 + 2] * t
      );
      outMaterials.push(
        materials[id03] * invT + materials[id13] * t,
        materials[id03 + 1] * invT + materials[id13 + 1] * t,
        materials[id03 + 2] * invT + materials[id13 + 2] * t
      );
      edgeToNew[key] = mapped;
      return mapped;
    };

    var interpolateUV = function (uv0, uv1, t) {
      var id0 = uv0 * 2;
      var id1 = uv1 * 2;
      return [
        texCoords[id0] * (1.0 - t) + texCoords[id1] * t,
        texCoords[id0 + 1] * (1.0 - t) + texCoords[id1 + 1] * t
      ];
    };

    var addClippedTriangle = function (poly) {
      if (poly.length < 3)
        return;

      for (var p = 1; p < poly.length - 1; ++p) {
        var a = poly[0];
        var b = poly[p];
        var c = poly[p + 1];
        var a3 = a.id * 3;
        var b3 = b.id * 3;
        var c3 = c.id * 3;
        var abx = outVertices[b3] - outVertices[a3];
        var aby = outVertices[b3 + 1] - outVertices[a3 + 1];
        var abz = outVertices[b3 + 2] - outVertices[a3 + 2];
        var acx = outVertices[c3] - outVertices[a3];
        var acy = outVertices[c3 + 1] - outVertices[a3 + 1];
        var acz = outVertices[c3 + 2] - outVertices[a3 + 2];
        var crossX = aby * acz - abz * acy;
        var crossY = abz * acx - abx * acz;
        var crossZ = abx * acy - aby * acx;
        if (crossX * crossX + crossY * crossY + crossZ * crossZ <= areaEpsilon2)
          continue;
        clippedTriangles.push([a, b, c]);
      }
    };

    var clipTriangle = function (ids, uvIdsIn) {
      var poly = [];
      for (var k = 0; k < 3; ++k) {
        var id = ids[k];
        var distance = distances[id];
        poly.push({
          id: id,
          distance: Math.abs(distance) <= epsilon ? 0 : distance,
          uv: facesUV ? texCoords.slice(uvIdsIn[k] * 2, uvIdsIn[k] * 2 + 2) : null
        });
      }

      var clipped = [];
      var previous = poly[poly.length - 1];
      var previousInside = previous.distance >= 0;
      for (k = 0; k < poly.length; ++k) {
        var current = poly[k];
        var currentInside = current.distance >= 0;
        if (currentInside !== previousInside) {
          var intersectionId;
          if (previous.distance === 0)
            intersectionId = ensureOriginal(previous.id);
          else if (current.distance === 0)
            intersectionId = ensureOriginal(current.id);
          else
            intersectionId = ensureIntersection(previous.id, current.id);

          var t = previous.distance / (previous.distance - current.distance);
          clipped.push({
            id: intersectionId,
            uv: facesUV ? interpolateUV(uvIdsIn[(k + 2) % 3], uvIdsIn[k], t) : null
          });
        }

        if (currentInside) {
          clipped.push({
            id: ensureOriginal(current.id),
            uv: current.uv
          });
        }
        previous = current;
        previousInside = currentInside;
      }
      addClippedTriangle(clipped);
    };

    for (var f = 0; f < mesh.getNbFaces(); ++f) {
      var f4 = f * 4;
      var idA = faces[f4];
      var idB = faces[f4 + 1];
      var idC = faces[f4 + 2];
      var idD = faces[f4 + 3];
      var uvA = facesUV ? facesUV[f4] : 0;
      var uvB = facesUV ? facesUV[f4 + 1] : 0;
      var uvC = facesUV ? facesUV[f4 + 2] : 0;
      var uvD = facesUV ? facesUV[f4 + 3] : 0;

      clipTriangle([idA, idB, idC], [uvA, uvB, uvC]);
      if (idD !== Utils.TRI_INDEX)
        clipTriangle([idA, idC, idD], [uvA, uvC, uvD]);
    }

    if (!clippedTriangles.length)
      return null;

    var mirrorIds = new Int32Array(outVertices.length / 3);
    mirrorIds.fill(-1);
    var mirrorVertex = function (id) {
      if (mirrorIds[id] !== -1)
        return mirrorIds[id];

      var id3 = id * 3;
      var distance = (outVertices[id3] - origin[0]) * nx +
        (outVertices[id3 + 1] - origin[1]) * ny +
        (outVertices[id3 + 2] - origin[2]) * nz;
      if (Math.abs(distance) <= epsilon) {
        mirrorIds[id] = id;
        return id;
      }

      var mirroredId = outVertices.length / 3;
      outVertices.push(
        outVertices[id3] - 2.0 * nx * distance,
        outVertices[id3 + 1] - 2.0 * ny * distance,
        outVertices[id3 + 2] - 2.0 * nz * distance
      );
      outColors.push(outColors[id3], outColors[id3 + 1], outColors[id3 + 2]);
      outMaterials.push(outMaterials[id3], outMaterials[id3 + 1], outMaterials[id3 + 2]);
      mirrorIds[id] = mirroredId;
      return mirroredId;
    };

    var addFace = function (triangle) {
      var faceStart = outFaces.length;
      outFaces.push(triangle[0].id, triangle[1].id, triangle[2].id, Utils.TRI_INDEX);

      if (!facesUV)
        return;

      for (var k = 0; k < 3; ++k) {
        var uv = triangle[k].uv;
        var key = triangle[k].id + '_' + uv[0] + '_' + uv[1];
        var uvId = uvIds[key];
        if (uvId === undefined) {
          uvId = outTexCoords.length / 2;
          outTexCoords.push(uv[0], uv[1]);
          uvIds[key] = uvId;
        }
        outFacesUV[faceStart + k] = uvId;
      }
      outFacesUV[faceStart + 3] = Utils.TRI_INDEX;
    };

    for (i = 0; i < clippedTriangles.length; ++i) {
      var triangle = clippedTriangles[i];
      addFace(triangle);
      var mirrored = [
        { id: mirrorVertex(triangle[2].id), uv: triangle[2].uv },
        { id: mirrorVertex(triangle[1].id), uv: triangle[1].uv },
        { id: mirrorVertex(triangle[0].id), uv: triangle[0].uv }
      ];
      if (mirrored[0].id !== triangle[2].id ||
          mirrored[1].id !== triangle[1].id ||
          mirrored[2].id !== triangle[0].id)
        addFace(mirrored);
    }

    var result = new MeshStatic(mesh.getGL());
    result.setID(mesh.getID());
    result.setVisible(mesh.isVisible());
    result.setVertices(new Float32Array(outVertices));
    result.setColors(new Float32Array(outColors));
    result.setMaterials(new Float32Array(outMaterials));
    result.setFaces(new Uint32Array(outFaces));
    if (facesUV)
      result.initTexCoordsDataFromOBJData(new Float32Array(outTexCoords), new Uint32Array(outFacesUV));
    result.init();
    result.copyRenderConfig(mesh);

    var center = result.getCenter().slice();
    result.copyTransformData(mesh);
    result.getCenter().set(center);
    result.initRender();

    var resultNormal = result.getSymmetryNormal();
    var normalSquared = resultNormal[0] * resultNormal[0] +
      resultNormal[1] * resultNormal[1] + resultNormal[2] * resultNormal[2];
    var resultRadius = result.computeLocalRadius();
    if (resultRadius > 0 && normalSquared > 0) {
      var resultCenter = result.getCenter();
      var offset = ((origin[0] - resultCenter[0]) * resultNormal[0] +
        (origin[1] - resultCenter[1]) * resultNormal[1] +
        (origin[2] - resultCenter[2]) * resultNormal[2]) / (resultRadius * normalSquared);
      result.setSymmetryOffset(offset);
    }

    if (mesh.isDynamic) {
      var dynamic = new MeshDynamic(result);
      dynamic.setID(mesh.getID());
      dynamic.setVisible(mesh.isVisible());
      return dynamic;
    }
    return result;
  }
}

export default Symmetrize;
