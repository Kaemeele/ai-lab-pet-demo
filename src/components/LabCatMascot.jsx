import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  AgnesRigAnimator,
  prepareAvatarMaterials,
  resolveHeadFocusTarget,
} from "../utils/rigAnimator.js";

const MODELS = [
  { id: "race", label: "Agnes Race", url: "/models/agnes_race.glb", isChibi: false },
  { id: "chibi", label: "Chibi Race", url: "/models/agnes_chibi_race.glb", isChibi: true },
];

const DEMO_DANCES = [
  "dance_umapyoi",
  "six_seven",
  "floss_fortnite",
  "default_dance_fortnite",
  "take_the_l_fortnite",
  "orange_justice",
];

export default function LabCatMascot({ state = "idle", onPoke }) {
  const containerRef = useRef(null);
  const rigRef = useRef(null);
  const stateRef = useRef("idle");
  const danceIdxRef = useRef(0);
  const [activeModel, setActiveModel] = useState(MODELS[0]);
  const [loadingModel, setLoadingModel] = useState(true);

  useEffect(() => {
    stateRef.current = state === "excited" ? "alert" : state;
  }, [state]);

  useEffect(() => {
    const stage = containerRef.current;
    if (!stage) return;

    const width = Math.max(stage.clientWidth || 300, 260);
    const height = Math.max(stage.clientHeight || 340, 300);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, width / height, 0.1, 80);
    camera.position.set(0, 1.45, 2.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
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

    scene.add(new THREE.AmbientLight(0xfff6f0, 0.95));
    scene.add(new THREE.HemisphereLight(0xfff8f2, 0xc8b8c4, 1.15));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.0);
    keyLight.position.set(0.9, 2.2, 3.6);
    scene.add(keyLight);

    const rimLeft = new THREE.PointLight(0xe63946, 2.6, 10);
    rimLeft.position.set(-2.0, 1.85, -1.5);
    scene.add(rimLeft);

    const rimRight = new THREE.PointLight(0xff7a00, 2.0, 10);
    rimRight.position.set(2.0, 1.75, -1.2);
    scene.add(rimRight);

    let currentModel = null;
    let disposed = false;
    setLoadingModel(true);

    const loader = new GLTFLoader();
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

        prepareAvatarMaterials(model, activeModel.isChibi);
        const rig = new AgnesRigAnimator(model, activeModel.isChibi);
        rigRef.current = rig;
        currentModel = model;
        scene.add(model);

        const finalBox = new THREE.Box3().setFromObject(model);
        const finalSize = new THREE.Vector3();
        finalBox.getSize(finalSize);
        const h = Math.max(finalSize.y, 0.5);
        const focus = resolveHeadFocusTarget(model, activeModel.isChibi);
        const targetY = activeModel.isChibi
          ? Math.max(focus.y, finalBox.min.y + h * 0.75)
          : Math.max(focus.y, finalBox.min.y + h * 0.84);
        controls.target.set(focus.x, targetY, focus.z);
        const dist = activeModel.isChibi ? Math.max(1.15, h * 1.25) : Math.max(2.55, h * 1.44);
        camera.position.set(focus.x, targetY + h * 0.02, dist);
        controls.update();

        setLoadingModel(false);
      },
      undefined,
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
        rigRef.current.update(dt, elapsed, stateRef.current, "none");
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
      renderer.dispose();
    };
  }, [activeModel]);

  const handleStageClick = () => {
    rigRef.current?.triggerReaction();
    onPoke?.();
  };

  const handleCycleDance = () => {
    const dance = DEMO_DANCES[danceIdxRef.current % DEMO_DANCES.length];
    danceIdxRef.current += 1;
    rigRef.current?.triggerDance(dance);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
      <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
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
        <button
          type="button"
          className="btn-ghost"
          style={{ fontSize: 11, padding: "4px 10px" }}
          onClick={handleCycleDance}
        >
          💃 Bailar
        </button>
      </div>

      <div
        onClick={handleStageClick}
        style={{
          position: "relative",
          width: "100%",
          height: 330,
          borderRadius: 16,
          overflow: "hidden",
          background:
            "radial-gradient(circle at 50% 45%, rgba(230,57,70,0.16), rgba(11,12,16,0.92))",
          border: "1px solid rgba(255,255,255,0.08)",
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
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
              color: "#94a3b8",
              pointerEvents: "none",
            }}
          >
            Cargando modelo 3D...
          </div>
        )}
      </div>
    </div>
  );
}
