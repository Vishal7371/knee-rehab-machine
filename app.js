// ===== KneeMotion Pro — 3D Knee Rehabilitation Machine =====

let scene, camera, renderer, controls;
let thighGroup, shinGroup, kneeJoint;
let crankGroup, crankAngle = 0;
let currentAngle = 0, targetAngle = 0;
let autoCycle = false, cycleDir = 1;
let speed = 3, tensionLevel = 1;
let reps = 0, maxAngle = 0, sessionStart = null;
let lastWasExtended = true;
const materials = {};

function init() {
    const container = document.getElementById('three-canvas-container');
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0d14);
    scene.fog = new THREE.Fog(0x0d0d14, 15, 35);

    camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(5, 4, 7);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.5, 0);
    controls.minDistance = 4;
    controls.maxDistance = 15;

    // Materials
    materials.frame = new THREE.MeshStandardMaterial({ color: 0x888899, metalness: 0.8, roughness: 0.3 });
    materials.darkMetal = new THREE.MeshStandardMaterial({ color: 0x444455, metalness: 0.9, roughness: 0.2 });
    materials.padding = new THREE.MeshStandardMaterial({ color: 0x2266cc, metalness: 0.0, roughness: 0.8 });
    materials.skin = new THREE.MeshStandardMaterial({ color: 0xe8b89d, metalness: 0.0, roughness: 0.7 });
    materials.accent = new THREE.MeshStandardMaterial({ color: 0x00d4ff, metalness: 0.5, roughness: 0.3, emissive: 0x00d4ff, emissiveIntensity: 0.15 });
    materials.rubber = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.0, roughness: 0.9 });
    materials.gear = new THREE.MeshStandardMaterial({ color: 0x666677, metalness: 0.95, roughness: 0.15 });
    materials.floor = new THREE.MeshStandardMaterial({ color: 0x1a1a24, metalness: 0.2, roughness: 0.8 });

    setupLights();
    buildMachine();
    buildFloor();

    window.addEventListener('resize', onResize);
    setTimeout(() => document.getElementById('loader').classList.add('hidden'), 800);
    sessionStart = Date.now();
    animate();
}

function setupLights() {
    scene.add(new THREE.AmbientLight(0x334466, 0.6));
    const main = new THREE.DirectionalLight(0xffffff, 1.0);
    main.position.set(5, 8, 5);
    main.castShadow = true;
    main.shadow.mapSize.set(1024, 1024);
    scene.add(main);
    const fill = new THREE.DirectionalLight(0x4488ff, 0.3);
    fill.position.set(-5, 3, -3);
    scene.add(fill);
    const rim = new THREE.PointLight(0x00d4ff, 0.5, 15);
    rim.position.set(-3, 5, 0);
    scene.add(rim);
}

function box(w, h, d, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
}

function cyl(rT, rB, h, seg, mat) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, h, seg), mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
}

