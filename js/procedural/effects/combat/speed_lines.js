/**
 * SpeedLinesEffect
 * Continuous drawing logic.
 */
const SpeedLinesEffect = {
    draw(p, params) {
        p.stroke(255, 200);
        p.strokeWeight(2);
        for (let i = 0; i < params.particleCount; i++) {
            let angle = p.random(p.TWO_PI);
            let len = p.random(50, 200);
            let x1 = p.width / 2 + p.cos(angle) * 50;
            let y1 = p.height / 2 + p.sin(angle) * 50;
            let x2 = x1 + p.cos(angle) * (len * params.speed);
            let y2 = y1 + p.sin(angle) * (len * params.speed);
            p.line(x1, y1, x2, y2);
        }
    }
};
