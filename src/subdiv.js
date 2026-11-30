// ======================================================
// Catmull-Clark All-Quad Subdivision Surface Engine
// Pure TypedArray implementation (zero external dependencies)
// Ready for head/facial topology and future full-body subdivision
// ======================================================

function clamp01(t) {
  return t < 0.0 ? 0.0 : (t > 1.0 ? 1.0 : t);
}

/**
 * Normalizes quad input into a flat Int32Array of length 4 * numQuads.
 */
export function normalizeQuadArray(quads) {
  if (quads instanceof Int32Array) return quads;
  if (ArrayBuffer.isView(quads)) return new Int32Array(quads);
  if (!Array.isArray(quads) || quads.length === 0) return new Int32Array(0);
  if (Array.isArray(quads[0])) {
    const out = new Int32Array(quads.length * 4);
    for (let i = 0; i < quads.length; i++) {
      const q = quads[i];
      out[i * 4] = q[0];
      out[i * 4 + 1] = q[1];
      out[i * 4 + 2] = q[2];
      out[i * 4 + 3] = q[3];
    }
    return out;
  }
  return new Int32Array(quads);
}

/**
 * Mirrors an x >= 0 Half-Cage across the symmetry plane x = 0 with watertight midline welding.
 * Half-quads [a, b, c, d] must be wound CCW outward on the +X side.
 * Mirrored -X quads are emitted as [m(d), m(c), m(b), m(a)] to preserve exact CCW outward winding.
 */
