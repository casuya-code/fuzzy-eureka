/**
 * LightningEffect (Persistent)
 * Stores bolt data to allow for continuous rendering.
 */
const LightningEffect = {
    bolts: [],
    onTrigger(p, x, y, params) {
        this.bolts.push({x, y, life: 10});
    },
    draw(p, params) {
        p.stroke(200, 200, 255);
        p.strokeWeight(2);
        for (let b of this.bolts) {
            p.line(b.x, b.y, b.x + p.random(-20, 20), b.y + 50);
            b.life--;
        }
        this.bolts = this.bolts.filter(b => b.life > 0);
    }
};
