const CRYSTAL_COLORS = [
    [.96, .37, .23], [.98, .66, .23], [.58, .79, .28],
    [.29, .60, .96], [.74, .42, .89], [.27, .81, .80],
];

const vertexSource = `
attribute vec2 center;
attribute vec4 rotation;
attribute vec3 tint;
uniform float diameter;
varying vec4 roll;
varying vec3 color;

void main() {
    color = tint;
    roll = rotation;
    vec2 unit = center / vec2(480.0, 800.0);
    gl_Position = vec4(2.0 * unit.x - 1.0, 1.0 - 2.0 * unit.y, 0.0, 1.0);
    gl_PointSize = diameter;
}`;

// The moving normals live in the crystal's space, while the light stays in screen space.
const facetCount = 22;
const facets = Array.from({ length: facetCount }, (_, i) => {
    const y = 1 - 2 * (i + .5) / facetCount;
    const radius = Math.sqrt(1 - y * y);
    const azimuth = i * Math.PI * (3 - Math.sqrt(5));
    return `checkFacet(local, vec3(${(radius * Math.cos(azimuth)).toFixed(5)}, ${y.toFixed(5)}, ${(radius * Math.sin(azimuth)).toFixed(5)}), best, plane);`;
}).join('\n    ');

const fragmentSource = `
precision mediump float;
varying vec4 roll;
varying vec3 color;

vec3 rotatePoint(vec4 q, vec3 p) {
    return p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p);
}

void checkFacet(vec3 p, vec3 candidate, inout float best, inout vec3 plane) {
    float weight = dot(p, candidate);
    if (weight > best) {
        best = weight;
        plane = candidate;
    }
}

void main() {
    vec2 pixel = (gl_PointCoord * 2.0 - 1.0) * 1.29;
    float radius = length(pixel);
    float alpha = 1.0 - smoothstep(0.959, 1.0, radius);
    float shadowRadius = length((pixel - vec2(0.075, 0.12)) * vec2(.99, 1.07));
    float ground = (1.0 - smoothstep(.68, 1.14, shadowRadius)) * 0.45;
    if (max(alpha, ground) <= 0.0) discard;
    vec3 normal = vec3(pixel, sqrt(max(0.0, 1.0 - dot(pixel, pixel))));
    vec4 q = normalize(roll);
    vec3 local = rotatePoint(vec4(-q.xyz, q.w), normal);

    vec3 plane = local;
    float best = -1.0;
    ${facets}

    vec3 source = normalize(vec3(-0.49, -0.62, 0.72));
    vec3 faced = normalize(mix(normal, rotatePoint(q, plane), 0.60));
    float diffuse = max(0.0, dot(faced, source));
    float facetDepth = sin(dot(plane, vec3(8.4, 12.7, 6.1)));
    float grain = 0.63 * sin(39.0 * local.x + 3.0 * sin(24.0 * local.y))
                  * sin(36.0 * local.z - 13.0 * local.y)
                + 0.37 * sin(72.0 * local.z + 34.0 * local.x - 19.0 * local.y);
    float underglow = pow(max(0.0, dot(normal, vec3(0.29, 0.68, 0.62))), 2.4);
    float sheen = pow(max(0.0, dot(normal, normalize(source + vec3(0.0, 0.0, 1.0)))), 11.0);
    vec3 crystal = color * (0.53 + 0.35 * diffuse + 0.14 * facetDepth + 0.059 * grain + 0.17 * underglow);
    crystal += mix(color, vec3(0.94, 0.88, 0.77), 0.62) * sheen * 0.20;
    crystal *= 0.56 + 0.44 * smoothstep(0.19, 0.64, normal.z);
    float coverage = alpha + ground * (1.0 - alpha);
    gl_FragColor = vec4(mix(vec3(.10, .067, .035), min(crystal, 0.98), alpha / coverage), coverage);
}`;

function initializeCrystals(gl) {
    function shader(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        return shader;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const attributes = [['center', 2, 0], ['rotation', 4, 8], ['tint', 3, 24]];
    for (const [name, count, offset] of attributes) {
        const index = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, count, gl.FLOAT, false, 36, offset);
    }
    const diameter = gl.getUniformLocation(program, 'diameter');
    const maxPointSize = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
    const data = new Float32Array(40 * 9);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return (canvas, balls) => {
        let index = 0;
        for (const { x, y, roll, color } of balls) {
            data[index++] = x;
            data[index++] = y;
            for (const component of roll) data[index++] = component;
            for (const channel of CRYSTAL_COLORS[color]) data[index++] = channel;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(diameter, Math.min((2 * BALL_RADIUS * 1.29) * canvas.width / BOARD_WIDTH, maxPointSize));
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, index), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS, 0, balls.length);
    };
}

function createCrystalField(canvas, fallback) {
    let drawGpu = null;
    const matrix = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
    try {
        if (matrix) drawGpu = initializeCrystals(matrix);
    } catch (error) {
        console.warn('Crystal shader unavailable', error);
    }

    const atlas = new Image();
    atlas.src = 'artwork/crystal-marbles.png';
    const ctx = fallback.getContext('2d');
    function drawSprites(balls) {
        ctx.setTransform(fallback.width / BOARD_WIDTH, 0, 0, fallback.height / BOARD_HEIGHT, 0, 0);
        ctx.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
        for (const { x, y, color, phase } of balls) {
            ctx.save();
            ctx.translate(x, y);
            ctx.fillStyle = '#23170f61';
            ctx.beginPath();
            ctx.ellipse(1.5, 2, BALL_RADIUS + .8, BALL_RADIUS + .4, 0, 0, 2 * Math.PI);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, 0, BALL_RADIUS, 0, 2 * Math.PI);
            ctx.clip();
            if (atlas.complete && atlas.naturalWidth > 0) {
                const horizontal = [253, 767, 1277][color % 3];
                const vertical = color < 3 ? 253 : 766;
                ctx.rotate(phase);
                ctx.filter = 'brightness(.82) saturate(.94)';
                ctx.drawImage(atlas, horizontal - 207, vertical - 207, 414, 414, -BALL_RADIUS, -BALL_RADIUS, 34, 34);
            } else {
                ctx.fillStyle = `rgb(${CRYSTAL_COLORS[color].map(channel => Math.round(channel * 210)).join(' ')})`;
                ctx.fillRect(-BALL_RADIUS, -BALL_RADIUS, 34, 34);
            }
            ctx.restore();
        }
    }

    function select(renderer) {
        drawGpu = renderer;
        canvas.hidden = !renderer;
        fallback.hidden = Boolean(renderer);
    }
    select(drawGpu);
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        select(null);
    });
    canvas.addEventListener('webglcontextrestored', () => {
        try {
            select(initializeCrystals(matrix));
        } catch {
            select(null);
        }
    });

    return {
        resize(width) {
            const dpr = Math.min(devicePixelRatio, 2);
            const pixels = Math.max(1, Math.round(width * dpr));
            for (const target of [canvas, fallback]) {
                target.width = pixels;
                target.height = Math.round(pixels * BOARD_HEIGHT / BOARD_WIDTH);
            }
        },
        draw(balls) {
            if (drawGpu) drawGpu(canvas, balls);
            else drawSprites(balls);
        },
    };
}
