import * as THREE from 'three';
import { computeAccurateMeshWorldBox } from './rig-adapter.js';

// ======================================================
// GLB Material & Green Rubber Mask Shader Tuner
// ======================================================
// - Normal form: dark brown/black hair tint, transparent glasses lenses (opacity ~0.18, depthWrite: false),
//   clean alphaTest/transparent eyelashes & stockings with no black halo edges.
// - Mask form: dark brown-black hair, vivid red iris (0xe61919, roughness 0.08),
//   MeshPhysicalMaterial + onBeforeCompile green glossy rubber mask (roughness ~0.18, clearcoat ~0.85)
//   covering face + ears in green with a crisp jawline/chin cutoff so green NEVER bleeds onto the neck.

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();
const _headScale = new THREE.Vector3();
const _restHeadQuatInv = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _invDeltaMatrix = new THREE.Matrix4();
const _tmpMatA = new THREE.Matrix4();
const _tmpMatB = new THREE.Matrix4();

function isHairMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('hair');
}

function isGlassesMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('glasses') || s.includes('megane');
}

function isGlassesLensMesh(mesh, name, matName) {
  const lower = `${name} ${matName}`.toLowerCase();
  if (lower.includes('lens') || lower.includes('_r.') || lower.endsWith('_r')) return true;
  // In Honey Select 2, lens mesh has far fewer vertices than the frame
  const vCount = mesh?.geometry?.attributes?.position?.count || 0;
  return vCount > 0 && vCount < 600;
}

function isEyelashMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('eyelash') || s.includes('lash');
}

function isEyeIrisMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('eyebase') || s.includes('eyelacrimal') || s.includes('iris') || s.includes('cornea');
}

function isStockingMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('panst') || s.includes('stocking') || s.includes('tights');
}

function isHeadMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('o_head') || /(^|_)head(\.|$|_)/.test(name.toLowerCase());
}

function isBodySkinMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('o_body') || s.includes('body_cf');
}

// [LOCKED: ELBOW_STANDARD] Approved Hybrid DQS-LBS (~0.55-0.60) + Anatomical Elbow Sculpting + Crease Micro-AO — do not modify
// Balanced Hybrid DQS-LBS weight calibrated on real o_body_cf.001 elbow/knee/Body-Growth vertices
// across both kead_before.glb and kead_after.glb (eliminates Pure DQS joint bulging without LBS V-pinch).
const DEFAULT_HYBRID_DQS_WEIGHT = 0.57;

function createElbowSculptUniforms(elbowCfg = null) {
  return {
    uElbowBendL: { value: 0.0 },
    uElbowBendR: { value: 0.0 },
    uElbowArmRadiusL: { value: elbowCfg?.armRadiusL ?? 0.0255 },
    uElbowArmRadiusR: { value: elbowCfg?.armRadiusR ?? 0.0255 },
    uElbowBindUnitsPerM: { value: elbowCfg?.bindUnitsPerMeter ?? 0.08376 },
    uElbowPostUnitsPerM: { value: elbowCfg?.postSkinUnitsPerMeter ?? 0.08376 },
    uElbowPivotBindL: { value: (elbowCfg?.pivotBindL || new THREE.Vector3(0.032, 0.122, -0.003)).clone() },
    uElbowAxisUBindL: { value: (elbowCfg?.axisUBindL || new THREE.Vector3(1, 0, 0)).clone() },
    uElbowAxisIBindL: { value: (elbowCfg?.axisIBindL || new THREE.Vector3(0, 0, 1)).clone() },
    uElbowPivotBindR: { value: (elbowCfg?.pivotBindR || new THREE.Vector3(-0.032, 0.122, -0.003)).clone() },
    uElbowAxisUBindR: { value: (elbowCfg?.axisUBindR || new THREE.Vector3(-1, 0, 0)).clone() },
    uElbowAxisIBindR: { value: (elbowCfg?.axisIBindR || new THREE.Vector3(0, 0, 1)).clone() },
    uElbowLiveOutDirL: { value: new THREE.Vector3(0, 1, 0) },
    uElbowLiveTanDirL: { value: new THREE.Vector3(1, 0, 0) },
    uElbowLiveOutDirR: { value: new THREE.Vector3(0, 1, 0) },
    uElbowLiveTanDirR: { value: new THREE.Vector3(-1, 0, 0) }
  };
}

const DQS_PARS_GLSL = `
#ifdef USE_SKINNING
uniform float uDqsWeight;
uniform float uElbowBendL;
uniform float uElbowBendR;
uniform float uElbowArmRadiusL;
uniform float uElbowArmRadiusR;
uniform float uElbowBindUnitsPerM;
uniform float uElbowPostUnitsPerM;
uniform vec3 uElbowPivotBindL;
uniform vec3 uElbowAxisUBindL;
uniform vec3 uElbowAxisIBindL;
uniform vec3 uElbowPivotBindR;
uniform vec3 uElbowAxisUBindR;
uniform vec3 uElbowAxisIBindR;
uniform vec3 uElbowLiveOutDirL;
uniform vec3 uElbowLiveTanDirL;
uniform vec3 uElbowLiveOutDirR;
uniform vec3 uElbowLiveTanDirR;
#ifdef USE_ELBOW_CREASE_AO
varying float vElbowCreaseAO;
#endif

void dqsMat4ToDQ( const in mat4 m, out vec4 qr, out vec4 qd, out mat4 rigidMat, out float maxScaleDev ) {
  float sx = max( length( m[0].xyz ), 1e-6 );
  float sy = max( length( m[1].xyz ), 1e-6 );
  float sz = max( length( m[2].xyz ), 1e-6 );
  vec3 r0 = m[0].xyz / sx;
  vec3 r1 = m[1].xyz / sy;
  vec3 r2 = m[2].xyz / sz;
  if ( dot( cross( r0, r1 ), r2 ) < 0.0 ) {
    r2 = -r2;
    sz = -sz;
  }
  // Exact orthonormal SO(3) rotation basis even under tiny numerical drift
  r1 = normalize( r1 - dot( r0, r1 ) * r0 );
  r2 = cross( r0, r1 );
  maxScaleDev = max( abs( sx - 1.0 ), max( abs( sy - 1.0 ), abs( sz - 1.0 ) ) );

  vec3 t = m[3].xyz;
  rigidMat = mat4(
    vec4( r0, 0.0 ),
    vec4( r1, 0.0 ),
    vec4( r2, 0.0 ),
    vec4( t, 1.0 )
  );

  float m00 = r0.x, m10 = r0.y, m20 = r0.z;
  float m01 = r1.x, m11 = r1.y, m21 = r1.z;
  float m02 = r2.x, m12 = r2.y, m22 = r2.z;
  float tr = m00 + m11 + m22;
  if ( tr > 0.0 ) {
    float s = 2.0 * sqrt( max( tr + 1.0, 1e-8 ) );
    qr = vec4( ( m21 - m12 ) / s, ( m02 - m20 ) / s, ( m10 - m01 ) / s, 0.25 * s );
  } else if ( m00 > m11 && m00 > m22 ) {
    float s = 2.0 * sqrt( max( 1.0 + m00 - m11 - m22, 1e-8 ) );
    qr = vec4( 0.25 * s, ( m01 + m10 ) / s, ( m02 + m20 ) / s, ( m21 - m12 ) / s );
  } else if ( m11 > m22 ) {
    float s = 2.0 * sqrt( max( 1.0 + m11 - m00 - m22, 1e-8 ) );
    qr = vec4( ( m01 + m10 ) / s, 0.25 * s, ( m12 + m21 ) / s, ( m02 - m20 ) / s );
  } else {
    float s = 2.0 * sqrt( max( 1.0 + m22 - m00 - m11, 1e-8 ) );
    qr = vec4( ( m02 + m20 ) / s, ( m12 + m21 ) / s, 0.25 * s, ( m10 - m01 ) / s );
  }
  qr = normalize( qr );

  qd = vec4(
    0.5 * ( qr.w * t + cross( t, qr.xyz ) ),
    -0.5 * dot( t, qr.xyz )
  );
}

vec3 dqsRotate( const in vec4 q, const in vec3 v ) {
  return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v );
}

void dqsEvalElbowSculptSide(
  const in vec3 bindPos,
  const in float elbowBend,
  const in float armRadiusM,
  const in vec3 pivotBind,
  const in vec3 axisUBind,
  const in vec3 axisIBind,
  const in vec3 liveOutDir,
  const in vec3 liveTanDir,
  inout vec3 outDisp,
  inout vec3 outNormTilt,
  inout float outAO
) {
  if ( elbowBend <= 0.02 ) return;
  float rArm = max( armRadiusM, 0.018 );
  float invBindScale = 1.0 / max( uElbowBindUnitsPerM, 1e-5 );
  vec3 relM = ( bindPos - pivotBind ) * invBindScale;
  float s = dot( relM, axisUBind );
  float maxSpan = rArm * 2.25;
  if ( abs( s ) >= maxSpan ) return;

  float inOutM = dot( relM, axisIBind );
  vec3 axisLBind = cross( axisUBind, axisIBind );
  float latM = dot( relM, axisLBind );
  float radM = length( vec2( inOutM, latM ) );
  if ( radM >= rArm * 2.65 || radM < 1e-5 ) return;

  float cosInner = inOutM / radM;
  float cosOuter = -cosInner;
  float absLatFrac = abs( latM ) / radM;

  // 1. Outer Olecranon Peak: slim crisp bony ridge (~0.155 * armRadius, ~30% leaner than v4, narrow pow 5.5 cone)
  if ( cosOuter > 0.0 && elbowBend > 0.24 ) {
    float tTip = smoothstep( 0.24, 0.78, elbowBend );
    float tipHalfLen = rArm * 1.15;
    float sTip = s - rArm * 0.08;
    float uTip = sTip / tipHalfLen;
    if ( abs( uTip ) < 1.0 ) {
      float oneMinus = 1.0 - uTip * uTip;
      float longTip = oneMinus * oneMinus;
      float dLongDs = ( -4.0 * uTip * oneMinus ) / tipHalfLen;
      float angTip = pow( cosOuter, 5.5 );
      float wTip = tTip * longTip * angTip;
      float tipAmp = rArm * 0.155;
      outDisp += liveOutDir * ( tipAmp * wTip * uElbowPostUnitsPerM );
      outDisp += liveTanDir * ( -sTip * 0.20 * wTip * uElbowPostUnitsPerM );
      // Convex bony ridge normal tilt so studio lighting catches the crisp slender olecranon corner
      float dhDs = tipAmp * tTip * angTip * dLongDs;
      outNormTilt += liveTanDir * clamp( -dhDs * 2.4, -0.40, 0.40 );
    }
  }

  // 2. Lateral Side Trim (85-135 deg, 0 when straight): counteracts DQS lateral broadening for slender elbow (0.88x-0.98x)
  float latFlex = smoothstep( 0.56, 0.96, elbowBend );
  if ( latFlex > 1e-4 && absLatFrac > 0.18 ) {
    float uLat = s / ( rArm * 1.55 );
    if ( abs( uLat ) < 1.0 ) {
      float omLat = 1.0 - uLat * uLat;
      float longLat = omLat * omLat;
      float angLat = pow( smoothstep( 0.18, 0.95, absLatFrac ), 1.4 );
      vec3 liveLatDir = cross( liveOutDir, liveTanDir );
      float llLen = length( liveLatDir );
      if ( llLen > 1e-5 ) {
        liveLatDir /= llLen;
        float signLat = latM >= 0.0 ? 1.0 : -1.0;
        float trimAmp = rArm * 0.095;
        outDisp += liveLatDir * ( -signLat * trimAmp * latFlex * longLat * angLat * uElbowPostUnitsPerM );
      }
    }
  }

  // 3. Inner Cubital V-Crease (~0.195 * armRadius) + Deep-Bend Inner Flanking Compression (>85 deg) + Anti-Intersection
  if ( cosInner > 0.0 ) {
    float tCrease = smoothstep( 0.16, 0.80, elbowBend );
    float creaseHalfLen = rArm * 0.78;
    float sCrease = s + rArm * 0.06;
    float uV = sCrease / creaseHalfLen;
    float angV = pow( cosInner, 4.0 );
    if ( abs( uV ) < 1.0 ) {
      float oneMinusV = 1.0 - uV * uV;
      float longV = oneMinusV * oneMinusV;
      float dLongVDs = ( -4.0 * uV * oneMinusV ) / creaseHalfLen;
      float wV = tCrease * longV * angV;
      float creaseAmp = rArm * 0.195;
      // Pull inner C-curve inward toward hinge (+liveOutDir) + converge into crisp V-fold
      outDisp += liveOutDir * ( creaseAmp * wV * uElbowPostUnitsPerM );
      outDisp += liveTanDir * ( -sCrease * 0.28 * wV * uElbowPostUnitsPerM );
      // Concave V-fold normal tilt so inner fold shades cleanly instead of looking flat
      float dVDs = creaseAmp * tCrease * angV * dLongVDs;
      outNormTilt += liveTanDir * clamp( dVDs * 2.0, -0.45, 0.45 );
    }

    float absSC = abs( sCrease );
    if ( absSC > rArm * 0.42 && absSC < rArm * 1.95 ) {
      float dPad = ( absSC - rArm * 0.95 ) / ( rArm * 0.48 );
      float padBell = exp( -dPad * dPad );
      float padWindow = smoothstep( rArm * 0.42, rArm * 0.72, absSC ) * ( 1.0 - smoothstep( rArm * 1.45, rArm * 1.95, absSC ) );
      float angPad = pow( cosInner, 2.5 );

      // Above 85 deg (elbowBend > 0.60), tuck inner flanking soft tissue 0.068*R toward arm axis so upper/forearm hug slenderly
      float innerCompress = smoothstep( 0.60, 0.96, elbowBend ) * padBell * padWindow * angPad;
      outDisp += liveOutDir * ( ( rArm * 0.068 ) * innerCompress * uElbowPostUnitsPerM );

      // Above 110 deg, biceps & forearm soft pads separate tangentially -> zero self-intersection up to 140 deg
      float contactSep = smoothstep( 0.74, 1.0, elbowBend ) * padBell * padWindow * angPad;
      float signSC = sCrease >= 0.0 ? 1.0 : -1.0;
      outDisp += liveTanDir * ( signSC * ( rArm * 0.16 ) * contactSep * uElbowPostUnitsPerM );
    }

    // Narrow inner V-crease AO mask (activates cleanly past ~65-70 deg, full at 105 deg+, 0% when straight)
    float uAO = sCrease / ( rArm * 0.88 );
    if ( abs( uAO ) < 1.0 ) {
      float omAO = 1.0 - uAO * uAO;
      float longAO = omAO * omAO;
      float sideAO = clamp( 1.25 * smoothstep( 0.32, 0.74, elbowBend ) * longAO * pow( cosInner, 3.0 ), 0.0, 1.0 );
      outAO = max( outAO, sideAO );
    }
  }
}
#endif
`;