export function mirrorHalfQuadCage(halfVertices, halfQuadsInput, halfUvs = null, options = {}) {
  const {
    midlineEps = 1e-5,
    creaseEdges = [],
    attributes = {},
    morphTargets = {}
  } = options;

  const halfPos = halfVertices instanceof Float32Array ? halfVertices : new Float32Array(halfVertices);
  const halfQuads = normalizeQuadArray(halfQuadsInput);
  const halfVCount = (halfPos.length / 3) | 0;
  const halfQCount = (halfQuads.length / 4) | 0;

  const mirrorIdx = new Int32Array(halfVCount);
  const isMidline = new Uint8Array(halfVCount);
  let fullVCount = halfVCount;

  for (let v = 0; v < halfVCount; v++) {
    const x = halfPos[v * 3];
    if (Math.abs(x) <= midlineEps) {
      isMidline[v] = 1;
      mirrorIdx[v] = v;
    } else {
      mirrorIdx[v] = fullVCount++;
    }
  }

  const vertices = new Float32Array(fullVCount * 3);
  for (let v = 0; v < halfVCount; v++) {
    const i3 = v * 3;
    const px = isMidline[v] ? 0.0 : halfPos[i3];
    const py = halfPos[i3 + 1];
    const pz = halfPos[i3 + 2];
    vertices[i3] = px;
    vertices[i3 + 1] = py;
    vertices[i3 + 2] = pz;
    if (!isMidline[v]) {
      const m3 = mirrorIdx[v] * 3;
      vertices[m3] = -px;
      vertices[m3 + 1] = py;
      vertices[m3 + 2] = pz;
    }
  }

  let uvs = null;
  if (halfUvs && halfUvs.length >= halfVCount * 2) {
    uvs = new Float32Array(fullVCount * 2);
    for (let v = 0; v < halfVCount; v++) {
      const u = isMidline[v] ? 0.5 : halfUvs[v * 2];
      const tv = halfUvs[v * 2 + 1];
      uvs[v * 2] = u;
      uvs[v * 2 + 1] = tv;
      if (!isMidline[v]) {
        const m2 = mirrorIdx[v] * 2;
        uvs[m2] = 1.0 - u;
        uvs[m2 + 1] = tv;
      }
    }
  }

  const fullAttributes = {};
  for (const [attrName, spec] of Object.entries(attributes)) {
    const itemSize = spec.itemSize || 1;
    const src = spec.array;
    const dst = new Float32Array(fullVCount * itemSize);
    for (let v = 0; v < halfVCount; v++) {
      for (let c = 0; c < itemSize; c++) {
        dst[v * itemSize + c] = src[v * itemSize + c];
      }
      if (!isMidline[v]) {
        const mv = mirrorIdx[v];
        for (let c = 0; c < itemSize; c++) {
          dst[mv * itemSize + c] = src[v * itemSize + c];
        }
      }
    }
    fullAttributes[attrName] = {
      array: dst,
      itemSize,
      sharpWithCrease: !!spec.sharpWithCrease
    };
  }

  // Mirror morph targets:
  // Supports:
  // - { array: Float32Array, mode: 'symmetric' | 'rightOnly' | 'leftOnly' | 'asymmetric', leftArray?: Float32Array }
  // - or plain Float32Array (defaults to 'symmetric')
  const fullMorphTargets = {};
  for (const [mName, mSpec] of Object.entries(morphTargets)) {
    const isPlain = ArrayBuffer.isView(mSpec) || Array.isArray(mSpec);
    const rightArr = isPlain ? mSpec : mSpec.array;
    const mode = isPlain ? 'symmetric' : (mSpec.mode || 'symmetric');
    const leftArr = (!isPlain && mSpec.leftArray) ? mSpec.leftArray : rightArr;

    const dst = new Float32Array(fullVCount * 3);
    for (let v = 0; v < halfVCount; v++) {
      const i3 = v * 3;
      if (mode === 'leftOnly') {
        // +X side stays at base position; -X side gets mirrored leftArr
        dst[i3] = vertices[i3];
        dst[i3 + 1] = vertices[i3 + 1];
        dst[i3 + 2] = vertices[i3 + 2];
      } else {
        dst[i3] = isMidline[v] && mode === 'symmetric' ? 0.0 : rightArr[i3];
        dst[i3 + 1] = rightArr[i3 + 1];
        dst[i3 + 2] = rightArr[i3 + 2];
      }

      if (!isMidline[v]) {
        const m3 = mirrorIdx[v] * 3;
        if (mode === 'rightOnly') {
          dst[m3] = vertices[m3];
          dst[m3 + 1] = vertices[m3 + 1];
          dst[m3 + 2] = vertices[m3 + 2];
        } else {
          dst[m3] = -leftArr[i3];
          dst[m3 + 1] = leftArr[i3 + 1];
          dst[m3 + 2] = leftArr[i3 + 2];
        }
      }
    }
    fullMorphTargets[mName] = {
      array: dst,
      symmetric: mode === 'symmetric'
    };
  }

  const quads = new Int32Array(halfQCount * 8);
  let qPtr = 0;
  for (let q = 0; q < halfQCount; q++) {
    const a = halfQuads[q * 4];
    const b = halfQuads[q * 4 + 1];
    const c = halfQuads[q * 4 + 2];
    const d = halfQuads[q * 4 + 3];
    // +X quad (CCW outward)
    quads[qPtr++] = a;
    quads[qPtr++] = b;
    quads[qPtr++] = c;
    quads[qPtr++] = d;
    // -X mirrored quad (CCW outward)
    quads[qPtr++] = mirrorIdx[d];
    quads[qPtr++] = mirrorIdx[c];
    quads[qPtr++] = mirrorIdx[b];
    quads[qPtr++] = mirrorIdx[a];
  }

  const fullCreases = [];
  const seenCrease = new Set();
  const pushCrease = (u, v, s) => {
    if (u === v) return;
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    const key = `${lo}_${hi}`;
    if (seenCrease.has(key)) return;
    seenCrease.add(key);
    fullCreases.push([lo, hi, s]);
  };
  for (const ce of creaseEdges) {
    const u = ce[0];
    const v = ce[1];
    const s = ce.length > 2 ? ce[2] : 2.0;
    pushCrease(u, v, s);
    pushCrease(mirrorIdx[u], mirrorIdx[v], s);
  }

  const fullMidlineFlags = new Uint8Array(fullVCount);
  for (let v = 0; v < halfVCount; v++) {
    if (isMidline[v]) fullMidlineFlags[v] = 1;
  }

  return {
    vertices,
    quads,
    uvs,
    creaseEdges: fullCreases,
    attributes: fullAttributes,
    morphTargets: fullMorphTargets,
    midlineFlags: fullMidlineFlags,
    mirrorIdx
  };
}

/**
 * Computes area/angle-weighted outward CCW vertex normals directly from an All-Quad mesh.
 * Guarantees nx = 0 along symmetric midline vertices so x = 0 is 100% seamless.
 */
