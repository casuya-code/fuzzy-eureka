/**
 * FireEffect
 * A simple procedural particle system for use with ProceduralEngine.
 */
const FireEffect = {
    particles: [],
    
    setup(p) {
        this.particles = [];
    },

    draw(p) {
        p.clear();
        p.background(0, 0); // Transparent
        
        // Add new particle
        this.particles.push({
            x: p.width / 2 + p.random(-20, 20),
            y: p.height - 20,
            vx: p.random(-1, 1),
            vy: p.random(-5, -2),
            life: 255
        });

        for (let i = this.particles.length - 1; i >= 0; i--) {
            let pt = this.particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.life -= 5;
            
            p.noStroke();
            p.fill(255, 150, 0, pt.life);
            p.ellipse(pt.x, pt.y, 8);
            
            if (pt.life <= 0) this.particles.splice(i, 1);
        }
    }
};
