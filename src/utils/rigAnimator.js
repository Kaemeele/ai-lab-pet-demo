// web/src/components/rigAnimator.ts
import * as THREE from "three";
var RANDOM_GESTURE_POOL = [
  "ajustar_lentes",
  "manos_en_cintura",
  "risa_cientifica",
  "saludo_paddock",
  "pensativa",
  "estiramiento",
  "six_seven",
  "floss_fortnite",
  "default_dance_fortnite",
  "take_the_l_fortnite",
  "orange_justice",
  "happy_jump",
  "wave_and_stretch"
];
var DANCE_POOL = [
  "dance_umapyoi",
  "dance_idol_sway",
  "dance_victory",
  "six_seven",
  "floss_fortnite",
  "default_dance_fortnite",
  "take_the_l_fortnite",
  "orange_justice",
  "happy_jump",
  "wave_and_stretch"
];
var GESTURE_DURATIONS = {
  smile: 2.6,
  smug: 2.8,
  wave: 2.8,
  nod: 2.2,
  surprised: 2.4,
  angry: 2.6,
  sad: 2.8,
  ajustar_lentes: 3.6,
  manos_en_cintura: 4.2,
  risa_cientifica: 4,
  saludo_paddock: 3.8,
  pensativa: 4.2,
  estiramiento: 4.4,
  dance_umapyoi: 6.5,
  dance_idol_sway: 6.8,
  agnes_baila: 5.6,
  dance_victory: 5.4,
  combat_guard: 3.6,
  combat_attack: 2.8,
  combat_dodge: 2.6,
  combat_counter: 3.2,
  six_seven: 4.6,
  floss_fortnite: 5.2,
  default_dance_fortnite: 5.8,
  take_the_l_fortnite: 5,
  orange_justice: 5.4,
  happy_jump: 3.6,
  wave_and_stretch: 4.2
};
var TAP_REACTIONS = [
  "saludo_paddock",
  "ajustar_lentes",
  "risa_cientifica",
  "manos_en_cintura",
  "pensativa",
  "estiramiento"
];
var SKIN_FACE_PATTERN = /(face|skin|head|bdy|body|mbdy|mchr|mouth|eye|lash|mayu|brow|cheek)/i;
var CHIBI_OVERLAY_PATTERN = /(mouth|eye|lash|mayu|brow|cheek)/i;
var CHIBI_TOP_OVERLAY_PATTERN = /(mayu|brow|cheek)/i;
var CHIBI_MODEL_PATTERN = /(mchr|mbdy|chibi)/i;
var BLINK_MORPH_ALLOW = /(blink|eye_?close|eyes_?closed|wink|mabata)/i;
var HAPPY_EYE_MORPH_ALLOW = /(happy|joy|smile_?eye|eye_?smile|niko|laugh_?eye)/i;
var MORPH_LEFT_PATTERN = /(_l\b|left|\.l\b)/i;
var MORPH_RIGHT_PATTERN = /(_r\b|right|\.r\b)/i;
var BLINK_MORPH_DENY = /(mouth|lip|jaw|tongue|tooth|cheek|pos|offset|brow|mayu)/i;
var POSE_KEYS = [
  "hipX",
  "hipY",
  "hipRx",
  "hipRy",
  "hipRz",
  "waistRx",
  "waistRy",
  "waistRz",
  "chestRx",
  "chestRy",
  "chestRz",
  "neckRx",
  "headRx",
  "headRy",
  "headRz",
  "shoulderLrz",
  "shoulderRrz",
  "armLrz",
  "armLry",
  "armLrx",
  "elbowLry",
  "elbowLrz",
  "wristLrz",
  "armRrz",
  "armRry",
  "armRrx",
  "elbowRry",
  "elbowRrz",
  "wristRrz",
  "thighLrx",
  "thighLrz",
  "kneeLrx",
  "ankleLrx",
  "toeLrx",
  "thighRrx",
  "thighRrz",
  "kneeRrx",
  "ankleRrx",
  "toeRrx",
  "mouthOpen",
  "smileL",
  "smileR",
  "browL",
  "browR",
  "eyeWide",
  "eyeCloseL",
  "eyeCloseR",
  "happyEye",
  "eyeGazeX",
  "eyeGazeY",
  "earPerk",
  "tailEnergy"
];
var _euler = new THREE.Euler(0, 0, 0, "YXZ");
var _qModel = new THREE.Quaternion();
var _qLocal = new THREE.Quaternion();
var _vOffset = new THREE.Vector3();
var _tmpPos = new THREE.Vector3();
var _tmpQuat = new THREE.Quaternion();
var _tmpScale = new THREE.Vector3();
var _rootInv = new THREE.Matrix4();
var _relMat = new THREE.Matrix4();
function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}
function isValidBoneName(name) {
  return !name.includes("_Handle") && !name.includes("_end_") && !name.includes("_IK");
}
function bindBone(root, bone) {
  _rootInv.copy(root.matrixWorld).invert();
  const parent = bone.parent ?? root;
  _relMat.multiplyMatrices(_rootInv, parent.matrixWorld);
  _relMat.decompose(_tmpPos, _tmpQuat, _tmpScale);
  const scaleAvg = Math.max(1e-4, (Math.abs(_tmpScale.x) + Math.abs(_tmpScale.y) + Math.abs(_tmpScale.z)) / 3);
  return {
    bone,
    restPos: bone.position.clone(),
    restQuat: bone.quaternion.clone(),
    restScale: bone.scale.clone(),
    parentQuat: _tmpQuat.clone(),
    parentQuatInv: _tmpQuat.clone().invert(),
    parentScale: scaleAvg
  };
}
function applyRot(bind, rx, ry, rz) {
  if (!bind) return;
  _euler.set(rx, ry, rz, "YXZ");
  _qModel.setFromEuler(_euler);
  _qLocal.copy(bind.parentQuatInv).multiply(_qModel).multiply(bind.parentQuat);
  bind.bone.quaternion.copy(_qLocal).multiply(bind.restQuat);
}
function applyOffset(bind, dx, dy, dz) {
  if (!bind) return;
  _vOffset.set(dx, dy, dz).applyQuaternion(bind.parentQuatInv).divideScalar(bind.parentScale);
  bind.bone.position.copy(bind.restPos).add(_vOffset);
}
function damp(current, target, lambda, dt) {
  const safeDt = dt < 0 ? 0 : dt > 0.05 ? 0.05 : dt;
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}
function easeInOutSine(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));
}
function easeInOutBell(p) {
  const clamped = clamp01(p);
  return clamped < 0.5 ? easeInOutSine(clamped * 2) : easeInOutSine((1 - clamped) * 2);
}
function createPoseChannels(dropAngle) {
  return {
    hipX: 0,
    hipY: 0,
    hipRx: 0,
    hipRy: 0,
    hipRz: 0,
    waistRx: 0,
    waistRy: 0,
    waistRz: 0,
    chestRx: 0,
    chestRy: 0,
    chestRz: 0,
    neckRx: 0,
    headRx: 0,
    headRy: 0,
    headRz: 0,
    shoulderLrz: -0.06,
    shoulderRrz: 0.06,
    armLrz: -dropAngle,
    armLry: 0.08,
    armLrx: 0.06,
    elbowLry: -0.26,
    elbowLrz: 0,
    wristLrz: -0.08,
    armRrz: dropAngle,
    armRry: -0.08,
    armRrx: 0.06,
    elbowRry: 0.26,
    elbowRrz: 0,
    wristRrz: 0.08,
    thighLrx: 0,
    thighLrz: 0,
    kneeLrx: 0,
    ankleLrx: 0,
    toeLrx: 0,
    thighRrx: 0,
    thighRrz: 0,
    kneeRrx: 0,
    ankleRrx: 0,
    toeRrx: 0,
    mouthOpen: 0,
    smileL: 0.35,
    smileR: 0.35,
    browL: 0.06,
    browR: 0.06,
    eyeWide: 0,
    eyeCloseL: 0,
    eyeCloseR: 0,
    happyEye: 0,
    eyeGazeX: 0,
    eyeGazeY: 0,
    earPerk: 0.1,
    tailEnergy: 0.55
  };
}
function normalizeGestureName(raw) {
  if (!raw) return "none";
  const key = raw.trim().toLowerCase();
  if (key in GESTURE_DURATIONS) {
    return key;
  }
  return "none";
}
function easeInOut(t) {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}
function isDanceGesture(name) {
  return name === "dance_umapyoi" || name === "dance_idol_sway" || name === "agnes_baila" || name === "dance_victory" || name === "six_seven" || name === "floss_fortnite" || name === "default_dance_fortnite" || name === "take_the_l_fortnite" || name === "orange_justice" || name === "happy_jump" || name === "wave_and_stretch";
}
function registerSpecularGlossinessPlugin(loader) {
  loader.register((rawParser) => {
    const parser = rawParser;
    return {
      name: "KHR_materials_pbrSpecularGlossiness",
      extendMaterialParams(materialIndex, materialParams) {
        const materialDef = parser.json.materials?.[materialIndex];
        const ext = materialDef?.extensions?.KHR_materials_pbrSpecularGlossiness;
        if (!ext) return null;
        const pending = [];
        if (Array.isArray(ext.diffuseFactor)) {
          const [r, g, b, a] = ext.diffuseFactor;
          materialParams.color = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
          if (a !== void 0 && a < 1) {
            materialParams.opacity = a;
            materialParams.transparent = true;
            if (a === 0) {
              materialParams.depthWrite = false;
            }
          }
        }
        if (ext.diffuseTexture !== void 0) {
          pending.push(parser.assignTexture(materialParams, "map", ext.diffuseTexture, THREE.SRGBColorSpace));
        }
        materialParams.roughness = 1;
        materialParams.metalness = 0;
        return Promise.all(pending).then(() => void 0);
      }
    };
  });
}
function syncChibiMouthSeamNormals(faceMesh, mouthMesh) {
  const fPos = faceMesh.geometry?.getAttribute("position");
  const fNrm = faceMesh.geometry?.getAttribute("normal");
  const mPos = mouthMesh.geometry?.getAttribute("position");
  const mNrm = mouthMesh.geometry?.getAttribute("normal");
  if (!fPos || !fNrm || !mPos || !mNrm) return;
  let updated = false;
  for (let i = 0; i < mPos.count; i++) {
    if (mNrm.getZ(i) <= 0) continue;
    const mx = mPos.getX(i);
    const my = mPos.getY(i);
    const mz = mPos.getZ(i);
    for (let j = 0; j < fPos.count; j++) {
      if (Math.abs(mx - fPos.getX(j)) < 2e-3 && Math.abs(my - fPos.getY(j)) < 2e-3 && Math.abs(mz - fPos.getZ(j)) < 2e-3) {
        mNrm.setXYZ(i, fNrm.getX(j), fNrm.getY(j), fNrm.getZ(j));
        updated = true;
        break;
      }
    }
  }
  if (updated) {
    mNrm.needsUpdate = true;
  }
}
function resolveHeadFocusTarget(root, isChibi = false) {
  root.updateMatrixWorld(true);
  let headObj = null;
  root.traverse((obj) => {
    if (headObj) return;
    const name = (obj.name || "").trim();
    if (/^(?:.*_)?head(?:_\d+)?$/i.test(name)) {
      headObj = obj;
    }
  });
  if (headObj) {
    const worldPos = new THREE.Vector3();
    headObj.getWorldPosition(worldPos);
    return worldPos;
  }
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  return new THREE.Vector3(center.x, box.min.y + size.y * (isChibi ? 0.75 : 0.84), center.z);
}
function prepareAvatarMaterials(root, isChibiHint = false) {
  let detectedChibi = isChibiHint;
  const opaqueMaterialNames = /* @__PURE__ */ new Set();
  let chibiFaceMesh = null;
  let chibiMouthMesh = null;
  root.traverse((obj) => {
    if (obj.name && (CHIBI_MODEL_PATTERN.test(obj.name) || /^M_(Eye|Mouth)(_\d+)?$/i.test(obj.name))) {
      detectedChibi = true;
    }
    const mesh = obj;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat) continue;
      if (CHIBI_MODEL_PATTERN.test(mat.name || "")) {
        detectedChibi = true;
      }
      if (!mat.transparent && mat.name) {
        opaqueMaterialNames.add(mat.name);
      }
    }
  });
  root.traverse((obj) => {
    const mesh = obj;
    if (!mesh.isMesh || !mesh.material) return;
    const isArrayMat = Array.isArray(mesh.material);
    const mats = Array.isArray(mesh.material) ? [...mesh.material] : [mesh.material];
    const combinedName = `${mesh.name || ""} ${mats.map((m) => m?.name || "").join(" ")}`;
    const isFacePart = /(face|cheek|mouth|eye|mayu)/i.test(combinedName);
    if (isFacePart || SKIN_FACE_PATTERN.test(combinedName)) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
    if (detectedChibi && /face/i.test(combinedName) && !CHIBI_OVERLAY_PATTERN.test(combinedName)) {
      chibiFaceMesh = mesh;
      mesh.renderOrder = 0;
    }
    let replacedAny = false;
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat) continue;
      const matName = mat.name || "";
      const keyName = `${mesh.name || ""} ${matName}`;
      const isMouthMat = /mouth/i.test(keyName);
      if ("map" in mat && mat.map instanceof THREE.Texture) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.needsUpdate = true;
      }
      if ("emissiveMap" in mat && mat.emissiveMap instanceof THREE.Texture) {
        mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        mat.emissiveMap.needsUpdate = true;
      }
      if (isMouthMat && detectedChibi) {
        chibiMouthMesh = mesh;
      }
      if (isFacePart && "flatShading" in mat) {
        mat.flatShading = false;
      }
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.flatShading = false;
        mat.roughness = 1;
        mat.metalness = 0;
        mat.envMapIntensity = 0.25;
        mat.toneMapped = true;
        mat.side = THREE.DoubleSide;
        if (/^(mtl_bdy1032_30(\.001)?|.*alpha0(\.001)?)$/i.test(matName) || mat.emissiveMap && /bdy|alpha0/i.test(matName)) {
          mat.emissiveIntensity = 0;
          mat.emissive.setHex(0);
        }
      } else {
        mat.side = THREE.DoubleSide;
      }
      if (/(mtl_bdy1032_30_Alpha1|Alpha1\.001|mtl_chr1032_02_hair_Alpha0)/i.test(matName)) {
        mat.transparent = true;
        mat.depthWrite = false;
      }
      if (detectedChibi && CHIBI_OVERLAY_PATTERN.test(keyName)) {
        mat.transparent = true;
        mat.depthWrite = false;
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -1;
        mat.polygonOffsetUnits = -1;
        mesh.renderOrder = CHIBI_TOP_OVERLAY_PATTERN.test(keyName) ? 3 : 2;
      }
      if (!detectedChibi && !mat.transparent && /bdy.*\.001$/i.test(matName) && opaqueMaterialNames.has(matName.replace(/\.001$/i, ""))) {
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -1;
        mat.polygonOffsetUnits = -1;
      }
      mat.needsUpdate = true;
    }
    if (replacedAny) {
      mesh.material = isArrayMat ? mats : mats[0];
    }
  });
  if (detectedChibi && chibiFaceMesh && chibiMouthMesh) {
    syncChibiMouthSeamNormals(chibiFaceMesh, chibiMouthMesh);
  }
}
var AgnesRigAnimator = class {
  hip;
  waist;
  spine;
  chest;
  neck;
  head;
  shoulderL;
  armL;
  elbowL;
  wristL;
  shoulderR;
  armR;
  elbowR;
  wristR;
  thighL;
  kneeL;
  ankleL;
  toeL;
  thighR;
  kneeR;
  ankleR;
  toeR;
  earL1;
  earL2;
  earL3;
  earR1;
  earR2;
  earR3;
  tailCtrl;
  tailSegs;
  eyeL;
  eyeR;
  upperEyelidsL;
  upperEyelidsR;
  lowerEyelidsL;
  lowerEyelidsR;
  browL;
  browR;
  browSegsL;
  browSegsR;
  mouthBottomCenter;
  mouthBottomSide;
  mouthUpCenter;
  mouthCornerL;
  mouthCornerR;
  cheekL;
  cheekR;
  morphBindings;
  isChibiRig;
  dropAngle;
  nextEyeEventAt = 1.8;
  eyeEventTimer = -1;
  eyeEventKind = "blink";
  eyeEventDuration = 0.16;
  nextEarTwitchAt = 2.4;
  earTwitchTimer = -1;
  earTwitchSide = 1;
  earTwitchDouble = false;
  tailPhase = 0;
  tailCtrlPitch = -0.07;
  tailCtrlYaw = 0;
  tailCtrlRoll = 0;
  tailSegYaws = [];
  nextMicroExprAt = 3.1;
  microExprTimer = -1;
  microExprDuration = 1.9;
  microExprKind = 0;
  microExprSide = 1;
  gestureQueue = [];
  activeQueuedGesture = null;
  activeQueuedRemaining = 0;
  activeQueuedDuration = 0;
  nextAutoGestureIn = 4.5;
  lastRandomGesture = "none";
  tapIdx = 0;
  danceIdx = 0;
  gestureClock = 0;
  lastGesture = "none";
  lastExternalGesture = "none";
  cur;
  tgt;
  hasBones;
  constructor(wrapper) {
    wrapper.updateMatrixWorld(true);
    const allNodes = [];
    const morphBindings = [];
    wrapper.traverse((obj) => {
      if (obj.name && isValidBoneName(obj.name)) {
        allNodes.push(obj);
      }
      const mesh = obj;
      if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        const dict = mesh.morphTargetDictionary;
        const names = Object.keys(dict);
        if (names.length > 0) {
          console.debug("[AgnesRig] morphTargetDictionary:", mesh.name, names);
        }
        const blinkAll = [];
        const blinkL = [];
        const blinkR = [];
        const happyEyes = [];
        for (const [morphName, idx] of Object.entries(dict)) {
          if (BLINK_MORPH_DENY.test(morphName)) continue;
          if (HAPPY_EYE_MORPH_ALLOW.test(morphName)) {
            happyEyes.push(idx);
          } else if (BLINK_MORPH_ALLOW.test(morphName)) {
            if (MORPH_LEFT_PATTERN.test(morphName)) {
              blinkL.push(idx);
            } else if (MORPH_RIGHT_PATTERN.test(morphName)) {
              blinkR.push(idx);
            } else {
              blinkAll.push(idx);
            }
          }
        }
        if (blinkAll.length > 0 || blinkL.length > 0 || blinkR.length > 0 || happyEyes.length > 0) {
          morphBindings.push({
            influences: mesh.morphTargetInfluences,
            blinkAll,
            blinkL,
            blinkR,
            happyEyes
          });
        }
      }
    });
    this.morphBindings = morphBindings;
    const findOne = (regex) => {
      const found = allNodes.find((n) => regex.test(n.name));
      return found ? bindBone(wrapper, found) : null;
    };
    const findMany = (regex) => allNodes.filter((n) => regex.test(n.name)).map((n) => bindBone(wrapper, n));
    this.hip = findOne(/^(?:Hip|Hips|Position|mixamorig:?Hips)(_\d+)?$/i);
    this.waist = findOne(/^(?:Waist|Spine1|mixamorig:?Spine1)(_\d+)?$/i);
    this.spine = findOne(/^(?:Spine|mixamorig:?Spine)(_\d+)?$/i);
    this.chest = findOne(/^(?:Chest|UpperBody|Upper_?Chest|mixamorig:?Spine2)(_\d+)?$/i);
    this.neck = findOne(/^(?:Neck|mixamorig:?Neck)(_\d+)?$/i);
    this.head = findOne(/^(?:Head|mixamorig:?Head)(_\d+)?$/i);
    this.shoulderL = findOne(/^(?:Shoulder_L|LeftShoulder|mixamorig:?LeftShoulder)(_\d+)?$/i);
    this.armL = findOne(/^(?:Arm_L|LeftArm|mixamorig:?LeftArm)(_\d+)?$/i);
    this.elbowL = findOne(/^(?:Elbow_L|LeftForeArm|mixamorig:?LeftForeArm)(_\d+)?$/i);
    this.wristL = findOne(/^(?:Wrist_L|LeftHand|mixamorig:?LeftHand)(_\d+)?$/i);
    this.shoulderR = findOne(/^(?:Shoulder_R|RightShoulder|mixamorig:?RightShoulder)(_\d+)?$/i);
    this.armR = findOne(/^(?:Arm_R|RightArm|mixamorig:?RightArm)(_\d+)?$/i);
    this.elbowR = findOne(/^(?:Elbow_R|RightForeArm|mixamorig:?RightForeArm)(_\d+)?$/i);
    this.wristR = findOne(/^(?:Wrist_R|RightHand|mixamorig:?RightHand)(_\d+)?$/i);
    this.thighL = findOne(/^(?:Thigh_L|LeftUpLeg|mixamorig:?LeftUpLeg)(_\d+)?$/i);
    this.kneeL = findOne(/^(?:Knee_L|LeftLeg|mixamorig:?LeftLeg)(_\d+)?$/i);
    this.ankleL = findOne(/^(?:Ankle_L|LeftFoot|mixamorig:?LeftFoot)(_\d+)?$/i);
    this.toeL = findOne(/^(?:Toe_L|LeftToeBase|mixamorig:?LeftToeBase)(_\d+)?$/i);
    this.thighR = findOne(/^(?:Thigh_R|RightUpLeg|mixamorig:?RightUpLeg)(_\d+)?$/i);
    this.kneeR = findOne(/^(?:Knee_R|RightLeg|mixamorig:?RightLeg)(_\d+)?$/i);
    this.ankleR = findOne(/^(?:Ankle_R|RightFoot|mixamorig:?RightFoot)(_\d+)?$/i);
    this.toeR = findOne(/^(?:Toe_R|RightToeBase|mixamorig:?RightToeBase)(_\d+)?$/i);
    this.earL1 = findOne(/^Ear_01_L(_\d+)?$/i);
    this.earL2 = findOne(/^Ear_02_L(_\d+)?$/i);
    this.earL3 = findOne(/^Ear_03_L(_\d+)?$/i);
    this.earR1 = findOne(/^Ear_01_R(_\d+)?$/i);
    this.earR2 = findOne(/^Ear_02_R(_\d+)?$/i);
    this.earR3 = findOne(/^Ear_03_R(_\d+)?$/i);
    this.tailCtrl = findOne(/^Tail_Ctrl(_\d+)?$/i);
    this.tailSegs = findMany(/^Sp_Hi_Tail0_B_0[0-4](_\d+)?$/i);
    for (let i = 0; i < this.tailSegs.length; i++) {
      this.tailSegYaws.push(0);
    }
    this.isChibiRig = allNodes.some((n) => /^M_(Eye|Mouth)(_\d+)?$/i.test(n.name));
    this.eyeL = findOne(/^Eye_L(_\d+)?$/i);
    this.eyeR = findOne(/^Eye_R(_\d+)?$/i);
    this.upperEyelidsL = this.isChibiRig ? [] : findMany(/^(Eye_up_\d+_L|Eye_double_\d+_L|Eyelashes_L)(_\d+)?$/i);
    this.upperEyelidsR = this.isChibiRig ? [] : findMany(/^(Eye_up_\d+_R|Eye_double_\d+_R|Eyelashes_R)(_\d+)?$/i);
    this.lowerEyelidsL = this.isChibiRig ? [] : findMany(/^Eye_bottom_\d+_L(_\d+)?$/i);
    this.lowerEyelidsR = this.isChibiRig ? [] : findMany(/^Eye_bottom_\d+_R(_\d+)?$/i);
    this.browL = this.isChibiRig ? null : findOne(/^Eyebrow_offset_L(_\d+)?$/i);
    this.browR = this.isChibiRig ? null : findOne(/^Eyebrow_offset_R(_\d+)?$/i);
    this.browSegsL = this.isChibiRig ? [] : findMany(/^Eyebrow_0[1-4]_L(_\d+)?$/i);
    this.browSegsR = this.isChibiRig ? [] : findMany(/^Eyebrow_0[1-4]_R(_\d+)?$/i);
    this.mouthBottomCenter = this.isChibiRig ? [] : findMany(/^(Mouth_bottom_01_[CLR]|Tooth_bottom(_[LR])?)(_\d+)?$/i);
    this.mouthBottomSide = this.isChibiRig ? [] : findMany(/^Mouth_bottom_02_[LR](_\d+)?$/i);
    this.mouthUpCenter = this.isChibiRig ? [] : findMany(/^Mouth_up_01_[CLR](_\d+)?$/i);
    this.mouthCornerL = this.isChibiRig ? [] : findMany(/^(Mouth_L|Mouth_middle_L|Mouth_up_03_L|Mouth_bottom_03_L)(_\d+)?$/i);
    this.mouthCornerR = this.isChibiRig ? [] : findMany(/^(Mouth_R|Mouth_middle_R|Mouth_up_03_R|Mouth_bottom_03_R)(_\d+)?$/i);
    this.cheekL = this.isChibiRig ? null : findOne(/^Cheek_L(_\d+)?$/i);
    this.cheekR = this.isChibiRig ? null : findOne(/^Cheek_R(_\d+)?$/i);
    this.hasBones = Boolean(this.head || this.chest || this.armL || this.armR);
    this.dropAngle = this.isChibiRig ? 1.02 : 1.24;
    this.cur = createPoseChannels(this.dropAngle);
    this.tgt = createPoseChannels(this.dropAngle);
    if (this.hasBones) {
      console.debug("[AgnesRig] bound:", {
        chibi: this.isChibiRig,
        spine: Boolean(this.spine),
        legs: Boolean(this.thighL && this.kneeL),
        ears: Boolean(this.earL1 || this.earR1),
        tailSegs: this.tailSegs.length,
        morphMeshes: this.morphBindings.length
      });
      this.enqueueGesture("saludo_paddock", 2.4, true);
      this.applyCurrentPose(0, 0, 0, 0, 0);
    }
  }
  enqueueGesture(name, durationSec, immediate = false) {
    const dur = durationSec && durationSec > 0 ? durationSec : GESTURE_DURATIONS[name] ?? 3.6;
    if (immediate) {
      this.gestureQueue.length = 0;
      this.activeQueuedGesture = name;
      this.activeQueuedDuration = dur;
      this.activeQueuedRemaining = dur;
      this.gestureClock = 0;
      return;
    }
    if (this.gestureQueue.length >= 4) {
      this.gestureQueue.shift();
    }
    this.gestureQueue.push({ name, duration: dur });
  }
  triggerReaction(explicit) {
    const normalized = normalizeGestureName(explicit);
    if (normalized !== "none") {
      this.enqueueGesture(normalized, void 0, true);
      this.resetAutoGestureTimer();
      return;
    }
    const next = TAP_REACTIONS[this.tapIdx % TAP_REACTIONS.length];
    this.tapIdx += 1;
    this.enqueueGesture(next, void 0, true);
    this.resetAutoGestureTimer();
  }
  triggerDance(explicit) {
    const normalized = normalizeGestureName(explicit);
    const chosen = normalized !== "none" && isDanceGesture(normalized) ? normalized : DANCE_POOL[this.danceIdx++ % DANCE_POOL.length];
    this.enqueueGesture(chosen, GESTURE_DURATIONS[chosen], true);
    this.resetAutoGestureTimer();
    return chosen;
  }
  resetAutoGestureTimer() {
    this.nextAutoGestureIn = 8 + Math.random() * 7;
  }
  pickNextRandomGesture() {
    let pick = RANDOM_GESTURE_POOL[Math.floor(Math.random() * RANDOM_GESTURE_POOL.length)];
    if (pick === this.lastRandomGesture && RANDOM_GESTURE_POOL.length > 1) {
      const idx = RANDOM_GESTURE_POOL.indexOf(pick);
      pick = RANDOM_GESTURE_POOL[(idx + 1 + Math.floor(Math.random() * (RANDOM_GESTURE_POOL.length - 1))) % RANDOM_GESTURE_POOL.length];
    }
    this.lastRandomGesture = pick;
    return pick;
  }
  resetTargetToBaseIdle(elapsed) {
    const t = this.tgt;
    const drop = this.dropAngle;
    const breath = Math.sin(elapsed * 1.85);
    const breathSoft = Math.sin(elapsed * 1.85 - 0.55);
    const swaySlow = Math.sin(elapsed * 0.72);
    const lookWave = Math.sin(elapsed * 0.48) * 0.7 + Math.sin(elapsed * 0.21 + 1.3) * 0.3;
    t.hipX = swaySlow * 8e-3;
    t.hipY = breath * 3e-3;
    t.hipRx = 0;
    t.hipRy = Math.sin(elapsed * 0.46) * 0.04;
    t.hipRz = swaySlow * 0.022;
    t.waistRx = breath * 0.012;
    t.waistRy = swaySlow * 0.025;
    t.waistRz = -swaySlow * 0.018;
    t.chestRx = breath * 0.028;
    t.chestRy = swaySlow * 0.04;
    t.chestRz = -swaySlow * 0.014;
    t.neckRx = breathSoft * 0.016;
    t.headRx = breathSoft * 0.032 + Math.sin(elapsed * 0.64) * 0.022;
    t.headRy = lookWave * 0.11;
    t.headRz = Math.sin(elapsed * 0.62) * 0.045;
    t.shoulderLrz = -0.06 + breath * 0.032;
    t.shoulderRrz = 0.06 - breath * 0.032;
    t.armLrz = -drop + Math.sin(elapsed * 1.05) * 0.045;
    t.armLry = 0.09 + Math.sin(elapsed * 0.78) * 0.05;
    t.armLrx = 0.06;
    t.elbowLry = -0.28 - Math.sin(elapsed * 1.1) * 0.06;
    t.elbowLrz = 0;
    t.wristLrz = -0.08 + Math.sin(elapsed * 1.35) * 0.04;
    t.armRrz = drop - Math.sin(elapsed * 1.05 + 0.8) * 0.045;
    t.armRry = -0.09 - Math.sin(elapsed * 0.78 + 0.8) * 0.05;
    t.armRrx = 0.06;
    t.elbowRry = 0.28 + Math.sin(elapsed * 1.1 + 0.8) * 0.06;
    t.elbowRrz = 0;
    t.wristRrz = 0.08 - Math.sin(elapsed * 1.35 + 0.4) * 0.04;
    t.thighLrx = 0;
    t.thighLrz = 0;
    t.kneeLrx = 0;
    t.ankleLrx = 0;
    t.toeLrx = 0;
    t.thighRrx = 0;
    t.thighRrz = 0;
    t.kneeRrx = 0;
    t.ankleRrx = 0;
    t.toeRrx = 0;
    t.mouthOpen = 0;
    t.smileL = 0.34 + Math.sin(elapsed * 0.42) * 0.12;
    t.smileR = 0.34 + Math.sin(elapsed * 0.42) * 0.12;
    t.browL = 0.06 + Math.sin(elapsed * 0.48) * 0.04;
    t.browR = 0.06 + Math.sin(elapsed * 0.48) * 0.04;
    t.eyeWide = 0;
    t.eyeCloseL = 0;
    t.eyeCloseR = 0;
    t.happyEye = 0;
    t.eyeGazeX = lookWave * 0.38;
    t.eyeGazeY = Math.sin(elapsed * 0.34) * 0.14;
    t.earPerk = 0.1 + Math.sin(elapsed * 0.85) * 0.12;
    t.tailEnergy = 0.52;
  }
  applyStateOverrides(elapsed, state) {
    const t = this.tgt;
    const drop = this.dropAngle;
    if (state === "thinking") {
      t.armRrz = 0.58;
      t.armRry = 0.65;
      t.armRrx = 0.16;
      t.elbowRry = 1.5;
      t.elbowRrz = 0.22;
      t.armLrz = -drop + 0.14;
      t.elbowLry = -0.52;
      t.headRz = 0.13;
      t.headRx = -0.06;
      t.headRy = 0.15;
      t.chestRy = 0.06;
      t.smileL = 0.12;
      t.smileR = 0.26;
      t.browL = 0.48;
      t.browR = -0.16;
      t.eyeGazeX = 0.55;
      t.eyeGazeY = 0.45;
      t.earPerk = -0.24;
      t.tailEnergy = 0.26;
    } else if (state === "talking") {
      const syllableWave = Math.sin(elapsed * 13.5) * 0.45 + Math.sin(elapsed * 8.2 + 1.1) * 0.35 + Math.sin(elapsed * 20 + 0.5) * 0.2;
      const phraseGate = Math.sin(elapsed * 2.1) > -0.68 ? 1 : 0.12;
      t.mouthOpen = clamp01((0.48 + syllableWave * 0.52) * phraseGate);
      t.smileL = 0.52;
      t.smileR = 0.52;
      t.browL = 0.2 + Math.sin(elapsed * 3.8) * 0.1;
      t.browR = 0.2 + Math.sin(elapsed * 3.8) * 0.1;
      t.headRx = Math.sin(elapsed * 4.4) * 0.06;
      t.headRy = Math.sin(elapsed * 2.2) * 0.1;
      t.headRz = Math.sin(elapsed * 1.9) * 0.055;
      t.armLrz = -drop + 0.26 + Math.sin(elapsed * 3.1) * 0.1;
      t.elbowLry = -0.62 - Math.sin(elapsed * 3.4) * 0.2;
      t.armRrz = drop - 0.26 - Math.cos(elapsed * 2.8) * 0.1;
      t.elbowRry = 0.62 + Math.cos(elapsed * 3.1) * 0.2;
      t.earPerk = 0.28;
      t.tailEnergy = 0.95;
    } else if (state === "alert") {
      t.armLrz = -drop + 0.3;
      t.elbowLry = -0.54;
      t.armRrz = drop - 0.3;
      t.elbowRry = 0.54;
      t.headRx = -0.05;
      t.headRy = 0;
      t.headRz = 0;
      t.chestRx = -0.05;
      t.smileL = 0;
      t.smileR = 0;
      t.mouthOpen = 0.34;
      t.browL = 0.72;
      t.browR = 0.72;
      t.eyeWide = 0.75;
      t.earPerk = 0.8;
      t.tailEnergy = 1.2;
    }
  }
  applyGestureOverrides(activeGesture, elapsed) {
    if (activeGesture === "none") return;
    const t = this.tgt;
    const g = this.gestureClock;
    const drop = this.dropAngle;
    const dur = this.activeQueuedDuration > 0 ? this.activeQueuedDuration : GESTURE_DURATIONS[activeGesture] ?? 3.6;
    const progress = clamp01(g / Math.max(0.1, dur));
    const chibiScale = this.isChibiRig ? 0.55 : 1;
    if (activeGesture === "ajustar_lentes") {
      const pushPhase = Math.sin(progress * Math.PI);
      const microPush = Math.sin(g * 4.5) * 0.04 * pushPhase;
      t.chestRy = -0.09;
      t.waistRz = 0.025;
      t.headRz = -0.09;
      t.headRy = -0.11;
      t.headRx = -0.04;
      t.armRrz = -0.08;
      t.armRry = 0.64;
      t.armRrx = 0.32 + microPush;
      t.elbowRry = 1.62 + microPush;
      t.elbowRrz = -0.28;
      t.wristRrz = -0.24;
      t.armLrz = -drop + 0.14;
      t.elbowLry = -0.42;
      t.smileL = 0.86;
      t.smileR = 0.24;
      t.browL = 0.58;
      t.browR = -0.2;
      t.eyeGazeX = -0.22;
      t.eyeGazeY = 0.08;
      t.earPerk = 0.42;
      t.tailEnergy = 0.78;
    } else if (activeGesture === "manos_en_cintura") {
      const sway = Math.sin(g * 1.9) * 0.02;
      t.hipRz = -0.045 + sway;
      t.waistRz = 0.04 - sway;
      t.chestRx = -0.075;
      t.chestRy = -0.07;
      t.shoulderLrz = -0.02;
      t.shoulderRrz = 0.02;
      t.armLrz = this.isChibiRig ? -0.66 : -0.74;
      t.armLry = 0.14;
      t.armLrx = 0.04;
      t.elbowLrz = -1.04;
      t.elbowLry = -0.52;
      t.armRrz = this.isChibiRig ? 0.66 : 0.74;
      t.armRry = -0.14;
      t.armRrx = 0.04;
      t.elbowRrz = 1.04;
      t.elbowRry = 0.52;
      t.headRx = -0.04;
      t.headRy = 0.09;
      t.headRz = 0.07;
      t.smileL = 0.74;
      t.smileR = 0.54;
      t.browL = 0.3;
      t.browR = 0.1;
      t.earPerk = 0.45;
      t.tailEnergy = 0.88;
    } else if (activeGesture === "risa_cientifica") {
      const chuckle = Math.sin(g * 11.2);
      const pulse = 0.5 + 0.5 * chuckle;
      t.chestRx = -0.11 - pulse * 0.035;
      t.waistRx = -0.04;
      t.headRx = -0.12 - pulse * 0.045;
      t.headRz = Math.sin(g * 3.1) * 0.06;
      t.shoulderLrz = -0.02 + pulse * 0.095;
      t.shoulderRrz = 0.02 - pulse * 0.095;
      t.armLrz = -0.46 - pulse * 0.08;
      t.armLry = -0.18;
      t.armLrx = 0.12;
      t.elbowLry = -0.82;
      t.elbowLrz = -0.34 - pulse * 0.12;
      t.armRrz = 0.46 + pulse * 0.08;
      t.armRry = 0.18;
      t.armRrx = 0.12;
      t.elbowRry = 0.82;
      t.elbowRrz = 0.34 + pulse * 0.12;
      t.happyEye = 0.92;
      t.eyeCloseL = 0.78;
      t.eyeCloseR = 0.78;
      t.mouthOpen = clamp01(0.24 + pulse * 0.34);
      t.smileL = 0.94;
      t.smileR = 0.94;
      t.browL = 0.36;
      t.browR = 0.36;
      t.earPerk = 0.52;
      t.tailEnergy = 1.25;
    } else if (activeGesture === "saludo_paddock") {
      const bounce = Math.abs(Math.sin(g * 5.8));
      const wave = Math.sin(g * 9.8);
      t.hipY = (-0.028 * (1 - bounce) + 0.012 * bounce) * chibiScale;
      t.thighLrx = -0.12 * (1 - bounce);
      t.kneeLrx = 0.24 * (1 - bounce);
      t.ankleLrx = -0.12 * (1 - bounce);
      t.thighRrx = -0.12 * (1 - bounce);
      t.kneeRrx = 0.24 * (1 - bounce);
      t.ankleRrx = -0.12 * (1 - bounce);
      t.hipRz = Math.sin(g * 2.9) * 0.04;
      t.waistRz = -Math.sin(g * 2.9) * 0.035;
      t.armRrz = -0.36;
      t.armRrx = 0.18;
      t.armRry = 0.2;
      t.elbowRrz = -1.22 + wave * 0.34;
      t.elbowRry = 0.22;
      t.wristRrz = wave * 0.24;
      t.armLrz = -0.58 + Math.sin(g * 5.8 + 0.6) * 0.14;
      t.armLry = 0.18;
      t.armLrx = 0.12;
      t.elbowLrz = 0.62 - wave * 0.18;
      t.elbowLry = -0.44;
      t.headRz = -0.09 + Math.sin(g * 2.9) * 0.05;
      t.headRx = -0.04;
      t.smileL = 0.92;
      t.smileR = 0.92;
      t.happyEye = 0.45;
      t.browL = 0.34;
      t.browR = 0.34;
      t.earPerk = 0.6;
      t.tailEnergy = 1.3;
    } else if (activeGesture === "pensativa") {
      t.chestRy = 0.08;
      t.hipRz = 0.03;
      t.waistRz = -0.025;
      t.armRrz = 0.56;
      t.armRry = 0.66;
      t.armRrx = 0.18;
      t.elbowRry = 1.54;
      t.elbowRrz = 0.24;
      t.wristRrz = 0.12;
      t.armLrz = -drop + 0.22;
      t.armLry = 0.36;
      t.elbowLry = -0.78;
      t.headRz = 0.14;
      t.headRy = 0.18;
      t.headRx = -0.09;
      t.eyeGazeX = 0.62;
      t.eyeGazeY = 0.5;
      t.browL = 0.48;
      t.browR = -0.18;
      t.smileL = 0.16;
      t.smileR = 0.3;
      t.earPerk = -0.22;
      t.tailEnergy = 0.3;
    } else if (activeGesture === "estiramiento") {
      const twist = Math.sin(progress * Math.PI * 2);
      const liftEnv = Math.sin(progress * Math.PI);
      t.waistRy = twist * 0.16;
      t.chestRy = twist * 0.22;
      t.chestRx = -0.065 * liftEnv;
      t.headRy = -twist * 0.1;
      t.headRx = -0.08 * liftEnv;
      t.headRz = twist * 0.07;
      t.shoulderLrz = -0.05 + (0.08 + twist * 0.06) * liftEnv;
      t.shoulderRrz = 0.05 - (0.08 - twist * 0.06) * liftEnv;
      t.armLrz = -drop + (0.48 + twist * 0.14) * liftEnv;
      t.armLry = -0.18 * liftEnv;
      t.elbowLry = -0.42 * liftEnv - 0.18;
      t.armRrz = drop - (0.48 - twist * 0.14) * liftEnv;
      t.armRry = 0.18 * liftEnv;
      t.elbowRry = 0.42 * liftEnv + 0.18;
      t.eyeCloseL = 0.52 * liftEnv;
      t.eyeCloseR = 0.52 * liftEnv;
      t.happyEye = 0.4 * liftEnv;
      t.smileL = 0.62;
      t.smileR = 0.62;
      t.earPerk = -0.18 * liftEnv;
      t.tailEnergy = 0.45;
    } else if (activeGesture === "combat_guard") {
      const breathe = Math.sin(g * 4.2);
      t.hipY = -0.04 * chibiScale;
      t.hipRy = -0.24;
      t.chestRy = 0.16;
      t.chestRx = 0.08 + breathe * 0.02;
      t.headRy = 0.12;
      t.headRx = 0.05;
      t.thighLrx = -0.24;
      t.kneeLrx = 0.34;
      t.thighRrx = 0.18;
      t.kneeRrx = 0.18;
      t.armLrz = -drop + 0.72;
      t.armLry = 0.56;
      t.elbowLry = -1.42;
      t.armRrz = drop - 0.64;
      t.armRry = -0.44;
      t.elbowRry = 1.32;
      t.browL = -0.45;
      t.browR = -0.45;
      t.eyeGazeY = -0.1;
      t.smileL = 0.08;
      t.smileR = 0.08;
      t.earPerk = 0.45;
      t.tailEnergy = 1.2;
    } else if (activeGesture === "combat_attack") {
      const strike = easeInOutBell(progress);
      t.hipY = -0.03 * strike * chibiScale;
      t.hipRy = -0.32 * strike;
      t.chestRy = 0.42 * strike;
      t.chestRx = 0.14 * strike;
      t.headRy = -0.14 * strike;
      t.armRrz = drop - 0.95 * strike;
      t.armRry = -0.82 * strike;
      t.armRrx = -0.45 * strike;
      t.elbowRry = 0.25;
      t.armLrz = -drop + 0.48;
      t.elbowLry = -1.15;
      t.browL = -0.55;
      t.browR = -0.55;
      t.mouthOpen = 0.42 * strike;
      t.earPerk = 0.55;
      t.tailEnergy = 1.5;
    } else if (activeGesture === "combat_dodge") {
      const evade = easeInOutBell(progress);
      t.hipX = -0.11 * evade * chibiScale;
      t.hipY = -0.07 * evade * chibiScale;
      t.hipRz = -0.18 * evade;
      t.waistRz = 0.12 * evade;
      t.chestRx = 0.16 * evade;
      t.headRz = 0.14 * evade;
      t.thighLrx = -0.32 * evade;
      t.kneeLrx = 0.52 * evade;
      t.thighRrx = -0.18 * evade;
      t.kneeRrx = 0.38 * evade;
      t.armLrz = -drop + 0.62 * evade;
      t.elbowLry = -1.25;
      t.armRrz = drop - 0.58 * evade;
      t.elbowRry = 1.18;
      t.eyeWide = 0.55 * evade;
      t.earPerk = 0.6;
      t.tailEnergy = 1.4;
    } else if (activeGesture === "combat_counter") {
      const phase = progress < 0.42 ? -easeInOut(progress / 0.42) * 0.6 : easeInOut((progress - 0.42) / 0.58);
      t.hipY = -0.04 * Math.abs(phase) * chibiScale;
      t.hipRy = 0.26 * phase;
      t.chestRy = -0.38 * phase;
      t.chestRx = 0.12 * Math.max(0, phase);
      t.armLrz = -drop + 0.85 * Math.max(0, phase);
      t.armLry = 0.68 * Math.max(0, phase);
      t.elbowLry = phase < 0 ? -1.45 : -0.35;
      t.armRrz = drop - 0.55;
      t.elbowRry = 1.2;
      t.browL = -0.5;
      t.browR = -0.5;
      t.smileL = 0.22;
      t.smileR = 0.48;
      t.earPerk = 0.5;
      t.tailEnergy = 1.45;
    } else if (activeGesture === "agnes_baila") {
      const beat = g * 3.8;
      const sway = Math.sin(beat);
      const bounce = Math.abs(Math.sin(beat * 2));
      t.hipY = -0.035 * (1 - bounce) * chibiScale;
      t.hipX = sway * 0.03 * chibiScale;
      t.hipRz = sway * 0.08;
      t.chestRy = -sway * 0.18;
      t.headRz = sway * 0.1;
      t.armLrz = -drop + 0.62 + sway * 0.28;
      t.elbowLry = -1.05 + sway * 0.3;
      t.armRrz = drop - 0.62 + sway * 0.28;
      t.elbowRry = 1.05 + sway * 0.3;
      t.happyEye = 0.65;
      t.smileL = 0.72;
      t.smileR = 0.72;
      t.earPerk = 0.45;
      t.tailEnergy = 1.5;
    } else if (activeGesture === "dance_umapyoi") {
      const cycle = g % 4.5 / 4.5;
      if (cycle < 0.34) {
        const p = easeInOut(cycle / 0.34);
        const bounce = Math.abs(Math.sin(p * Math.PI * 2));
        const sway = Math.sin(p * Math.PI * 2);
        const dip = 1 - bounce;
        t.hipY = -0.044 * dip * chibiScale;
        t.hipX = sway * 0.024 * chibiScale;
        t.hipRz = sway * 0.06;
        t.hipRy = sway * 0.09;
        t.waistRz = -sway * 0.05;
        t.chestRy = -sway * 0.1;
        t.thighLrx = -0.22 * dip;
        t.kneeLrx = 0.44 * dip;
        t.ankleLrx = -0.2 * dip;
        t.toeLrx = 0.14 * bounce;
        t.thighRrx = -0.22 * dip;
        t.kneeRrx = 0.44 * dip;
        t.ankleRrx = -0.2 * dip;
        t.toeRrx = 0.14 * bounce;
        t.armLrz = -0.38;
        t.armLrx = 0.45 + bounce * 0.25;
        t.elbowLry = -1.45;
        t.armRrz = 0.38;
        t.armRrx = 0.45 + bounce * 0.25;
        t.elbowRry = 1.45;
        t.headRx = -0.04 + dip * 0.08;
        t.headRz = -sway * 0.07;
        t.earPerk = 0.65 + bounce * 0.28;
      } else if (cycle < 0.68) {
        const p = easeInOut((cycle - 0.34) / 0.34);
        const side = Math.sin(p * Math.PI * 2);
        const dip = 1 - Math.abs(side);
        t.hipY = -0.032 * dip * chibiScale;
        t.hipX = side * 0.038 * chibiScale;
        t.hipRz = side * 0.09;
        t.hipRy = side * 0.12;
        t.waistRz = -side * 0.07;
        t.chestRy = -side * 0.14;
        t.thighLrx = Math.max(0, side) * -0.28 - 0.14 * dip;
        t.thighLrz = Math.max(0, side) * 0.08;
        t.kneeLrx = Math.max(0, side) * 0.48 + 0.26 * dip;
        t.ankleLrx = -0.18 * dip;
        t.toeLrx = Math.max(0, -side) * 0.22;
        t.thighRrx = Math.max(0, -side) * -0.28 - 0.14 * dip;
        t.thighRrz = Math.max(0, -side) * -0.08;
        t.kneeRrx = Math.max(0, -side) * 0.48 + 0.26 * dip;
        t.ankleRrx = -0.18 * dip;
        t.toeRrx = Math.max(0, side) * 0.22;
        t.armLrz = -0.45 + side * 0.35;
        t.armLrx = 0.32 + side * 0.2;
        t.elbowLry = -1.2;
        t.armRrz = 0.45 + side * 0.35;
        t.armRrx = 0.32 - side * 0.2;
        t.elbowRry = 1.2;
        t.headRz = side * 0.1;
        t.headRy = -side * 0.08;
        t.earPerk = 0.5 + dip * 0.2;
      } else {
        const p = easeInOut((cycle - 0.68) / 0.32);
        const turn = Math.sin(p * Math.PI);
        t.hipY = -0.025 * turn * chibiScale;
        t.hipRy = turn * 0.24;
        t.hipRz = turn * 0.06;
        t.chestRy = -turn * 0.16;
        t.chestRx = -0.05 * turn;
        t.thighLrx = -0.16 * turn;
        t.kneeLrx = 0.32 * turn;
        t.ankleLrx = -0.16 * turn;
        t.thighRrx = -0.16 * turn;
        t.kneeRrx = 0.32 * turn;
        t.ankleRrx = -0.16 * turn;
        t.armLrz = -0.75 * turn - 0.25;
        t.armRrz = 0.75 * turn + 0.25;
        t.elbowLry = -0.65;
        t.elbowRry = 0.65;
        t.headRy = -turn * 0.12;
        t.headRx = -0.04 * turn;
        t.earPerk = 0.55 + turn * 0.25;
      }
      t.smileL = 0.94;
      t.smileR = 0.94;
      t.mouthOpen = 0.22;
      t.browL = 0.36;
      t.browR = 0.36;
      t.happyEye = 0.55;
      t.tailEnergy = 1.65;
    } else if (activeGesture === "dance_idol_sway") {
      const swayPhase = g * 1.8 * Math.PI;
      const sway = Math.sin(swayPhase * 0.5);
      const swayCos = Math.cos(swayPhase * 0.5);
      const doubleDip = 0.5 - 0.5 * Math.cos(swayPhase);
      t.hipX = sway * 0.036 * chibiScale;
      t.hipY = -0.03 * doubleDip * chibiScale;
      t.hipRz = sway * 0.09;
      t.hipRy = sway * 0.12;
      t.waistRz = -sway * 0.085;
      t.waistRy = sway * 0.08;
      t.chestRy = sway * 0.14;
      t.chestRz = -sway * 0.05;
      t.chestRx = -0.04 + doubleDip * 0.04;
      const bendL = Math.max(0, sway) * 0.24 + doubleDip * 0.12;
      const bendR = Math.max(0, -sway) * 0.24 + doubleDip * 0.12;
      t.thighLrx = -bendL;
      t.kneeLrx = bendL * 1.85;
      t.ankleLrx = -bendL * 0.85;
      t.thighRrx = -bendR;
      t.kneeRrx = bendR * 1.85;
      t.ankleRrx = -bendR * 0.85;
      t.armLrz = -0.48 + sway * 0.42;
      t.armLry = -0.18 + swayCos * 0.2;
      t.armLrx = 0.14;
      t.elbowLry = -0.58 - swayCos * 0.22;
      t.elbowLrz = -0.22 + sway * 0.28;
      t.wristLrz = sway * 0.26;
      t.armRrz = 0.48 + sway * 0.42;
      t.armRry = 0.18 + swayCos * 0.2;
      t.armRrx = 0.14;
      t.elbowRry = 0.58 - swayCos * 0.22;
      t.elbowRrz = 0.22 + sway * 0.28;
      t.wristRrz = sway * 0.26;
      t.headRz = sway * 0.15;
      t.headRy = -sway * 0.12;
      t.headRx = Math.sin(swayPhase) * 0.05;
      t.smileL = 0.88;
      t.smileR = 0.88;
      t.happyEye = 0.58;
      t.browL = 0.28;
      t.browR = 0.28;
      t.earPerk = 0.42 + Math.abs(sway) * 0.35;
      t.tailEnergy = 1.45;
    } else if (activeGesture === "six_seven") {
      const phase = g % 0.95 / 0.95;
      const e = phase < 0.5 ? easeInOut(phase * 2) : easeInOut((1 - phase) * 2);
      const side = e * 2 - 1;
      const dip = 1 - Math.abs(side);
      t.hipY = -0.024 * dip * chibiScale;
      t.hipX = side * 0.022 * chibiScale;
      t.hipRy = side * 0.1;
      t.hipRz = side * 0.06;
      t.waistRx = 0.04;
      t.waistRz = -side * 0.07;
      t.chestRy = -side * 0.1;
      t.chestRz = side * 0.05;
      t.thighLrx = -0.14 * dip;
      t.kneeLrx = 0.28 * dip;
      t.ankleLrx = -0.14 * dip;
      t.thighRrx = -0.14 * dip;
      t.kneeRrx = 0.28 * dip;
      t.ankleRrx = -0.14 * dip;
      t.headRz = -side * 0.09;
      t.headRx = -0.05 + dip * 0.06;
      t.armLrx = 0.55 + side * 0.4;
      t.armLrz = -0.24;
      t.elbowLry = -0.95;
      t.elbowLrz = -0.2 + side * 0.28;
      t.armRrx = 0.55 - side * 0.4;
      t.armRrz = 0.24;
      t.elbowRry = 0.95;
      t.elbowRrz = 0.2 - side * 0.28;
      t.smileL = 0.72;
      t.smileR = 0.72;
      t.happyEye = 0.35;
      t.browL = 0.18;
      t.browR = 0.18;
      t.earPerk = 0.35 + dip * 0.18;
      t.tailEnergy = 1.25;
    } else if (activeGesture === "floss_fortnite") {
      const cycle = g % 0.88 / 0.88;
      const e = cycle < 0.5 ? easeInOut(cycle * 2) : easeInOut((1 - cycle) * 2);
      const swing = e * 2 - 1;
      const dip = 1 - Math.abs(swing);
      const cross = cycle < 0.25 || cycle > 0.75 ? 1 : -1;
      t.hipY = -0.022 * dip * chibiScale;
      t.hipX = swing * 0.052 * chibiScale;
      t.hipRz = -swing * 0.16;
      t.hipRy = swing * 0.12;
      t.waistRz = swing * 0.11;
      t.chestRy = -swing * 0.18;
      t.headRz = -swing * 0.06;
      t.headRx = dip * 0.05;
      t.armLrx = cross * 0.65;
      t.armLrz = -0.22 - swing * 0.42;
      t.elbowLrz = -0.18;
      t.armRrx = -cross * 0.65;
      t.armRrz = 0.22 - swing * 0.42;
      t.elbowRrz = 0.18;
      t.thighLrx = -0.12 * dip;
      t.kneeLrx = 0.24 * dip + Math.abs(swing) * 0.08;
      t.ankleLrx = -0.12 * dip;
      t.thighRrx = -0.12 * dip;
      t.kneeRrx = 0.24 * dip + Math.abs(swing) * 0.08;
      t.ankleRrx = -0.12 * dip;
      t.smileL = 0.65;
      t.smileR = 0.65;
      t.earPerk = 0.35 + dip * 0.2;
      t.tailEnergy = 1.5;
    } else if (activeGesture === "default_dance_fortnite") {
      const phase = g % 1.35 / 1.35;
      const e = phase < 0.5 ? easeInOut(phase * 2) : easeInOut((1 - phase) * 2);
      const step = e * 2 - 1;
      const hop = easeInOut(1 - Math.abs(phase * 2 - 1));
      const dip = 1 - hop;
      t.hipY = (hop * 0.032 - dip * 0.025) * chibiScale;
      t.hipX = step * 0.028 * chibiScale;
      t.hipRy = step * 0.24;
      t.hipRz = step * 0.07;
      t.chestRy = -step * 0.2;
      t.waistRz = -step * 0.06;
      t.headRy = -step * 0.1;
      t.headRx = dip * 0.06;
      t.thighLrx = Math.max(0, step) * -0.38 - 0.12 * dip;
      t.kneeLrx = Math.max(0, step) * 0.6 + 0.24 * dip;
      t.ankleLrx = -0.14 * dip;
      t.toeLrx = Math.max(0, step) * 0.22;
      t.thighRrx = Math.max(0, -step) * -0.38 - 0.12 * dip;
      t.kneeRrx = Math.max(0, -step) * 0.6 + 0.24 * dip;
      t.ankleRrx = -0.14 * dip;
      t.toeRrx = Math.max(0, -step) * 0.22;
      t.armLrz = -0.35 + Math.abs(step) * 0.55;
      t.elbowLry = -0.85;
      t.armRrz = 0.35 - Math.abs(step) * 0.55;
      t.elbowRry = 0.85;
      t.smileL = 0.8;
      t.smileR = 0.8;
      t.happyEye = 0.55;
      t.earPerk = 0.4 + hop * 0.25;
      t.tailEnergy = 1.55;
    } else if (activeGesture === "take_the_l_fortnite") {
      const phase = g % 0.96 / 0.96;
      const e = phase < 0.5 ? easeInOut(phase * 2) : easeInOut((1 - phase) * 2);
      const hop = e * 2 - 1;
      const bounce = Math.abs(hop);
      const dip = 1 - bounce;
      t.hipY = (bounce * 0.032 - dip * 0.024) * chibiScale;
      t.hipX = hop * 0.024 * chibiScale;
      t.hipRz = hop * 0.09;
      t.hipRy = -hop * 0.12;
      t.chestRy = hop * 0.1;
      t.thighLrx = hop > 0 ? -0.48 * bounce : -0.12 * dip;
      t.kneeLrx = hop > 0 ? 0.76 * bounce : 0.24 * dip;
      t.ankleLrx = -0.14 * dip;
      t.toeLrx = hop > 0 ? 0.26 * bounce : 0;
      t.thighRrx = hop < 0 ? -0.48 * bounce : -0.12 * dip;
      t.kneeRrx = hop < 0 ? 0.76 * bounce : 0.24 * dip;
      t.ankleRrx = -0.14 * dip;
      t.toeRrx = hop < 0 ? 0.26 * bounce : 0;
      t.armRrz = 0.85;
      t.armRrx = 0.45;
      t.elbowRry = 1.25;
      t.elbowRrz = 0.65;
      t.armLrz = -0.48;
      t.elbowLry = -0.95;
      t.headRz = -hop * 0.09;
      t.headRx = dip * 0.05;
      t.smileL = 0.85;
      t.smileR = 0.85;
      t.browL = 0.3;
      t.earPerk = 0.45 + bounce * 0.25;
      t.tailEnergy = 1.4;
    } else if (activeGesture === "orange_justice") {
      const phase = g % 0.92 / 0.92;
      const e = phase < 0.5 ? easeInOut(phase * 2) : easeInOut((1 - phase) * 2);
      const beat = e * 2 - 1;
      const dip = 1 - Math.abs(beat);
      t.hipY = -0.044 * dip * chibiScale;
      t.hipX = beat * 0.024 * chibiScale;
      t.hipRy = beat * 0.14;
      t.hipRz = beat * 0.07;
      t.waistRx = 0.14 * dip;
      t.chestRx = 0.1 * dip;
      t.chestRy = -beat * 0.14;
      t.headRx = 0.06 * dip;
      t.headRz = -beat * 0.08;
      t.kneeLrx = 0.46 * dip;
      t.kneeRrx = 0.46 * dip;
      t.thighLrx = -0.24 * dip;
      t.thighRrx = -0.24 * dip;
      t.ankleLrx = -0.2 * dip;
      t.ankleRrx = -0.2 * dip;
      t.armLrz = -0.35 - beat * 0.65;
      t.armLrx = 0.45 + Math.abs(beat) * 0.35;
      t.elbowLrz = -0.45 * beat;
      t.armRrz = 0.35 - beat * 0.65;
      t.armRrx = 0.45 + Math.abs(beat) * 0.35;
      t.elbowRrz = -0.45 * beat;
      t.smileL = 0.75;
      t.smileR = 0.75;
      t.earPerk = 0.38 + dip * 0.24;
      t.tailEnergy = 1.6;
    } else if (activeGesture === "happy_jump") {
      const jump = Math.abs(Math.sin(g * Math.PI * 2.8));
      t.hipY = jump * 0.065 * chibiScale;
      t.kneeLrx = (1 - jump) * 0.25;
      t.kneeRrx = (1 - jump) * 0.25;
      t.armLrz = -0.95 - jump * 0.25;
      t.armRrz = 0.95 + jump * 0.25;
      t.elbowLrz = -0.2;
      t.elbowRrz = 0.2;
      t.headRx = -0.08 * jump;
      t.smileL = 0.92;
      t.smileR = 0.92;
      t.happyEye = 0.85;
      t.earPerk = 0.7;
      t.tailEnergy = 1.8;
    } else if (activeGesture === "wave_and_stretch") {
      if (g < 2.1) {
        const st = Math.sin(g / 2.1 * Math.PI);
        t.chestRx = -0.1 * st;
        t.armLrz = -0.85 * st;
        t.armRrz = 0.85 * st;
        t.headRx = -0.08 * st;
        t.smileL = 0.55;
        t.smileR = 0.55;
      } else {
        const wv = Math.sin((g - 2.1) * Math.PI * 4);
        t.armRrz = 0.85;
        t.elbowRrz = 0.45 + wv * 0.35;
        t.wristRrz = wv * 0.28;
        t.headRz = 0.08;
        t.smileL = 0.85;
        t.smileR = 0.85;
        t.happyEye = 0.6;
      }
      t.earPerk = 0.4;
      t.tailEnergy = 1.25;
    } else if (activeGesture === "dance_victory") {
      if (g < 2.1) {
        const spinT = g / 2.1;
        const spinWave = Math.sin(spinT * Math.PI * 2);
        const hop = Math.abs(Math.sin(spinT * Math.PI * 4));
        const dip = 1 - hop;
        t.hipY = -0.036 * dip * chibiScale;
        t.hipRy = spinWave * 0.32;
        t.waistRy = spinWave * 0.18;
        t.chestRy = spinWave * 0.24;
        t.hipRz = spinWave * 0.06;
        t.thighLrx = -0.18 * dip;
        t.kneeLrx = 0.34 * dip;
        t.ankleLrx = -0.16 * dip;
        t.thighRrx = -0.18 * dip;
        t.kneeRrx = 0.34 * dip;
        t.ankleRrx = -0.16 * dip;
        t.armLrz = -0.44 + spinWave * 0.28;
        t.elbowLry = -0.68;
        t.armRrz = 0.44 + spinWave * 0.28;
        t.elbowRry = 0.68;
        t.headRz = -spinWave * 0.1;
        t.smileL = 0.86;
        t.smileR = 0.86;
        t.earPerk = 0.5;
        t.tailEnergy = 1.5;
      } else {
        const holdT = g - 2.1;
        const settleBounce = Math.sin(holdT * 4.2) * Math.exp(-holdT * 1.1);
        t.hipY = settleBounce * 0.014 * chibiScale;
        t.hipRz = -0.055;
        t.hipRy = -0.14;
        t.waistRz = 0.05;
        t.chestRx = -0.08;
        t.chestRy = -0.12;
        t.armLrz = this.isChibiRig ? -0.66 : -0.74;
        t.armLry = 0.14;
        t.elbowLrz = -1.04;
        t.elbowLry = -0.5;
        t.armRrz = -0.46;
        t.armRrx = 0.14;
        t.armRry = 0.16;
        t.elbowRrz = -0.2 + Math.sin(holdT * 5) * 0.08;
        t.elbowRry = 0.24;
        t.wristRrz = -0.14;
        t.headRx = -0.06;
        t.headRy = 0.12;
        t.headRz = -0.08;
        t.smileL = 0.96;
        t.smileR = 0.96;
        t.eyeCloseR = 0.9;
        t.happyEye = 0.72;
        t.browL = 0.42;
        t.browR = 0.28;
        t.earPerk = 0.72;
        t.tailEnergy = 1.55;
      }
    } else if (activeGesture === "smile") {
      t.smileL = 0.88;
      t.smileR = 0.88;
      t.happyEye = 0.48;
      t.browL = 0.24;
      t.browR = 0.24;
      t.headRz = 0.1;
      t.tailEnergy = 1.05;
    } else if (activeGesture === "smug") {
      t.smileL = 0.85;
      t.smileR = 0.22;
      t.mouthOpen = 0;
      t.browL = 0.68;
      t.browR = -0.24;
      t.headRx = -0.07;
      t.headRy = -0.15;
      t.headRz = -0.06;
      t.armRrz = 0.74;
      t.armRry = 0.35;
      t.elbowRry = 1.12;
      t.earPerk = 0.35;
    } else if (activeGesture === "wave") {
      t.armRrz = -0.34;
      t.armRrx = 0.18;
      t.armRry = 0.2;
      t.elbowRrz = -1.28 + Math.sin(g * 9.5) * 0.34;
      t.elbowRry = 0.25;
      t.wristRrz = Math.sin(g * 9.5) * 0.2;
      t.smileL = 0.86;
      t.smileR = 0.86;
      t.browL = 0.3;
      t.browR = 0.3;
      t.headRz = -0.09;
      t.tailEnergy = 1.15;
    } else if (activeGesture === "nod") {
      const nodWave = Math.sin(g * 7.8) * Math.exp(-g * 0.55);
      t.headRx = 0.14 + nodWave * 0.18;
      t.neckRx = nodWave * 0.07;
      t.smileL = 0.72;
      t.smileR = 0.72;
    } else if (activeGesture === "surprised") {
      t.mouthOpen = 0.38;
      t.smileL = 0;
      t.smileR = 0;
      t.browL = 0.85;
      t.browR = 0.85;
      t.eyeWide = 0.85;
      t.headRx = -0.08;
      t.earPerk = 0.85;
      t.armLrz = -0.82;
      t.elbowLry = -0.65;
      t.armRrz = 0.82;
      t.elbowRry = 0.65;
    } else if (activeGesture === "angry") {
      t.browL = -0.9;
      t.browR = -0.9;
      t.smileL = -0.25;
      t.smileR = -0.25;
      t.mouthOpen = 0.14;
      t.eyeCloseL = 0.22;
      t.eyeCloseR = 0.22;
      t.headRx = 0.06;
      t.earPerk = -0.45;
    } else if (activeGesture === "sad") {
      t.browL = 0.85;
      t.browR = 0.85;
      t.smileL = -0.45;
      t.smileR = -0.45;
      t.mouthOpen = 0;
      t.eyeCloseL = 0.28;
      t.eyeCloseR = 0.28;
      t.headRx = 0.14;
      t.earPerk = -0.65;
      t.tailEnergy = 0.15;
    }
    if (elapsed < 0) return;
  }
  advanceGestureScheduler(dt, state, externalGesture) {
    if (externalGesture !== this.lastExternalGesture) {
      this.lastExternalGesture = externalGesture;
      if (externalGesture !== "none") {
        this.activeQueuedGesture = null;
        this.activeQueuedRemaining = 0;
        this.gestureQueue.length = 0;
      }
    }
    if (externalGesture !== "none") {
      return externalGesture;
    }
    if (state !== "idle") {
      if (this.activeQueuedGesture) {
        this.activeQueuedGesture = null;
        this.activeQueuedRemaining = 0;
        this.activeQueuedDuration = 0;
      }
      return "none";
    }
    if (this.activeQueuedGesture) {
      this.activeQueuedRemaining -= dt;
      if (this.activeQueuedRemaining <= 0) {
        this.activeQueuedGesture = null;
        this.activeQueuedRemaining = 0;
        this.activeQueuedDuration = 0;
      }
    }
    if (!this.activeQueuedGesture && this.gestureQueue.length > 0) {
      const next = this.gestureQueue.shift();
      this.activeQueuedGesture = next.name;
      this.activeQueuedDuration = next.duration;
      this.activeQueuedRemaining = next.duration;
      this.gestureClock = 0;
      return this.activeQueuedGesture;
    }
    if (!this.activeQueuedGesture) {
      this.nextAutoGestureIn -= dt;
      if (this.nextAutoGestureIn <= 0) {
        const nextRandom = this.pickNextRandomGesture();
        this.enqueueGesture(nextRandom, void 0, true);
        this.resetAutoGestureTimer();
      }
    }
    return this.activeQueuedGesture ?? "none";
  }
  eyeOutCloseL = 0;
  eyeOutCloseR = 0;
  eyeOutHappy = 0;
  applyMicroExpressions(dt, elapsed, state, activeGesture) {
    if (state !== "idle" || activeGesture !== "none") {
      this.microExprTimer = -1;
      return;
    }
    if (elapsed >= this.nextMicroExprAt && this.microExprTimer < 0) {
      this.microExprTimer = 0;
      this.microExprKind = (this.microExprKind + 1 + Math.floor(Math.random() * 3)) % 4;
      this.microExprSide = Math.random() > 0.5 ? 1 : -1;
      this.microExprDuration = 1.6 + Math.random() * 1.4;
    }
    if (this.microExprTimer < 0) return;
    this.microExprTimer += dt;
    if (this.microExprTimer >= this.microExprDuration) {
      this.microExprTimer = -1;
      this.nextMicroExprAt = elapsed + 2.8 + Math.random() * 3.6;
      return;
    }
    const w = easeInOutBell(this.microExprTimer / this.microExprDuration);
    const t = this.tgt;
    if (this.microExprKind === 0) {
      t.headRz += this.microExprSide * 0.055 * w;
      t.headRy += this.microExprSide * 0.06 * w;
      t.browL += 0.16 * w;
      t.browR += 0.05 * w;
      t.smileL += 0.16 * w;
      t.smileR += 0.08 * w;
    } else if (this.microExprKind === 1) {
      t.headRx += 0.045 * w;
      t.smileL += 0.22 * w;
      t.smileR += 0.22 * w;
      t.happyEye = Math.max(t.happyEye, 0.28 * w);
    } else if (this.microExprKind === 2) {
      t.headRx -= 0.035 * w;
      t.headRz -= this.microExprSide * 0.035 * w;
      t.mouthOpen = Math.max(t.mouthOpen, 0.12 * w);
      t.browL += 0.12 * w;
      t.browR += 0.12 * w;
    } else {
      t.headRy += this.microExprSide * 0.085 * w;
      t.eyeGazeX += this.microExprSide * 0.24 * w;
      t.smileL += (this.microExprSide > 0 ? 0.24 : 0.06) * w;
      t.smileR += (this.microExprSide < 0 ? 0.24 : 0.06) * w;
    }
  }
  sampleEyeEvent(dt, elapsed, state, activeGesture) {
    if (elapsed >= this.nextEyeEventAt && this.eyeEventTimer < 0) {
      this.eyeEventTimer = 0;
      const roll = Math.random();
      if (state === "idle" && activeGesture === "none") {
        if (roll < 0.62) {
          this.eyeEventKind = "blink";
          this.eyeEventDuration = 0.19;
        } else if (roll < 0.74) {
          this.eyeEventKind = "double_blink";
          this.eyeEventDuration = 0.38;
        } else if (roll < 0.87) {
          this.eyeEventKind = Math.random() > 0.5 ? "wink_r" : "wink_l";
          this.eyeEventDuration = 0.48;
        } else {
          this.eyeEventKind = "happy";
          this.eyeEventDuration = 0.95;
        }
      } else {
        this.eyeEventKind = "blink";
        this.eyeEventDuration = 0.19;
      }
    }
    let closeL = 0;
    let closeR = 0;
    let happy = 0;
    if (this.eyeEventTimer >= 0) {
      this.eyeEventTimer += dt;
      if (this.eyeEventTimer >= this.eyeEventDuration) {
        this.eyeEventTimer = -1;
        this.nextEyeEventAt = elapsed + 2.4 + Math.random() * 2.8;
      } else {
        const p = this.eyeEventTimer / this.eyeEventDuration;
        if (this.eyeEventKind === "blink") {
          const w = easeInOutBell(p);
          closeL = w;
          closeR = w;
        } else if (this.eyeEventKind === "double_blink") {
          const half = p < 0.5 ? p * 2 : (p - 0.5) * 2;
          const w = easeInOutBell(half);
          closeL = w;
          closeR = w;
        } else if (this.eyeEventKind === "wink_l") {
          closeL = easeInOutBell(p);
          happy = closeL * 0.45;
        } else if (this.eyeEventKind === "wink_r") {
          closeR = easeInOutBell(p);
          happy = closeR * 0.45;
        } else if (this.eyeEventKind === "happy") {
          const w = easeInOutBell(p);
          happy = w * 0.85;
          closeL = w * 0.36;
          closeR = w * 0.36;
        }
      }
    }
    if (state === "alert" || activeGesture === "surprised") {
      closeL *= 0.2;
      closeR *= 0.2;
      happy = 0;
    }
    const targetCloseL = clamp01(Math.max(closeL, this.cur.eyeCloseL));
    const targetCloseR = clamp01(Math.max(closeR, this.cur.eyeCloseR));
    const targetHappy = clamp01(Math.max(happy, this.cur.happyEye));
    this.eyeOutCloseL = clamp01(damp(this.eyeOutCloseL, targetCloseL, 24, dt));
    this.eyeOutCloseR = clamp01(damp(this.eyeOutCloseR, targetCloseR, 24, dt));
    this.eyeOutHappy = clamp01(damp(this.eyeOutHappy, targetHappy, 14, dt));
  }
  update(dt, elapsed, state, externalGestureRaw = "none") {
    if (!this.hasBones) return;
    const safeDt = dt < 0 ? 0 : dt > 0.05 ? 0.05 : dt;
    const externalGesture = normalizeGestureName(externalGestureRaw);
    const activeGesture = this.advanceGestureScheduler(safeDt, state, externalGesture);
    if (activeGesture !== this.lastGesture) {
      this.lastGesture = activeGesture;
      this.gestureClock = 0;
    } else if (activeGesture !== "none") {
      this.gestureClock += safeDt;
    }
    this.resetTargetToBaseIdle(elapsed);
    this.applyStateOverrides(elapsed, state);
    this.applyGestureOverrides(activeGesture, elapsed);
    this.applyMicroExpressions(safeDt, elapsed, state, activeGesture);
    const dancing = isDanceGesture(activeGesture);
    const baseSpeed = dancing ? 10.5 : activeGesture !== "none" ? 6.8 : state === "idle" ? 4.2 : 8.2;
    for (let i = 0; i < POSE_KEYS.length; i++) {
      const k = POSE_KEYS[i];
      let speed = baseSpeed;
      if (k === "mouthOpen") {
        speed = 18;
      } else if (k === "eyeCloseL" || k === "eyeCloseR" || k === "happyEye") {
        speed = 13;
      } else if (k === "tailEnergy") {
        speed = 2.8;
      } else if ((k === "elbowRrz" || k === "elbowLrz" || k === "wristRrz") && (activeGesture === "wave" || activeGesture === "saludo_paddock" || dancing)) {
        speed = 15;
      }
      this.cur[k] = damp(this.cur[k], this.tgt[k], speed, safeDt);
    }
    this.sampleEyeEvent(safeDt, elapsed, state, activeGesture);
    if (elapsed >= this.nextEarTwitchAt && this.earTwitchTimer < 0) {
      this.earTwitchTimer = 0;
      this.earTwitchSide = Math.random() > 0.5 ? 1 : -1;
      this.earTwitchDouble = Math.random() < 0.25;
    }
    let earTwitch = 0;
    if (this.earTwitchTimer >= 0) {
      this.earTwitchTimer += safeDt;
      const dur = this.earTwitchDouble ? 0.36 : 0.26;
      if (this.earTwitchTimer >= dur) {
        this.earTwitchTimer = -1;
        this.nextEarTwitchAt = elapsed + 2.2 + Math.random() * 3.4;
      } else {
        const p = this.earTwitchTimer / dur;
        earTwitch = Math.sin(p * Math.PI * 2) * easeInOutBell(p) * 0.24;
      }
    }
    this.applyCurrentPose(elapsed, this.eyeOutCloseL, this.eyeOutCloseR, this.eyeOutHappy, earTwitch, safeDt);
  }
  applyCurrentPose(elapsed, blinkL, blinkR, happyEye, earTwitch, dt = 0.016) {
    const safeDt = dt < 0 ? 0 : dt > 0.05 ? 0.05 : dt;
    const safeBlinkL = clamp01(blinkL);
    const safeBlinkR = clamp01(blinkR);
    const safeBlinkAvg = clamp01((safeBlinkL + safeBlinkR) * 0.5);
    const safeHappy = clamp01(happyEye);
    const c = this.cur;
    applyOffset(this.hip, c.hipX, c.hipY, 0);
    applyRot(this.hip, c.hipRx, c.hipRy, c.hipRz);
    if (this.spine) {
      applyRot(this.waist, c.waistRx * 0.55, c.waistRy * 0.5, c.waistRz * 0.65);
      applyRot(this.spine, c.waistRx * 0.45 + c.chestRx * 0.35, c.waistRy * 0.5 + c.chestRy * 0.35, c.waistRz * 0.35);
      applyRot(this.chest, c.chestRx * 0.75, c.chestRy * 0.75, c.chestRz);
    } else {
      applyRot(this.waist, c.waistRx, c.waistRy, c.waistRz);
      applyRot(this.chest, c.chestRx, c.chestRy, c.chestRz);
    }
    applyRot(this.neck, c.neckRx + c.headRx * 0.35, c.headRy * 0.35, c.headRz * 0.3);
    applyRot(this.head, c.headRx, c.headRy, c.headRz);
    applyRot(this.shoulderL, 0, 0, c.shoulderLrz);
    applyRot(this.armL, c.armLrx, c.armLry, c.armLrz);
    applyRot(this.elbowL, 0, c.elbowLry, c.elbowLrz);
    applyRot(this.wristL, 0, 0, c.wristLrz);
    applyRot(this.shoulderR, 0, 0, c.shoulderRrz);
    applyRot(this.armR, c.armRrx, c.armRry, c.armRrz);
    applyRot(this.elbowR, 0, c.elbowRry, c.elbowRrz);
    applyRot(this.wristR, 0, 0, c.wristRrz);
    applyRot(this.thighL, c.thighLrx, 0, c.thighLrz);
    applyRot(this.kneeL, c.kneeLrx, 0, 0);
    applyRot(this.ankleL, c.ankleLrx, 0, 0);
    applyRot(this.toeL, c.toeLrx, 0, 0);
    applyRot(this.thighR, c.thighRrx, 0, c.thighRrz);
    applyRot(this.kneeR, c.kneeRrx, 0, 0);
    applyRot(this.ankleR, c.ankleRrx, 0, 0);
    applyRot(this.toeR, c.toeRrx, 0, 0);
    const earBase = c.earPerk * 0.28;
    const earSwing = Math.sin(elapsed * 2) * 0.05;
    const twitchL = this.earTwitchDouble || this.earTwitchSide > 0 ? earTwitch : 0;
    const twitchR = this.earTwitchDouble || this.earTwitchSide < 0 ? earTwitch : 0;
    applyRot(this.earL1, -earBase + earSwing + twitchL, 0, earBase * 0.35 + twitchL * 0.5);
    applyRot(this.earL2, earSwing * 0.8 + twitchL * 0.65, 0, 0);
    applyRot(this.earL3, earSwing * 0.5 + twitchL * 0.45, 0, 0);
    applyRot(this.earR1, -earBase - earSwing + twitchR, 0, -earBase * 0.35 - twitchR * 0.5);
    applyRot(this.earR2, -earSwing * 0.8 + twitchR * 0.65, 0, 0);
    applyRot(this.earR3, -earSwing * 0.5 + twitchR * 0.45, 0, 0);
    const tailAngularFreq = 1.15 + c.tailEnergy * 1.1;
    this.tailPhase = (this.tailPhase + safeDt * tailAngularFreq) % (Math.PI * 200);
    const tailAmp = 0.1 + c.tailEnergy * 0.16;
    const targetTailPitch = -0.06 - c.earPerk * 0.1;
    const targetTailYaw = Math.sin(this.tailPhase) * tailAmp;
    const targetTailRoll = Math.cos(this.tailPhase * 0.5) * 0.03;
    this.tailCtrlPitch = damp(this.tailCtrlPitch, targetTailPitch, 5.5, safeDt);
    this.tailCtrlYaw = damp(this.tailCtrlYaw, targetTailYaw, 5.5, safeDt);
    this.tailCtrlRoll = damp(this.tailCtrlRoll, targetTailRoll, 5.5, safeDt);
    applyRot(this.tailCtrl, this.tailCtrlPitch, this.tailCtrlYaw, this.tailCtrlRoll);
    const segAmp = 0.055 + c.tailEnergy * 0.075;
    for (let idx = 0; idx < this.tailSegs.length; idx++) {
      const targetSegYaw = Math.sin(this.tailPhase - (idx + 1) * 0.52) * segAmp;
      const dampedYaw = damp(this.tailSegYaws[idx] ?? 0, targetSegYaw, 5.2, safeDt);
      this.tailSegYaws[idx] = dampedYaw;
      applyRot(this.tailSegs[idx], 0, dampedYaw, 0);
    }
    for (let i = 0; i < this.morphBindings.length; i++) {
      const b = this.morphBindings[i];
      for (let j = 0; j < b.blinkAll.length; j++) {
        b.influences[b.blinkAll[j]] = safeBlinkAvg;
      }
      for (let j = 0; j < b.blinkL.length; j++) {
        b.influences[b.blinkL[j]] = safeBlinkL;
      }
      for (let j = 0; j < b.blinkR.length; j++) {
        b.influences[b.blinkR[j]] = safeBlinkR;
      }
      for (let j = 0; j < b.happyEyes.length; j++) {
        b.influences[b.happyEyes[j]] = safeHappy;
      }
    }
    applyRot(this.eyeL, -c.eyeGazeY * 0.09, c.eyeGazeX * 0.13, 0);
    applyRot(this.eyeR, -c.eyeGazeY * 0.09, c.eyeGazeX * 0.13, 0);
    const avgSmile = Math.max(0, (c.smileL + c.smileR) * 0.5 + safeHappy * 0.25);
    if (this.morphBindings.length === 0) {
      const eyelidDropL = -85e-4 * safeBlinkL + 2e-3 * c.eyeWide;
      const eyelidDropR = -85e-4 * safeBlinkR + 2e-3 * c.eyeWide;
      for (let i = 0; i < this.upperEyelidsL.length; i++) {
        applyOffset(this.upperEyelidsL[i], 0, eyelidDropL, 0);
      }
      for (let i = 0; i < this.upperEyelidsR.length; i++) {
        applyOffset(this.upperEyelidsR[i], 0, eyelidDropR, 0);
      }
      const lowerLiftL = 2e-3 * safeBlinkL + 24e-4 * Math.max(avgSmile, safeHappy);
      const lowerLiftR = 2e-3 * safeBlinkR + 24e-4 * Math.max(avgSmile, safeHappy);
      for (let i = 0; i < this.lowerEyelidsL.length; i++) {
        applyOffset(this.lowerEyelidsL[i], 0, lowerLiftL, 0);
      }
      for (let i = 0; i < this.lowerEyelidsR.length; i++) {
        applyOffset(this.lowerEyelidsR[i], 0, lowerLiftR, 0);
      }
    }
    if (this.browL) {
      applyOffset(this.browL, 0, 42e-4 * c.browL, 0);
      applyRot(this.browL, 0, 0, 0.06 * c.browL);
    }
    if (this.browR) {
      applyOffset(this.browR, 0, 42e-4 * c.browR, 0);
      applyRot(this.browR, 0, 0, -0.06 * c.browR);
    }
    for (let i = 0; i < this.browSegsL.length; i++) {
      const factor = 1 - i * 0.18;
      applyOffset(this.browSegsL[i], 0, 22e-4 * c.browL * factor, 0);
      applyRot(this.browSegsL[i], 0, 0, 0.09 * c.browL * factor);
    }
    for (let i = 0; i < this.browSegsR.length; i++) {
      const factor = 1 - i * 0.18;
      applyOffset(this.browSegsR[i], 0, 22e-4 * c.browR * factor, 0);
      applyRot(this.browSegsR[i], 0, 0, -0.09 * c.browR * factor);
    }
    const jawDrop = -56e-4 * c.mouthOpen;
    for (let i = 0; i < this.mouthBottomCenter.length; i++) {
      applyOffset(this.mouthBottomCenter[i], 0, jawDrop, -8e-4 * c.mouthOpen);
    }
    for (let i = 0; i < this.mouthBottomSide.length; i++) {
      applyOffset(this.mouthBottomSide[i], 0, jawDrop * 0.5 + 12e-4 * avgSmile, 0);
    }
    for (let i = 0; i < this.mouthUpCenter.length; i++) {
      applyOffset(this.mouthUpCenter[i], 0, 12e-4 * c.mouthOpen + 8e-4 * avgSmile, 0);
    }
    const cornerScaleL = c.smileL >= 0 ? c.smileL : Math.max(-0.45, c.smileL) * (1 - Math.min(1, c.mouthOpen * 1.6));
    const cornerScaleR = c.smileR >= 0 ? c.smileR : Math.max(-0.45, c.smileR) * (1 - Math.min(1, c.mouthOpen * 1.6));
    for (let i = 0; i < this.mouthCornerL.length; i++) {
      const isBottomCorner = /bottom/i.test(this.mouthCornerL[i].bone.name);
      const yMul = isBottomCorner && cornerScaleL < 0 ? 0.35 : 1;
      applyOffset(this.mouthCornerL[i], 18e-4 * cornerScaleL, 3e-3 * cornerScaleL * yMul, -6e-4 * Math.max(0, c.smileL));
    }
    for (let i = 0; i < this.mouthCornerR.length; i++) {
      const isBottomCorner = /bottom/i.test(this.mouthCornerR[i].bone.name);
      const yMul = isBottomCorner && cornerScaleR < 0 ? 0.35 : 1;
      applyOffset(this.mouthCornerR[i], -18e-4 * cornerScaleR, 3e-3 * cornerScaleR * yMul, -6e-4 * Math.max(0, c.smileR));
    }
    if (this.cheekL) applyOffset(this.cheekL, 0, 12e-4 * Math.max(avgSmile, safeHappy), 0);
    if (this.cheekR) applyOffset(this.cheekR, 0, 12e-4 * Math.max(avgSmile, safeHappy), 0);
  }
};
export {
  AgnesRigAnimator,
  DANCE_POOL,
  RANDOM_GESTURE_POOL,
  prepareAvatarMaterials,
  registerSpecularGlossinessPlugin,
  resolveHeadFocusTarget
};