const DQS_BASE_GLSL = `
#ifdef USE_SKINNING
  mat4 boneMatX = getBoneMatrix( skinIndex.x );
  mat4 boneMatY = getBoneMatrix( skinIndex.y );
  mat4 boneMatZ = getBoneMatrix( skinIndex.z );
  mat4 boneMatW = getBoneMatrix( skinIndex.w );

  mat4 dqsLbsMat = mat4( 0.0 );
  mat4 dqsLbsRigidMat = mat4( 0.0 );
  vec4 dqsBr = vec4( 0.0 );
  vec4 dqsBd = vec4( 0.0 );
  vec4 dqsRef = vec4( 0.0 );
  float dqsScaleDev = 0.0;
  float dqsWSum = 0.0;
  bool dqsHasRef = false;

  if ( skinWeight.x > 1e-5 ) {
    mat4 lm0 = bindMatrixInverse * boneMatX * bindMatrix;
    vec4 qr0, qd0; mat4 rm0; float sd0;
    dqsMat4ToDQ( lm0, qr0, qd0, rm0, sd0 );
    dqsRef = qr0;
    dqsHasRef = true;
    dqsLbsMat += skinWeight.x * lm0;
    dqsLbsRigidMat += skinWeight.x * rm0;
    dqsBr += skinWeight.x * qr0;
    dqsBd += skinWeight.x * qd0;
    if ( skinWeight.x > 0.02 ) dqsScaleDev = max( dqsScaleDev, sd0 );
    dqsWSum += skinWeight.x;
  }
  if ( skinWeight.y > 1e-5 ) {
    mat4 lm1 = bindMatrixInverse * boneMatY * bindMatrix;
    vec4 qr1, qd1; mat4 rm1; float sd1;
    dqsMat4ToDQ( lm1, qr1, qd1, rm1, sd1 );
    float sg1 = ( dqsHasRef && dot( qr1, dqsRef ) < 0.0 ) ? -1.0 : 1.0;
    if ( !dqsHasRef ) { dqsRef = qr1; dqsHasRef = true; }
    dqsLbsMat += skinWeight.y * lm1;
    dqsLbsRigidMat += skinWeight.y * rm1;
    dqsBr += ( skinWeight.y * sg1 ) * qr1;
    dqsBd += ( skinWeight.y * sg1 ) * qd1;
    if ( skinWeight.y > 0.02 ) dqsScaleDev = max( dqsScaleDev, sd1 );
    dqsWSum += skinWeight.y;
  }
  if ( skinWeight.z > 1e-5 ) {
    mat4 lm2 = bindMatrixInverse * boneMatZ * bindMatrix;
    vec4 qr2, qd2; mat4 rm2; float sd2;
    dqsMat4ToDQ( lm2, qr2, qd2, rm2, sd2 );
    float sg2 = ( dqsHasRef && dot( qr2, dqsRef ) < 0.0 ) ? -1.0 : 1.0;
    if ( !dqsHasRef ) { dqsRef = qr2; dqsHasRef = true; }
    dqsLbsMat += skinWeight.z * lm2;
    dqsLbsRigidMat += skinWeight.z * rm2;
    dqsBr += ( skinWeight.z * sg2 ) * qr2;
    dqsBd += ( skinWeight.z * sg2 ) * qd2;
    if ( skinWeight.z > 0.02 ) dqsScaleDev = max( dqsScaleDev, sd2 );
    dqsWSum += skinWeight.z;
  }
  if ( skinWeight.w > 1e-5 ) {
    mat4 lm3 = bindMatrixInverse * boneMatW * bindMatrix;
    vec4 qr3, qd3; mat4 rm3; float sd3;
    dqsMat4ToDQ( lm3, qr3, qd3, rm3, sd3 );
    float sg3 = ( dqsHasRef && dot( qr3, dqsRef ) < 0.0 ) ? -1.0 : 1.0;
    if ( !dqsHasRef ) { dqsRef = qr3; dqsHasRef = true; }
    dqsLbsMat += skinWeight.w * lm3;
    dqsLbsRigidMat += skinWeight.w * rm3;
    dqsBr += ( skinWeight.w * sg3 ) * qr3;
    dqsBd += ( skinWeight.w * sg3 ) * qd3;
    if ( skinWeight.w > 0.02 ) dqsScaleDev = max( dqsScaleDev, sd3 );
    dqsWSum += skinWeight.w;
  }

  float dqsLen = length( dqsBr );
  vec4 dqsQr = vec4( 0.0, 0.0, 0.0, 1.0 );
  vec3 dqsTrans = vec3( 0.0 );
  float dqsEffWeight = 0.0;
  if ( dqsWSum <= 1e-5 ) {
    dqsLbsMat = mat4( 1.0 );
    dqsLbsRigidMat = mat4( 1.0 );
  } else if ( dqsLen > 1e-5 ) {
    dqsQr = dqsBr / dqsLen;
    vec4 dqsQd = dqsBd / dqsLen;
    // Exact Plucker renormalization (dot(qr, qd) == 0)
    dqsQd -= dot( dqsQr, dqsQd ) * dqsQr;
    dqsTrans = 2.0 * ( dqsQr.w * dqsQd.xyz - dqsQd.w * dqsQr.xyz + cross( dqsQr.xyz, dqsQd.xyz ) );
    // Keep 100% uDqsWeight on all unscaled joints (elbows, knees, wrists, shoulders) while
    // smoothly fading to exact pivot-safe LBS on strongly scaled Body Growth bones (1.22x-1.48x).
    float scaleAtten = 1.0 - smoothstep( 0.08, 0.24, dqsScaleDev );
    dqsEffWeight = clamp( uDqsWeight, 0.0, 1.0 ) * scaleAtten;
  }

  vec3 dqsElbowDisp = vec3( 0.0 );
  vec3 dqsElbowNormTilt = vec3( 0.0 );
  float dqsElbowAO = 0.0;
  dqsEvalElbowSculptSide(
    position, uElbowBendL, uElbowArmRadiusL, uElbowPivotBindL, uElbowAxisUBindL, uElbowAxisIBindL,
    uElbowLiveOutDirL, uElbowLiveTanDirL, dqsElbowDisp, dqsElbowNormTilt, dqsElbowAO
  );
  dqsEvalElbowSculptSide(
    position, uElbowBendR, uElbowArmRadiusR, uElbowPivotBindR, uElbowAxisUBindR, uElbowAxisIBindR,
    uElbowLiveOutDirR, uElbowLiveTanDirR, dqsElbowDisp, dqsElbowNormTilt, dqsElbowAO
  );
  #ifdef USE_ELBOW_CREASE_AO
    vElbowCreaseAO = dqsElbowAO;
  #endif
#endif
`;

const DQS_NORMAL_GLSL = `
#ifdef USE_SKINNING
  vec3 lbsNormal = ( dqsLbsMat * vec4( objectNormal, 0.0 ) ).xyz;
  float lbsNLen = length( lbsNormal );
  vec3 lbsNUnit = lbsNLen > 1e-6 ? ( lbsNormal / lbsNLen ) : objectNormal;
  vec3 dqsNUnit = normalize( dqsRotate( dqsQr, objectNormal ) );
  vec3 blendedNormal = mix( lbsNUnit, dqsNUnit, dqsEffWeight ) + dqsElbowNormTilt;
  float bnLen = length( blendedNormal );
  objectNormal = bnLen > 1e-6 ? ( blendedNormal / bnLen ) : dqsNUnit;
  #ifdef USE_TANGENT
    vec3 lbsTangent = ( dqsLbsMat * vec4( objectTangent, 0.0 ) ).xyz;
    float lbsTLen = length( lbsTangent );
    vec3 lbsTUnit = lbsTLen > 1e-6 ? ( lbsTangent / lbsTLen ) : objectTangent;
    vec3 dqsTUnit = normalize( dqsRotate( dqsQr, objectTangent ) );
    vec3 blendedTangent = mix( lbsTUnit, dqsTUnit, dqsEffWeight );
    // Gram-Schmidt re-orthogonalize tangent strictly against blendedNormal so normal maps stay crease-free
    blendedTangent -= objectNormal * dot( blendedTangent, objectNormal );
    float btLen = length( blendedTangent );
    objectTangent = btLen > 1e-6 ? ( blendedTangent / btLen ) : dqsTUnit;
  #endif
#endif
`;

const DQS_VERTEX_GLSL = `
#ifdef USE_SKINNING
  vec3 lbsPos = ( dqsLbsMat * vec4( transformed, 1.0 ) ).xyz;
  vec3 lbsRigidPos = ( dqsLbsRigidMat * vec4( transformed, 1.0 ) ).xyz;
  vec3 dqsRigidPos = dqsRotate( dqsQr, transformed ) + dqsTrans;
  // Pivot-safe Hybrid DQS-LBS + localized anatomical elbow sculpting (olecranon peak + inner V-crease)
  transformed = lbsPos + dqsEffWeight * ( dqsRigidPos - lbsRigidPos ) + dqsElbowDisp;
#endif
`;

/**
 * Patch a Three.js SkinnedMesh material to use Hybrid Dual-Quaternion / Linear Blend Skinning
 * + armRadius-calibrated Anatomical Elbow Sculpting (dqs-hybrid-elbow-sculpt-v4, uDqsWeight = 0.57),
 * with warm Crease Micro-AO (28-32% in inner V-crease at 100-130 deg, 0% when straight) on body skin.
 * Preserves Barefoot_Flat morph targets, PBR/SSS lighting, and Slow Morph clipping planes 100%.
 */
function applyDualQuaternionSkinning(mat, dqsWeight = DEFAULT_HYBRID_DQS_WEIGHT, opts = {}) {
  if (!mat || mat.userData?.__dqsApplied) return mat;
  mat.userData = mat.userData || {};
  mat.userData.__dqsApplied = true;
  const dqsUniform = { value: dqsWeight };
  const elbowUniforms = opts.elbowUniforms || createElbowSculptUniforms();
  const enableCreaseAO = !!opts.enableCreaseAO;
  mat.userData.dqsUniform = dqsUniform;
  mat.userData.elbowUniforms = elbowUniforms;

  const cacheTag = enableCreaseAO ? 'dqs-hybrid-elbow-sculpt-ao-v5' : 'dqs-hybrid-elbow-sculpt-v5';
  const prevCacheKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey.bind(mat) : null;
  mat.customProgramCacheKey = () => `${prevCacheKey ? prevCacheKey() + '|' : ''}${cacheTag}`;

  const prevCompile = typeof mat.onBeforeCompile === 'function' ? mat.onBeforeCompile.bind(mat) : null;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    if (
      shader.vertexShader.includes('#include <skinning_pars_vertex>') &&
      shader.vertexShader.includes('#include <skinbase_vertex>') &&
      shader.vertexShader.includes('#include <skinning_vertex>')
    ) {
      shader.uniforms.uDqsWeight = dqsUniform;
      Object.assign(shader.uniforms, elbowUniforms);
      const aoDefine = enableCreaseAO ? '#define USE_ELBOW_CREASE_AO\n' : '';
      shader.vertexShader = shader.vertexShader
        .replace('#include <skinning_pars_vertex>', `${aoDefine}#include <skinning_pars_vertex>\n${DQS_PARS_GLSL}`)
        .replace('#include <skinbase_vertex>', DQS_BASE_GLSL)
        .replace('#include <skinnormal_vertex>', DQS_NORMAL_GLSL)
        .replace('#include <skinning_vertex>', DQS_VERTEX_GLSL);

      if (enableCreaseAO) {
        // NOTE: Three.js does NOT define USE_SKINNING in fragment shaders — guard with USE_ELBOW_CREASE_AO!
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#define USE_ELBOW_CREASE_AO
            #include <common>
            #ifdef USE_ELBOW_CREASE_AO
            varying float vElbowCreaseAO;
            #endif`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            #ifdef USE_ELBOW_CREASE_AO
            float elbowCreaseF = clamp( vElbowCreaseAO, 0.0, 1.0 );
            diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.72, 0.64, 0.61 ), elbowCreaseF );
            #endif`
          )
          .replace(
            '#include <aomap_fragment>',
            `#include <aomap_fragment>
            #ifdef USE_ELBOW_CREASE_AO
            float elbowMicroAO = 1.0 - 0.28 * clamp( vElbowCreaseAO, 0.0, 1.0 );
            reflectedLight.indirectDiffuse *= elbowMicroAO;
            #if defined( USE_ENVMAP ) && defined( STANDARD )
              reflectedLight.indirectSpecular *= mix( 1.0, elbowMicroAO, 0.72 );
            #endif
            #endif`
          );
      }
    }
  };
  return mat;
}

const _weldPosA = new THREE.Vector3();
const _weldPosB = new THREE.Vector3();
const _weldNormA = new THREE.Vector3();
const _weldNormB = new THREE.Vector3();
const _weldNormMatH = new THREE.Matrix3();
const _weldNormMatB = new THREE.Matrix3();
const _weldNormMatHInv = new THREE.Matrix3();
const _weldNormMatBInv = new THREE.Matrix3();
const _sampleCol = new THREE.Color();

/**
 * Weld vertex normals across the coincident neck seam between o_head (bottom ring)
 * and o_body_cf.001 (top ring) in rest pose using a 7.5mm tolerance so every vertex
 * around the full 360-deg neck collar welds cleanly without missing pairs.
 * Returns { bodyRing, matchedBodyIndices } for exact per-vertex UV color sampling.
 */
