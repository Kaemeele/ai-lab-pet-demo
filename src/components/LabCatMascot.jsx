import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  AgnesRigAnimator,
  prepareAvatarMaterials,
  registerSpecularGlossinessPlugin,
  resolveHeadFocusTarget,
} from "../utils/rigAnimator.js";

const MODELS = [
  { id: "race", label: "Agnes Race", url: "/models/agnes_race.glb", isChibi: false, hasGlasses: false },
  { id: "chibi", label: "Chibi Race", url: "/models/agnes_chibi_race.glb", isChibi: true, hasGlasses: false },
];

const DANCES = [
  { id: "dance_umapyoi", label: "Umapyoi", durationMs: 6500 },
  { id: "dance_idol_sway", label: "Idol Sway", durationMs: 6800 },
  { id: "agnes_baila", label: "Agnes baila", durationMs: 5600 },
  { id: "dance_victory", label: "Victoria", durationMs: 5400 },
];

const COMBAT_MOVES = [
  { id: "combat_guard", label: "En guardia", durationMs: 3600 },
  { id: "combat_attack", label: "Ataque", durationMs: 2800 },
  { id: "combat_dodge", label: "Esquivar", durationMs: 2600 },
  { id: "combat_counter", label: "Contraataque", durationMs: 3200 },
];

const GESTURES = [
  { id: "ajustar_lentes", label: "Lentes", durationMs: 3600 },
  { id: "saludo_paddock", label: "Saludo", durationMs: 3800 },
  { id: "manos_en_cintura", label: "Cintura", durationMs: 4200 },
  { id: "risa_cientifica", label: "Risa", durationMs: 4000 },
  { id: "pensativa", label: "Pensativa", durationMs: 4200 },
  { id: "estiramiento", label: "Estirar", durationMs: 4400 },
  { id: "angry", label: "Enojada", durationMs: 2600 },
  { id: "sad", label: "Triste", durationMs: 2800 },
];

