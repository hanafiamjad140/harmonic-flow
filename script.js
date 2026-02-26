const canvas = document.getElementById('webgl-canvas');
const startButton = document.getElementById('startButton');
const ui = document.getElementById('ui');

let scene, camera, renderer;
let analyser, dataArray;
let particles;

// Initialize Three.js Scene
function initScene() {
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060608, 0.003);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 120;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Create a spherical particle system
    const particleCount = 2048; // Higher count for better visual fidelity
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
        // Fibonacci sphere distribution for even point placing
        const phi = Math.acos(1 - 2 * (i + 0.5) / particleCount);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const r = 40;

        positions[i * 3] = r * Math.cos(theta) * Math.sin(phi);
        positions[i * 3 + 1] = r * Math.sin(theta) * Math.sin(phi);
        positions[i * 3 + 2] = r * Math.cos(phi);

        colors[i * 3] = 0.5;
        colors[i * 3 + 1] = 0.5;
        colors[i * 3 + 2] = 1.0;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // Save original positions to easily offset them
    geometry.setAttribute('initialPosition', new THREE.BufferAttribute(new Float32Array(positions), 3));

    // Uses additive blending to create a glowing effect where particles overlap
    const material = new THREE.PointsMaterial({
        size: 1.2,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.8
    });

    particles = new THREE.Points(geometry, material);
    scene.add(particles);

    // Subtle Ambient Light
    const ambientLight = new THREE.AmbientLight(0x4facfe, 0.5);
    scene.add(ambientLight);

    window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Initialize Web Audio API
async function initAudio() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioContext.createMediaStreamSource(stream);
        
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 4096; // 2048 bins
        analyser.smoothingTimeConstant = 0.85; // smooth visual transitions
        
        source.connect(analyser);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
        
        // Hide UI and start render loop
        ui.classList.add('hidden');
        animate();
    } catch (err) {
        console.error("Error accessing microphone:", err);
        alert("Microphone access is required for the visualizer to work.");
    }
}

// Main Render Loop
function animate() {
    requestAnimationFrame(animate);

    if (analyser) {
        analyser.getByteFrequencyData(dataArray);

        const positions = particles.geometry.attributes.position.array;
        const initialPositions = particles.geometry.attributes.initialPosition.array;
        const colors = particles.geometry.attributes.color.array;

        // Calculate Average Bass (low frequencies)
        let bass = 0;
        for(let i = 0; i < 20; i++) bass += dataArray[i];
        bass = bass / 20 / 255;

        // Dynamic Rotation based on Bass
        particles.rotation.y += 0.002 + (bass * 0.03);
        particles.rotation.x += 0.001 + (bass * 0.01);
        particles.rotation.z += 0.001;

        // Update each particle
        for (let i = 0; i < 2048; i++) {
            const index = i * 3;
            // Map particle to a specific frequency bin
            const freqBin = i % (dataArray.length / 4); // Use lower quarter of freq range
            const amp = dataArray[freqBin] / 255; 
            
            // Pulse displacement logic
            const scale = 1 + (amp * 1.8) + (bass * 0.4);
            
            positions[index] = initialPositions[index] * scale;
            positions[index + 1] = initialPositions[index + 1] * scale;
            positions[index + 2] = initialPositions[index + 2] * scale;

            // Shift Colors based on frequency amplitude (Cyan -> Blue/Purple)
            colors[index] = 0.0 + (amp * 0.8);          // R
            colors[index + 1] = 0.8 - (amp * 0.5);      // G
            colors[index + 2] = 1.0;                    // B
        }

        particles.geometry.attributes.position.needsUpdate = true;
        particles.geometry.attributes.color.needsUpdate = true;
    }

    renderer.render(scene, camera);
}

// Start sequence
startButton.addEventListener('click', () => {
    initScene();
    initAudio();
});
