import { emojis } from './config.js';

const colors = {
  gold: 0xffc536, red: 0xf5264b, pink: 0xff81b5, blush: 0xffb8d6,
  rose: 0xd82579, white: 0xe8edf7, ink: 0x442124, iris: 0x7c4540,
  shine: 0xffffff, blue: 0x36baff, cream: 0xffebc8, seam: 0xe2b887,
  tongue: 0xff7794,
};

const fadeSteps = 8;

export function createEmojiFactory(THREE) {
  const geometry = new Set();
  const own = (value) => (geometry.add(value), value);
  const sphere = own(new THREE.SphereGeometry(1, 20, 14));
  const detail = own(new THREE.SphereGeometry(1, 12, 8));
  const heart = own(createHeart(THREE));
  const materials = Object.fromEntries(Object.entries(colors).map(([key, color]) => [
    key, Array.from({ length: fadeSteps + 1 }, (_, index) => {
      const opaque = index === 0;
      return new THREE.MeshStandardMaterial({
        color, roughness: key === 'cream' ? 0.65 : 0.28,
        opacity: 1 - index / fadeSteps, transparent: !opaque, depthWrite: opaque,
      });
    }),
  ]));
  const templates = new Map();

  for (const { id } of emojis) {
    const parts = [];
    function part(shape, color, x, y, z, sx, sy = sx, sz = sx, angle = 0) {
      const mesh = new THREE.Mesh(shape, materials[color][0]);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.z = angle;
      parts.push([color, mesh]);
    }
    const oval = (color, ...transform) => part(detail, color, ...transform);
    const love = (color, ...transform) => part(heart, color, ...transform);
    function stroke(color, points, radius) {
      const vectors = points.map((point) => new THREE.Vector3(...point));
      const path = new THREE.CatmullRomCurve3(vectors);
      const tube = own(new THREE.TubeGeometry(path, Math.max(8, points.length * 3), radius, 7));
      part(tube, color, 0, 0, 0, 1);
      for (const point of [points[0], points.at(-1)]) oval(color, ...point, radius);
    }
    function eyes(kind) {
      for (const side of [-1, 1]) {
        const x = side * 0.17;
        if (kind === 'heart') {
          love('red', x, 0.1, 0.438, 0.235, 0.235, 0.26, side * -0.16);
        } else if (kind === 'open') {
          oval('white', x, 0.075, 0.433, 0.139, 0.155, 0.071);
          oval('iris', x, 0.085, 0.492, 0.106, 0.118, 0.036);
          oval('ink', x, 0.082, 0.52, 0.081, 0.09, 0.025);
          oval('shine', x - 0.026, 0.12, 0.541, 0.034, 0.035, 0.012);
          oval('shine', x + 0.028, 0.043, 0.542, 0.014, 0.014, 0.008);
        } else {
          const raised = kind === 'happy' ? 0.055 : -0.044;
          stroke('ink', [[x - 0.082, 0.085, 0.445], [x, 0.085 + raised, 0.477],
            [x + 0.082, 0.085, 0.46]], 0.021);
        }
      }
    }
    function smile(width, y, bend) {
      stroke('ink', [[-width, y, 0.459], [0, y - bend, 0.493],
        [width, y, 0.459]], 0.022);
    }
    function brows() {
      for (const side of [-1, 1]) {
        stroke('iris', [[side * 0.092, 0.265, 0.417], [side * 0.152, 0.25, 0.417],
          [side * 0.217, 0.215, 0.417]], 0.017);
      }
    }
    function tears(large) {
      for (const side of [-1, 1]) {
        const x = side * (large ? 0.245 : 0.253);
        const y = large ? -0.161 : -0.074;
        oval('blue', x, y, 0.409, large ? 0.064 : 0.042, large ? 0.193 : 0.053, 0.048, side * 0.16);
        oval('shine', x - 0.014, y - 0.012, 0.454, 0.011, large ? 0.053 : 0.02, 0.008);
      }
    }

    switch (id) {
      case 'HEART_EYES':
        part(sphere, 'gold', 0, 0, 0, 0.5);
        eyes('heart');
        smile(0.18, -0.106, 0.106);
        break;
      case 'CRYING_FACE':
        part(sphere, 'gold', 0, 0, 0, 0.5);
        eyes('sad');
        brows();
        oval('ink', 0, -0.179, 0.443, 0.137, 0.159, 0.062);
        oval('tongue', 0, -0.246, 0.495, 0.075, 0.045, 0.02);
        tears(true);
        break;
      case 'HOLDING_BACK_TEARS':
        part(sphere, 'gold', 0, 0, 0, 0.5);
        eyes('open');
        tears(false);
        smile(0.092, -0.171, 0.035);
        break;
      case 'PLEADING_FACE':
        part(sphere, 'gold', 0, 0, 0, 0.5);
        eyes('open');
        brows();
        smile(0.065, -0.204, -0.035);
        break;
      case 'SMILING_WITH_HEARTS':
        part(sphere, 'gold', 0, 0, 0, 0.5);
        eyes('happy');
        smile(0.112, -0.13, 0.047);
        love('red', -0.35, -0.19, 0.357, 0.25, 0.25, 0.28, 0.34);
        love('pink', 0.342, -0.221, 0.339, 0.23, 0.23, 0.26, -0.3);
        love('red', 0.377, 0.259, 0.269, 0.22, 0.22, 0.25, -0.26);
        break;
      case 'HEALING_HEART':
        love('red', 0, 0, 0, 1);
        // Two halves trace the wrap around the exposed left and right edges.
        for (const side of [-1, 1]) {
          stroke('cream', [[-0.422, -0.057, 0], [-0.33, -0.076, side * 0.129],
            [-0.16, -0.027, side * 0.223], [0.04, 0.033, side * 0.253],
            [0.25, 0.104, side * 0.223], [0.453, 0.17, 0]], 0.072);
        }
        oval('cream', 0.014, 0.028, 0.309, 0.139, 0.085, 0.03, 0.28);
        for (const x of [-0.054, 0.018, 0.09]) {
          oval('seam', x, 0.024 + x * 0.28, 0.337, 0.013, 0.013, 0.008);
        }
        break;
      case 'WHITE_HEART':
        love('white', 0, 0, 0, 1);
        break;
      case 'PINK_HEART':
        love('pink', 0, 0, 0, 1);
        break;
      case 'RED_HEART':
        love('red', 0, 0, 0, 1);
        break;
      case 'TWO_HEARTS':
        love('pink', -0.148, -0.13, 0.025, 0.71, 0.71, 0.71, 0.21);
        love('rose', 0.295, 0.226, 0.02, 0.47, 0.47, 0.47, -0.25);
        break;
      case 'GROWING_HEART':
        love('blush', 0, 0, -0.08, 1, 1, 0.66);
        love('pink', 0, -0.014, 0.07, 0.78, 0.78, 0.64);
        love('rose', 0, -0.023, 0.21, 0.55, 0.55, 0.51);
        break;
      case 'HEART_HANDS':
        for (const side of [-1, 1]) {
          const points = (values) => values.map(([x, y, z]) => [side * x, y, z]);
          oval('gold', side * 0.331, -0.074, 0, 0.141, 0.209, 0.105, side * -0.38);
          stroke('gold', points([[0.4, -0.085, 0], [0.406, 0.151, 0], [0.29, 0.329, 0],
            [0.145, 0.326, 0], [0.046, 0.229, 0]]), 0.054);
          stroke('gold', points([[0.34, -0.018, 0.04], [0.346, 0.148, 0.025],
            [0.25, 0.277, 0.017], [0.14, 0.275, 0.014]]), 0.047);
          stroke('gold', points([[0.324, -0.122, 0.055], [0.247, -0.227, 0.049],
            [0.137, -0.321, 0.023], [0.035, -0.404, 0.015]]), 0.066);
          oval('gold', side * 0.42, -0.208, 0, 0.09, 0.147, 0.083, side * 0.55);
        }
        break;
      default:
        throw new Error(`Missing emoji model: ${id}`);
    }

    const batches = new Map();
    for (const [color, mesh] of parts) {
      mesh.updateMatrix();
      const transformed = mesh.geometry.clone();
      transformed.applyMatrix4(mesh.matrix);
      const bucket = batches.get(color) ?? [];
      bucket.push(transformed);
      batches.set(color, bucket);
    }
    const template = new THREE.Group();
    template.name = id;
    for (const [color, batch] of batches) {
      const merged = own(mergeBatch(THREE, batch));
      const mesh = new THREE.Mesh(merged, materials[color][0]);
      mesh.name = color;
      template.add(mesh);
      batch.forEach((item) => item.dispose());
    }
    // Put every template inside the same origin-centered collision sphere.
    let radiusSquared = 0;
    for (const mesh of template.children) {
      const positions = mesh.geometry.attributes.position.array;
      for (let i = 0; i < positions.length; i += 3) {
        radiusSquared = Math.max(radiusSquared, positions[i] ** 2 + positions[i + 1] ** 2 + positions[i + 2] ** 2);
      }
    }
    const scale = 0.5 / Math.sqrt(radiusSquared);
    for (const { geometry: meshGeometry } of template.children) meshGeometry.scale(scale, scale, scale);
    templates.set(id, template);
  }
  const retained = new Set([...templates.values()].flatMap((root) => root.children.map((mesh) => mesh.geometry)));
  for (const value of geometry) {
    if (retained.has(value)) continue;
    value.dispose();
    geometry.delete(value);
  }
  const maxDraws = Math.max(...[...templates.values()].map((model) => model.children.length));

  return {
    create(id) {
      const template = templates.get(id);
      if (!template) throw new RangeError(`Unknown emoji: ${id}`);
      return template.clone(true);
    },
    createSlot() {
      const slot = new THREE.Group();
      const placeholder = templates.values().next().value.children[0];
      for (let i = 0; i < maxDraws; i++) {
        slot.add(new THREE.Mesh(placeholder.geometry, placeholder.material));
      }
      return slot;
    },
    assign(slot, id) {
      const model = templates.get(id);
      slot.name = id;
      slot.userData.opacityLevel = 0;
      for (let i = 0; i < slot.children.length; i++) {
        const mesh = slot.children[i];
        const source = model.children[i];
        mesh.visible = Boolean(source);
        if (!source) continue;
        mesh.geometry = source.geometry;
        mesh.material = source.material;
        mesh.name = source.name;
      }
    },
    setOpacity(instance, opacity) {
      const level = Math.max(0, Math.min(fadeSteps, Math.round((1 - opacity) * fadeSteps)));
      if (instance.userData.opacityLevel === level) return;
      instance.userData.opacityLevel = level;
      for (const mesh of instance.children) {
        if (mesh.visible) mesh.material = materials[mesh.name][level];
      }
    },
    stats(id) {
      const meshes = templates.get(id).children;
      return {
        triangles: meshes.reduce((total, mesh) => total + mesh.geometry.index.count / 3, 0),
        draws: meshes.length,
      };
    },
    // The owner must detach and retire every instance and pool before disposal.
    dispose() {
      geometry.forEach((value) => value.dispose());
      Object.values(materials).flat().forEach((material) => material.dispose());
      templates.clear();
    },
  };
}

