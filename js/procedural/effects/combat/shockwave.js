/**
 * ShockwaveEffect
 * Persistent drawing for ongoing animation.
 */
const ShockwaveEffect = {
    waves: [],
    onTrigger(p, x, y, params) {
        this.waves.push({ x, y, r: 0, life: 255 });
    },
    draw(p, params) {
        p.noFill();
        p.strokeWeight(3);
        for (let i = this.waves.length - 1; i >= 0; i--) {
            let w = this.waves[i];
            w.r += 10 * params.speed;
            w.life -= 5;
            p.stroke(255, 255, 255, w.life);
            p.ellipse(w.x, w.y, w.r * 2);
            if (w.life <= 0) this.waves.splice(i, 1);
        }
    }
};
