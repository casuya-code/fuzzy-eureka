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
        // Use lastPos if available, otherwise center
        const origin = this.lastPos || { x: p.width / 2, y: p.height / 2 };
        p.noFill();
        p.strokeWeight(3);
        for (let i = this.waves.length - 1; i >= 0; i--) {
            let w = this.waves[i];
            w.r += 10 * params.speed;
            w.life -= 5;
            p.stroke(255, 255, 255, w.life);
            p.ellipse(w.x || origin.x, w.y || origin.y, w.r * 2);
            if (w.life <= 0) this.waves.splice(i, 1);
        }
    }
};