export default function LabCatMascot({ state = "idle", expression = "none", onPoke, onAnimationStart }) {
  const containerRef = useRef(null);
  const rigRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const frameFnRef = useRef(null);
  const stateRef = useRef("idle");
  const exprRef = useRef("none");

  const [activeModel, setActiveModel] = useState(MODELS[0]);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadingModel, setLoadingModel] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("bailes");

  useEffect(() => {
    stateRef.current =
      state === "excited"
        ? "alert"
        : state === "speaking"
        ? "talking"
        : state === "animating"
        ? "idle"
        : state;
  }, [state]);

  useEffect(() => {
    exprRef.current = expression || "none";
    if (expression && expression !== "none") {
      rigRef.current?.triggerReaction(expression);
    }
  }, [expression]);

  useEffect(() => {
    const stage = containerRef.current;
    if (!stage) return;

    const width = Math.max(stage.clientWidth || 300, 260);
    const height = Math.max(stage.clientHeight || 340, 300);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, width / height, 0.1, 80);
    camera.position.set(0, 1.45, 2.8);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    stage.innerHTML = "";
    stage.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 0.85;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.56;
    controlsRef.current = controls;

    // Iluminación de 3 puntos + sombra suave en piso
    scene.add(new THREE.AmbientLight(0xfff6f0, 0.55));
    scene.add(new THREE.HemisphereLight(0xfff8f2, 0x1c1926, 0.75));

    // 1. Key Light (principal con sombra)
    const keyLight = new THREE.DirectionalLight(0xfff8f4, 1.35);
    keyLight.position.set(1.6, 3.4, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // 2. Fill Light (relleno suave lado opuesto)
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    fillLight.position.set(-2.4, 1.5, 2.0);
    scene.add(fillLight);

    // 3. Rim Lights (contraluz carmesí y naranja)
    const rimLeft = new THREE.PointLight(0xe63946, 3.0, 10);
    rimLeft.position.set(-1.9, 1.9, -1.6);
    scene.add(rimLeft);

    const rimRight = new THREE.PointLight(0xff7a00, 2.4, 10);
    rimRight.position.set(1.9, 1.75, -1.4);
    scene.add(rimRight);

    // Piso receptor de sombra suave
    const shadowFloor = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 48),
      new THREE.ShadowMaterial({ opacity: 0.36 })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = 0.001;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    let currentModel = null;
    let disposed = false;
    setLoadingModel(true);
    setLoadProgress(0);

    const frameModel = (model, isChibi) => {
      if (!model) return;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const h = Math.max(size.y, 0.5);
      const focus = resolveHeadFocusTarget(model, isChibi);
      const targetY = isChibi
        ? box.min.y + h * 0.6
        : Math.max(focus.y, box.min.y + h * 0.84);
      controls.target.set(focus.x, targetY, focus.z);
      const dist = isChibi ? Math.max(2.1, h * 1.9) : Math.max(2.55, h * 1.44);
      camera.position.set(focus.x, targetY + (isChibi ? 0.08 : h * 0.02), dist);
      controls.update();
    };

    const loader = new GLTFLoader();
    registerSpecularGlossinessPlugin(loader);
    loader.load(
      activeModel.url,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene || gltf.scenes[0];
        if (!model) return;

        model.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const scale = 2.05 / Math.max(rawSize.y, 0.001);
        model.scale.setScalar(scale);

        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        box.getCenter(center);
        model.position.set(-center.x, -box.min.y, -center.z);
        model.updateMatrixWorld(true);

        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m) continue;
              if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
              m.needsUpdate = true;
            }
          }
        });

        prepareAvatarMaterials(model, activeModel.isChibi);
        const rig = new AgnesRigAnimator(model, activeModel.isChibi);
        rigRef.current = rig;
        currentModel = model;
        scene.add(model);

        frameFnRef.current = () => frameModel(model, activeModel.isChibi);
        frameFnRef.current();
        setLoadProgress(100);
        setLoadingModel(false);
      },
      (xhr) => {
        if (disposed) return;
        if (xhr.total > 0) {
          setLoadProgress(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      () => {
        if (!disposed) setLoadingModel(false);
      }
    );

    const onResize = () => {
      if (!stage) return;
      const w = Math.max(stage.clientWidth || 300, 260);
      const h = Math.max(stage.clientHeight || 340, 300);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      const elapsed = clock.elapsedTime;
      if (rigRef.current) {
        rigRef.current.update(dt, elapsed, stateRef.current, exprRef.current);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      if (currentModel) {
        scene.remove(currentModel);
      }
      rigRef.current = null;
      frameFnRef.current = null;
      renderer.dispose();
    };
  }, [activeModel]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", flex: 1, minHeight: 0 }}>
      {/* Selector de modelo + Reset */}
      <div style={{ display: "flex", gap: 6, justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 6 }}>
          {MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              className="btn-ghost"
              style={{
                fontSize: 11,
                padding: "4px 10px",
                borderColor: activeModel.id === m.id ? "#f97316" : undefined,
                color: activeModel.id === m.id ? "#f97316" : undefined,
              }}
              onClick={() => setActiveModel(m)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn-ghost"
          style={{ fontSize: 11, padding: "4px 9px" }}
          onClick={() => frameFnRef.current?.()}
          title="Restablecer cámara"
        >
          🎯 Reset
        </button>
      </div>

      {/* Canvas 3D */}
      <div
        onClick={() => {
          rigRef.current?.triggerReaction();
          onPoke?.();
        }}
        style={{
          position: "relative",
          width: "100%",
          flex: 1,
          minHeight: 300,
          borderRadius: 16,
          overflow: "hidden",
          background:
            "radial-gradient(circle at 50% 42%, rgba(230,57,70,0.22) 0%, rgba(20,24,36,0.75) 55%, rgba(8,8,12,0.96) 100%)",
          border: "1px solid rgba(255,255,255,0.09)",
          cursor: "grab",
        }}
      >
        <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
        {loadingModel && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              background: "rgba(8,8,12,0.55)",
              backdropFilter: "blur(6px)",
              fontSize: 12,
              color: "#f8fafc",
              pointerEvents: "none",
            }}
          >
            <span>Cargando modelo 3D... {loadProgress}%</span>
            <div style={{ width: 120, height: 4, borderRadius: 4, background: "rgba(255,255,255,0.12)" }}>
              <div
                style={{
                  width: `${loadProgress}%`,
                  height: "100%",
                  borderRadius: 4,
                  background: "linear-gradient(90deg, #dc2626, #f97316)",
                  transition: "width 0.15s ease",
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Panel Glassmorphism colapsable con pestañas */}
      <div className="glass-controls">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 4 }}>
            {[
              { id: "bailes", label: "Bailes" },
              { id: "combate", label: "Combate" },
              { id: "gestos", label: "Gestos" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`tab-pill ${activeTab === tab.id ? "is-active" : ""}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setPanelOpen(true);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-ghost"
            style={{ fontSize: 11, padding: "2px 7px" }}
            onClick={() => setPanelOpen((v) => !v)}
          >
            {panelOpen ? "▾" : "▸"}
          </button>
        </div>

        {panelOpen && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {activeTab === "bailes" &&
              DANCES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="chip-mini"
                  onClick={() => {
                    rigRef.current?.triggerDance(item.id);
                    onAnimationStart?.(item.durationMs);
                  }}
                >
                  {item.label}
                </button>
              ))}
            {activeTab === "combate" &&
              COMBAT_MOVES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="chip-mini"
                  onClick={() => {
                    rigRef.current?.triggerReaction(item.id);
                    onAnimationStart?.(item.durationMs);
                  }}
                >
                  {item.label}
                </button>
              ))}
            {activeTab === "gestos" &&
              GESTURES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="chip-mini"
                  onClick={() => {
                    rigRef.current?.triggerReaction(item.id);
                    onAnimationStart?.(item.durationMs);
                  }}
                >
                  {item.label}
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
