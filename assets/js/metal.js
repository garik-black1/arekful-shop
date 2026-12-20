/* Liquid chrome hero with a matching first-frame preview. */
(() => {
  const stage = document.querySelector('[data-metal]');
  if (!stage) return;

  const canvas = stage.querySelector('[data-metal-canvas]');
  const status = stage.querySelector('[data-metal-status]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  const fail = (reason) => {
    stage.classList.remove('is-ready');
    stage.classList.add('is-fallback');
    if (status) status.textContent = 'STATIC';
    if (window.console && reason) console.warn('[metal]', reason);
  };

  if (!canvas) return;
  if (status) status.textContent = 'LOADING';

  (async () => {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      fail('webgl unavailable');
      return;
    }
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();

    let THREE;
    let GLTFLoader;
    try {
      THREE = await import('three');
      ({ GLTFLoader } = await import('./vendor/loaders/GLTFLoader.js'));
    } catch (err) {
      fail(err);
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      fail(err);
      return;
    }

    const mobile = window.matchMedia('(max-width: 760px)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Identical framing for the live scene and the transparent still.
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 60);
    camera.position.z = 6.2;

    const studio = new THREE.Scene();
    studio.background = new THREE.Color(0x1b1d20);
    // Feather one side of the light panels for a gradual roll-off on metal.
    const strip = document.createElement('canvas');
    strip.width = 128;
    strip.height = 1;
    const context = strip.getContext('2d');
    const light = context.createLinearGradient(0, 0, strip.width, 0);
    light.addColorStop(0, '#131619');
    light.addColorStop(0.35, '#757575');
    light.addColorStop(0.85, '#ffffff');
    light.addColorStop(1, '#e5e5e5');
    context.fillStyle = light;
    context.fillRect(0, 0, strip.width, 1);
    const gradient = new THREE.CanvasTexture(strip);
    gradient.colorSpace = THREE.SRGBColorSpace;

    function softbox(color, width, height, x, y, z, roll = 0) {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ color, map: gradient })
      );
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      panel.rotateZ(roll);
      studio.add(panel);
    }
    softbox(0xffffff, 14, 5.2, -2, 5, 1, -0.28);
    softbox(0xffffff, 4.6, 10, -5, -1, 1, -0.32);
    softbox(0x727a81, 10, 4, 1, -5, 2, 0.2);
    softbox(0xffffff, 3.2, 9, 5, 0, -2, 0.24);
    softbox(0xc3fa3a, 2.4, 9, -1, 0, -5, -0.48);
    softbox(0xffffff, 1.5, 8, 3, -2, 4, 0.15);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.065).texture;
    pmrem.dispose();
    gradient.dispose();
    studio.children.forEach((panel) => {
      panel.geometry.dispose();
      panel.material.dispose();
    });

    // An open arc on a plane behind the full range of the sculpture's motion.
    // A narrow strip keeps the stroke proportional on high-DPI screens and in the still.
    const segments = 160;
    const arc = new THREE.RingGeometry(0.996, 1.004, segments, 1, -0.65, 5.1);
    const colors = [];
    const tint = new THREE.Color(0xc7d5a0);
    for (let i = 0; i < arc.attributes.position.count; i++) {
      const t = (i % (segments + 1)) / segments;
      const fade = THREE.MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.22);
      colors.push(tint.r, tint.g, tint.b, fade);
    }
    arc.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    const orbit = new THREE.Mesh(arc, new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.31,
      depthWrite: false,
      toneMapped: false,
    }));
    orbit.scale.set(2.26, 1.25, 1);
    orbit.rotation.z = 0.38;
    orbit.position.z = -1.85;
    scene.add(orbit);

    const sculpt = new THREE.Group();
    scene.add(sculpt);
    let mixer;
    let ready = false;
    let frameId = 0;
    let onScreen = true;
    const loader = new GLTFLoader();
    loader.loadAsync('./assets/models/liquid-chrome.glb')
      .then((gltf) => {
        const model = gltf.scene;
        const body = model.getObjectByName('LiquidChrome');
        // Blender joined two extra spheres to the ribbon. Only draw the
        // ribbon's original triangles, leaving its vertices and morphs intact.
        const ribbonTriangles = 50178;
        const joinedSphereTriangles = 2 * 40 * 19;
        if (body.geometry.index.count === 3 * (ribbonTriangles + 2 * joinedSphereTriangles)) {
          body.geometry.setDrawRange(0, ribbonTriangles * 3);
        }
        const chrome = body.material;
        chrome.metalness = 1;
        chrome.roughness = 0.14;
        chrome.color.set(0xf6f7fa);
        chrome.envMapIntensity = 1.65;

        model.getObjectByName('Droplet3').removeFromParent();
        const large = model.getObjectByName('Droplet4');
        const small = model.getObjectByName('Droplet5');
        scene.add(large, small);
        large.material = chrome;
        small.material = chrome;
        large.position.set(-1.29, 0.84, 0);
        small.position.set(0.70, -1.24, 0);

        model.rotation.set(Math.PI / 2, 0.08, 0);
        model.scale.setScalar(1.15);
        sculpt.add(model);
        mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          mixer.clipAction(clip).setEffectiveWeight(0.35).play();
        }
        mixer.update(0);
        ready = true;
        syncAnimation();
      })
      .catch(fail);

    let targetX = 0;
    let targetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let elapsed = 0;
    let lastTime = 0;

    stage.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || reduce.matches) return;
      const rect = stage.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      targetY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    }, { passive: true });
    stage.addEventListener('pointerleave', () => {
      targetX = targetY = 0;
    });

    function render() {
      sculpt.rotation.y = -0.46 + pointerX * 0.095 + Math.sin(elapsed * 0.45) * 0.018;
      sculpt.rotation.x = -0.1 + pointerY * 0.06;
      renderer.render(scene, camera);
    }

    function resize() {
      const size = Math.max(1, stage.clientWidth);
      renderer.setSize(size, size, false);
      if (ready && onScreen) render();
    }

    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(stage);
    } else {
      window.addEventListener('resize', resize);
    }
    resize();

    if (window.IntersectionObserver) {
      new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        syncAnimation();
      }).observe(stage);
    }

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      ready = false;
      syncAnimation();
      fail('context lost');
    });

    function syncAnimation() {
      cancelAnimationFrame(frameId);
      if (!ready || !onScreen || document.hidden) return;
      if (reduce.matches) {
        targetX = targetY = pointerX = pointerY = elapsed = 0;
        mixer.setTime(0);
      }
      render();
      stage.classList.add('is-ready');
      if (status) status.textContent = reduce.matches ? 'STATIC' : 'LIVE';
      lastTime = performance.now();
      if (!reduce.matches) frameId = requestAnimationFrame(frame);
    }

    function frame(time) {
      const dt = THREE.MathUtils.clamp((time - lastTime) / 1000, 0, 0.05);
      lastTime = time;
      elapsed += dt;
      mixer.update(dt * 0.4);
      pointerX = THREE.MathUtils.damp(pointerX, targetX, 4, dt);
      pointerY = THREE.MathUtils.damp(pointerY, targetY, 4, dt);
      render();
      frameId = requestAnimationFrame(frame);
    }

    document.addEventListener('visibilitychange', syncAnimation);
    reduce.addEventListener('change', syncAnimation);
  })();
})();
