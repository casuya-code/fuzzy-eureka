/**
 * PortalVortexEffect
 * Continuous rotation.
 */
const PortalVortexEffect = {
    angle: 0,
    draw(p, params) {
        p.push();
        p.translate(p.width / 2, p.height / 2);
        p.rotate(this.angle);
        p.stroke(100, 200, 255, 150);
        p.noFill();
        for (let i = 0; i < 10; i++) {
            p.ellipse(0, 0, i * 20, i * 5);
            p.rotate(p.PI / 8);
        }
        p.pop();
        this.angle += 0.05 * params.speed;
    }
};