function buildMachine() {
    const machine = new THREE.Group();

    // Base frame
    const baseL = box(4.5, 0.12, 0.2, materials.frame);
    baseL.position.set(0, 0.06, -0.5);
    machine.add(baseL);
    const baseR = baseL.clone();
    baseR.position.z = 0.5;
    machine.add(baseR);
    // Cross bars
    for (let x of [-2, 0, 2]) {
        const cb = box(0.12, 0.12, 1.2, materials.frame);
        cb.position.set(x, 0.06, 0);
        machine.add(cb);
    }
    // Feet
    for (let x of [-2, 2]) {
        for (let z of [-0.5, 0.5]) {
            const f = box(0.25, 0.06, 0.25, materials.rubber);
            f.position.set(x, -0.03, z);
            machine.add(f);
        }
    }

    // Vertical supports at knee pivot
    const pillarL = box(0.15, 1.8, 0.15, materials.frame);
    pillarL.position.set(0, 0.9, -0.55);
    machine.add(pillarL);
    const pillarR = pillarL.clone();
    pillarR.position.z = 0.55;
    machine.add(pillarR);

    // Knee pivot (visual joint)
    const pivot = cyl(0.15, 0.15, 1.3, 24, materials.accent);
    pivot.rotation.x = Math.PI / 2;
    pivot.position.set(0, 1.6, 0);
    machine.add(pivot);

    // ===== THIGH (fixed upper leg support) =====
    thighGroup = new THREE.Group();
    thighGroup.position.set(0, 1.6, 0);

    // Thigh rail
    const thighRail = box(2.2, 0.1, 0.8, materials.frame);
    thighRail.position.set(1.3, -0.15, 0);
    thighGroup.add(thighRail);
    // Side rails
    for (let z of [-0.35, 0.35]) {
        const sr = box(2.2, 0.3, 0.06, materials.frame);
        sr.position.set(1.3, 0, z);
        thighGroup.add(sr);
    }
    // Thigh padding
    const thighPad = box(1.6, 0.15, 0.6, materials.padding);
    thighPad.position.set(1.2, -0.03, 0);
    thighGroup.add(thighPad);
    // Thigh representation (skin-colored cylinder)
    const thigh = cyl(0.22, 0.2, 1.8, 12, materials.skin);
    thigh.rotation.z = Math.PI / 2;
    thigh.position.set(1.2, 0.2, 0);
    thighGroup.add(thigh);
    // Thigh strap
    const strap1 = box(0.08, 0.5, 0.75, materials.accent);
    strap1.position.set(0.7, 0.2, 0);
    thighGroup.add(strap1);

    machine.add(thighGroup);

    // ===== SHIN (moving lower leg) =====
    kneeJoint = new THREE.Group();
    kneeJoint.position.set(0, 1.6, 0);

    shinGroup = new THREE.Group();
    // Shin rail
    const shinRail = box(2.2, 0.1, 0.8, materials.frame);
    shinRail.position.set(-1.3, -0.15, 0);
    shinGroup.add(shinRail);
    // Side rails
    for (let z of [-0.35, 0.35]) {
        const sr = box(2.2, 0.3, 0.06, materials.frame);
        sr.position.set(-1.3, 0, z);
        shinGroup.add(sr);
    }
    // Shin padding
    const shinPad = box(1.4, 0.15, 0.6, materials.padding);
    shinPad.position.set(-1.2, -0.03, 0);
    shinGroup.add(shinPad);
    // Shin/calf
    const shin = cyl(0.18, 0.15, 1.8, 12, materials.skin);
    shin.rotation.z = Math.PI / 2;
    shin.position.set(-1.2, 0.2, 0);
    shinGroup.add(shin);
    // Foot rest
    const footPlat = box(0.3, 0.4, 0.6, materials.padding);
    footPlat.position.set(-2.3, 0.05, 0);
    shinGroup.add(footPlat);
    const foot = box(0.35, 0.12, 0.28, materials.skin);
    foot.position.set(-2.3, 0.3, 0);
    shinGroup.add(foot);
    // Shin strap
    const strap2 = box(0.08, 0.5, 0.75, materials.accent);
    strap2.position.set(-1.5, 0.2, 0);
    shinGroup.add(strap2);

    kneeJoint.add(shinGroup);
    machine.add(kneeJoint);

    // ===== CRANK MECHANISM =====
    crankGroup = new THREE.Group();
    crankGroup.position.set(2.1, 0.8, 0.7);

    const gearBody = cyl(0.35, 0.35, 0.12, 32, materials.gear);
    gearBody.rotation.x = Math.PI / 2;
    crankGroup.add(gearBody);
    // Gear teeth
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const tooth = box(0.06, 0.1, 0.1, materials.gear);
        tooth.position.set(Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0);
        tooth.rotation.z = a;
        crankGroup.add(tooth);
    }
    // Crank arm
    const crankArm = box(0.08, 0.6, 0.08, materials.darkMetal);
    crankArm.position.set(0, 0.35, 0.12);
    crankGroup.add(crankArm);
    // Handle
    const handle = cyl(0.06, 0.06, 0.25, 12, materials.rubber);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.65, 0.12);
    crankGroup.add(handle);

    machine.add(crankGroup);

    // Small gear (connected to frame)
    const smallGear = cyl(0.18, 0.18, 0.08, 20, materials.gear);
    smallGear.rotation.x = Math.PI / 2;
    smallGear.position.set(1.4, 0.8, 0.62);
    machine.add(smallGear);

    // Linkage rod (connecting crank to shin)
    const linkage = cyl(0.03, 0.03, 2.0, 8, materials.darkMetal);
    linkage.position.set(0.7, 1.2, 0.55);
    linkage.rotation.z = 0.3;
    machine.add(linkage);

    // Handlebar at top
    const hBar = cyl(0.04, 0.04, 1.4, 8, materials.frame);
    hBar.rotation.x = Math.PI / 2;
    hBar.position.set(0.5, 2.5, 0);
    machine.add(hBar);
    for (let z of [-0.65, 0.65]) {
        const vb = cyl(0.04, 0.04, 0.6, 8, materials.frame);
        vb.position.set(0.5, 2.2, z);
        machine.add(vb);
        const grip = cyl(0.06, 0.06, 0.18, 12, materials.rubber);
        grip.rotation.x = Math.PI / 2;
        grip.position.set(0.5, 2.5, z > 0 ? z + 0.08 : z - 0.08);
        machine.add(grip);
    }

    // Goniometer dial on knee
    const dial = cyl(0.2, 0.2, 0.04, 32, materials.accent);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 1.6, -0.7);
    machine.add(dial);
    const dialFace = cyl(0.16, 0.16, 0.03, 32, new THREE.MeshStandardMaterial({ color: 0x111118, metalness: 0.5, roughness: 0.5 }));
    dialFace.rotation.x = Math.PI / 2;
    dialFace.position.set(0, 1.6, -0.72);
    machine.add(dialFace);

    scene.add(machine);
}

function buildFloor() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), materials.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Grid
    const grid = new THREE.GridHelper(30, 60, 0x222233, 0x161622);
    grid.position.y = 0.005;
    scene.add(grid);
}

