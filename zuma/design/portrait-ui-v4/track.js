const BOARD_WIDTH = 480;
const BOARD_HEIGHT = 800;
const BALL_RADIUS = 17;

// Level 1 control points in the original landscape coordinate space.
const levelOne = [[113,-180],[109,376],[133,418],[610,418],[644,407],[648,89],[629,65],
    [197,60],[162,74],[157,300],[177,328],[551,332],[581,317],[577,135],[546,109],
    [260,110],[228,139],[228,267]];

function rollBy([x, y, z, w], dx, dy) {
    const distance = Math.hypot(dx, dy);
    if (!distance) return [x, y, z, w];
    const angle = distance / (2 * BALL_RADIUS);
    const acrossX = -dy * Math.sin(angle) / distance;
    const acrossY = dx * Math.sin(angle) / distance;
    const along = Math.cos(angle);
    return [
        along * x + acrossX * w + acrossY * z,
        along * y + acrossY * w - acrossX * z,
        along * z + acrossX * y - acrossY * x,
        along * w - acrossX * x - acrossY * y,
    ];
}

function buildTrack() {
    const points = levelOne.map(([x, y]) => [BOARD_WIDTH - y, x]);
    const middle = ([ax, ay], [bx, by]) => [(ax + bx) / 2, (ay + by) / 2];
    const samples = [{ x: points[0][0], y: points[0][1], distance: 0, roll: [0, 0, 0, 1] }];
    for (let index = 1; index < points.length - 1; index++) {
        const control = points[index];
        const start = index === 1 ? points[0] : middle(points[index - 1], control);
        const end = index === points.length - 2 ? points.at(-1) : middle(control, points[index + 1]);
        for (let step = 1; step <= 56; step++) {
            const t = step / 56;
            const a = (1 - t) ** 2;
            const b = 2 * (1 - t) * t;
            const c = t ** 2;
            const x = a * start[0] + b * control[0] + c * end[0];
            const y = a * start[1] + b * control[1] + c * end[1];
            const previous = samples.at(-1);
            const dx = x - previous.x;
            const dy = y - previous.y;
            samples.push({
                x, y, distance: previous.distance + Math.hypot(dx, dy),
                roll: rollBy(previous.roll, dx, dy),
            });
        }
    }
    const length = samples.at(-1).distance;
    function sample(distance) {
        let first = 0;
        let last = samples.length - 1;
        while (last - first > 1) {
            const center = Math.floor((first + last) / 2);
            if (samples[center].distance <= distance) first = center;
            else last = center;
        }
        const previous = samples[first];
        const next = samples[last];
        const step = next.distance - previous.distance;
        const dx = (next.x - previous.x) / step;
        const dy = (next.y - previous.y) / step;
        const remainder = Math.max(0, Math.min(step, distance - previous.distance));
        return {
            x: previous.x + dx * remainder, y: previous.y + dy * remainder,
            nx: -dy, ny: dx, roll: rollBy(previous.roll, dx * remainder, dy * remainder),
        };
    }
    return { length, sample };
}

function paintTrench(canvas, route, soil) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width / BOARD_WIDTH, 0, 0, canvas.height / BOARD_HEIGHT, 0, 0);
    ctx.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    const edge = [];
    // The entrance starts beyond the right edge, so it remains cropped by the scene.
    for (let distance = 148; distance < route.length; distance += 2.6) {
        edge.push({ ...route.sample(distance), distance });
    }
    edge.push({ ...route.sample(route.length), distance: route.length });

    function contour(radius, roughness, shift = 0) {
        const path = new Path2D();
        for (const side of [1, -1]) {
            for (let index = 0; index < edge.length; index++) {
                const point = edge[side === 1 ? index : edge.length - 1 - index];
                const d = point.distance + side * 17.2;
                const cut = Math.sin(d * .056) * 1.4 + Math.sin(d * .201) * .73 + Math.sin(d * .489) * .38;
                const offset = side * (radius + cut * roughness) + shift;
                const x = point.x + point.nx * offset;
                const y = point.y + point.ny * offset;
                if (side === 1 && index === 0) path.moveTo(x, y);
                else path.lineTo(x, y);
            }
        }
        path.closePath();
        return path;
    }

    const spill = contour(18.9, 1.28);
    const cut = contour(14.8, .91);
    const wall = contour(12.8, .81, .85);
    const bed = contour(8.9, .60, -.65);
    ctx.save();
    ctx.shadowColor = '#26321abb';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#77634266';
    ctx.fill(spill);
    ctx.restore();

    const clay = ctx.createLinearGradient(28, 20, 450, 735);
    clay.addColorStop(0, '#a07e54');
    clay.addColorStop(.43, '#947052');
    clay.addColorStop(1, '#81674a');
    ctx.fillStyle = clay;
    ctx.fill(cut);

    ctx.fillStyle = '#765437';
    ctx.fill(wall);
    ctx.save();
    ctx.shadowColor = '#3e291ddb';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetX = -1.7;
    ctx.shadowOffsetY = -2.6;
    const depth = ctx.createLinearGradient(28, 20, 450, 735);
    depth.addColorStop(0, '#493629');
    depth.addColorStop(.45, '#5e422f');
    depth.addColorStop(1, '#51392a');
    ctx.fillStyle = depth;
    ctx.fill(bed);
    ctx.restore();

    if (soil) {
        const texture = ctx.createPattern(soil, 'repeat');
        texture.setTransform(new DOMMatrix().scale(.75));
        ctx.save();
        ctx.clip(cut);
        ctx.fillStyle = texture;
        ctx.globalAlpha = .29;
        ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
        ctx.restore();
    }

    // Irregular crumbs on the banks give a broken earth edge across the path.
    for (let index = 0; index < edge.length; index += 2) {
        const { x, y, nx, ny } = edge[index];
        for (const side of [-1, 1]) {
            const grain = Math.sin(index * 2.731 + side);
            const offset = side * (13.1 + grain * 4.2);
            const radius = .37 + Math.abs(grain) ** 3 * 1.23;
            ctx.fillStyle = grain > .2 ? '#d1a6785c' : '#482f2180';
            ctx.beginPath();
            ctx.ellipse(x + nx * offset, y + ny * offset, radius * 1.7, radius * .76, index, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}
