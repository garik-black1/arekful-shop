// The Blender mesh and 15 matched Cycles views share an orthographic camera.
// Project the two nearest views onto the moving geometry, keeping the real
// reflections inside the knot without tracing glossy rays on the phone.
const stage = document.querySelector('[data-metal]');
if (stage) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = stage.querySelector('canvas');
  let started = false;
  async function start() {
    if (started || reduce.matches || !canvas) return;
    started = true;
    try {
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
      if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 3840) return;
      const [THREE, { GLTFLoader }] = await Promise.all([
        import('three'), import('./vendor/loaders/GLTFLoader.js')
      ]);
      const [model, atlas] = await Promise.all([
        new GLTFLoader().loadAsync('./assets/models/fold.glb'),
        new THREE.TextureLoader().loadAsync('./assets/models/fold-studio.webp')
      ]);
      mount(THREE, canvas, gl, reduce, model.scene.getObjectByName('Fold'), atlas);
    } catch (error) {
      console.warn('Using the still Blender render', error);
    }
  }
  reduce.addEventListener('change', start);
  start();
}

function mount(THREE, canvas, gl, reduce, ribbon, atlas) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.8, 3.8, 3.8, -3.8, .1, 40);
  camera.position.z = 14;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.minFilter = THREE.LinearFilter;
  atlas.generateMipmaps = false;
  const poseA = new THREE.Matrix3(), poseB = new THREE.Matrix3();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      studio: { value: atlas },
      a: { value: poseA }, b: { value: poseB }, pose: { value: 7 }
    },
    vertexShader: `
      uniform mat3 a, b;
      uniform float pose;
      varying vec2 uvA, uvB;
      vec2 projectView(vec3 p, float i) {
        vec2 tile = vec2(mod(i, 5.), 2. - floor(i / 5.));
        return (tile + .5 + (p.xy - vec2(0., .315)) / 7.6) / vec2(5., 3.);
      }
      void main() {
        uvA = projectView(a * position, floor(pose));
        uvB = projectView(b * position, min(14., floor(pose) + 1.));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D studio;
      uniform float pose;
      varying vec2 uvA, uvB;
      void main() {
        vec4 l = texture2D(studio, uvA);
        vec4 r = texture2D(studio, uvB);
        float f = fract(pose);
        vec2 weights = vec2((1.-f)*l.a, f*r.a);
        vec3 color = (l.rgb*weights.x + r.rgb*weights.y) / max(.001, weights.x+weights.y);
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }
    `
  });
  ribbon.material = material;
  ribbon.position.y = -.315;
  scene.add(ribbon);

  // The two small satellites have their own reflections in the centre tile.
  function drop(x, y, radius) {
    const mesh = new THREE.PlaneGeometry(radius * 2.16, radius * 2.16);
    const uv = mesh.attributes.uv;
    for (let i = 0; i < uv.count; ++i) {
      const u = x + mesh.attributes.position.getX(i);
      const v = y + mesh.attributes.position.getY(i);
      uv.setXY(i, .5 + u / 38, .5 + v / 22.8);
    }
    const bead = new THREE.Mesh(mesh, new THREE.MeshBasicMaterial({ map: atlas, transparent: true }));
    bead.position.set(x, y, 2);
    scene.add(bead);
    return bead;
  }
  const left = drop(-2.65, 1.94, .182);
  const right = drop(3.02, -2.93, .115);
  const poses = Array.from({length: 15}, (_, i) => {
    const angle = new THREE.Euler(-.2, .16 + (i - 7) * .042, -.08, 'ZYX');
    return new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(angle));
  });
  const pointer = new THREE.Vector2();
  const target = new THREE.Vector2();
  let active = true, lost = false, frame = 0, last = 0, time = 0, pulse = 0, tap = 0;
  let down;
  function draw() {
    const sweep = Math.sin(Math.PI * Math.min(1, time / 3.6)) ** 2;
    const turn = THREE.MathUtils.clamp(pointer.x + pulse * .53 - sweep * .45, -1, 1);
    const pose = 7 + turn * 7;
    poseA.copy(poses[Math.floor(pose)]);
    poseB.copy(poses[Math.min(14, Math.floor(pose) + 1)]);
    material.uniforms.pose.value = pose;
    ribbon.rotation.set(-.2, .16 + turn * .294, -.08 - pointer.y * .105 + sweep * .035, 'ZYX');
    left.position.y = 1.94 + .18 * sweep + .16 * pointer.y;
    right.position.x = 3.02 + .12 * Math.abs(pulse) - .1 * pointer.x;
    renderer.render(scene, camera);
  }

  // Settle completely after the light pass. No idle frames outside the hero.
  function tick(now) {
    frame = 0;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    time += dt;
    tap *= Math.exp(-5 * dt);
    pulse = THREE.MathUtils.damp(pulse, tap, 12, dt);
    pointer.lerp(target, 1 - Math.exp(-7 * dt));
    draw();
    if (time < 3.6 || Math.abs(pulse) > .001 || pointer.distanceToSquared(target) > .000001)
      frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (frame || !active || lost || reduce.matches || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (reduce.matches || lost) {
      stage.classList.remove('is-ready');
      return;
    }
    if (!active || document.hidden) return;
    const size = Math.min(1440, Math.round(stage.clientWidth * Math.min(2, Math.max(1.5, devicePixelRatio))));
    renderer.setSize(size, size, false);
    draw();
    stage.classList.add('is-ready');
    wake();
  }
  function follow(e) {
    if (reduce.matches || !e.isPrimary) return;
    const rect = stage.getBoundingClientRect();
    target.set(
      (e.clientX - rect.left) * 2 / rect.width - 1,
      (e.clientY - rect.top) * 2 / rect.height - 1
    ).clampScalar(-1, 1);
    wake();
  }
  function settle() {
    target.set(0, 0);
    wake();
  }
  stage.addEventListener('pointermove', follow, { passive: true });
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || reduce.matches) return;
    down = { x: e.clientX, y: e.clientY };
    follow(e);
  }, { passive: true });
  function release() {
    down = null;
    settle();
  }
  stage.addEventListener('pointerleave', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerup', e => {
    if (!e.isPrimary || reduce.matches) return;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9) {
      // A quick tap has no sustained pointer position. Give it a short turn of its own.
      tap = target.x < 0 ? -1.7 : 1.7;
      wake();
    }
    down = null;
    if (e.pointerType !== 'mouse') settle();
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; sync(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; sync(); });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  new ResizeObserver(sync).observe(stage);
  new IntersectionObserver(([entry]) => { active = entry.isIntersecting; sync(); }).observe(stage);
  sync();
}