export function computeQuadOutwardNormals(vertices, quadsInput, midlineFlags = null) {
  const quads = normalizeQuadArray(quadsInput);
  const vCount = (vertices.length / 3) | 0;
  const qCount = (quads.length / 4) | 0;
  const normals = new Float32Array(vCount * 3);

  for (let q = 0; q < qCount; q++) {
    const i0 = quads[q * 4] * 3;
    const i1 = quads[q * 4 + 1] * 3;
    const i2 = quads[q * 4 + 2] * 3;
    const i3 = quads[q * 4 + 3] * 3;

    // Quad diagonals cross product (v2 - v0) x (v3 - v1) equals 2x exact vector area of the quad
    // and is completely invariant to triangulation diagonal bias!
    const d1x = vertices[i2] - vertices[i0];
    const d1y = vertices[i2 + 1] - vertices[i0 + 1];
    const d1z = vertices[i2 + 2] - vertices[i0 + 2];

    const d2x = vertices[i3] - vertices[i1];
    const d2y = vertices[i3 + 1] - vertices[i1 + 1];
    const d2z = vertices[i3 + 2] - vertices[i1 + 2];

    const fnx = d1y * d2z - d1z * d2y;
    const fny = d1z * d2x - d1x * d2z;
    const fnz = d1x * d2y - d1y * d2x;

    normals[i0] += fnx; normals[i0 + 1] += fny; normals[i0 + 2] += fnz;
    normals[i1] += fnx; normals[i1 + 1] += fny; normals[i1 + 2] += fnz;
    normals[i2] += fnx; normals[i2 + 1] += fny; normals[i2 + 2] += fnz;
    normals[i3] += fnx; normals[i3 + 1] += fny; normals[i3 + 2] += fnz;
  }

  for (let v = 0; v < vCount; v++) {
    const i3 = v * 3;
    let nx = (midlineFlags && midlineFlags[v]) ? 0.0 : normals[i3];
    let ny = normals[i3 + 1];
    let nz = normals[i3 + 2];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
      const inv = 1.0 / len;
      normals[i3] = nx * inv;
      normals[i3 + 1] = ny * inv;
      normals[i3 + 2] = nz * inv;
    } else {
      normals[i3] = 0.0;
      normals[i3 + 1] = 0.0;
      normals[i3 + 2] = 1.0;
    }
  }

  return normals;
}

/**
 * Triangulates an All-Quad index array into CCW triangles [a, b, c, a, c, d],
 * splitting symmetrically across x = 0 so left and right halves have mirror-symmetric diagonals.
 */
export function quadsToTriangles(quadsInput, vertices = null) {
  const quads = normalizeQuadArray(quadsInput);
  const qCount = (quads.length / 4) | 0;
  const tris = new Uint32Array(qCount * 6);
  let ptr = 0;
  for (let q = 0; q < qCount; q++) {
    const a = quads[q * 4];
    const b = quads[q * 4 + 1];
    const c = quads[q * 4 + 2];
    const d = quads[q * 4 + 3];

    // Choose shorter diagonal (or mirror-consistent diagonal) to prevent quad warp shading artifacts
    let splitAC = true;
    if (vertices) {
      const dAC2 =
        Math.pow(vertices[a * 3] - vertices[c * 3], 2) +
        Math.pow(vertices[a * 3 + 1] - vertices[c * 3 + 1], 2) +
        Math.pow(vertices[a * 3 + 2] - vertices[c * 3 + 2], 2);
      const dBD2 =
        Math.pow(vertices[b * 3] - vertices[d * 3], 2) +
        Math.pow(vertices[b * 3 + 1] - vertices[d * 3 + 1], 2) +
        Math.pow(vertices[b * 3 + 2] - vertices[d * 3 + 2], 2);
      if (dBD2 + 1e-10 < dAC2) splitAC = false;
    }

    if (splitAC) {
      tris[ptr++] = a; tris[ptr++] = b; tris[ptr++] = c;
      tris[ptr++] = a; tris[ptr++] = c; tris[ptr++] = d;
    } else {
      tris[ptr++] = a; tris[ptr++] = b; tris[ptr++] = d;
      tris[ptr++] = b; tris[ptr++] = c; tris[ptr++] = d;
    }
  }
  return tris;
}

/**
 * Single Catmull-Clark Subdivision step over shared topology, synchronously subdividing:
 * - primary `vertices`
 * - all `morphTargets` (exact 1-to-1 vertex topology)
 * - `uvs` and custom `attributes` (zone weights, etc.)
 * - semi-sharp `creaseEdges` (DeRose et al. rules: s -> max(0, s - 1))
 */
