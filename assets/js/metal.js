/* Restored liquid chrome hero: Blender GLB + Three.js orbits and morph animation. */
(() => {
  const stage = document.querySelector('[data-metal]');
  if (!stage) return;

  const canvas = stage.querySelector('[data-metal-canvas]');
  const status = stage.querySelector('[data-metal-status]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  const fail = (reason) => {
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

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 60);
    camera.position.set(0, 0, 6.2);

    const pmrem = new THREE.PMREMGenerator(renderer);

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x040506);
    const addPanel = (color, w, h, pos, rot) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.rotation.set(rot[0], rot[1], rot[2]);
      envScene.add(mesh);
    };
    addPanel(0xffffff, 9, 6, [0, 5, -1], [Math.PI / 2, 0, 0]);
    addPanel(0xffffff, 6, 7, [-6, 0, 0], [0, Math.PI / 2, 0]);
    addPanel(0xffffff, 6, 7, [6, 0, 0], [0, -Math.PI / 2, 0]);
    addPanel(0xb7ff00, 5, 7, [0, 0, -6], [0, 0, 0]);
    addPanel(0x9dff00, 4, 6, [5, -1, 3], [0, -Math.PI / 2, 0]);
    addPanel(0xd9f7ff, 5, 4, [0, 2, 6], [0, Math.PI, 0]);

    const envTexture = pmrem.fromScene(envScene, 0.05).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 1.25;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x050607, 0.55));

    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(4, 5, 6);
    scene.add(key);

    const green = new THREE.PointLight(0xb7ff00, 38, 16, 2);
    green.position.set(-3.6, 1.4, 3.2);
    scene.add(green);

    const greenBack = new THREE.PointLight(0x9dff00, 26, 14, 2);
    greenBack.position.set(2.8, -2.2, -2.4);
    scene.add(greenBack);

    const rim = new THREE.PointLight(0x6ee7ff, 18, 12, 2);
    rim.position.set(2.4, 3.0, -2.0);
    scene.add(rim);

    const sculpt = new THREE.Group();
    scene.add(sculpt);

    const orbitRoot = new THREE.Group();
    scene.add(orbitRoot);

    let mixer = null;
    let ready = false;
    let frameId = 0;
    let onScreen = true;

    const loader = new GLTFLoader();
    loader.load(
      './assets/models/liquid-chrome.glb',
      (gltf) => {
        const model = gltf.scene;
        model.rotation.x = Math.PI / 2;

        model.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.frustumCulled = false;
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          materials.forEach((mat) => {
            if (!mat) return;
            mat.metalness = 1;
            mat.roughness = 0.08;
            mat.color.set(0xdfe6ea);
            mat.envMapIntensity = 1.5;
            mat.needsUpdate = true;
          });
        });

        const fit = new THREE.Group();
        fit.add(model);
        fit.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(fit);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        model.position.sub(center);

        const scale = 2.8 / Math.max(size.x, size.y, size.z);
        fit.scale.setScalar(scale);
        fit.rotation.z = 0.08;
        sculpt.add(fit);

        if (gltf.animations && gltf.animations.length) {
          mixer = new THREE.AnimationMixer(model);
          gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.play();
          });
        }

        ready = true;
        stage.classList.add('is-ready');
        stage.classList.remove('is-fallback');
        if (status) status.textContent = reduce.matches ? 'STATIC' : 'LIVE';

        syncAnimation();
      },
      undefined,
      (err) => fail(err)
    );

    const satellites = [];
    const orbitGroups = [];
    const orbitSpecs = [
      { rx: 2.05, rz: 1.16, tilt: 1.12, z: 0.15, speed: 0.13, count: mobile ? 34 : 74 },
      { rx: 2.38, rz: 1.46, tilt: 1.24, z: -0.5, speed: -0.1, count: mobile ? 28 : 60 },
      { rx: 1.82, rz: 0.94, tilt: 0.94, z: 0.8, speed: 0.08, count: mobile ? 24 : 50 },
    ];

    const satGeometry = new THREE.SphereGeometry(0.045, 24, 24);
    const satMaterial = new THREE.MeshStandardMaterial({
      color: 0xe8eef2,
      metalness: 1,
      roughness: 0.1,
      envMapIntensity: 1.4,
    });

    orbitSpecs.forEach((spec, index) => {
      const group = new THREE.Group();
      group.rotation.x = spec.tilt;
      group.rotation.z = spec.z;
      orbitRoot.add(group);
      orbitGroups.push(group);

      const curve = new THREE.EllipseCurve(0, 0, spec.rx, spec.rz, 0, Math.PI * 2, false, 0);
      const points = curve.getPoints(200).map((p) => new THREE.Vector3(p.x, 0, p.y));
      const line = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({
          color: 0xb7ff00,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      group.add(line);

      const positions = new Float32Array(spec.count * 3);
      for (let i = 0; i < spec.count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.98 + Math.random() * 0.06;
        positions[i * 3] = Math.cos(a) * spec.rx * r;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 0.1;
        positions[i * 3 + 2] = Math.sin(a) * spec.rz * r;
      }
      const pgeo = new THREE.BufferGeometry();
      pgeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const particles = new THREE.Points(
        pgeo,
        new THREE.PointsMaterial({
          color: 0xb7ff00,
          size: mobile ? 0.03 : 0.022,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          sizeAttenuation: true,
        })
      );
      group.add(particles);

      for (let k = 0; k < 2; k++) {
        const sat = new THREE.Mesh(satGeometry, satMaterial);
        group.add(sat);
        satellites.push({
          mesh: sat,
          rx: spec.rx,
          rz: spec.rz,
          angle: (index * 1.7 + k * Math.PI) % (Math.PI * 2),
          speed: spec.speed * (k ? -1.2 : 1.6),
        });
      }
    });

    let targetX = 0;
    let targetY = 0;
    let pointerX = 0;
    let pointerY = 0;

    stage.addEventListener(
      'pointermove',
      (event) => {
        const rect = stage.getBoundingClientRect();
        targetX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        targetY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      },
      { passive: true }
    );
    stage.addEventListener('pointerleave', () => {
      targetX = 0;
      targetY = 0;
    });

    const resize = () => {
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w < 520 ? 7.0 : 6.2;
      camera.updateProjectionMatrix();
      if (reduce.matches && onScreen && ready) renderer.render(scene, camera);
    };

    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(stage);
    } else {
      window.addEventListener('resize', resize);
    }
    resize();

    if (window.IntersectionObserver) {
      new IntersectionObserver(
        (entries) => {
          onScreen = entries[0].isIntersecting;
          syncAnimation();
        },
        { threshold: 0.04 }
      ).observe(stage);
    }

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      ready = false;
      syncAnimation();
      fail('context lost');
    });

    const clock = new THREE.Clock();
    let elapsed = 0;

    function syncAnimation() {
      cancelAnimationFrame(frameId);
      if (!ready || !onScreen || document.hidden) return;
      if (status) status.textContent = reduce.matches ? 'STATIC' : 'LIVE';
      if (reduce.matches) renderer.render(scene, camera);
      else frameId = requestAnimationFrame(frame);
    }

    function frame() {
      frameId = requestAnimationFrame(frame);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      mixer && mixer.update(dt);

      pointerX += (targetX - pointerX) * 0.055;
      pointerY += (targetY - pointerY) * 0.055;

      sculpt.rotation.y = -0.28 + pointerX * 0.42 + Math.sin(elapsed * 0.22) * 0.05;
      sculpt.rotation.x = -0.05 + pointerY * 0.24;
      orbitRoot.rotation.y = pointerX * 0.08;

      orbitGroups.forEach((group, i) => {
        group.rotation.y += dt * (i % 2 ? -0.025 : 0.018);
      });

      satellites.forEach((sat) => {
        sat.angle += dt * sat.speed;
        sat.mesh.position.set(Math.cos(sat.angle) * sat.rx, 0, Math.sin(sat.angle) * sat.rz);
      });

      renderer.render(scene, camera);
    }

    document.addEventListener('visibilitychange', syncAnimation);
    reduce.addEventListener('change', syncAnimation);
    syncAnimation();
  })();
})();
