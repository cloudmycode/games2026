'use strict';

// Startup renderer shared by the WeChat bootstrap and the browser template.
const vertex = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const fragment = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform float u_heat;
uniform float u_seconds;
uniform float u_progress;

float wire(vec2 p, vec2 a, vec2 b) {
    vec2 edge = b - a;
    vec2 offset = p - a;
    return length(offset - edge * clamp(dot(offset, edge) / dot(edge, edge), 0.0, 1.0));
}

void main() {
    float scale = min(u_size.x / 390.0, u_size.y / 844.0);
    vec2 position = (v_uv - 0.5) * u_size / max(scale, 0.01);
    vec2 p = position - vec2(0.0, 57.0);
    float room = 1.0 - smoothstep(40.0, 435.0, length(vec2(p.x * 1.18, p.y * 0.8)));
    float reach = length(u_size / (scale * 128.0)) * (128.0 * 0.58);
    vec2 fromLight = p / max(1.0, reach);
    float distanceSquared = dot(fromLight, fromLight);
    float warmHalo = 0.62 * exp(-18.0 * distanceSquared) + 0.38 * exp(-2.2 * distanceSquared);
    vec3 result = mix(vec3(0.102, 0.078, 0.063), vec3(0.206, 0.152, 0.118), room);
    result += vec3(0.26, 0.108, 0.035) * warmHalo * u_heat;
    if (abs(p.x) > 119.0 || p.y < -120.0 || p.y > 82.0) {
        gl_FragColor = vec4(result, 1.0);
        return;
    }
    float filament = wire(p, vec2(-55.0, 0.0), vec2(-38.0, 0.0));
    filament = min(filament, wire(p, vec2(-38.0, 0.0), vec2(-29.0, 12.0)));
    filament = min(filament, wire(p, vec2(-29.0, 12.0), vec2(-17.0, -12.0)));
    filament = min(filament, wire(p, vec2(-17.0, -12.0), vec2(-6.0, 12.0)));
    filament = min(filament, wire(p, vec2(-6.0, 12.0), vec2(6.0, -12.0)));
    filament = min(filament, wire(p, vec2(6.0, -12.0), vec2(17.0, 12.0)));
    filament = min(filament, wire(p, vec2(17.0, 12.0), vec2(29.0, -12.0)));
    filament = min(filament, wire(p, vec2(29.0, -12.0), vec2(38.0, 0.0)));
    filament = min(filament, wire(p, vec2(38.0, 0.0), vec2(55.0, 0.0)));

    vec2 leads = vec2(abs(p.x), p.y);
    float support = min(wire(leads, vec2(55.0, 0.0), vec2(28.0, -44.0)),
                        wire(leads, vec2(28.0, -44.0), vec2(20.0, -66.0)));
    result += vec3(0.42, 0.17, 0.042) * exp(-filament * 0.14) * u_heat;
    float wireInk = 1.0 - smoothstep(1.25, 2.2, filament);
    float leadInk = 1.0 - smoothstep(0.7, 1.4, support);
    result = mix(result, mix(vec3(0.40, 0.27, 0.19), vec3(1.0, 0.91, 0.67), u_heat), wireInk);
    result = mix(result, vec3(0.46, 0.30, 0.195), leadInk * (0.58 + u_heat * 0.30));

    for (int i = 0; i < 3; i++) {
        float n = float(i);
        vec2 point = vec2((n - 1.0) * 13.0, -112.0);
        float dotInk = 1.0 - smoothstep(1.75, 2.85, length(p - point));
        float pulse = 0.5 + 0.5 * cos(u_seconds * 5.2 - n * 1.06);
        float glow = 0.22 + 0.27 * pulse + 0.36 * u_progress;
        result = mix(result, vec3(0.86, 0.59, 0.34), dotInk * glow);
    }
    gl_FragColor = vec4(result, 1.0);
}`;

const RAMP_MS = 860;
let screen = null;

function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    const error = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(error || 'Could not compile the startup shader');
}

function programFor(gl, webgl2) {
    const vs = compile(gl, gl.VERTEX_SHADER, webgl2
        ? '#version 300 es\n' + vertex.replace('attribute', 'in').replace('varying', 'out') : vertex);
    const fs = compile(gl, gl.FRAGMENT_SHADER, webgl2
        ? '#version 300 es\n' + fragment.replace('varying vec2 v_uv;', 'in vec2 v_uv;\nout vec4 outputColor;').replace(/gl_FragColor/g, 'outputColor')
        : fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    const error = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(error || 'Could not link the startup shader');
}

function draw(state) {
    const { gl, canvas, program, vertices, position, uniforms } = state;
    const elapsed = Date.now() - state.started;
    const t = Math.min(1, elapsed / RAMP_MS);
    const ramp = t * t * (3 - 2 * t);
    state.heat = Math.min(1, 0.08 + 0.75 * ramp + 0.17 * state.progress);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform1f(uniforms.heat, state.heat);
    gl.uniform1f(uniforms.seconds, (elapsed % 30000) / 1000);
    gl.uniform1f(uniforms.progress, state.progress);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function start(alpha, antialias, useWebgl2, surface) {
    const canvas = surface || window.canvas;
    if (!canvas) return Promise.resolve();
    const options = {
        alpha: alpha === 'true', antialias: antialias !== 'false',
        // Cocos reuses WeChat's context, including its depth and stencil buffers.
        depth: !surface, stencil: !surface, premultipliedAlpha: false,
    };
    const webgl2 = useWebgl2 === 'true' ? canvas.getContext('webgl2', options) : null;
    if (!surface) window.WebGL2RenderingContext = Boolean(webgl2);
    const gl = webgl2 || canvas.getContext('webgl', options);
    if (!gl) return Promise.resolve();

    try {
        const program = programFor(gl, Boolean(webgl2));
        const vertices = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const state = {
            gl, canvas, program, vertices, position: gl.getAttribLocation(program, 'a_position'),
            uniforms: {
                size: gl.getUniformLocation(program, 'u_size'), heat: gl.getUniformLocation(program, 'u_heat'),
                seconds: gl.getUniformLocation(program, 'u_seconds'), progress: gl.getUniformLocation(program, 'u_progress'),
            },
            started: Date.now(), progress: 0, heat: 0, frame: 0, surface,
        };
        screen = state;
        const tick = () => {
            if (screen !== state) return;
            draw(state);
            state.frame = requestAnimationFrame(tick);
        };
        tick();
    } catch (error) {
        console.warn('Filament startup renderer:', error);
    }
    return Promise.resolve();
}

function setProgress(progress) {
    if (screen) screen.progress = Math.min(1, Math.max(0, progress));
    return Promise.resolve();
}

async function end() {
    const state = screen;
    if (!state) return;
    const wait = Math.max(0, RAMP_MS - (Date.now() - state.started));
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    if (screen !== state) return;
    const elapsed = Date.now();
    const from = state.progress;
    await new Promise(resolve => {
        const timer = setInterval(() => {
            const t = Math.min(1, (Date.now() - elapsed) / 145);
            state.progress = from + (1 - from) * t;
            if (t === 1) {
                clearInterval(timer);
                resolve();
            }
        }, 16);
    });
    if (screen !== state) return;
    draw(state);
    if (!state.surface) globalThis.brickworkStartupHeat = state.heat;
    screen = null;
    cancelAnimationFrame(state.frame);
    const { gl, position, vertices, program } = state;
    gl.disableVertexAttribArray(position);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.useProgram(null);
    gl.deleteBuffer(vertices);
    gl.deleteProgram(program);
}

module.exports = { start, setProgress, end };