function onResize() {
    const c = document.getElementById('three-canvas-container');
    camera.aspect = c.clientWidth / c.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(c.clientWidth, c.clientHeight);
}

// ===== ANIMATION =====
let lastTime = 0, frameCount = 0, fpsTime = 0;

function animate(time = 0) {
    requestAnimationFrame(animate);
    const dt = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    // FPS
    frameCount++;
    if (time - fpsTime > 500) {
        document.getElementById('fps-counter').textContent = Math.round(frameCount / ((time - fpsTime) / 1000)) + ' FPS';
        frameCount = 0;
        fpsTime = time;
    }

    // Auto cycle
    if (autoCycle) {
        targetAngle += cycleDir * speed * 8 * dt;
        if (targetAngle >= 125) { targetAngle = 125; cycleDir = -1; }
        if (targetAngle <= 0) { targetAngle = 0; cycleDir = 1; reps++; document.getElementById('stat-reps').textContent = reps; }
        document.getElementById('angle-slider').value = Math.round(targetAngle);
    }

    // Smooth angle transition
    currentAngle += (targetAngle - currentAngle) * Math.min(1, speed * 2 * dt);

    // Apply rotation to knee joint
    if (kneeJoint) {
        kneeJoint.rotation.z = -(currentAngle * Math.PI) / 180;
    }

    // Rotate crank
    if (crankGroup) {
        crankAngle += (targetAngle - currentAngle) * 0.05;
        crankGroup.rotation.z = (currentAngle / 125) * Math.PI * 2;
    }

    // Rep detection
    if (currentAngle < 5) lastWasExtended = true;
    if (currentAngle > 50 && lastWasExtended && !autoCycle) { reps++; lastWasExtended = false; document.getElementById('stat-reps').textContent = reps; }

    // Update max angle
    if (currentAngle > maxAngle) { maxAngle = currentAngle; document.getElementById('stat-max-angle').textContent = Math.round(maxAngle) + '°'; }

    updateUI();
    controls.update();
    renderer.render(scene, camera);
}

function updateUI() {
    const a = Math.round(currentAngle);
    document.getElementById('angle-display').textContent = a + '°';
    document.getElementById('gauge-value').textContent = a + '°';

    // Gauge arc
    const pct = currentAngle / 125;
    const total = 251.2;
    document.getElementById('gauge-arc').setAttribute('stroke-dashoffset', total - pct * total);

    // Zone
    const zoneEl = document.getElementById('angle-zone');
    if (a < 40) zoneEl.innerHTML = '<span class="zone-indicator zone-safe">Safe Zone</span>';
    else if (a < 90) zoneEl.innerHTML = '<span class="zone-indicator zone-moderate">Moderate Zone</span>';
    else zoneEl.innerHTML = '<span class="zone-indicator zone-high">High Flexion</span>';

    // ROM
    document.getElementById('stat-rom').textContent = Math.round(maxAngle) + '°';

    // Timer
    if (sessionStart) {
        const s = Math.floor((Date.now() - sessionStart) / 1000);
        const m = Math.floor(s / 60);
        document.getElementById('stat-time').textContent = String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }
}

// ===== EVENT LISTENERS =====
document.getElementById('angle-slider').addEventListener('input', e => {
    targetAngle = parseFloat(e.target.value);
    if (autoCycle) toggleAutoCycle();
});

document.getElementById('speed-slider').addEventListener('input', e => {
    speed = parseFloat(e.target.value);
    document.getElementById('speed-display').textContent = speed + 'x';
});

document.getElementById('btn-auto-cycle').addEventListener('click', toggleAutoCycle);

function toggleAutoCycle() {
    autoCycle = !autoCycle;
    const btn = document.getElementById('btn-auto-cycle');
    if (autoCycle) {
        btn.classList.add('active-cycle');
        btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg> Pause';
    } else {
        btn.classList.remove('active-cycle');
        btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg> Auto Cycle';
    }
}

document.getElementById('btn-reset').addEventListener('click', () => {
    targetAngle = 0;
    document.getElementById('angle-slider').value = 0;
    if (autoCycle) toggleAutoCycle();
    reps = 0; maxAngle = 0; sessionStart = Date.now();
    document.getElementById('stat-reps').textContent = '0';
    document.getElementById('stat-max-angle').textContent = '0°';
    document.getElementById('stat-rom').textContent = '0°';
});

// Tension
const tensionData = [
    { force: '2.5 Nm', ratio: '3:1' },
    { force: '5.0 Nm', ratio: '5:1' },
    { force: '8.0 Nm', ratio: '8:1' }
];

document.querySelectorAll('.tension-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tension-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        tensionLevel = parseInt(btn.dataset.level);
        const d = tensionData[tensionLevel - 1];
        document.getElementById('resistance-value').textContent = d.force;
        document.getElementById('gear-ratio').textContent = d.ratio;
    });
});

// Navigation
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById('section-' + btn.dataset.section).classList.add('active');
        if (btn.dataset.section === 'simulator') onResize();
    });
});

// Start
window.addEventListener('DOMContentLoaded', init);
