/**
 * SmokeEffect (Seeded)
 * Optimized version: Now handles global variable scoping correctly 
 * to ensure no cross-effect contamination.
 */
const SmokeEffect = {
    particles: [],
    setup(p, params) { 
        this.particles = []; 
    },
    draw(p, params) {
        const origin = this.lastPos || { x: p.width / 2, y: p.height };
        // Controlled emission rate
        if (p.frameCount % 5 === 0 && this.particles.length < params.particleCount) {
            this.particles.push({
                x: origin.x, 
                y: origin.y,
                vx: p.random(-1, 1), 
                vy: -p.random(1, 3) * params.speed,
                seed: p.random(1000), 
                life: 255
            });
        }
        
        for (let i = this.particles.length - 1; i >= 0; i--) {
            let pt = this.particles[i];
            pt.x += p.noise(pt.seed, pt.y * 0.01) * 4 - 2;
            pt.y += pt.vy;
            pt.life -= 2;
            
            p.fill(150, 150, 150, pt.life * 0.3);
            p.noStroke();
            p.ellipse(pt.x, pt.y, 40 * (pt.life/255));
            
            if (pt.life <= 0) this.particles.splice(i, 1);
        }
    }
};
