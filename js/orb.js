/*
 * Interactive hero orb.
 * Grayscale at rest; violet / electric-blue lighting fades in while the cursor is over the hero.
 * Falls back to the CSS orb on small/touch screens, reduced motion, Save-Data, or no WebGL.
 */
const container = document.getElementById("orb");
const hero = document.getElementById("home");

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isSmallOrTouch = window.matchMedia("(max-width: 860px), (pointer: coarse)").matches;
const saveData = navigator.connection?.saveData === true;

function hasWebGL() {
    try {
        const c = document.createElement("canvas");
        return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch {
        return false;
    }
}

function enableFallbackTap() {
    // Touch-friendly: tapping the static orb toggles its colour reveal
    container.addEventListener("click", () => container.classList.toggle("is-active"));
}

if (!container || prefersReducedMotion || isSmallOrTouch || saveData || !hasWebGL()) {
    if (container) enableFallbackTap();
} else {
    const start = () => initOrb().catch(() => enableFallbackTap());
    // Don't compete with first paint: load Three.js when the browser is idle
    if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 300);
}

const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uHover;
    varying vec3 vNormal;
    varying vec3 vView;
    varying float vNoise;

    float field(vec3 p, float t) {
        return sin(p.x * 2.6 + t * 0.55) * sin(p.y * 2.9 + t * 0.45) * sin(p.z * 2.4 + t * 0.65)
             + 0.5 * sin(p.x * 5.1 - t * 0.35) * sin(p.y * 4.7 + t * 0.4) * sin(p.z * 5.3 + t * 0.3);
    }

    void main() {
        float n = field(position, uTime);
        vNoise = n;
        vec3 displaced = position + normal * n * (0.06 + 0.05 * uHover);
        vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
    }
`;

const fragmentShader = /* glsl */ `
    uniform float uHover;
    uniform vec2 uPointer;
    uniform vec3 uViolet;
    uniform vec3 uBlue;
    varying vec3 vNormal;
    varying vec3 vView;
    varying float vNoise;

    void main() {
        vec3 n = normalize(vNormal);
        float fresnel = pow(1.0 - max(dot(n, vView), 0.0), 2.4);
        vec3 lightDir = normalize(vec3(vec2(-0.55, 0.6) + uPointer * 1.2, 1.0));
        float diffuse = max(dot(n, lightDir), 0.0);
        float spec = pow(max(dot(reflect(-lightDir, n), vView), 0.0), 24.0);

        // Monochrome base
        vec3 grey = vec3(0.03) + vec3(0.2) * diffuse + vec3(0.5) * fresnel + vec3(0.3) * spec + vNoise * 0.025;

        // Interaction tint: violet <-> blue across the surface, following the pointer
        float m = clamp(n.y * 0.5 + 0.5 + uPointer.x * 0.35, 0.0, 1.0);
        vec3 tint = mix(uViolet, uBlue, m);
        vec3 lit = grey * 0.55 + tint * (fresnel * 1.25 + diffuse * 0.28) + vec3(spec * 0.5);

        gl_FragColor = vec4(mix(grey, lit, uHover), 1.0);
    }
`;

async function initOrb() {
    const THREE = await import("three");

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.set(0, 0, 6.2);

    const uniforms = {
        uTime: { value: 0 },
        uHover: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uViolet: { value: new THREE.Color("#8b5cf6") },
        uBlue: { value: new THREE.Color("#3b82f6") },
    };

    const group = new THREE.Group();
    scene.add(group);

    const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.25, 48),
        new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
    );
    group.add(orb);

    // Faint geometric shell
    const shellMaterial = new THREE.LineBasicMaterial({ color: 0x8a8a92, transparent: true, opacity: 0.12 });
    const shell = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.75, 1)), shellMaterial);
    group.add(shell);

    // Sparse orbiting particles
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const r = 2.0 + Math.random() * 0.6;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)], i * 3);
    }
    const pointsGeometry = new THREE.BufferGeometry();
    pointsGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const pointsMaterial = new THREE.PointsMaterial({ color: 0xbdbdc4, size: 0.022, transparent: true, opacity: 0.5 });
    const points = new THREE.Points(pointsGeometry, pointsMaterial);
    group.add(points);

    const grey = new THREE.Color(0x8a8a92);
    const violet = new THREE.Color(0xa78bfa);
    const greyPts = new THREE.Color(0xbdbdc4);
    const bluePts = new THREE.Color(0x93c5fd);

    /* ---------- Sizing ---------- */
    const resize = () => {
        const { width, height } = container.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    };
    new ResizeObserver(resize).observe(container);
    resize();

    /* ---------- Pointer interaction ---------- */
    const target = { x: 0, y: 0, hover: 0 };
    hero.addEventListener("pointermove", (e) => {
        const rect = container.getBoundingClientRect();
        target.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1.5, 1.5);
        target.y = THREE.MathUtils.clamp(-(((e.clientY - rect.top) / rect.height) * 2 - 1), -1.5, 1.5);
        target.hover = 1;
    });
    hero.addEventListener("pointerleave", () => {
        target.x = 0;
        target.y = 0;
        target.hover = 0;
    });

    /* ---------- Render loop (paused when off-screen or tab hidden) ---------- */
    const clock = new THREE.Clock();
    let visible = true;
    let rafId = 0;

    const tick = () => {
        const dt = Math.min(clock.getDelta(), 0.05);
        const k = 1 - Math.pow(0.002, dt); // frame-rate independent easing

        uniforms.uTime.value += dt;
        uniforms.uPointer.value.x += (target.x - uniforms.uPointer.value.x) * k;
        uniforms.uPointer.value.y += (target.y - uniforms.uPointer.value.y) * k;
        uniforms.uHover.value += (target.hover - uniforms.uHover.value) * (1 - Math.pow(0.05, dt));

        const h = uniforms.uHover.value;
        group.rotation.y += dt * 0.12;
        group.rotation.x += (uniforms.uPointer.value.y * 0.3 - group.rotation.x) * k;
        group.rotation.z += (-uniforms.uPointer.value.x * 0.15 - group.rotation.z) * k;
        shell.rotation.y -= dt * 0.05;
        points.rotation.y -= dt * 0.03;

        shellMaterial.color.lerpColors(grey, violet, h);
        shellMaterial.opacity = 0.12 + h * 0.12;
        pointsMaterial.color.lerpColors(greyPts, bluePts, h);

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(tick);
    };

    const play = () => {
        if (rafId || !visible || document.hidden) return;
        clock.getDelta();
        rafId = requestAnimationFrame(tick);
    };
    const pause = () => {
        cancelAnimationFrame(rafId);
        rafId = 0;
    };

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        visible ? play() : pause();
    }).observe(container);
    document.addEventListener("visibilitychange", () => (document.hidden ? pause() : play()));

    renderer.render(scene, camera);
    container.classList.add("is-webgl");
    play();
}