function weldHeadBodyNeckSeamNormals(headMesh, bodyMesh) {
  const empty = { bodyRing: [], matchedBodyIndices: [] };
  if (!headMesh?.geometry || !bodyMesh?.geometry) return empty;

  const hPos = headMesh.geometry.attributes?.position;
  const hNorm = headMesh.geometry.attributes?.normal;
  const bPos = bodyMesh.geometry.attributes?.position;
  const bNorm = bodyMesh.geometry.attributes?.normal;
  if (!hPos || !hNorm || !bPos || !bNorm) return empty;

  headMesh.updateMatrixWorld(true);
  bodyMesh.updateMatrixWorld(true);
  _weldNormMatH.getNormalMatrix(headMesh.matrixWorld);
  _weldNormMatB.getNormalMatrix(bodyMesh.matrixWorld);
  _weldNormMatHInv.copy(_weldNormMatH).invert();
  _weldNormMatBInv.copy(_weldNormMatB).invert();

  // Measure world Y range of head bottom and body top to isolate only the neck boundary rings
  let headMinY = Infinity;
  for (let i = 0; i < hPos.count; i++) {
    _weldPosA.fromBufferAttribute(hPos, i).applyMatrix4(headMesh.matrixWorld);
    if (_weldPosA.y < headMinY) headMinY = _weldPosA.y;
  }
  let bodyMaxY = -Infinity;
  for (let i = 0; i < bPos.count; i++) {
    _weldPosB.fromBufferAttribute(bPos, i).applyMatrix4(bodyMesh.matrixWorld);
    if (_weldPosB.y > bodyMaxY) bodyMaxY = _weldPosB.y;
  }
  if (!Number.isFinite(headMinY) || !Number.isFinite(bodyMaxY)) return empty;

  const bandY = 0.095;
  const headRing = [];
  for (let i = 0; i < hPos.count; i++) {
    _weldPosA.fromBufferAttribute(hPos, i).applyMatrix4(headMesh.matrixWorld);
    if (_weldPosA.y <= headMinY + bandY) {
      headRing.push({ idx: i, x: _weldPosA.x, y: _weldPosA.y, z: _weldPosA.z });
    }
  }
  const bodyRing = [];
  for (let i = 0; i < bPos.count; i++) {
    _weldPosB.fromBufferAttribute(bPos, i).applyMatrix4(bodyMesh.matrixWorld);
    if (_weldPosB.y >= bodyMaxY - bandY) {
      bodyRing.push({ idx: i, x: _weldPosB.x, y: _weldPosB.y, z: _weldPosB.z });
    }
  }
  if (headRing.length === 0 || bodyRing.length === 0) return { bodyRing, matchedBodyIndices: [] };

  // Match coincident seam vertices with wider tolerance (~7.5mm in scaled world meters)
  const tolSq = 0.0075 * 0.0075;
  const matchedBodySet = new Set();
  let weldedCount = 0;

  for (let hi = 0; hi < headRing.length; hi++) {
    const hv = headRing[hi];
    let nearestB = null;
    let bestD2 = tolSq;
    const nearBs = [];
    for (let bi = 0; bi < bodyRing.length; bi++) {
      const bv = bodyRing[bi];
      const dx = hv.x - bv.x;
      const dy = hv.y - bv.y;
      const dz = hv.z - bv.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 <= tolSq) {
        nearBs.push(bv);
        if (d2 < bestD2) {
          bestD2 = d2;
          nearestB = bv;
        }
      }
    }
    if (!nearestB) continue;

    _weldNormA.fromBufferAttribute(hNorm, hv.idx).applyMatrix3(_weldNormMatH).normalize();
    let ax = _weldNormA.x;
    let ay = _weldNormA.y;
    let az = _weldNormA.z;
    for (let k = 0; k < nearBs.length; k++) {
      const bIdx = nearBs[k].idx;
      _weldNormB.fromBufferAttribute(bNorm, bIdx).applyMatrix3(_weldNormMatB).normalize();
      ax += _weldNormB.x;
      ay += _weldNormB.y;
      az += _weldNormB.z;
      matchedBodySet.add(bIdx);
    }
    const len = Math.hypot(ax, ay, az);
    if (len < 1e-6) continue;
    ax /= len; ay /= len; az /= len;

    // Write averaged world normal back to both o_head and matched o_body_cf.001 seam vertices
    _weldNormA.set(ax, ay, az).applyMatrix3(_weldNormMatHInv).normalize();
    hNorm.setXYZ(hv.idx, _weldNormA.x, _weldNormA.y, _weldNormA.z);

    _weldNormB.set(ax, ay, az).applyMatrix3(_weldNormMatBInv).normalize();
    for (let k = 0; k < nearBs.length; k++) {
      bNorm.setXYZ(nearBs[k].idx, _weldNormB.x, _weldNormB.y, _weldNormB.z);
    }
    weldedCount++;
  }

  if (weldedCount > 0) {
    hNorm.needsUpdate = true;
    bNorm.needsUpdate = true;
  }

  const matchedBodyIndices = Array.from(matchedBodySet);
  if (matchedBodyIndices.length === 0) {
    bodyRing.sort((a, b) => b.y - a.y);
    const take = Math.min(64, bodyRing.length);
    for (let i = 0; i < take; i++) matchedBodyIndices.push(bodyRing[i].idx);
  }
  return { bodyRing, matchedBodyIndices };
}

/**
 * Bake per-vertex Linear body neck skin colors from o_body_cf.001's actual texture map
 * onto o_head's `aBodyNeckColor` attribute (matched to the nearest body neck-seam vertices
 * around the full 360-deg collar), plus return exact body PBR parameters.
 */
function sampleAndBakePerVertexBodyNeckColor(headMesh, bodyMesh, matCfg, seamInfo) {
  const skinRough = matCfg?.neckSkinRoughness ?? matCfg?.skinRoughness ?? 0.56;
  const skinMetal = 0.02;
  const skinEnv = 1.0;
  const fallbackColor = new THREE.Color(matCfg?.neckSkinColor || '#e5b89e');

  const hPos = headMesh?.geometry?.attributes?.position || null;
  const ensureAttr = (r, g, b) => {
    if (!headMesh?.geometry || !hPos) return;
    const arr = new Float32Array(hPos.count * 3);
    for (let i = 0; i < hPos.count; i++) {
      arr[i * 3] = r;
      arr[i * 3 + 1] = g;
      arr[i * 3 + 2] = b;
    }
    headMesh.geometry.setAttribute('aBodyNeckColor', new THREE.BufferAttribute(arr, 3));
  };

  if (!bodyMesh || !headMesh || !hPos) {
    ensureAttr(fallbackColor.r, fallbackColor.g, fallbackColor.b);
    return { color: fallbackColor, roughness: skinRough, metalness: skinMetal, envMapIntensity: skinEnv, sampled: false };
  }

  const rawMat = Array.isArray(bodyMesh.material) ? bodyMesh.material[0] : bodyMesh.material;
  const matColor = rawMat?.color ? rawMat.color.clone() : new THREE.Color(0xffffff);
  const map = rawMat?.map || null;
  const uvAttr = bodyMesh.geometry?.attributes?.uv || null;
  const bodyRing = seamInfo?.bodyRing || [];
  const matchedSet = new Set(seamInfo?.matchedBodyIndices || []);

  if (map && map.image && uvAttr && bodyRing.length > 0 && typeof document !== 'undefined') {
    try {
      const img = map.image;
      const srcW = img.naturalWidth || img.videoWidth || img.width || 0;
      const srcH = img.naturalHeight || img.videoHeight || img.height || 0;
      if (srcW > 0 && srcH > 0) {
        const w = Math.min(512, srcW);
        const h = Math.min(512, srcH);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          const flipY = !!map.flipY;

          // Sample exact Linear RGB (texture * bodyMat.color) for every vertex on the body neck collar
          const seamSources = [];
          const preferMatched = matchedSet.size >= 8;
          let sumR = 0, sumG = 0, sumB = 0;

          for (let i = 0; i < bodyRing.length; i++) {
            const bv = bodyRing[i];
            if (preferMatched && !matchedSet.has(bv.idx)) continue;
            if (bv.idx < 0 || bv.idx >= uvAttr.count) continue;
            let u = uvAttr.getX(bv.idx);
            let v = uvAttr.getY(bv.idx);
            u = ((u % 1) + 1) % 1;
            v = ((v % 1) + 1) % 1;
            const px = Math.min(w - 1, Math.max(0, Math.floor(u * (w - 1))));
            const py = Math.min(h - 1, Math.max(0, Math.floor((flipY ? (1 - v) : v) * (h - 1))));
            const off = (py * w + px) * 4;
            if (data[off + 3] < 16) continue;

            _sampleCol.setRGB(data[off] / 255, data[off + 1] / 255, data[off + 2] / 255, THREE.SRGBColorSpace);
            _sampleCol.multiply(matColor);
            seamSources.push({ x: bv.x, y: bv.y, z: bv.z, r: _sampleCol.r, g: _sampleCol.g, b: _sampleCol.b });
            sumR += _sampleCol.r;
            sumG += _sampleCol.g;
            sumB += _sampleCol.b;
          }

          if (seamSources.length > 0) {
            const avgLinear = new THREE.Color(
              sumR / seamSources.length,
              sumG / seamSources.length,
              sumB / seamSources.length
            );

            // Bake per-vertex nearest-collar Linear color onto o_head geometry (IDW of top-3 closest seam vertices)
            const attrArr = new Float32Array(hPos.count * 3);
            headMesh.updateMatrixWorld(true);
            for (let i = 0; i < hPos.count; i++) {
              _weldPosA.fromBufferAttribute(hPos, i).applyMatrix4(headMesh.matrixWorld);
              let d0 = Infinity, d1 = Infinity, d2 = Infinity;
              let s0 = null, s1 = null, s2 = null;
              for (let j = 0; j < seamSources.length; j++) {
                const sv = seamSources[j];
                const dx = _weldPosA.x - sv.x;
                const dy = _weldPosA.y - sv.y;
                const dz = _weldPosA.z - sv.z;
                const d2Cur = dx * dx + dy * dy + dz * dz;
                if (d2Cur < d0) {
                  d2 = d1; s2 = s1;
                  d1 = d0; s1 = s0;
                  d0 = d2Cur; s0 = sv;
                } else if (d2Cur < d1) {
                  d2 = d1; s2 = s1;
                  d1 = d2Cur; s1 = sv;
                } else if (d2Cur < d2) {
                  d2 = d2Cur; s2 = sv;
                }
              }

              if (s0 && d0 < 1e-6) {
                attrArr[i * 3] = s0.r;
                attrArr[i * 3 + 1] = s0.g;
                attrArr[i * 3 + 2] = s0.b;
              } else if (s0) {
                const eps = 1e-5;
                const w0 = 1.0 / (d0 + eps);
                const w1 = s1 ? 1.0 / (d1 + eps) : 0;
                const w2 = s2 ? 1.0 / (d2 + eps) : 0;
                const wSum = w0 + w1 + w2;
                attrArr[i * 3] = (s0.r * w0 + (s1 ? s1.r * w1 : 0) + (s2 ? s2.r * w2 : 0)) / wSum;
                attrArr[i * 3 + 1] = (s0.g * w0 + (s1 ? s1.g * w1 : 0) + (s2 ? s2.g * w2 : 0)) / wSum;
                attrArr[i * 3 + 2] = (s0.b * w0 + (s1 ? s1.b * w1 : 0) + (s2 ? s2.b * w2 : 0)) / wSum;
              } else {
                attrArr[i * 3] = avgLinear.r;
                attrArr[i * 3 + 1] = avgLinear.g;
                attrArr[i * 3 + 2] = avgLinear.b;
              }
            }
            headMesh.geometry.setAttribute('aBodyNeckColor', new THREE.BufferAttribute(attrArr, 3));

            return {
              color: avgLinear,
              roughness: skinRough,
              metalness: skinMetal,
              envMapIntensity: rawMat?.envMapIntensity ?? skinEnv,
              sampled: true
            };
          }
        }
      }
    } catch (_) {
      // Fallback cleanly if canvas readback is unavailable
    }
  }

  ensureAttr(fallbackColor.r, fallbackColor.g, fallbackColor.b);
  return {
    color: fallbackColor,
    roughness: skinRough,
    metalness: skinMetal,
    envMapIntensity: rawMat?.envMapIntensity ?? skinEnv,
    sampled: false
  };
}

/**
 * Upgrade a standard/PBR material to MeshPhysicalMaterial preserving textures & skinning flags,
 * then inject crisp jawline cutoff shader for the matte latex green mask and seamless body-matched neck skin.
 */
