import * as THREE from "https://unpkg.com/three@0.163.0/build/three.module.js";

const canvas = document.getElementById("sceneCanvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth - 340, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#0d1117");

const camera = new THREE.PerspectiveCamera(60, (window.innerWidth - 340) / window.innerHeight, 0.1, 1000);

const orbit = {
  radius: 18,
  yaw: Math.PI / 4,
  pitch: 0.8,
  target: new THREE.Vector3(0, 0, 0),
};

function updateCameraPosition() {
  const cp = Math.cos(orbit.pitch);
  camera.position.set(
    orbit.target.x + orbit.radius * cp * Math.cos(orbit.yaw),
    orbit.target.y + orbit.radius * Math.sin(orbit.pitch),
    orbit.target.z + orbit.radius * cp * Math.sin(orbit.yaw)
  );
  camera.lookAt(orbit.target);
}

updateCameraPosition();

const ambient = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambient);
const directional = new THREE.DirectionalLight(0xffffff, 0.8);
directional.position.set(8, 16, 10);
scene.add(directional);

const grid = new THREE.GridHelper(100, 100, 0x2f5f92, 0x334155);
scene.add(grid);

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const nodeGeometry = new THREE.CylinderGeometry(1.2, 1.2, 0.25, 48);
const nodeMaterial = new THREE.MeshStandardMaterial({ color: 0x2aa8ff, roughness: 0.4, metalness: 0.15 });
const selectedMaterial = new THREE.MeshStandardMaterial({ color: 0xff7b00, roughness: 0.4, metalness: 0.15 });

const nodes = [];
const connections = new Set();
const connectionLines = new Map();

let nodeIdCounter = 1;
let selectedNode = null;
let connectionStartNode = null;

const nameInput = document.getElementById("nameInput");
const descriptionInput = document.getElementById("descriptionInput");
const saveBtn = document.getElementById("saveBtn");
const connectBtn = document.getElementById("connectBtn");
const selectedHint = document.getElementById("selectedHint");

function connectionKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function createNode(position) {
  const mesh = new THREE.Mesh(nodeGeometry, nodeMaterial.clone());
  mesh.position.copy(position);
  mesh.userData = {
    id: nodeIdCounter++,
    name: `Círculo ${nodeIdCounter - 1}`,
    description: "",
  };
  scene.add(mesh);
  nodes.push(mesh);
  selectNode(mesh);
}

function selectNode(node) {
  if (selectedNode) {
    selectedNode.material = nodeMaterial.clone();
  }

  selectedNode = node;

  if (!selectedNode) {
    nameInput.value = "";
    descriptionInput.value = "";
    selectedHint.textContent = "No hay nodo seleccionado.";
    return;
  }

  selectedNode.material = selectedMaterial.clone();
  nameInput.value = selectedNode.userData.name;
  descriptionInput.value = selectedNode.userData.description;
  selectedHint.textContent = `Seleccionado: ${selectedNode.userData.name} (ID ${selectedNode.userData.id})`;
}

function updateLineForConnection(key) {
  const [idA, idB] = key.split("|").map(Number);
  const a = nodes.find((n) => n.userData.id === idA);
  const b = nodes.find((n) => n.userData.id === idB);
  if (!a || !b) return;

  let line = connectionLines.get(key);
  const points = [a.position, b.position];

  if (!line) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({ color: 0x9ad0ff });
    line = new THREE.Line(geometry, material);
    scene.add(line);
    connectionLines.set(key, line);
  } else {
    line.geometry.dispose();
    line.geometry = new THREE.BufferGeometry().setFromPoints(points);
  }
}

function connectNodes(a, b) {
  if (!a || !b || a === b) return;
  const key = connectionKey(a.userData.id, b.userData.id);
  if (connections.has(key)) return;
  connections.add(key);
  updateLineForConnection(key);
}

saveBtn.addEventListener("click", () => {
  if (!selectedNode) return;
  selectedNode.userData.name = nameInput.value.trim() || `Círculo ${selectedNode.userData.id}`;
  selectedNode.userData.description = descriptionInput.value.trim();
  selectedHint.textContent = `Seleccionado: ${selectedNode.userData.name} (ID ${selectedNode.userData.id})`;
});

connectBtn.addEventListener("click", () => {
  if (!selectedNode) {
    selectedHint.textContent = "Primero selecciona un nodo para iniciar la conexión.";
    return;
  }
  connectionStartNode = selectedNode;
  selectedHint.textContent = `Modo conexión: elige nodo destino para conectar con ${selectedNode.userData.name}.`;
});

let isRightDown = false;
let rightDragMoved = false;
let lastMouseX = 0;
let lastMouseY = 0;

canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());

canvas.addEventListener("pointerdown", (ev) => {
  if (ev.button === 2) {
    isRightDown = true;
    rightDragMoved = false;
    lastMouseX = ev.clientX;
    lastMouseY = ev.clientY;
    return;
  }

  if (ev.button !== 0) return;

  const rect = canvas.getBoundingClientRect();
  mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersections = raycaster.intersectObjects(nodes, false);
  if (!intersections.length) {
    selectNode(null);
    return;
  }

  const targetNode = intersections[0].object;
  if (connectionStartNode && connectionStartNode !== targetNode) {
    connectNodes(connectionStartNode, targetNode);
    connectionStartNode = null;
    selectedHint.textContent = "Conexión creada.";
  }

  selectNode(targetNode);
});

canvas.addEventListener("pointermove", (ev) => {
  if (!isRightDown) return;

  const dx = ev.clientX - lastMouseX;
  const dy = ev.clientY - lastMouseY;

  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
    rightDragMoved = true;
  }

  orbit.yaw -= dx * 0.006;
  orbit.pitch -= dy * 0.006;
  orbit.pitch = Math.max(-1.45, Math.min(1.45, orbit.pitch));
  updateCameraPosition();

  lastMouseX = ev.clientX;
  lastMouseY = ev.clientY;
});

canvas.addEventListener("pointerup", (ev) => {
  if (ev.button !== 2) return;

  isRightDown = false;

  if (rightDragMoved) {
    return;
  }

  const rect = canvas.getBoundingClientRect();
  mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const point = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(groundPlane, point)) {
    point.y = 0.125;
    createNode(point);
  }
});

canvas.addEventListener("wheel", (ev) => {
  orbit.radius += ev.deltaY * 0.015;
  orbit.radius = Math.max(3, Math.min(120, orbit.radius));
  updateCameraPosition();
});

window.addEventListener("resize", () => {
  const panelWidth = document.getElementById("panel").offsetWidth;
  const width = window.innerWidth - panelWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
});

function animate() {
  requestAnimationFrame(animate);

  for (const key of connections) {
    updateLineForConnection(key);
  }

  renderer.render(scene, camera);
}

animate();
