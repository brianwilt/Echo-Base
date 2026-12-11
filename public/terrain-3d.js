const vertexShader = `#version 300 es
in vec3 position;
in vec2 artwork;
uniform vec2 turn;
uniform vec2 tilt;
uniform vec2 scale;
out vec3 ground;
out vec2 art;
void main() {
  float across = dot(position.xy, vec2(turn.x, -turn.y));
  float forward = dot(position.xy, vec2(turn.y, turn.x));
  float up = forward * tilt.y + (position.z - .04) * tilt.x;
  float depth = forward * tilt.x - position.z * tilt.y;
  art = artwork;
  ground = position;
  gl_Position = vec4(across * scale.x, up * scale.y, depth * .85, 1.0 + depth * .26);
}`;

const fragmentShader = `#version 300 es
precision highp float;
uniform sampler2D painting;
uniform float opacity;
uniform float elevationScale;
uniform float baseElevation;
in vec3 ground;
in vec2 art;
out vec4 color;
void main() {
  vec3 normal = normalize(cross(dFdx(ground), dFdy(ground)));
  normal *= normal.z < 0.0 ? -1.0 : 1.0;
  float light = .52 + .48 * max(0.0, dot(normal, normalize(vec3(-.65, .45, .85))));
  float height = ground.z * elevationScale + baseElevation;
  vec3 spruce = vec3(.37, .55, .55);
  vec3 snow = vec3(.90, .95, .97);
  vec3 terrain = mix(spruce, snow, smoothstep(2760., 3550., height)) * light;
  vec4 pigment = texture(painting, clamp(art, 0.0, 1.0));
  float edge = min(min(art.x, 1.0 - art.x), min(art.y, 1.0 - art.y));
  float overlay = smoothstep(0.0, .08, edge) * smoothstep(.065, .16, art.y) * pigment.a * opacity;
  terrain = mix(terrain, pigment.rgb * (.72 + .28 * light), overlay);
  float interval = abs(fract(height / 50.0 + .5) - .5);
  float lines = 1.0 - smoothstep(.014, .033 + min(.11, fwidth(height) / 95.), interval);
  float major = 1.0 - smoothstep(.006, .016 + min(.05, fwidth(height) / 290.), abs(fract(height / 200.0 + .5) - .5));
  terrain = mix(terrain, vec3(.14, .28, .35), lines * (.24 - overlay * .08) + major * .18);
  color = vec4(terrain, 1.0);
}`;

function buildProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

function mesh(gl, program, {columns, rows, width, length, samples}) {
  const raw = Uint8Array.from(atob(samples), byte => byte.charCodeAt(0));
  const values = new DataView(raw.buffer);
  const vertices = new Float32Array(columns * rows * 5);
  const triangles = new Uint16Array((columns - 1) * (rows - 1) * 6);
  let triangle = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const i = row * columns + col;
      const height = values.getInt16(i * 6, true);
      const u = values.getInt16(i * 6 + 2, true);
      const v = values.getInt16(i * 6 + 4, true);
      vertices.set([col / (columns - 1) - .5, (row / (rows - 1) - .5) * length / width,
        height / width, (u - 158) / 991, v / 864], i * 5);
      if (row < rows - 1 && col < columns - 1) {
        triangles.set([i, i + 1, i + columns, i + columns, i + 1, i + columns + 1], triangle);
        triangle += 6;
      }
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (const [name, count, offset] of [['position', 3, 0], ['artwork', 2, 12]]) {
    const attribute = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, count, gl.FLOAT, false, 20, offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
  return triangles.length;
}

export async function createTerrain(canvas, tiltInput, paintInput, version) {
  const gl = canvas.getContext('webgl2', {alpha: false, powerPreference: 'low-power'});
  if (!gl) throw new Error('3D terrain requires WebGL');
  const painting = new Image();
  painting.src = './assets/terrain-overlay.webp';
  const [data] = await Promise.all([
    fetch('./assets/terrain-mesh.json' + version).then(response => {
      if (!response.ok) throw new Error('Elevation data unavailable');
      return response.json();
    }),
    painting.decode(),
  ]);
  const program = buildProgram(gl);
  const count = mesh(gl, program, data);
  const uniform = Object.fromEntries(['turn', 'tilt', 'scale', 'opacity', 'baseElevation', 'elevationScale']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  gl.uniform1f(uniform.baseElevation, data.baseElevation);
  gl.uniform1f(uniform.elevationScale, data.width);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, painting);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.104, .17, .23, 1);

  let yaw = 1.48;
  let zoom = 1;
  let frame = 0;
  const points = new Map();

  function draw() {
    frame = 0;
    if (!canvas.clientWidth || !canvas.clientHeight || gl.isContextLost()) return;
    const density = Math.min(devicePixelRatio, 1.7);
    const width = Math.round(canvas.clientWidth * density);
    const height = Math.round(canvas.clientHeight * density);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    const tilt = Number(tiltInput.value) * Math.PI / 180;
    const aspect = width / height;
    gl.uniform2f(uniform.turn, Math.cos(yaw), Math.sin(yaw));
    gl.uniform2f(uniform.tilt, Math.cos(tilt), Math.sin(tilt));
    gl.uniform2f(uniform.scale, 2.28 * zoom / Math.max(1, aspect), 2.28 * zoom * Math.min(1, aspect));
    gl.uniform1f(uniform.opacity, Number(paintInput.value) / 100);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
  }

  function render() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function adjustZoom(factor) {
    zoom = Math.min(2.6, Math.max(.72, zoom * factor));
    render();
  }

  canvas.addEventListener('pointerdown', event => {
    points.set(event.pointerId, {x: event.clientX, y: event.clientY});
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    const before = points.get(event.pointerId);
    if (!before) return;
    const after = {x: event.clientX, y: event.clientY};
    points.set(event.pointerId, after);
    if (points.size === 2) {
      const other = [...points.values()].find(point => point !== after);
      const priorDistance = Math.hypot(before.x - other.x, before.y - other.y);
      const distance = Math.hypot(after.x - other.x, after.y - other.y);
      if (priorDistance > 0) adjustZoom(distance / priorDistance);
    } else if (points.size === 1) {
      yaw -= (after.x - before.x) * .008;
      tiltInput.value = Math.min(Number(tiltInput.max), Math.max(Number(tiltInput.min),
        Number(tiltInput.value) + (after.y - before.y) * .2));
      render();
    }
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => points.delete(e.pointerId));
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    adjustZoom(Math.exp(-event.deltaY * .001));
  }, {passive: false});
  tiltInput.addEventListener('input', render);
  paintInput.addEventListener('input', render);
  new ResizeObserver(render).observe(canvas);
  return {render};
}