function subdivideStep(state) {
  const {
    posChannels,
    uvs,
    attrChannels,
    quads,
    creaseEdges,
    midlineFlags
  } = state;

  const basePos = posChannels[0].array;
  const numV = (basePos.length / 3) | 0;
  const numQ = (quads.length / 4) | 0;

  // 1. Build unique undirected edge table & vertex-to-face / vertex-to-edge incidence
  const edgeMap = new Map();
  const edgeV0 = [];
  const edgeV1 = [];
  const edgeF0 = [];
  const edgeF1 = [];
  const edgeSharp = [];
  const quadEdges = new Int32Array(numQ * 4);

  const vertFaceCounts = new Int32Array(numV);
  for (let i = 0; i < quads.length; i++) {
    vertFaceCounts[quads[i]]++;
  }
  const vertFaceOff = new Int32Array(numV + 1);
  for (let v = 0; v < numV; v++) vertFaceOff[v + 1] = vertFaceOff[v] + vertFaceCounts[v];
  const vertFaces = new Int32Array(vertFaceOff[numV]);
  const vfCursor = new Int32Array(vertFaceOff);

  const getEdgeKey = (u, v) => {
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    return lo * numV + hi;
  };

  for (let q = 0; q < numQ; q++) {
    const q4 = q * 4;
    for (let k = 0; k < 4; k++) {
      const u = quads[q4 + k];
      const v = quads[q4 + ((k + 1) & 3)];
      vertFaces[vfCursor[u]++] = q;

      const key = getEdgeKey(u, v);
      let eIdx = edgeMap.get(key);
      if (eIdx === undefined) {
        eIdx = edgeV0.length;
        edgeMap.set(key, eIdx);
        edgeV0.push(u < v ? u : v);
        edgeV1.push(u < v ? v : u);
        edgeF0.push(q);
        edgeF1.push(-1);
        edgeSharp.push(0.0);
      } else if (edgeF1[eIdx] === -1) {
        edgeF1[eIdx] = q;
      }
      quadEdges[q4 + k] = eIdx;
    }
  }

  for (let i = 0; i < creaseEdges.length; i++) {
    const ce = creaseEdges[i];
    const eIdx = edgeMap.get(getEdgeKey(ce[0], ce[1]));
    if (eIdx !== undefined && ce[2] > edgeSharp[eIdx]) {
      edgeSharp[eIdx] = ce[2];
    }
  }

  const numE = edgeV0.length;
  const vertEdgeCounts = new Int32Array(numV);
  for (let e = 0; e < numE; e++) {
    vertEdgeCounts[edgeV0[e]]++;
    vertEdgeCounts[edgeV1[e]]++;
  }
  const vertEdgeOff = new Int32Array(numV + 1);
  for (let v = 0; v < numV; v++) vertEdgeOff[v + 1] = vertEdgeOff[v] + vertEdgeCounts[v];
  const vertEdges = new Int32Array(vertEdgeOff[numV]);
  const veCursor = new Int32Array(vertEdgeOff);
  for (let e = 0; e < numE; e++) {
    vertEdges[veCursor[edgeV0[e]]++] = e;
    vertEdges[veCursor[edgeV1[e]]++] = e;
  }

  // New vertex layout:
  // [0 .. numV - 1]                  : refined original vertices
  // [numV .. numV + numQ - 1]        : face points
  // [numV + numQ .. numV + numQ + numE - 1] : edge points
  const newNumV = numV + numQ + numE;
  const faceBase = numV;
  const edgeBase = numV + numQ;

  // Midline flags propagation
  let nextMidline = null;
  if (midlineFlags) {
    nextMidline = new Uint8Array(newNumV);
    for (let v = 0; v < numV; v++) {
      if (midlineFlags[v]) nextMidline[v] = 1;
    }
    for (let e = 0; e < numE; e++) {
      if (midlineFlags[edgeV0[e]] && midlineFlags[edgeV1[e]]) {
        nextMidline[edgeBase + e] = 1;
      }
    }
  }

  // Helper to subdivide any k-component channel using exact Catmull-Clark weights
  const subdivideChannel = (src, itemSize, applySmoothVertexRule, respectCreases, clampMidlineX) => {
    const dst = new Float32Array(newNumV * itemSize);

    // A) Face Points: F_q = (v0 + v1 + v2 + v3) * 0.25
    for (let q = 0; q < numQ; q++) {
      const q4 = q * 4;
      const a = quads[q4] * itemSize;
      const b = quads[q4 + 1] * itemSize;
      const c = quads[q4 + 2] * itemSize;
      const d = quads[q4 + 3] * itemSize;
      const outOff = (faceBase + q) * itemSize;
      for (let k = 0; k < itemSize; k++) {
        dst[outOff + k] = 0.25 * (src[a + k] + src[b + k] + src[c + k] + src[d + k]);
      }
    }

    // B) Edge Points: boundary / sharp -> midpoint; interior smooth -> (v0 + v1 + F0 + F1) * 0.25
    for (let e = 0; e < numE; e++) {
      const uOff = edgeV0[e] * itemSize;
      const vOff = edgeV1[e] * itemSize;
      const f0 = edgeF0[e];
      const f1 = edgeF1[e];
      const outOff = (edgeBase + e) * itemSize;

      if (f1 === -1 || !applySmoothVertexRule) {
        for (let k = 0; k < itemSize; k++) {
          dst[outOff + k] = 0.5 * (src[uOff + k] + src[vOff + k]);
        }
      } else {
        const sAlpha = respectCreases ? clamp01(edgeSharp[e]) : 0.0;
        const f0Off = (faceBase + f0) * itemSize;
        const f1Off = (faceBase + f1) * itemSize;
        for (let k = 0; k < itemSize; k++) {
          const mid = 0.5 * (src[uOff + k] + src[vOff + k]);
          const smooth = 0.25 * (src[uOff + k] + src[vOff + k] + dst[f0Off + k] + dst[f1Off + k]);
          dst[outOff + k] = smooth + (mid - smooth) * sAlpha;
        }
      }

      if (clampMidlineX && nextMidline && nextMidline[edgeBase + e]) {
        dst[outOff] = 0.0;
      }
    }

    // C) Vertex Points
    for (let v = 0; v < numV; v++) {
      const vOff = v * itemSize;
      if (!applySmoothVertexRule) {
        // Linear/bilinear interpolation fallback for UVs if desired, or smooth boundary-preserving
        for (let k = 0; k < itemSize; k++) dst[vOff + k] = src[vOff + k];
        continue;
      }

      const eStart = vertEdgeOff[v];
      const eEnd = vertEdgeOff[v + 1];
      const fStart = vertFaceOff[v];
      const fEnd = vertFaceOff[v + 1];
      const nFaces = fEnd - fStart;
      const nEdges = eEnd - eStart;

      // Count boundary edges incident to v
      let bCount = 0;
      let bNb0 = -1, bNb1 = -1;
      let cCount = 0;
      let cNb0 = -1, cNb1 = -1;
      let cSharpSum = 0.0;

      for (let p = eStart; p < eEnd; p++) {
        const e = vertEdges[p];
        const nb = edgeV0[e] === v ? edgeV1[e] : edgeV0[e];
        if (edgeF1[e] === -1) {
          if (bCount === 0) bNb0 = nb;
          else if (bCount === 1) bNb1 = nb;
          bCount++;
        } else if (respectCreases && edgeSharp[e] > 0.0) {
          if (cCount === 0) cNb0 = nb;
          else if (cCount === 1) cNb1 = nb;
          cCount++;
          cSharpSum += clamp01(edgeSharp[e]);
        }
      }

      if (bCount > 0 || nFaces !== nEdges || nFaces < 3) {
        // Boundary vertex rule: cubic B-spline 1/8 - 6/8 - 1/8 along open boundary
        if (bCount === 2 && cCount === 0) {
          const nb0Off = bNb0 * itemSize;
          const nb1Off = bNb1 * itemSize;
          for (let k = 0; k < itemSize; k++) {
            dst[vOff + k] = 0.125 * (src[nb0Off + k] + src[nb1Off + k]) + 0.75 * src[vOff + k];
          }
        } else {
          for (let k = 0; k < itemSize; k++) dst[vOff + k] = src[vOff + k];
        }
      } else {
        // Exact Catmull-Clark interior smooth rule:
        // V_smooth = (sum(F_q) + sum(P[nb])) / (n * n) + ((n - 2) / n) * P[v]
        const n = nFaces;
        const invN2 = 1.0 / (n * n);
        const selfW = (n - 2.0) / n;

        for (let k = 0; k < itemSize; k++) {
          let fSum = 0.0;
          for (let fp = fStart; fp < fEnd; fp++) {
            fSum += dst[(faceBase + vertFaces[fp]) * itemSize + k];
          }
          let nbSum = 0.0;
          for (let ep = eStart; ep < eEnd; ep++) {
            const e = vertEdges[ep];
            const nb = edgeV0[e] === v ? edgeV1[e] : edgeV0[e];
            nbSum += src[nb * itemSize + k];
          }
          const smoothVal = (fSum + nbSum) * invN2 + selfW * src[vOff + k];

          if (cCount === 2) {
            const sAvg = 0.5 * cSharpSum;
            const creaseVal = 0.125 * (src[cNb0 * itemSize + k] + src[cNb1 * itemSize + k]) + 0.75 * src[vOff + k];
            dst[vOff + k] = smoothVal + (creaseVal - smoothVal) * sAvg;
          } else if (cCount >= 3) {
            const sAvg = clamp01(cSharpSum / cCount);
            dst[vOff + k] = smoothVal + (src[vOff + k] - smoothVal) * sAvg;
          } else {
            // cCount === 0 or cCount === 1 (dart smoothly terminates crease)
            dst[vOff + k] = smoothVal;
          }
        }
      }

      if (clampMidlineX && nextMidline && nextMidline[v]) {
        dst[vOff] = 0.0;
      }
    }

    return dst;
  };

  const nextPosChannels = posChannels.map((ch) => ({
    name: ch.name,
    symmetric: ch.symmetric,
    array: subdivideChannel(ch.array, 3, true, true, ch.symmetric)
  }));

  // Subdivide UVs smoothly along interior while keeping boundary & creases distortion-free
  const nextUvs = uvs ? subdivideChannel(uvs, 2, true, true, false) : null;

  const nextAttrChannels = attrChannels.map((attr) => ({
    name: attr.name,
    itemSize: attr.itemSize,
    sharpWithCrease: attr.sharpWithCrease,
    array: subdivideChannel(attr.array, attr.itemSize, true, attr.sharpWithCrease, false)
  }));

  // 4. Emit 4 CCW child quads per parent quad
  const nextQuads = new Int32Array(numQ * 16);
  let qOut = 0;
  for (let q = 0; q < numQ; q++) {
    const q4 = q * 4;
    const v0 = quads[q4];
    const v1 = quads[q4 + 1];
    const v2 = quads[q4 + 2];
    const v3 = quads[q4 + 3];

    const e01 = edgeBase + quadEdges[q4];
    const e12 = edgeBase + quadEdges[q4 + 1];
    const e23 = edgeBase + quadEdges[q4 + 2];
    const e30 = edgeBase + quadEdges[q4 + 3];
    const fq = faceBase + q;

    // Child 0 (corner v0)
    nextQuads[qOut++] = v0; nextQuads[qOut++] = e01; nextQuads[qOut++] = fq; nextQuads[qOut++] = e30;
    // Child 1 (corner v1)
    nextQuads[qOut++] = e01; nextQuads[qOut++] = v1; nextQuads[qOut++] = e12; nextQuads[qOut++] = fq;
    // Child 2 (corner v2)
    nextQuads[qOut++] = fq; nextQuads[qOut++] = e12; nextQuads[qOut++] = v2; nextQuads[qOut++] = e23;
    // Child 3 (corner v3)
    nextQuads[qOut++] = e30; nextQuads[qOut++] = fq; nextQuads[qOut++] = e23; nextQuads[qOut++] = v3;
  }

  // 5. Propagate semi-sharp creases (s_child = s - 1) to child edges
  const nextCreases = [];
  for (let e = 0; e < numE; e++) {
    const nextS = edgeSharp[e] - 1.0;
    if (nextS > 1e-4) {
      const ep = edgeBase + e;
      nextCreases.push([edgeV0[e], ep, nextS]);
      nextCreases.push([ep, edgeV1[e], nextS]);
    }
  }

  return {
    posChannels: nextPosChannels,
    uvs: nextUvs,
    attrChannels: nextAttrChannels,
    quads: nextQuads,
    creaseEdges: nextCreases,
    midlineFlags: nextMidline
  };
}

