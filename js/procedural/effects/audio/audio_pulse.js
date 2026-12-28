/**
 * AudioPulseEffect
 * Pulsing rings based on amplitude. 
 * Requires an audio file to be linked.
 */
const AudioPulseEffect = {
    analyzer: null,
    setup(p) {
        // Simple mock amplitude for now
        this.analyzer = 0.5; 
    },
    draw(p, params) {
        let size = 100 + (this.analyzer * 200);
        p.noFill();
        p.stroke(255, 0, 255, 100);
        p.strokeWeight(2);
        p.ellipse(p.width / 2, p.height / 2, size);
        // Simulate oscillation
        this.analyzer = 0.5 + Math.sin(p.frameCount * 0.1) * 0.5;
    }
};
