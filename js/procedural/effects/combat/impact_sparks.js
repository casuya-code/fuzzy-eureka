/**
 * ImpactSparksEffect
 * Persistent drawing with friction and gravity.
 */
const ImpactSparksEffect = {
    sparks: [],
    onTrigger(p, x, y, params) {
        for (let i = 0; i < 20; i++) {
            this.sparks.push({
                x, y,
                vx: p.random(-5, 5),
                vy: p.random(-5, 0),
                life: 255
            });
        }
    },
    draw(p, params) {
        p.strokeWeight(2);
        for (let i = this.sparks.length - 1; i >= 0; i--) {
            let s = this.sparks[i];
            s.vx *= 0.95;
            s.vy += 0.2 * params.gravity;
            s.x += s.vx * params.speed;
            s.y += s.vy * params.speed;
            s.life -= 5;
            
            p.stroke(255, 200, 50, s.life);
            p.point(s.x, s.y);
            if (s.life <= 0) this.sparks.splice(i, 1);
        }
    }
};