/**
 * Main Catmull-Clark Subdivision entry point.
 *
 * @param {Float32Array|number[]} vertices - Base Control Cage positions (3 * V)
 * @param {Int32Array|number[]|number[][]} quads - All-Quad Control Cage indices (4 * Q, CCW outward)
 * @param {Float32Array|number[]|null} uvs - Vertex UVs (2 * V)
 * @param {number} levels - Subdivision levels (default 2)
 * @param {Array<[number, number, number?]>} creaseEdges - Crease edge list [v0, v1, sharpness=2.0]
 * @param {Object} options - Optional { morphTargets, attributes, midlineFlags, computeMorphNormals }
 */
export function subdivideCatmullClark(
  vertices,
  quads,
  uvs = null,
  levels = 2,
  creaseEdges = [],
  options = {}
) {
  const {
    morphTargets = {},
    attributes = {},
    midlineFlags = null,
    computeMorphNormals = false
  } = options;

  const baseVerts = vertices instanceof Float32Array ? vertices : new Float32Array(vertices);
  const baseQuads = normalizeQuadArray(quads);
  const baseUvs = uvs ? (uvs instanceof Float32Array ? uvs : new Float32Array(uvs)) : null;

  const posChannels = [
    { name: '__base__', symmetric: !!midlineFlags, array: baseVerts }
  ];

  const morphOrder = [];
  if (Array.isArray(morphTargets)) {
    for (let i = 0; i < morphTargets.length; i++) {
      const m = morphTargets[i];
      const arr = m instanceof Float32Array ? m : new Float32Array(m.array || m);
      const name = m.name || `morph_${i}`;
      morphOrder.push(name);
      posChannels.push({
        name,
        symmetric: m.symmetric !== undefined ? !!m.symmetric : false,
        array: arr
      });
    }
  } else {
    for (const [name, m] of Object.entries(morphTargets)) {
      const isTypedOrArr = ArrayBuffer.isView(m) || Array.isArray(m);
      const arrSrc = isTypedOrArr ? m : m.array;
      const arr = arrSrc instanceof Float32Array ? arrSrc : new Float32Array(arrSrc);
      morphOrder.push(name);
      posChannels.push({
        name,
        symmetric: (!isTypedOrArr && m.symmetric !== undefined) ? !!m.symmetric : false,
        array: arr
      });
    }
  }

  const attrChannels = [];
  for (const [name, spec] of Object.entries(attributes)) {
    const arrSrc = spec.array || spec;
    attrChannels.push({
      name,
      itemSize: spec.itemSize || 1,
      sharpWithCrease: !!spec.sharpWithCrease,
      array: arrSrc instanceof Float32Array ? arrSrc : new Float32Array(arrSrc)
    });
  }

  const normalizedCreases = creaseEdges.map((ce) => [
    ce[0],
    ce[1],
    ce.length > 2 ? ce[2] : 2.0
  ]);

  let curState = {
    posChannels,
    uvs: baseUvs,
    attrChannels,
    quads: baseQuads,
    creaseEdges: normalizedCreases,
    midlineFlags
  };

  for (let lv = 0; lv < levels; lv++) {
    curState = subdivideStep(curState);
  }

  const finalVertices = curState.posChannels[0].array;
  const finalQuads = curState.quads;
  const finalMidline = curState.midlineFlags;
  const normals = computeQuadOutwardNormals(finalVertices, finalQuads, finalMidline);
  const triangles = quadsToTriangles(finalQuads, finalVertices);

  const subdividedMorphs = {};
  const subdividedMorphNormals = {};
  for (let i = 1; i < curState.posChannels.length; i++) {
    const ch = curState.posChannels[i];
    subdividedMorphs[ch.name] = ch.array;
    if (computeMorphNormals || ch.name === 'maskForm') {
      subdividedMorphNormals[ch.name] = computeQuadOutwardNormals(
        ch.array,
        finalQuads,
        ch.symmetric ? finalMidline : null
      );
    }
  }

  const subdividedAttributes = {};
  for (const attr of curState.attrChannels) {
    subdividedAttributes[attr.name] = {
      array: attr.array,
      itemSize: attr.itemSize
    };
  }

  return {
    vertices: finalVertices,
    normals,
    uvs: curState.uvs,
    quads: finalQuads,
    indices: triangles,
    morphTargets: subdividedMorphs,
    morphNormals: subdividedMorphNormals,
    attributes: subdividedAttributes,
    midlineFlags: finalMidline,
    vertexCount: (finalVertices.length / 3) | 0,
    quadCount: (finalQuads.length / 4) | 0
  };
}
