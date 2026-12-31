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
      studio: { value: atlas }, shine: { value: 0 },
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
      uniform float shine;
      uniform float pose;
      varying vec2 uvA, uvB;
      void main() {
        vec4 l = texture2D(studio, uvA);
        vec4 r = texture2D(studio, uvB);
        float f = fract(pose);
        vec2 weights = vec2((1.-f)*l.a, f*r.a);
        vec3 color = (l.rgb*weights.x + r.rgb*weights.y) / max(.001, weights.x+weights.y);
        gl_FragColor = vec4(color * (1. + shine), 1.);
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
  const clamp = THREE.MathUtils.clamp;
  let active = true, lost = false, frame = 0, last = 0, next = 0, time = 0;
  let down = null, pressure = 0, impulse = 0, velocity = 0;

  function draw() {
    // Let each movement breathe independently. Never project past the baked views.
    const lift = Math.sin(time * 1.03);
    const drift = .19 * Math.sin(time * .79) + .065 * Math.sin(time * 1.27);
    const lean = pointer.x * .98 + impulse;
    const turn = clamp(lean + drift * (1 - Math.min(1, Math.abs(lean))), -1, 1);
    const roll = .037 * Math.sin(time * .91) - .107 * pointer.y - impulse * .092;
    const pose = 7 + turn * 7;
    poseA.copy(poses[Math.floor(pose)]);
    poseB.copy(poses[Math.min(14, Math.floor(pose) + 1)]);
    material.uniforms.pose.value = pose;
    material.uniforms.shine.value = .17 * Math.abs(impulse) + .07 * pressure;
    ribbon.rotation.set(-.2, .16 + turn * .294, -.08 + clamp(roll, -.15, .15), 'ZYX');
    ribbon.position.y = -.315 + .094 * lift - .055 * pressure;
    ribbon.scale.setScalar(1 - .038 * pressure + .012 * Math.abs(impulse));

    left.position.x = -2.72 + .10 * Math.sin(time * .69) - .16 * Math.abs(impulse);
    left.position.y = 2.01 + .15 * Math.sin(time * 1.18) + .10 * pointer.y + .16 * pressure;
    right.position.x = 3.16 + .08 * Math.sin(time * .86) - .06 * pointer.x + .16 * Math.abs(impulse);
    right.position.y = -3.02 - .09 * Math.sin(time * 1.32) - .12 * pressure;
    renderer.render(scene, camera);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    // Fewer GPU passes during slow drift. Restore full response on the first input.
    if (now < next - 1) return;
    const dt = clamp((now - last) / 1000, 0, .06);
    last = now;
    time += dt;
    const interacting = down || pressure > .002 || Math.abs(velocity) > .05 ||
      Math.abs(impulse) > .005 || pointer.distanceToSquared(target) > .00001;
    const interval = 1000 / (interacting ? 60 : 30);
    next = Math.max(next + interval, now + interval * .5);

    // Damped oscillator in seconds. Repeated taps add momentum without a pose jump.
    const angle = 10 * dt, decay = Math.exp(-5.4 * dt);
    const c = Math.cos(angle), s = Math.sin(angle);
    const v = velocity;
    velocity = decay * (v * c - impulse * s);
    impulse = decay * (impulse * c + v * s);
    pressure = THREE.MathUtils.damp(pressure, down ? 1 : 0, 15, dt);
    pointer.lerp(target, 1 - Math.exp(-(down ? 14 : 8) * dt));
    draw();
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (reduce.matches || lost) stage.classList.remove('is-ready');
    if (!active || document.hidden || reduce.matches || lost) {
      down = null;
      pressure = velocity = impulse = 0;
      pointer.set(0, 0);
      target.set(0, 0);
      return;
    }
    const size = Math.min(1440, Math.round(stage.clientWidth * Math.min(2, Math.max(1.5, devicePixelRatio))));
    if (canvas.width !== size) renderer.setSize(size, size, false);
    draw();
    stage.classList.add('is-ready');
    next = last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function follow(e) {
    if (!frame || !e.isPrimary || (!down && e.pointerType !== 'mouse')) return;
    const rect = stage.getBoundingClientRect();
    target.set(
      (e.clientX - rect.left) * 2 / rect.width - 1,
      (e.clientY - rect.top) * 2 / rect.height - 1
    ).clampScalar(-1, 1);
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) down.dragged = true;
    next = Math.min(next, last + 1000 / 60);
  }
  function release() {
    down = null;
    target.set(0, 0);
    next = Math.min(next, last + 1000 / 60);
  }
  stage.addEventListener('pointermove', follow, { passive: true });
  stage.addEventListener('pointerdown', e => {
    if (!frame || !e.isPrimary || e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, dragged: false };
    follow(e);
  }, { passive: true });
  stage.addEventListener('pointerleave', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerup', e => {
    if (!down || !e.isPrimary) return;
    follow(e);
    if (!down.dragged) {
      const direction = target.x < 0 ? -1 : 1;
      velocity = clamp(velocity + direction * 1.64, -1.85, 1.85);
    }
    down = null;
    if (e.pointerType !== 'mouse') release();
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; sync(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; sync(); });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  new ResizeObserver(sync).observe(stage);
  new IntersectionObserver(([entry]) => { active = entry.isIntersecting; sync(); }).observe(stage);
  sync();
}
