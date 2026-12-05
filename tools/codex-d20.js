const phi = (1 + Math.sqrt(5)) / 2;
const vertices = [-1, 1].flatMap(a => [-phi, phi].flatMap(b => [
    [0, a, b], [a, b, 0], [b, 0, a]
]));

const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const difference = (a, b) => a.map((value, i) => value - b[i]);
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
const unit = vector => vector.map(value => value / Math.hypot(...vector));
const center = points => [0, 1, 2].map(i => points.reduce((sum, point) => sum + point[i], 0) / points.length);
const adjacent = (a, b) => Math.abs(Math.hypot(...difference(a, b)) - 2) < 1e-6;
const faces = [];
for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
        if (!adjacent(vertices[i], vertices[j])) continue;
        for (let k = j + 1; k < vertices.length; k++) {
            if (!adjacent(vertices[i], vertices[k]) || !adjacent(vertices[j], vertices[k])) continue;
            const corners = [vertices[i], vertices[j], vertices[k]];
            faces.push({ corners, normal: unit(center(corners)) });
        }
    }
}

const labels = [20, 8, 14, 6, 12, 3, 11, 19, 17, 16];
for (const label of labels) {
    const face = faces.find(candidate => !candidate.label);
    face.label = label;
    faces.find(candidate => dot(candidate.normal, face.normal) < -.999).label = 21 - label;
}

const forward = faces[0].normal;
const up = unit(difference(faces[0].corners[0], center(faces[0].corners)));
const right = cross(up, forward);
const yaw = .28;
const pitch = -.18;
const turn = -.13;
function orient(point) {
    const x = dot(point, right), y = dot(point, up), z = dot(point, forward);
    const yawX = x * Math.cos(yaw) + z * Math.sin(yaw);
    const yawZ = z * Math.cos(yaw) - x * Math.sin(yaw);
    const pitchY = y * Math.cos(pitch) - yawZ * Math.sin(pitch);
    const pitchZ = y * Math.sin(pitch) + yawZ * Math.cos(pitch);
    return [yawX * Math.cos(turn) - pitchY * Math.sin(turn), yawX * Math.sin(turn) + pitchY * Math.cos(turn), pitchZ];
}

module.exports = function dieFaces(x, y, scale, filled = true) {
    const lighting = unit([-.45, .6, 1]);
    const number = value => Number(value.toFixed(2));
    return faces.map(face => ({
        ...face, corners: face.corners.map(orient), normal: orient(face.normal)
    })).filter(face => face.normal[2] > .02).sort((a, b) => a.normal[2] - b.normal[2]).map(face => {
        const points = face.corners.map(([px, py]) => [number(x + px * scale), number(y - py * scale)]);
        const [cx, cy] = center(face.corners);
        if (!filled) return `<polygon points="${points.map(point => point.join(',')).join(' ')}"/>`;
        const lit = Math.max(0, dot(face.normal, lighting));
        const rounded = value => Math.round(value);
        const color = `rgb(${rounded(33 + lit * 114)} ${rounded(31 + lit * 77)} ${rounded(30 + lit * 36)})`;
        const depth = face.normal[2];
        const label = depth > .2 ? `<text x="${number(x + cx * scale)}" y="${number(y - cy * scale)}" dominant-baseline="central" text-anchor="middle" font-size="${number(scale * (.14 + depth * .48))}">${face.label}</text>` : '';
        const polygon = points.map(point => point.join(',')).join(' ');
        return `<polygon points="${polygon}" fill="${color}"/><polygon points="${polygon}" fill="url(#nexus-bevel)" stroke="none"/><polygon points="${polygon}" fill="url(#nexus-hatch)" stroke="none"/>${label}`;
    }).join('\n');
};
