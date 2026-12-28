import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BMWModel } from '../game/bmwCatalog';
import { BuiltBMW, applyPaintToBMW, buildBMWModel } from '../game/bmwBuilder';

interface BMWPreview3DProps {
  model: BMWModel;
  colorHex: string;
}

export function BMWPreview3D({ model, colorHex }: BMWPreview3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const builtRef = useRef<BuiltBMW | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const angleRef = useRef(0.75);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 420, container.clientHeight || 240);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.0);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff7ed, 2.2);
    key.position.set(6, 9, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x60a5fa, 1.2);
    rim.position.set(-6, 5, -7);
    scene.add(rim);

    // Showroom studio turntable plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.65, 0.22, 48),
      new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.25, metalness: 0.65 })
    );
    plinth.position.y = -0.11;
    scene.add(plinth);
    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.03, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x1c69d4 })
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.0;
    scene.add(trimRing);

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 420) / Math.max(1, container.clientHeight || 240),
      0.1,
      50
    );

    const built = buildBMWModel(model, colorHex, false);
    builtRef.current = built;
    scene.add(built.root);

    let frameId = 0;
    let disposed = false;

    const renderFrame = () => {
      if (disposed) return;
      if (!draggingRef.current) angleRef.current += isSoftwareGl ? 0.015 : 0.008;
      const dist = 6.9;
      camera.position.set(Math.sin(angleRef.current) * dist, 2.15, Math.cos(angleRef.current) * dist);
      camera.lookAt(0, 0.72, 0);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(renderFrame, 110);
      } else {
        frameId = requestAnimationFrame(renderFrame);
      }
    };
    renderFrame();

    const onResize = () => {
      const w = container.clientWidth || 420;
      const h = Math.max(1, container.clientHeight || 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap car model smoothly when user selects a different BMW
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (builtRef.current) {
      scene.remove(builtRef.current.root);
    }
    const next = buildBMWModel(model, colorHex, false);
    builtRef.current = next;
    scene.add(next.root);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.id]);

  // Instant paint color update
  useEffect(() => {
    if (builtRef.current) applyPaintToBMW(builtRef.current, colorHex);
  }, [colorHex]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing relative"
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        angleRef.current -= dx * 0.012;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
    />
  );
}