function mergeBatch(THREE, batch) {
  const geometry = new THREE.BufferGeometry();
  for (const key of ['position', 'normal']) {
    const count = batch.reduce((total, item) => total + item.attributes[key].array.length, 0);
    const values = new Float32Array(count);
    let offset = 0;
    for (const item of batch) {
      const source = item.attributes[key].array;
      values.set(source, offset);
      offset += source.length;
    }
    geometry.setAttribute(key, new THREE.BufferAttribute(values, 3));
  }
  const indexCount = batch.reduce((total, item) => total + item.index.count, 0);
  const indices = new Uint16Array(indexCount);
  let indexOffset = 0;
  let vertexOffset = 0;
  for (const item of batch) {
    for (const index of item.index.array) indices[indexOffset++] = index + vertexOffset;
    vertexOffset += item.attributes.position.count;
  }
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

function createHeart(THREE) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.255);
  shape.bezierCurveTo(-0.21, 0.54, -0.51, 0.403, -0.49, 0.145);
  shape.bezierCurveTo(-0.474, -0.075, -0.14, -0.345, -0.027, -0.475);
  shape.quadraticCurveTo(0, -0.505, 0.027, -0.475);
  shape.bezierCurveTo(0.14, -0.345, 0.474, -0.075, 0.49, 0.145);
  shape.bezierCurveTo(0.51, 0.403, 0.21, 0.54, 0, 0.255);
  const segments = 40;
  const rings = 11;
  const outline = shape.getSpacedPoints(segments).slice(0, segments);
  const positions = [];
  const indices = [];
  const centerY = -0.035;
  for (let ring = 1; ring <= rings; ring++) {
    const angle = Math.PI * ring / (rings + 1);
    for (const point of outline) {
      positions.push(point.x * Math.sin(angle), centerY + (point.y - centerY) * Math.sin(angle),
        0.255 * Math.cos(angle));
    }
  }
  const front = positions.length / 3;
  positions.push(0, centerY, 0.255, 0, centerY, -0.255);
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    indices.push(front, i, next);
    for (let ring = 0; ring < rings - 1; ring++) {
      const a = ring * segments + i;
      const b = ring * segments + next;
      indices.push(a, a + segments, b, b, a + segments, b + segments);
    }
    const last = (rings - 1) * segments;
    indices.push(front + 1, last + next, last + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