function buildMaskHeadMaterial(origMat, cfg, headBounds, bodyNeckRef = null) {
  const greenCol = new THREE.Color(cfg.maskGreenColor || '#6fa64a');
  const bodyNeckCol = bodyNeckRef?.color
    ? bodyNeckRef.color.clone()
    : new THREE.Color(cfg.neckSkinColor || '#e5b89e');
  const skinRough = bodyNeckRef?.roughness ?? (cfg.neckSkinRoughness ?? cfg.skinRoughness ?? 0.56);
  const skinMetal = bodyNeckRef?.metalness ?? 0.02;
  const skinEnv = bodyNeckRef?.envMapIntensity ?? 1.0;
  const hasSampledBodyNeck = bodyNeckRef?.sampled ? 1.0 : 0.0;
  const jawCut = cfg.jawCut || {};

  const physMat = new THREE.MeshPhysicalMaterial({
    name: `${origMat?.name || 'Mat_o_head'}_GreenMask`,
    color: new THREE.Color(0xffffff),
    map: origMat?.map || null,
    normalMap: origMat?.normalMap || null,
    normalScale: origMat?.normalScale ? origMat.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: origMat?.roughnessMap || null,
    aoMap: origMat?.aoMap || null,
    roughness: cfg.maskRoughness ?? 0.70,
    metalness: skinMetal,
    clearcoat: cfg.maskClearcoat ?? 0.02,
    clearcoatRoughness: cfg.maskClearcoatRoughness ?? 0.65,
    specularIntensity: 1.0,
    envMapIntensity: skinEnv,
    sheen: 0.0,
    side: origMat?.side ?? THREE.FrontSide
  });

  const uniforms = {
    uHeadDeltaInv: { value: new THREE.Matrix4() },
    uHeadMinY: { value: headBounds.minY },
    uHeadHeight: { value: Math.max(0.05, headBounds.height) },
    uHeadCenterX: { value: headBounds.centerX },
    uHeadHalfW: { value: Math.max(0.03, headBounds.halfW) },
    uHeadCenterZ: { value: headBounds.centerZ },
    uHeadHalfD: { value: Math.max(0.03, headBounds.halfD) },
    uMaskGreen: { value: greenCol },
    uBodyNeckColor: { value: bodyNeckCol },
    uHasSampledBodyNeck: { value: hasSampledBodyNeck },
    uHasHeadMap: { value: origMat?.map ? 1.0 : 0.0 },
    uMaskRough: { value: cfg.maskRoughness ?? 0.70 },
    uSkinRough: { value: skinRough },
    uSkinMetal: { value: skinMetal },
    uMaskClearcoat: { value: cfg.maskClearcoat ?? 0.02 },
    uMaskSpecular: { value: cfg.maskSpecularIntensity ?? 0.32 },
    uSkinEnvIntensity: { value: skinEnv },
    uMaskEnvIntensity: { value: cfg.maskEnvMapIntensity ?? 0.30 },
    uChinY: { value: jawCut.chinY ?? 0.008 },
    uEarUnderY: { value: jawCut.earUnderY ?? 0.195 },
    uNapeY: { value: jawCut.napeY ?? 0.268 },
    uEdgeSoft: { value: jawCut.edgeSoftness ?? 0.0075 },
    uPeelProgressL: { value: 0.0 },
    uPeelProgressR: { value: 0.0 }
  };

  physMat.userData.maskShaderUniforms = uniforms;
  physMat.customProgramCacheKey = () => 'glb-green-rubber-mask-jawcut-v13';

  physMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        attribute vec3 aBodyNeckColor;
        varying vec3 vMaskWorldRestPos;
        varying vec3 vBodyNeckColor;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vBodyNeckColor = aBodyNeckColor;
        // Evaluate mask cutoff from PRE-MORPH vertex position (skinned with same bones)
        // so opening the mouth wide stretches the green latex down with the chin instead of exposing pink skin.
        vec4 mWp = vec4(position, 1.0);
        #ifdef USE_SKINNING
          vec4 mSkinV = bindMatrix * mWp;
          vec4 mSkinned = vec4(0.0);
          mSkinned += boneMatX * mSkinV * skinWeight.x;
          mSkinned += boneMatY * mSkinV * skinWeight.y;
          mSkinned += boneMatZ * mSkinV * skinWeight.z;
          mSkinned += boneMatW * mSkinV * skinWeight.w;
          mWp = bindMatrixInverse * mSkinned;
        #endif
        #ifdef USE_INSTANCING
          mWp = instanceMatrix * mWp;
        #endif
        mWp = modelMatrix * mWp;
        vMaskWorldRestPos = (uHeadDeltaInv * mWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform vec3 uMaskGreen;
        uniform vec3 uBodyNeckColor;
        uniform float uHasSampledBodyNeck;
        uniform float uHasHeadMap;
        uniform float uMaskRough;
        uniform float uSkinRough;
        uniform float uSkinMetal;
        uniform float uMaskClearcoat;
        uniform float uMaskSpecular;
        uniform float uSkinEnvIntensity;
        uniform float uMaskEnvIntensity;
        uniform float uChinY;
        uniform float uEarUnderY;
        uniform float uNapeY;
        uniform float uEdgeSoft;
        uniform float uPeelProgressL;
        uniform float uPeelProgressR;
        varying vec3 vMaskWorldRestPos;
        varying vec3 vBodyNeckColor;

        float evalBaseJawMask(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float nx = abs(p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;

          // Single continuous smooth curve along chin & lower jawline,
          // sweeping smoothly under the ear into the nape.
          float u = clamp((0.50 - nz) / 1.08, 0.0, 1.0);
          float s = smoothstep(0.0, 1.0, u);
          float curve = 1.0 - pow(1.0 - s, 1.55);
          float jawCutY = mix(uChinY, uNapeY, curve);

          // Gentle U-curve continuation at front chin center (x near 0) so bottom edge flows
          // evenly with both jaw sides without any center dip.
          float chinCenterU = exp(-pow(nx / 0.34, 2.0)) * smoothstep(0.10, 0.42, nz);
          jawCutY -= chinCenterU * 0.022;

          // Tiny soft upward notch at bottom center of back nape where the sealed seam meets
          float napeNotchX = exp(-pow(nx / 0.095, 2.0));
          float napeNotchZ = smoothstep(-0.20, -0.52, nz);
          jawCutY += napeNotchX * napeNotchZ * 0.026;

          // Keep protruding ear geometry solidly green without denting the neck line below it
          float earKeep = smoothstep(0.78, 0.93, nx) * smoothstep(-0.24, 0.14, nz) * (1.0 - smoothstep(0.28, 0.62, nz));
          jawCutY -= earKeep * 0.085;

          // Balanced natural feather: smooth latex edge without hard step or wide pink smudge
          return smoothstep(jawCutY - uEdgeSoft, jawCutY + uEdgeSoft, ny);
        }

        float evalGreenMaskFactor(vec3 p) {
          float baseMask = evalBaseJawMask(p);
          float maxPeel = max(uPeelProgressL, uPeelProgressR);
          if (maxPeel <= 0.001) return baseMask;
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float sx = (p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float sideBlend = smoothstep(-0.08, 0.08, sx);
          float peelP = mix(uPeelProgressR, uPeelProgressL, sideBlend);
          // Back-to-front azimuth coordinate: 0.0 at nape (-Z) -> 0.5 at ears -> 1.0 at nose (+Z)
          float azimNorm = atan(abs(sx), -nz) / 3.14159265;
          float b2f = clamp(azimNorm + (ny - 0.35) * 0.09, 0.0, 1.0);
          float peelFront = peelP * 1.18 - 0.06;
          float peelKeep = smoothstep(peelFront - 0.055, peelFront + 0.025, b2f);
          return baseMask * peelKeep;
        }

        // Sealed back-of-head vertical seam (The Mask 1994):
        // returns vec2(seamDepth, seamSlope) for darker-green crease + subtle normal micro-bump
        vec2 evalBackSeam(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float dx = (p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;

          float backZone = smoothstep(-0.18, -0.45, nz);
          // Starts at nape center and rises ~45-50% up the back of the head, fading out smoothly below crown
          float heightEnv = smoothstep(uNapeY - 0.01, uNapeY + 0.04, ny) * (1.0 - smoothstep(0.46, 0.66, ny));
          float env = backZone * heightEnv;

          float groove = exp(-pow(dx / 0.018, 2.0));
          float softShadow = exp(-pow(dx / 0.055, 2.0));
          float seamDepth = env * (groove * 0.72 + softShadow * 0.28);

          // Signed derivative of recessed groove for subtle left/right lip normal shading
          float slopeNorm = dx / 0.028;
          float seamSlope = -slopeNorm * exp(-slopeNorm * slopeNorm) * env;
          return vec2(seamDepth, seamSlope);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float baseJawF = evalBaseJawMask(vMaskWorldRestPos);
        float maskF = evalGreenMaskFactor(vMaskWorldRestPos);
        vec2 backSeamCol = evalBackSeam(vMaskWorldRestPos);
        float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float detail = mix(0.84, 1.12, clamp(luma, 0.0, 1.0));
        vec3 greenRubberRgb = uMaskGreen * detail;
        // Tightly sealed darker-green vertical crease on back of head (never exposes skin)
        greenRubberRgb *= (1.0 - backSeamCol.x * 0.30);
        // Unmasked neck skin uses 100% per-vertex Linear body neck color sampled around the 360-deg seam;
        // peeled face area reveals natural skin tone (original head map or warm neck skin match)
        vec3 fallbackHeadSkin = mix(uBodyNeckColor, diffuseColor.rgb, uHasHeadMap);
        vec3 neckSkinRgb = mix(fallbackHeadSkin, vBodyNeckColor, uHasSampledBodyNeck);
        vec3 revealedSkinRgb = mix(neckSkinRgb, fallbackHeadSkin, baseJawF);
        diffuseColor.rgb = mix(revealedSkinRgb, greenRubberRgb, maskF);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float maskFRough = evalGreenMaskFactor(vMaskWorldRestPos);
        vec2 backSeamRough = evalBackSeam(vMaskWorldRestPos);
        roughnessFactor = mix(uSkinRough, uMaskRough, maskFRough);
        roughnessFactor = mix(roughnessFactor, 0.88, backSeamRough.x * maskFRough);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float maskFMetal = evalGreenMaskFactor(vMaskWorldRestPos);
        metalnessFactor = mix(uSkinMetal, 0.0, maskFMetal);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 preMapVertexNormal = normal;
        #include <normal_fragment_maps>
        float maskFNorm = evalGreenMaskFactor(vMaskWorldRestPos);
        // Neutralize o_head normalMap on unmasked neck skin so welded vertex normal matches o_body_cf.001 1:1
        normal = normalize(mix(preMapVertexNormal, normal, maskFNorm));
        vec2 backSeamNorm = evalBackSeam(vMaskWorldRestPos);
        if (abs(backSeamNorm.y) > 0.001 && maskFNorm > 0.05) {
          vec3 seamRightView = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          normal = normalize(normal + seamRightView * (backSeamNorm.y * maskFNorm * 0.28));
        }`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        float maskFSpec = evalGreenMaskFactor(vMaskWorldRestPos);
        float specScale = mix(1.0, uMaskSpecular, maskFSpec);
        material.specularColor *= specScale;
        material.specularF90 *= specScale;`
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
        #ifdef USE_ENVMAP
          float maskFEnv = evalGreenMaskFactor(vMaskWorldRestPos);
          float envScale = mix(uSkinEnvIntensity, uMaskEnvIntensity, maskFEnv) / max(0.001, uSkinEnvIntensity);
          radiance *= envScale;
          iblIrradiance *= envScale;
        #endif`
      )
      .replace(
        '#include <aomap_fragment>',
        `vec3 preAoIndirectDiff = reflectedLight.indirectDiffuse;
        vec3 preAoIndirectSpec = reflectedLight.indirectSpecular;
        #include <aomap_fragment>
        float maskFAo = evalGreenMaskFactor(vMaskWorldRestPos);
        // Neutralize o_head aoMap on unmasked neck skin so lighting matches o_body_cf.001 cleanly
        reflectedLight.indirectDiffuse = mix(preAoIndirectDiff, reflectedLight.indirectDiffuse, maskFAo);
        reflectedLight.indirectSpecular = mix(preAoIndirectSpec, reflectedLight.indirectSpecular, maskFAo);`
      )
      .replace(
        '#include <clearcoat_roughness_fragment>',
        `#include <clearcoat_roughness_fragment>
        float maskFCc = evalGreenMaskFactor(vMaskWorldRestPos);
        clearcoat *= maskFCc;`
      );
  };

  return physMat;
}

function isPonytailHairMesh(name) {
  const s = (name || '').toLowerCase();
  return s.includes('ponytail') || s.includes('03_01') || s.includes('03_02') || s.includes('_acs') || s.includes('_acc');
}

// ======================================================
// Shared Procedural Carved Wooden Mask Textures (Diffuse + Bump + Normal)
// ======================================================
// Matches reference The_Wooden_Mask_23de8203_2.jpg:
//   - Deep carved vertical wood grain grooves & bark-like striations
//   - Weathered muted dark-brown wood richly patinaed with mossy/olive green
//   - Matte finish (roughness ~0.85, metalness = 0.0)
//   - Tileable horizontally (integer period) so prop & o_head wrap share ONE identical texture set
let _sharedWoodenMaskTextures = null;

export function getSharedWoodenMaskTextures() {
  if (_sharedWoodenMaskTextures) return _sharedWoodenMaskTextures;
  if (typeof document === 'undefined') {
    return { diffuseMap: null, bumpMap: null, normalMap: null };
  }

  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const diffCtx = diffCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d');

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext('2d');

  if (!diffCtx || !bumpCtx || !normCtx) {
    return { diffuseMap: null, bumpMap: null, normalMap: null };
  }

  const diffImg = diffCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const normImg = normCtx.createImageData(size, size);
  const heightBuf = new Float32Array(size * size);

  const TAU = Math.PI * 2;
  const smooth01 = (t) => {
    const c = t < 0 ? 0 : (t > 1 ? 1 : t);
    return c * c * (3 - 2 * c);
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const vy = v * TAU;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const ux = u * TAU;

      // Delicate organic vertical wood flow (2.75x finer frequency than v1, tileable horizontally)
      const warpFine = Math.sin(vy * 2.0 + Math.cos(ux * 3.0) * 0.75) * 0.14
        + Math.sin(vy * 5.0 - Math.sin(ux * 5.0) * 0.55) * 0.055
        + Math.sin(vy * 13.0 + ux * 4.0) * 0.020;

      // Dense, fine carved vertical wood striations (~2.75x finer grain)
      const g1 = 0.5 + 0.5 * Math.sin(ux * 44.0 + warpFine * 11.5);
      const g2 = 0.5 + 0.5 * Math.sin(ux * 88.0 + warpFine * 18.0 + Math.sin(vy * 4.0) * 1.1);
      const g3 = 0.5 + 0.5 * Math.sin(ux * 156.0 - vy * 6.0 + warpFine * 22.0);
      const broadUndulation = 0.5 + 0.5 * Math.sin(ux * 22.0 + warpFine * 6.5 + 0.7);

      // Subtle narrow aged wood cracks (fine, NOT thick dark stripes)
      const fineGroove = Math.pow(g1, 0.72);
      const microCrack = smooth01((Math.sin(ux * 26.0 + warpFine * 9.5 + 1.3) - 0.86) / 0.14);

      let h = fineGroove * 0.44 + Math.pow(g2, 0.80) * 0.28 + g3 * 0.14 + broadUndulation * 0.14;
      h = Math.max(0, Math.min(1, h * (1.0 - microCrack * 0.34)));
      heightBuf[y * size + x] = h;

      // Harmonious low-contrast antique wood patina:
      // Muted grey-brown weathered wood + dusty olive-moss at closely matched luminance (zero harsh contrasting bands)
      const grooveTone = smooth01((h - 0.12) / 0.68);
      const ridgeLift = smooth01((h - 0.58) / 0.40);

      const patinaField = 0.5 + 0.5 * (
        Math.sin(ux * 4.0 + Math.sin(vy * 2.0) * 1.3) * 0.55
        + Math.cos(vy * 3.0 - Math.cos(ux * 6.0) * 0.9) * 0.45
      );
      // Softly distributed moss-olive wash kept in a calm 0.34..0.64 band
      const mossMix = 0.34 + 0.30 * smooth01((patinaField - 0.18) / 0.64);

      // Muted weathered grey-brown wood (sRGB)
      const woodR = 0.21 + 0.145 * grooveTone + 0.040 * ridgeLift;
      const woodG = 0.195 + 0.135 * grooveTone + 0.038 * ridgeLift;
      const woodB = 0.160 + 0.105 * grooveTone + 0.030 * ridgeLift;

      // Muted dusty sage/olive-moss patina at matching luminance (blends organically with wood)
      const mossR = 0.195 + 0.125 * grooveTone + 0.035 * ridgeLift;
      const mossG = 0.235 + 0.155 * grooveTone + 0.042 * ridgeLift;
      const mossB = 0.165 + 0.105 * grooveTone + 0.028 * ridgeLift;

      let r = woodR * (1 - mossMix) + mossR * mossMix;
      let g = woodG * (1 - mossMix) + mossG * mossMix;
      let b = woodB * (1 - mossMix) + mossB * mossMix;

      // Gentle ambient occlusion in fine carved grooves (preserves natural antique depth without harsh black stripes)
      const ao = 0.64 + 0.36 * smooth01(h / 0.60);
      r = Math.max(0, Math.min(1, r * ao));
      g = Math.max(0, Math.min(1, g * ao));
      b = Math.max(0, Math.min(1, b * ao));

      const off = (y * size + x) * 4;
      diffImg.data[off] = Math.round(r * 255);
      diffImg.data[off + 1] = Math.round(g * 255);
      diffImg.data[off + 2] = Math.round(b * 255);
      diffImg.data[off + 3] = 255;

      const bh = Math.round(h * 255);
      bumpImg.data[off] = bh;
      bumpImg.data[off + 1] = bh;
      bumpImg.data[off + 2] = bh;
      bumpImg.data[off + 3] = 255;
    }
  }

  // Crisp fine-grain Sobel normal map from exact same heightfield
  const strength = 3.8;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const tl = heightBuf[ym * size + xm];
      const t = heightBuf[ym * size + x];
      const tr = heightBuf[ym * size + xp];
      const l = heightBuf[y * size + xm];
      const r = heightBuf[y * size + xp];
      const bl = heightBuf[yp * size + xm];
      const b = heightBuf[yp * size + x];
      const br = heightBuf[yp * size + xp];
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const off = (y * size + x) * 4;
      normImg.data[off] = Math.round((nx * 0.5 + 0.5) * 255);
      normImg.data[off + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normImg.data[off + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normImg.data[off + 3] = 255;
    }
  }

  diffCtx.putImageData(diffImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  normCtx.putImageData(normImg, 0, 0);

  const diffuseMap = new THREE.CanvasTexture(diffCanvas);
  diffuseMap.colorSpace = THREE.SRGBColorSpace;
  diffuseMap.wrapS = THREE.RepeatWrapping;
  diffuseMap.wrapT = THREE.RepeatWrapping;
  diffuseMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.needsUpdate = true;

  _sharedWoodenMaskTextures = { diffuseMap, bumpMap, normalMap };
  return _sharedWoodenMaskTextures;
}

const UNIFIED_WRAP_COORD_GLSL = `
        // Unified head-local mask wrap field shared 1:1 by o_head AND all o_hair* meshes in cf_J_Head space
        float computeMaskWrapField(vec3 p) {
          vec3 headCenter = vec3(uHeadCenterX, uHeadMinY + uHeadHeight * 0.52, uHeadCenterZ);
          vec3 rel = p - headCenter;
          vec3 relN = vec3(rel.x / uHeadHalfW, rel.y / (uHeadHeight * 0.50), rel.z / uHeadHalfD);
          vec3 dir = normalize(relN + vec3(0.0, 0.0, 1e-5));

          // 1. Curved full-skull spherical wrap (sweeps smoothly over forehead, temples, ears, crown, and back nape seam)
          float frontToBack = clamp((1.0 - dir.z) * 0.5, 0.0, 1.0);
          float topBias = clamp(dir.y, 0.0, 1.0) * 0.13;
          float chinKeep = smoothstep(-0.15, -0.72, dir.y) * smoothstep(0.15, 0.55, dir.z) * 0.05;
          float sideBias = abs(dir.x) * 0.075;
          float backCenter = smoothstep(-0.35, -0.88, dir.z) * (1.0 - smoothstep(0.0, 0.45, abs(dir.x))) * 0.10;
          float curvedCoord = clamp(frontToBack * 0.78 + topBias + sideBias + backCenter - chinKeep, 0.0, 1.0);

          // 2. Fitted square-top carved wooden mask contour (matches the 0.069x0.090m face-fitted prop 1:1 at uWrapProgress = 0.20)
          float ax = abs(relN.x);
          float yMask = relN.y + 0.065;
          float topLim = 0.67 + 0.048 * clamp(ax * ax, 0.0, 1.0);
          float dTop = clamp(yMask / topLim, 0.0, 2.0);
          float dBot = clamp(-yMask / 0.94, 0.0, 2.0);
          float dY = max(dTop, dBot);
          float lowT = clamp((0.02 - yMask) / 0.92, 0.0, 1.0);
          float upperSideLim = 0.76 + 0.03 * clamp(yMask, 0.0, 1.0);
          float lowerSideLim = 0.76 * pow(max(0.0, 1.0 - pow(lowT, 2.05)), 0.56);
          float sideLim = mix(lowerSideLim, upperSideLim, smoothstep(-0.04, 0.08, yMask));
          float dSide = ax / max(0.16, sideLim);
          // L8 rounded-square norm on upper brow/temples transitioning to smooth L2.6 chin curve
          float pExp = mix(2.6, 8.0, smoothstep(-0.08, 0.22, yMask));
          float boxDist = pow(pow(max(dSide, 0.0), pExp) + pow(max(dY, 0.0), pExp), 1.0 / pExp);
          float backPenalty = smoothstep(0.45, -0.35, dir.z) * 0.65;
          float squareCoord = clamp(boxDist * 0.194 + backPenalty, 0.0, 1.0);

          // Hold 1:1 square-top footprint through prop Z-flatten handoff (<=0.22), then smoothly curve & expand across skull
          float curveMorph = smoothstep(0.22, 0.54, uWrapProgress);
          return mix(squareCoord, curvedCoord, curveMorph);
        }
`;

/**
 * Inject seamless single-piece wood-growth + organic wood-to-matte-lime-rubber shader onto normal form's o_head.
 * Uses the EXACT SAME shared procedural wooden mask Diffuse + Bump texture, brightness, and roughness (0.85)
 * as the handheld prop for 100% zero-pop single-piece continuity from suction handoff through full-head wrap.
 * When uWrapProgress == 0, renders 100% identical to original normal skin.
 * NEVER touches kead_after's locked buildMaskHeadMaterial.
 */
function buildNormalHeadTransformMaterial(origMat, cfg, maskMatCfg, headBounds) {
  const greenCol = new THREE.Color(maskMatCfg?.maskGreenColor || '#6fa64a');
  const jawCut = maskMatCfg?.jawCut || {};
  const skinRough = cfg?.skinRoughness ?? 0.56;
  const maskRough = maskMatCfg?.maskRoughness ?? 0.70;
  const sharedWood = getSharedWoodenMaskTextures();

  if (origMat.roughness !== undefined) origMat.roughness = skinRough;
  if (origMat.metalness !== undefined) origMat.metalness = 0.02;

  const uniforms = {
    uHeadDeltaInv: { value: new THREE.Matrix4() },
    uHeadMinY: { value: headBounds.minY },
    uHeadHeight: { value: Math.max(0.05, headBounds.height) },
    uHeadCenterX: { value: headBounds.centerX },
    uHeadHalfW: { value: Math.max(0.03, headBounds.halfW) },
    uHeadCenterZ: { value: headBounds.centerZ },
    uHeadHalfD: { value: Math.max(0.03, headBounds.halfD) },
    uWrapProgress: { value: 0.0 },
    uWoodToRubber: { value: 0.0 },
    uWoodMap: { value: sharedWood.diffuseMap },
    uWoodBumpMap: { value: sharedWood.bumpMap },
    uHasWoodMap: { value: sharedWood.diffuseMap ? 1.0 : 0.0 },
    uMaskGreen: { value: greenCol },
    uWoodRough: { value: 0.85 },
    uMaskRough: { value: maskRough },
    uSkinRough: { value: skinRough },
    uChinY: { value: jawCut.chinY ?? 0.008 },
    uNapeY: { value: jawCut.napeY ?? 0.268 },
    uEdgeSoft: { value: jawCut.edgeSoftness ?? 0.0075 }
  };

  origMat.userData.normalHeadTxUniforms = uniforms;
  origMat.customProgramCacheKey = () => 'glb-normal-head-woodwrap-v6';

  origMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        varying vec3 vTxHeadRestPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 txWp = vec4(position, 1.0);
        #ifdef USE_SKINNING
          vec4 txSkinV = bindMatrix * txWp;
          vec4 txSkinned = vec4(0.0);
          txSkinned += boneMatX * txSkinV * skinWeight.x;
          txSkinned += boneMatY * txSkinV * skinWeight.y;
          txSkinned += boneMatZ * txSkinV * skinWeight.z;
          txSkinned += boneMatW * txSkinV * skinWeight.w;
          txWp = bindMatrixInverse * txSkinned;
        #endif
        #ifdef USE_INSTANCING
          txWp = instanceMatrix * txWp;
        #endif
        txWp = modelMatrix * txWp;
        vTxHeadRestPos = (uHeadDeltaInv * txWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform float uWrapProgress;
        uniform float uWoodToRubber;
        uniform sampler2D uWoodMap;
        uniform sampler2D uWoodBumpMap;
        uniform float uHasWoodMap;
        uniform vec3 uMaskGreen;
        uniform float uWoodRough;
        uniform float uMaskRough;
        uniform float uSkinRough;
        uniform float uChinY;
        uniform float uNapeY;
        uniform float uEdgeSoft;
        varying vec3 vTxHeadRestPos;

        float evalTxJawFactor(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float nx = abs(p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float u = clamp((0.50 - nz) / 1.08, 0.0, 1.0);
          float s = smoothstep(0.0, 1.0, u);
          float curve = 1.0 - pow(1.0 - s, 1.55);
          float jawCutY = mix(uChinY, uNapeY, curve);
          float chinCenterU = exp(-pow(nx / 0.34, 2.0)) * smoothstep(0.10, 0.42, nz);
          jawCutY -= chinCenterU * 0.022;
          float napeNotchX = exp(-pow(nx / 0.095, 2.0));
          float napeNotchZ = smoothstep(-0.20, -0.52, nz);
          jawCutY += napeNotchX * napeNotchZ * 0.026;
          float earKeep = smoothstep(0.78, 0.93, nx) * smoothstep(-0.24, 0.14, nz) * (1.0 - smoothstep(0.28, 0.62, nz));
          jawCutY -= earKeep * 0.085;
          return smoothstep(jawCutY - uEdgeSoft, jawCutY + uEdgeSoft, ny);
        }

        ${UNIFIED_WRAP_COORD_GLSL}

        // Procedural 3D value noise + fBm for organic patchy + wave-front Wood -> Matte Rubber morph (ZERO neon edge)
        float txHash31(vec3 p) {
          p = fract(p * vec3(443.8975, 397.2973, 491.1871));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }

        float txNoise3D(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          vec3 u = f * f * (3.0 - 2.0 * f);
          float n000 = txHash31(i + vec3(0.0, 0.0, 0.0));
          float n100 = txHash31(i + vec3(1.0, 0.0, 0.0));
          float n010 = txHash31(i + vec3(0.0, 1.0, 0.0));
          float n110 = txHash31(i + vec3(1.0, 1.0, 0.0));
          float n001 = txHash31(i + vec3(0.0, 0.0, 1.0));
          float n101 = txHash31(i + vec3(1.0, 0.0, 1.0));
          float n011 = txHash31(i + vec3(0.0, 1.0, 1.0));
          float n111 = txHash31(i + vec3(1.0, 1.0, 1.0));
          float nx00 = mix(n000, n100, u.x);
          float nx10 = mix(n010, n110, u.x);
          float nx01 = mix(n001, n101, u.x);
          float nx11 = mix(n011, n111, u.x);
          float nxy0 = mix(nx00, nx10, u.y);
          float nxy1 = mix(nx01, nx11, u.y);
          return mix(nxy0, nxy1, u.z);
        }

        float txFbm3D(vec3 p) {
          float v = 0.0;
          float a = 0.54;
          for (int i = 0; i < 3; i++) {
            v += a * txNoise3D(p);
            p = p * 2.07 + vec3(11.3, 5.7, 17.1);
            a *= 0.48;
          }
          return clamp(v, 0.0, 1.0);
        }

        float evalOrganicRubberFactor(vec3 p) {
          if (uWoodToRubber <= 0.001) return 0.0;
          if (uWoodToRubber >= 0.999) return 1.0;
          vec3 headCenter = vec3(uHeadCenterX, uHeadMinY + uHeadHeight * 0.52, uHeadCenterZ);
          vec3 q = (p - headCenter) / vec3(uHeadHalfW, uHeadHeight * 0.50, uHeadHalfD);
          vec3 dir = normalize(q + vec3(0.0, 0.0, 1e-5));
          // Sweeps outward from center face (nose/cheeks/brow) toward temples, ears, and nape
          float frontWave = clamp((1.0 - dir.z) * 0.5, 0.0, 1.0);
          float nFbm = txFbm3D(q * 3.25 + vec3(2.1, -1.4, 0.7));
          float nFine = txNoise3D(q * 8.4 + vec3(-3.2, 4.5, 1.9));
          float ripple = sin(frontWave * 15.0 - uWoodToRubber * 11.5 + nFbm * 4.4) * 0.072;
          float field = frontWave * 0.42 + nFbm * 0.47 + nFine * 0.11 + ripple;
          float thresh = mix(-0.14, 1.14, smoothstep(0.0, 1.0, uWoodToRubber));
          return smoothstep(field - 0.085, field + 0.085, thresh);
        }

        // Returns vec3(wrapMask, carvedEdgeFactor, raisedRimSlope) — ZERO neon green rim glow!
        vec3 evalTxWrap(vec3 p) {
          if (uWrapProgress <= 0.001) return vec3(0.0);
          float jawF = evalTxJawFactor(p);
          float wrapCoord = computeMaskWrapField(p);
          float edge = uWrapProgress * 0.96 - 0.01;
          // Crisp raised carved wooden shell edge (100% solid opaque wood for wrapCoord <= edge - 0.012)
          float cov = smoothstep(edge + 0.014, edge - 0.012, wrapCoord) * jawF;
          float rimDist = wrapCoord - edge;
          float rim = smoothstep(0.040, 0.0, abs(rimDist)) * jawF
            * smoothstep(0.22, 0.30, uWrapProgress)
            * (1.0 - smoothstep(0.93, 1.0, uWrapProgress));
          float rimSlope = clamp(-rimDist / 0.026, -1.0, 1.0) * rim;
          return vec3(cov, rim, rimSlope);
        }

        float evalTxBackSeam(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float dx = (p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float backZone = smoothstep(-0.18, -0.45, nz);
          float heightEnv = smoothstep(uNapeY - 0.01, uNapeY + 0.04, ny) * (1.0 - smoothstep(0.46, 0.66, ny));
          float groove = exp(-pow(dx / 0.020, 2.0));
          float softShadow = exp(-pow(dx / 0.055, 2.0));
          return backZone * heightEnv * (groove * 0.72 + softShadow * 0.28);
        }

        // Seamless 360-deg cylindrical UV matching the fine-grain handheld wooden mask prop 1:1 on the front face
        vec2 evalSharedWoodUV(vec3 p) {
          float dx = (p.x - uHeadCenterX) / uHeadHalfW;
          float dz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float ny = clamp((p.y - uHeadMinY) / uHeadHeight, 0.0, 1.0);
          float u = atan(dx, dz) / 3.14159265 + 0.5;
          return vec2(u, ny);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uWrapProgress > 0.001) {
          vec3 txW = evalTxWrap(vTxHeadRestPos);
          float seamD = evalTxBackSeam(vTxHeadRestPos);
          float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float detail = mix(0.84, 1.12, clamp(luma, 0.0, 1.0));
          vec2 woodUV = evalSharedWoodUV(vTxHeadRestPos);
          vec3 woodTexRgb = uHasWoodMap > 0.5
            ? texture2D(uWoodMap, woodUV).rgb
            : vec3(0.24, 0.26, 0.20);
          // Match handheld wooden mask prop diffuse brightness & muted patina 100% identically (zero pop on handoff!)
          vec3 woodRgb = woodTexRgb * mix(0.98, 1.02, clamp(luma, 0.0, 1.0)) * (1.0 - seamD * 0.36);
          // Subtle carved edge shadow ONLY after square-to-curve expansion starts (zero green/emissive glow!)
          float expandOn = smoothstep(0.22, 0.30, uWrapProgress);
          float lipBevel = smoothstep(0.028, 0.0, abs(computeMaskWrapField(vTxHeadRestPos) - (uWrapProgress * 0.96 - 0.014))) * expandOn;
          woodRgb *= (1.0 - lipBevel * 0.12);
          vec3 rubberRgb = uMaskGreen * detail * (1.0 - seamD * 0.30);
          float toRub = evalOrganicRubberFactor(vTxHeadRestPos);
          vec3 activeMaskRgb = mix(woodRgb, rubberRgb, toRub);
          float preLipShadow = smoothstep(0.036, 0.0, abs(computeMaskWrapField(vTxHeadRestPos) - (uWrapProgress * 0.96 + 0.004)))
            * (1.0 - txW.x) * evalTxJawFactor(vTxHeadRestPos) * (1.0 - toRub) * expandOn * 0.24;
          diffuseColor.rgb *= (1.0 - preLipShadow);
          diffuseColor.rgb = mix(diffuseColor.rgb, activeMaskRgb, txW.x);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uWrapProgress > 0.001) {
          vec3 txWR = evalTxWrap(vTxHeadRestPos);
          float toRubR = evalOrganicRubberFactor(vTxHeadRestPos);
          float targetMaskR = mix(uWoodRough, uMaskRough, toRubR);
          roughnessFactor = mix(uSkinRough, targetMaskR, txWR.x);
        }`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        if (uWrapProgress > 0.001) {
          vec3 txWM = evalTxWrap(vTxHeadRestPos);
          metalnessFactor = mix(metalnessFactor, 0.0, txWM.x);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uWrapProgress > 0.001 && uHasWoodMap > 0.5) {
          vec3 txWN = evalTxWrap(vTxHeadRestPos);
          float toRubN = evalOrganicRubberFactor(vTxHeadRestPos);
          // Flatten carved wood grain bump locally per-patch as wood melts into smooth matte rubber
          float woodWeight = txWN.x * (1.0 - toRubN);
          float edgeSlope = txWN.z * (1.0 - toRubN);
          if (woodWeight > 0.01 || abs(edgeSlope) > 0.01) {
            vec2 wUv = evalSharedWoodUV(vTxHeadRestPos);
            float eps = 1.0 / 512.0;
            float hL = texture2D(uWoodBumpMap, wUv - vec2(eps, 0.0)).r;
            float hR = texture2D(uWoodBumpMap, wUv + vec2(eps, 0.0)).r;
            float hD = texture2D(uWoodBumpMap, wUv - vec2(0.0, eps)).r;
            float hU = texture2D(uWoodBumpMap, wUv + vec2(0.0, eps)).r;
            vec3 viewRight = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
            vec3 viewUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            float bumpAmt = woodWeight * 0.46;
            normal = normalize(
              normal
              + viewRight * ((hL - hR) * bumpAmt)
              + viewUp * ((hD - hU) * bumpAmt * 0.45)
              + normal * (edgeSlope * 0.18)
            );
          }
        }`
      );
  };

  origMat.needsUpdate = true;
  return origMat;
}

/**
 * Inject Zero-Gap Tight Hair Coating shader onto EVERY hair mesh of kead_before
 * (bangs, crown, side hair, back scalp, AND ponytail roots/accessory):
 * - Computes exact wood coverage in the SAME cf_J_Head local rest space as o_head
 * - NEVER discards hair ahead of the advancing wood edge (discard trails behind at woodCoverage > 0.58)
 * - Smoothly tucks hair vertices inward toward the live skull center across woodCoverage 0.0 -> 0.58
 *   so hair meets the wooden shell with 0% bald scalp gap AND 0% strands poking through the wood!
 * - Preserves smooth dangling ponytail fade across uWrapProgress = 0.55 -> 0.95.
 */
function applyNormalHairTransformShader(mat, headBounds, isPonytail) {
  const uniforms = {
    uHeadDeltaInv: { value: new THREE.Matrix4() },
    uLiveHeadCenterW: {
      value: new THREE.Vector3(
        headBounds.centerX,
        headBounds.minY + headBounds.height * 0.52,
        headBounds.centerZ
      )
    },
    uHeadMinY: { value: headBounds.minY },
    uHeadHeight: { value: Math.max(0.05, headBounds.height) },
    uHeadCenterX: { value: headBounds.centerX },
    uHeadHalfW: { value: Math.max(0.03, headBounds.halfW) },
    uHeadCenterZ: { value: headBounds.centerZ },
    uHeadHalfD: { value: Math.max(0.03, headBounds.halfD) },
    uWrapProgress: { value: 0.0 },
    uPonytailFade: { value: 1.0 },
    uIsPonytail: { value: isPonytail ? 1.0 : 0.0 }
  };

  mat.userData.normalHairTxUniforms = uniforms;
  mat.customProgramCacheKey = () => (isPonytail ? 'glb-normal-hair-ponytail-tx-v6' : 'glb-normal-hair-scalp-tx-v6');

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        uniform vec3 uLiveHeadCenterW;
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform float uWrapProgress;
        uniform float uIsPonytail;
        varying vec3 vHairTxRestPos;
        ${UNIFIED_WRAP_COORD_GLSL}`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 hTxWp = vec4(position, 1.0);
        #ifdef USE_SKINNING
          vec4 hSkinV = bindMatrix * hTxWp;
          vec4 hSkinned = vec4(0.0);
          hSkinned += boneMatX * hSkinV * skinWeight.x;
          hSkinned += boneMatY * hSkinV * skinWeight.y;
          hSkinned += boneMatZ * hSkinV * skinWeight.z;
          hSkinned += boneMatW * hSkinV * skinWeight.w;
          hTxWp = bindMatrixInverse * hSkinned;
        #endif
        #ifdef USE_INSTANCING
          hTxWp = instanceMatrix * hTxWp;
        #endif
        hTxWp = modelMatrix * hTxWp;
        vHairTxRestPos = (uHeadDeltaInv * hTxWp).xyz;
        if (uWrapProgress > 0.005) {
          float vCoord = computeMaskWrapField(vHairTxRestPos);
          float vEdge = uWrapProgress * 0.96 - 0.01;
          // NEVER tuck ahead of vEdge (prevents exposing bald scalp skin!).
          // Tuck hair vertices inward ONLY as vEdge arrives & passes over (vEdge -> vEdge - 0.032).
          float vTuck = smoothstep(vEdge + 0.001, vEdge - 0.032, vCoord);
          if (uIsPonytail > 0.5) {
            vec3 pCen = vec3(uHeadCenterX, uHeadMinY + uHeadHeight * 0.52, uHeadCenterZ);
            vec3 pRel = vHairTxRestPos - pCen;
            vec3 pRelN = vec3(pRel.x / uHeadHalfW, pRel.y / (uHeadHeight * 0.50), pRel.z / uHeadHalfD);
            vTuck *= (1.0 - smoothstep(1.18, 1.68, length(pRelN)));
          }
          if (vTuck > 0.001) {
            vec3 toSkull = uLiveHeadCenterW - hTxWp.xyz;
            float distToSkull = length(toSkull);
            if (distToSkull > 0.025) {
              float maxPull = min(0.024, max(0.0, distToSkull - 0.045));
              hTxWp.xyz += (toSkull / distToSkull) * (vTuck * maxPull);
            }
          }
        }
        vec4 mvPosition = viewMatrix * hTxWp;
        gl_Position = projectionMatrix * mvPosition;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform float uWrapProgress;
        uniform float uPonytailFade;
        uniform float uIsPonytail;
        varying vec3 vHairTxRestPos;
        ${UNIFIED_WRAP_COORD_GLSL}`
      )
      .replace(
        '#include <alphatest_fragment>',
        `if (uWrapProgress > 0.005) {
          float hCoord = computeMaskWrapField(vHairTxRestPos);
          // Exact same woodEdge as o_head (o_head is 100% opaque solid wood for hCoord <= woodEdge - 0.012).
          // Discard hair ONLY deep inside solid wood (insideWoodMargin = woodEdge - 0.024) -> 0% bald scalp gap!
          float woodEdge = uWrapProgress * 0.96 - 0.01;
          float insideWoodMargin = woodEdge - 0.024;
          float fadeStartMargin = woodEdge - 0.012;

          if (uIsPonytail > 0.5) {
            vec3 hCenter = vec3(uHeadCenterX, uHeadMinY + uHeadHeight * 0.52, uHeadCenterZ);
            vec3 hRel = vHairTxRestPos - hCenter;
            vec3 hRelN = vec3(hRel.x / uHeadHalfW, hRel.y / (uHeadHeight * 0.50), hRel.z / uHeadHalfD);
            float radDist = length(hRelN);
            if (radDist < 1.48 && hCoord < insideWoodMargin) discard;
            float effCoord = mix(hCoord, 1.0, smoothstep(1.22, 1.72, radDist));
            float rootKeep = smoothstep(insideWoodMargin, fadeStartMargin, effCoord);
            float tailAlpha = uPonytailFade * rootKeep;
            diffuseColor.a *= tailAlpha;
            if (tailAlpha < 0.02) discard;
          } else {
            if (hCoord < insideWoodMargin) discard;
            float keepHair = smoothstep(insideWoodMargin, fadeStartMargin, hCoord);
            keepHair *= (1.0 - smoothstep(0.96, 1.0, uWrapProgress));
            diffuseColor.a *= keepHair;
            if (keepHair < 0.04) discard;
          }
        }
        #include <alphatest_fragment>`
      );
  };

  mat.needsUpdate = true;
  return uniforms;
}

/**
 * Back-to-Front Dual-Side Hair Fade Shader for Mask-Form Hair during Take-Off Phase 2-3.
 * Fades hair progressively along left/right peel progress (nape -> ears -> face) without popping.
 */
function applyMaskHairPeelShader(mat, headBounds) {
  const uniforms = {
    uHeadDeltaInv: { value: new THREE.Matrix4() },
    uHeadMinY: { value: headBounds.minY },
    uHeadHeight: { value: Math.max(0.05, headBounds.height) },
    uHeadCenterX: { value: headBounds.centerX },
    uHeadHalfW: { value: Math.max(0.03, headBounds.halfW) },
    uHeadCenterZ: { value: headBounds.centerZ },
    uHeadHalfD: { value: Math.max(0.03, headBounds.halfD) },
    uPeelProgressL: { value: 0.0 },
    uPeelProgressR: { value: 0.0 }
  };

  mat.userData.maskHairPeelUniforms = uniforms;
  mat.customProgramCacheKey = () => 'glb-mask-hair-peel-v1';

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        varying vec3 vMaskHairRestPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 mhWp = vec4(position, 1.0);
        #ifdef USE_SKINNING
          vec4 mhSkinV = bindMatrix * mhWp;
          vec4 mhSkinned = vec4(0.0);
          mhSkinned += boneMatX * mhSkinV * skinWeight.x;
          mhSkinned += boneMatY * mhSkinV * skinWeight.y;
          mhSkinned += boneMatZ * mhSkinV * skinWeight.z;
          mhSkinned += boneMatW * mhSkinV * skinWeight.w;
          mhWp = bindMatrixInverse * mhSkinned;
        #endif
        #ifdef USE_INSTANCING
          mhWp = instanceMatrix * mhWp;
        #endif
        mhWp = modelMatrix * mhWp;
        vMaskHairRestPos = (uHeadDeltaInv * mhWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform float uPeelProgressL;
        uniform float uPeelProgressR;
        varying vec3 vMaskHairRestPos;`
      )
      .replace(
        '#include <alphatest_fragment>',
        `float maxHairPeel = max(uPeelProgressL, uPeelProgressR);
        if (maxHairPeel > 0.002) {
          float hNy = (vMaskHairRestPos.y - uHeadMinY) / uHeadHeight;
          float hSx = (vMaskHairRestPos.x - uHeadCenterX) / uHeadHalfW;
          float hNz = (vMaskHairRestPos.z - uHeadCenterZ) / uHeadHalfD;
          float hSideBlend = smoothstep(-0.10, 0.10, hSx);
          float hPeelP = mix(uPeelProgressR, uPeelProgressL, hSideBlend);
          // Back-to-front coordinate: 0.0 at back nape (-Z) -> 0.5 at ears -> 1.0 at front (+Z)
          float hAzim = atan(abs(hSx), -hNz) / 3.14159265;
          float hB2F = clamp(hAzim + (hNy - 0.40) * 0.08, 0.0, 1.0);
          float hFront = hPeelP * 1.24 - 0.08;
          float hKeep = smoothstep(hFront - 0.14, hFront + 0.06, hB2F);
          hKeep *= (1.0 - smoothstep(0.94, 1.0, hPeelP));
          diffuseColor.a *= hKeep;
          if (hKeep < 0.03) discard;
        }
        #include <alphatest_fragment>`
      );
  };

  mat.needsUpdate = true;
  return uniforms;
}

/**
 * Lightweight eye iris revert shader for Mask form during Take-Off:
 * smoothly shifts red iris pixels back to natural warm dark-brown without tinting white sclera.
 */
function applyMaskEyeRevertShader(mat) {
  const uniforms = {
    uEyeRevertMix: { value: 0.0 }
  };
  mat.userData.maskEyeRevertUniforms = uniforms;
  mat.customProgramCacheKey = () => 'glb-mask-eye-revert-v1';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uEyeRevertMix;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uEyeRevertMix > 0.002) {
          // Isolate saturated red iris pixels (high R vs G/B), keeping white sclera untouched
          float redness = clamp((diffuseColor.r - max(diffuseColor.g, diffuseColor.b)) * 2.2, 0.0, 1.0);
          vec3 naturalBrown = vec3(0.24, 0.13, 0.08) * (0.55 + 0.65 * diffuseColor.r);
          diffuseColor.rgb = mix(diffuseColor.rgb, naturalBrown, redness * uEyeRevertMix);
        }`
      );
  };
  mat.needsUpdate = true;
  return uniforms;
}

/**
 * Tune all materials on a loaded GLB form ('normal' or 'mask').
 * Returns a controller object for per-frame shader head-matrix updates, transform shaders & Inspect toggles.
 */
export function tuneModelMaterials(modelRoot, rigAdapter, formKey, charConfig) {
  const matCfg = charConfig?.materials?.[formKey] || {};
  const maskMatCfg = charConfig?.materials?.mask || {};
  const hairMeshes = [];
  const eyeMeshes = [];
  const glassesMeshes = [];
  const eyelashMeshes = [];
  const allMeshes = [];
  const originalMaterials = new Map();
  const baseMatFlags = new Map();
  let maskHeadShader = null;
  let normalHeadTxShader = null;
  const normalHairTxShaders = [];
  const normalEyeShaders = [];
  const maskHairPeelShaders = [];
  const maskEyeShaders = [];

  modelRoot.updateMatrixWorld(true);

  // Measure o_head rest world bounds for accurate normalized jawline cut
  let headBounds = {
    minY: 1.43,
    height: 0.21,
    centerX: 0,
    halfW: 0.075,
    centerZ: 0,
    halfD: 0.085
  };
  if (rigAdapter.headMesh) {
    computeAccurateMeshWorldBox(rigAdapter.headMesh, _box);
    if (!_box.isEmpty()) {
      _box.getSize(_size);
      _box.getCenter(_center);
      headBounds = {
        minY: _box.min.y,
        height: Math.max(0.06, _size.y),
        centerX: _center.x,
        halfW: Math.max(0.03, _size.x * 0.5),
        centerZ: _center.z,
        halfD: Math.max(0.03, _size.z * 0.5)
      };
    }
  }

  // Snapshot head bone rest world transform (isolated per model!) so mask & transform shaders track head rotation & root scale cleanly
  const headBone = rigAdapter.bones.head || null;
  const restHeadBonePos = new THREE.Vector3();
  const restHeadBoneQuat = new THREE.Quaternion();
  const restHeadQuatInv = new THREE.Quaternion();
  const restHeadWorldMatrix = new THREE.Matrix4();
  const invScaleSafeDeltaMatrix = new THREE.Matrix4();
  const restHeadCenterWorld = new THREE.Vector3(
    headBounds.centerX,
    headBounds.minY + headBounds.height * 0.52,
    headBounds.centerZ
  );
  const restHeadCenterLocal = new THREE.Vector3();
  const _liveHeadCenterW = new THREE.Vector3();
  if (headBone) {
    headBone.getWorldPosition(restHeadBonePos);
    headBone.getWorldQuaternion(restHeadBoneQuat);
    restHeadQuatInv.copy(restHeadBoneQuat).invert();
    restHeadWorldMatrix.copy(headBone.matrixWorld);
    restHeadCenterLocal.copy(restHeadCenterWorld);
    headBone.worldToLocal(restHeadCenterLocal);
  }

  // Pre-pass for mask form: weld o_head <-> o_body_cf.001 neck seam normals & sample exact body neck color
  let bodyNeckRef = null;
  if (formKey === 'mask') {
    let headMeshForSeam = rigAdapter.headMesh || null;
    let bodyMeshForSeam = null;
    modelRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      const n = obj.name || '';
      if (!headMeshForSeam && isHeadMesh(n, '')) headMeshForSeam = obj;
      if (!bodyMeshForSeam && isBodySkinMesh(n, '')) bodyMeshForSeam = obj;
    });
    const seamInfo = weldHeadBodyNeckSeamNormals(headMeshForSeam, bodyMeshForSeam);
    bodyNeckRef = sampleAndBakePerVertexBodyNeckColor(headMeshForSeam, bodyMeshForSeam, matCfg, seamInfo);
  }

  // Per-GLB shared Anatomical Elbow Sculpting uniforms (identical vertex math across body skin, sleeves/garments & clay)
  const elbowSculptUniforms = createElbowSculptUniforms(rigAdapter?.getElbowShaderConfig?.());

  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    allMeshes.push(obj);

    const meshName = obj.name || '';
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const tunedMats = mats.map((m) => {
      if (!m) return m;
      const matName = m.name || '';
      const cloned = m.clone();

      // 1. Hair tuning (both forms)
      if (isHairMesh(meshName, matName)) {
        hairMeshes.push(obj);
        const hairHex = matCfg.hairColor || (formKey === 'mask' ? '#140d09' : '#1e130d');
        cloned.color = new THREE.Color(hairHex);
        if (cloned.roughness !== undefined) cloned.roughness = matCfg.hairRoughness ?? 0.60;
        if (cloned.metalness !== undefined) cloned.metalness = 0.05;
        cloned.side = THREE.DoubleSide;
        cloned.alphaTest = 0.35;
        cloned.transparent = false;
        cloned.depthWrite = true;
        if (formKey === 'normal') {
          const hUni = applyNormalHairTransformShader(cloned, headBounds, isPonytailHairMesh(meshName));
          normalHairTxShaders.push({ mesh: obj, mat: cloned, uniforms: hUni, isPonytail: isPonytailHairMesh(meshName) });
        } else if (formKey === 'mask') {
          const mhUni = applyMaskHairPeelShader(cloned, headBounds);
          maskHairPeelShaders.push({ mesh: obj, mat: cloned, uniforms: mhUni });
        }
        cloned.needsUpdate = true;
        return cloned;
      }

      // Zero any stuck eyelid/blink morph targets on head/eye meshes (never touches Barefoot_Flat)
      if (Array.isArray(obj.morphTargetInfluences) && obj.morphTargetInfluences.length > 0) {
        const bfIdx = obj.morphTargetDictionary?.Barefoot_Flat;
        for (let mi = 0; mi < obj.morphTargetInfluences.length; mi++) {
          if (mi === bfIdx) continue;
          obj.morphTargetInfluences[mi] = 0;
        }
      }

      // 2. Eyelashes (hidden in mask form for authentic The Mask 1994 look, preserved in scene for morph targets)
      if (isEyelashMesh(meshName, matName)) {
        if (formKey === 'mask') {
          obj.visible = false;
        } else {
          eyeMeshes.push(obj);
          eyelashMeshes.push(obj);
        }
        cloned.alphaTest = matCfg.eyelashAlphaTest ?? 0.34;
        cloned.transparent = true;
        cloned.depthWrite = false;
        cloned.side = THREE.DoubleSide;
        obj.renderOrder = 3;
        cloned.needsUpdate = true;
        return cloned;
      }

      // 3. Eyes / Iris
      if (isEyeIrisMesh(meshName, matName)) {
        eyeMeshes.push(obj);
        const lowerEye = meshName.toLowerCase();
        if (formKey === 'mask') {
          // Keep white multiplier when GLB carries its own eye texture (white sclera + red iris)
          // so sclera never turns red; only tint red if the eye mesh has no texture map.
          cloned.color = cloned.map
            ? new THREE.Color(0xffffff)
            : new THREE.Color(matCfg.irisColor || '#e61919');
          if (cloned.roughness !== undefined) cloned.roughness = matCfg.irisRoughness ?? 0.08;
          if (cloned.metalness !== undefined) cloned.metalness = 0.04;
          cloned.envMapIntensity = 1.25;
          cloned.transparent = false;
          cloned.depthWrite = true;
          obj.renderOrder = 1;
          const mEyeUni = applyMaskEyeRevertShader(cloned);
          maskEyeShaders.push(mEyeUni);
        } else if (lowerEye.includes('lacrimal')) {
          // Tear-line highlight only — never obscure iris/pupil behind it
          cloned.transparent = true;
          cloned.opacity = 0.25;
          cloned.depthWrite = false;
          obj.renderOrder = 2;
        } else {
          // Normal form o_eyebase_L/R: synthesize crisp dark-brown iris + black pupil + twin catchlights
          // mapped back into rest eyeball space via uHeadDeltaInv so iris tracks real cf_J_Head rotations
          // + uEyeRedMix (0 -> 1) for seamless Slow Morph red-eye transition
          const eyeBox = computeAccurateMeshWorldBox(obj, new THREE.Box3());
          const eyeCenter = new THREE.Vector3();
          const eyeSize = new THREE.Vector3();
          if (!eyeBox.isEmpty()) {
            eyeBox.getCenter(eyeCenter);
            eyeBox.getSize(eyeSize);
          }
          const eyeHalfW = Math.max(0.006, eyeSize.x * 0.5);
          const eyeHalfH = Math.max(0.005, eyeSize.y * 0.5);

          const eyeMat = new THREE.MeshPhysicalMaterial({
            name: `${matName}_NaturalIris`,
            color: new THREE.Color(0xffffff),
            roughness: 0.10,
            metalness: 0.02,
            clearcoat: 0.90,
            clearcoatRoughness: 0.06,
            transparent: false,
            depthWrite: true
          });
          const eyeUniforms = {
            uHeadDeltaInv: { value: new THREE.Matrix4() },
            uEyeCenter: { value: eyeCenter },
            uEyeHalfSize: { value: new THREE.Vector2(eyeHalfW, eyeHalfH) },
            uEyeRedMix: { value: 0.0 }
          };
          normalEyeShaders.push(eyeUniforms);
          eyeMat.customProgramCacheKey = () => 'glb-normal-natural-iris-v3';
          eyeMat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, eyeUniforms);
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform mat4 uHeadDeltaInv;
                varying vec3 vEyeWorldPos;`
              )
              .replace(
                '#include <worldpos_vertex>',
                `#include <worldpos_vertex>
                vec4 eyeWp = modelMatrix * vec4(transformed, 1.0);
                vEyeWorldPos = (uHeadDeltaInv * eyeWp).xyz;`
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform vec3 uEyeCenter;
                uniform vec2 uEyeHalfSize;
                uniform float uEyeRedMix;
                varying vec3 vEyeWorldPos;`
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                vec2 ep = (vEyeWorldPos.xy - uEyeCenter.xy) / uEyeHalfSize;
                float r = length(vec2(ep.x * 0.92, ep.y * 1.08));
                float pupilF = 1.0 - smoothstep(0.20, 0.25, r);
                float irisF = 1.0 - smoothstep(0.49, 0.55, r);
                float limbalF = smoothstep(0.40, 0.50, r) * irisF;
                float upperShade = smoothstep(0.10, 0.85, ep.y);

                vec3 scleraCol = mix(vec3(0.95, 0.93, 0.91), vec3(0.76, 0.72, 0.72), upperShade * 0.48);
                vec3 irisInner = mix(vec3(0.38, 0.22, 0.12), vec3(0.92, 0.09, 0.09), uEyeRedMix);
                vec3 irisOuter = mix(vec3(0.18, 0.10, 0.06), vec3(0.54, 0.03, 0.03), uEyeRedMix);
                vec3 irisCol = mix(irisInner, irisOuter, smoothstep(0.20, 0.48, r));
                irisCol = mix(irisCol, vec3(0.08, 0.05, 0.04), limbalF * 0.75);
                vec3 eyeCol = mix(scleraCol, irisCol, irisF);
                eyeCol = mix(eyeCol, vec3(0.03, 0.025, 0.025), pupilF);

                // Twin crisp white catchlights
                float hl1 = 1.0 - smoothstep(0.05, 0.11, length(ep - vec2(0.15, 0.18)));
                float hl2 = 1.0 - smoothstep(0.03, 0.07, length(ep - vec2(-0.14, -0.10)));
                eyeCol = mix(eyeCol, vec3(1.0), clamp(hl1 * 0.92 + hl2 * 0.45, 0.0, 1.0));
                diffuseColor.rgb = eyeCol;`
              );
          };
          obj.renderOrder = 1;
          return eyeMat;
        }
        cloned.needsUpdate = true;
        return cloned;
      }

      // 4. Glasses (Normal form — lens strictly renders AFTER eyes & lashes with depthWrite: false)
      if (isGlassesMesh(meshName, matName)) {
        glassesMeshes.push(obj);
        if (isGlassesLensMesh(obj, meshName, matName)) {
          cloned.color = new THREE.Color(matCfg.glassesLensColor || '#eef6ff');
          cloned.opacity = matCfg.glassesLensOpacity ?? 0.18;
          cloned.transparent = true;
          cloned.depthWrite = false;
          if (cloned.roughness !== undefined) cloned.roughness = 0.06;
          if (cloned.metalness !== undefined) cloned.metalness = 0.1;
          obj.renderOrder = 6;
        } else {
          cloned.color = new THREE.Color(matCfg.glassesFrameColor || '#23262e');
          cloned.opacity = 1.0;
          cloned.transparent = false;
          cloned.depthWrite = true;
          if (cloned.roughness !== undefined) cloned.roughness = 0.32;
          if (cloned.metalness !== undefined) cloned.metalness = 0.45;
          obj.renderOrder = 5;
        }
        cloned.needsUpdate = true;
        return cloned;
      }

      // 5. Stockings / Pantyhose (prevent black edge artifacts & z-fighting; DQS matches body skin 1:1)
      if (isStockingMesh(meshName, matName)) {
        cloned.transparent = true;
        cloned.depthWrite = false;
        cloned.alphaTest = matCfg.stockingAlphaTest ?? 0.02;
        cloned.polygonOffset = true;
        cloned.polygonOffsetFactor = -1;
        cloned.polygonOffsetUnits = -1;
        if (cloned.roughness !== undefined) cloned.roughness = 0.38;
        obj.renderOrder = 2;
        if (obj.isSkinnedMesh) applyDualQuaternionSkinning(cloned, DEFAULT_HYBRID_DQS_WEIGHT, { elbowUniforms: elbowSculptUniforms, enableCreaseAO: false });
        cloned.needsUpdate = true;
        return cloned;
      }

      // 6. Head (Mask form gets locked Physical Matte Latex; Normal form gets wood-wrap transform shader)
      if (isHeadMesh(meshName, matName)) {
        if (formKey === 'mask') {
          const maskPhys = buildMaskHeadMaterial(cloned, matCfg, headBounds, bodyNeckRef);
          maskHeadShader = maskPhys.userData.maskShaderUniforms;
          return maskPhys;
        } else {
          const normHeadMat = buildNormalHeadTransformMaterial(cloned, matCfg, maskMatCfg, headBounds);
          normalHeadTxShader = normHeadMat.userData.normalHeadTxUniforms;
          return normHeadMat;
        }
      }

      // 7. Body skin (Hybrid DQS-LBS + Anatomical Elbow Sculpting + warm Crease Micro-AO!)
      if (isBodySkinMesh(meshName, matName)) {
        if (cloned.roughness !== undefined) cloned.roughness = matCfg.skinRoughness ?? 0.56;
        if (cloned.metalness !== undefined) cloned.metalness = 0.02;
        if (obj.isSkinnedMesh) applyDualQuaternionSkinning(cloned, DEFAULT_HYBRID_DQS_WEIGHT, { elbowUniforms: elbowSculptUniforms, enableCreaseAO: true });
        cloned.needsUpdate = true;
        return cloned;
      }

      // Default PBR polish (apply identical DQS + elbow vertex sculpting to skinned sleeves/gloves/garments so they match skin 1:1)
      if (obj.isSkinnedMesh) applyDualQuaternionSkinning(cloned, DEFAULT_HYBRID_DQS_WEIGHT, { elbowUniforms: elbowSculptUniforms, enableCreaseAO: false });
      cloned.needsUpdate = true;
      return cloned;
    });

    obj.material = Array.isArray(obj.material) ? tunedMats : tunedMats[0];
    originalMaterials.set(obj, obj.material);

    const finalMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const fm of finalMats) {
      if (!fm) continue;
      baseMatFlags.set(fm, {
        transparent: !!fm.transparent,
        depthWrite: fm.depthWrite !== false,
        opacity: fm.opacity ?? 1.0,
        alphaTest: fm.alphaTest ?? 0
      });
    }
  });

  // Shared clay material for Inspect Clay Mode (shares identical DQS + elbow vertex sculpting)
  const clayMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8bdc6,
    roughness: 0.82,
    metalness: 0.02
  });
  applyDualQuaternionSkinning(clayMaterial, DEFAULT_HYBRID_DQS_WEIGHT, { elbowUniforms: elbowSculptUniforms, enableCreaseAO: false });

  const hairMeshSet = new Set(hairMeshes);
  const glassesMeshSet = new Set(glassesMeshes);
  const eyelashMeshSet = new Set(eyelashMeshes);
  let inspectHideHairFlag = false;
  let inspectHideEyesFlag = false;

  function updateFrame() {
    // Sync per-side live elbow bend (0..1) and post-skinning outer bisector / tangent axes every frame
    const liveElbow = rigAdapter?.getLiveElbowShaderState?.();
    if (liveElbow) {
      elbowSculptUniforms.uElbowBendL.value = liveElbow.bendL;
      elbowSculptUniforms.uElbowBendR.value = liveElbow.bendR;
      elbowSculptUniforms.uElbowLiveOutDirL.value.copy(liveElbow.liveOutDirL);
      elbowSculptUniforms.uElbowLiveTanDirL.value.copy(liveElbow.liveTanDirL);
      elbowSculptUniforms.uElbowLiveOutDirR.value.copy(liveElbow.liveOutDirR);
      elbowSculptUniforms.uElbowLiveTanDirR.value.copy(liveElbow.liveTanDirR);
    }

    if (!maskHeadShader && !normalHeadTxShader && normalEyeShaders.length === 0 && normalHairTxShaders.length === 0 && maskHairPeelShaders.length === 0) return;
    if (headBone) {
      modelRoot.updateMatrixWorld(true);
      if (maskHeadShader || maskHairPeelShaders.length > 0) {
        headBone.getWorldPosition(_headPos);
        headBone.getWorldQuaternion(_headQuat);
        // Locked kead_after mask head delta (translation + rotation inverse)
        _deltaQuat.copy(_headQuat).multiply(restHeadQuatInv);
        _tmpMatA.makeTranslation(-_headPos.x, -_headPos.y, -_headPos.z);
        _tmpMatB.makeRotationFromQuaternion(_deltaQuat.invert());
        _invDeltaMatrix.makeTranslation(restHeadBonePos.x, restHeadBonePos.y, restHeadBonePos.z);
        _invDeltaMatrix.multiply(_tmpMatB).multiply(_tmpMatA);
        if (maskHeadShader) maskHeadShader.uHeadDeltaInv.value.copy(_invDeltaMatrix);
        for (const mhE of maskHairPeelShaders) {
          mhE.uniforms.uHeadDeltaInv.value.copy(_invDeltaMatrix);
        }
      }
      if (normalHeadTxShader || normalEyeShaders.length > 0 || normalHairTxShaders.length > 0) {
        // Full scale-safe inverse matrix (restHeadWorld * inv(liveHeadWorld)) so height growth (1.06x) never shifts wood wrap or hair cut!
        _tmpMatA.copy(headBone.matrixWorld).invert();
        invScaleSafeDeltaMatrix.copy(restHeadWorldMatrix).multiply(_tmpMatA);
        _liveHeadCenterW.copy(restHeadCenterLocal).applyMatrix4(headBone.matrixWorld);
        if (normalHeadTxShader) normalHeadTxShader.uHeadDeltaInv.value.copy(invScaleSafeDeltaMatrix);
        for (const eyeU of normalEyeShaders) eyeU.uHeadDeltaInv.value.copy(invScaleSafeDeltaMatrix);
        for (const hairE of normalHairTxShaders) {
          hairE.uniforms.uHeadDeltaInv.value.copy(invScaleSafeDeltaMatrix);
          hairE.uniforms.uLiveHeadCenterW.value.copy(_liveHeadCenterW);
        }
      }
    } else {
      if (maskHeadShader) maskHeadShader.uHeadDeltaInv.value.identity();
      for (const mhE of maskHairPeelShaders) mhE.uniforms.uHeadDeltaInv.value.identity();
      if (normalHeadTxShader) normalHeadTxShader.uHeadDeltaInv.value.identity();
      for (const eyeU of normalEyeShaders) eyeU.uHeadDeltaInv.value.identity();
      for (const hairE of normalHairTxShaders) hairE.uniforms.uHeadDeltaInv.value.identity();
    }
  }

  function applyMeshAlpha(mesh, alphaScale) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const fading = alphaScale < 0.995;
    for (const m of mats) {
      if (!m) continue;
      const base = baseMatFlags.get(m);
      if (!base) continue;
      if (fading) {
        m.transparent = true;
        m.depthWrite = alphaScale > 0.72 ? base.depthWrite : false;
        m.opacity = base.opacity * Math.max(0, Math.min(1, alphaScale));
      } else {
        m.transparent = base.transparent;
        m.depthWrite = base.depthWrite;
        m.opacity = base.opacity;
      }
    }
  }

  /**
   * Apply or clear Three.js local clipping planes on EVERY child mesh & material
   * (including o_head, o_eyebase_L/R, o_tooth, o_tang, hair, clothing, shoes)
   * so solid top-to-bottom transformation wipe never leaks eyes or parts.
   */
  function setClippingPlanes(planes) {
    const activePlanes = (Array.isArray(planes) && planes.length > 0) ? planes : null;
    const hasClip = !!activePlanes;
    for (const m of allMeshes) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat) continue;
        mat.clippingPlanes = activePlanes;
        mat.clipShadows = hasClip;
      }
    }
    clayMaterial.clippingPlanes = activePlanes;
  }

  /**
   * Drive transformation visual effects (Put-On wood growth wrap, wood->rubber, red eyes,
   * hair clip/fade, glasses/eyelash hide; AND Take-Off back-to-front L/R peel reveal + hair fade + eye revert).
   */
  function setTransformState({
    wrapProgress = 0,
    woodToRubber = 0,
    eyeRedMix = 0,
    ponytailFade = 1,
    glassesAlpha = 1,
    eyelashAlpha = 1,
    peelProgressL = 0,
    peelProgressR = 0,
    eyeRevertMix = 0
  } = {}) {
    if (normalHeadTxShader) {
      normalHeadTxShader.uWrapProgress.value = wrapProgress;
      normalHeadTxShader.uWoodToRubber.value = woodToRubber;
    }
    for (const eyeU of normalEyeShaders) {
      eyeU.uEyeRedMix.value = eyeRedMix;
    }
    for (const hairE of normalHairTxShaders) {
      hairE.uniforms.uWrapProgress.value = wrapProgress;
      hairE.uniforms.uPonytailFade.value = ponytailFade;
      const base = baseMatFlags.get(hairE.mat);
      if (hairE.isPonytail) {
        if (ponytailFade < 0.995) {
          hairE.mat.transparent = true;
          hairE.mat.depthWrite = false;
          hairE.mat.alphaTest = 0.02;
        } else if (base) {
          hairE.mat.transparent = base.transparent;
          hairE.mat.depthWrite = base.depthWrite;
          hairE.mat.alphaTest = base.alphaTest;
        }
      }
      if (!inspectHideHairFlag) {
        const shouldHide = (hairE.isPonytail && ponytailFade <= 0.015) || (!hairE.isPonytail && wrapProgress >= 0.992);
        hairE.mesh.visible = !shouldHide;
      }
    }

    // Mask-form Take-Off Orange-Peel skin reveal, back-to-front hair fade & red->brown eye revert
    if (maskHeadShader) {
      maskHeadShader.uPeelProgressL.value = peelProgressL;
      maskHeadShader.uPeelProgressR.value = peelProgressR;
    }
    for (const mEyeU of maskEyeShaders) {
      mEyeU.uEyeRevertMix.value = eyeRevertMix;
    }
    const maxHairPeel = Math.max(peelProgressL, peelProgressR);
    for (const mhE of maskHairPeelShaders) {
      mhE.uniforms.uPeelProgressL.value = peelProgressL;
      mhE.uniforms.uPeelProgressR.value = peelProgressR;
      const base = baseMatFlags.get(mhE.mat);
      if (maxHairPeel > 0.005) {
        mhE.mat.transparent = true;
        mhE.mat.depthWrite = false;
        mhE.mat.alphaTest = 0.02;
      } else if (base) {
        mhE.mat.transparent = base.transparent;
        mhE.mat.depthWrite = base.depthWrite;
        mhE.mat.alphaTest = base.alphaTest;
      }
      if (!inspectHideHairFlag) {
        const fullyPeeled = peelProgressL >= 0.985 && peelProgressR >= 0.985;
        mhE.mesh.visible = !fullyPeeled;
      }
    }

    if (formKey === 'normal') {
      for (const gm of glassesMeshes) {
        if (gm.userData._txGlassesSavedVis === undefined) {
          gm.userData._txGlassesSavedVis = gm.visible;
        }
        const visAllowed = gm.userData._txGlassesSavedVis !== false;
        if (!visAllowed) continue;
        gm.visible = glassesAlpha > 0.02;
        applyMeshAlpha(gm, glassesAlpha);
      }
      for (const em of eyelashMeshes) {
        if (!inspectHideEyesFlag) {
          em.visible = eyelashAlpha > 0.02;
        }
        applyMeshAlpha(em, eyelashAlpha);
      }
    }
  }

  function resetTransformState() {
    setClippingPlanes(null);
    if (normalHeadTxShader) {
      normalHeadTxShader.uWrapProgress.value = 0;
      normalHeadTxShader.uWoodToRubber.value = 0;
    }
    for (const eyeU of normalEyeShaders) {
      eyeU.uEyeRedMix.value = 0;
    }
    for (const hairE of normalHairTxShaders) {
      hairE.uniforms.uWrapProgress.value = 0;
      hairE.uniforms.uPonytailFade.value = 1;
      const base = baseMatFlags.get(hairE.mat);
      if (base) {
        hairE.mat.transparent = base.transparent;
        hairE.mat.depthWrite = base.depthWrite;
        hairE.mat.opacity = base.opacity;
        hairE.mat.alphaTest = base.alphaTest;
      }
      hairE.mesh.visible = !inspectHideHairFlag;
    }
    if (maskHeadShader) {
      maskHeadShader.uPeelProgressL.value = 0;
      maskHeadShader.uPeelProgressR.value = 0;
    }
    for (const mEyeU of maskEyeShaders) {
      mEyeU.uEyeRevertMix.value = 0;
    }
    for (const mhE of maskHairPeelShaders) {
      mhE.uniforms.uPeelProgressL.value = 0;
      mhE.uniforms.uPeelProgressR.value = 0;
      const base = baseMatFlags.get(mhE.mat);
      if (base) {
        mhE.mat.transparent = base.transparent;
        mhE.mat.depthWrite = base.depthWrite;
        mhE.mat.opacity = base.opacity;
        mhE.mat.alphaTest = base.alphaTest;
      }
      mhE.mesh.visible = !inspectHideHairFlag;
    }
    for (const gm of glassesMeshes) {
      if (gm.userData._txGlassesSavedVis !== undefined) {
        gm.visible = gm.userData._txGlassesSavedVis;
        delete gm.userData._txGlassesSavedVis;
      }
      applyMeshAlpha(gm, 1);
    }
    for (const em of eyelashMeshes) {
      em.visible = !inspectHideEyesFlag;
      applyMeshAlpha(em, 1);
    }
    for (const m of allMeshes) {
      if (formKey === 'mask' && isEyelashMesh(m.name || '', '')) {
        m.visible = false;
        continue;
      }
      if (hairMeshSet.has(m)) {
        m.visible = !inspectHideHairFlag;
      }
      applyMeshAlpha(m, 1);
    }
  }

  function setHairHidden(hidden) {
    inspectHideHairFlag = !!hidden;
    for (const m of hairMeshes) {
      m.visible = !hidden;
    }
  }

  function setEyesHidden(hidden) {
    inspectHideEyesFlag = !!hidden;
    for (const m of eyeMeshes) {
      m.visible = !hidden;
    }
  }

  function setClayMode(enabled) {
    for (const m of allMeshes) {
      m.material = enabled ? clayMaterial : originalMaterials.get(m);
    }
  }

  return {
    hairMeshes,
    eyeMeshes,
    glassesMeshes,
    headBounds,
    updateFrame,
    setClippingPlanes,
    setTransformState,
    resetTransformState,
    setHairHidden,
    setEyesHidden,
    setClayMode
  };
}
