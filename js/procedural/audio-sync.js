/**
 * AudioSyncEngine
 * Bridges the Web Audio API to the Procedural Suite.
 */
class AudioSyncEngine {
    constructor() {
        this.context = new (window.AudioContext || window.webkitAudioContext)();
        this.analyser = this.context.createAnalyser();
        this.analyser.fftSize = 256;
    }

    async connectSource(mediaElement) {
        const source = this.context.createMediaElementSource(mediaElement);
        source.connect(this.analyser);
        this.analyser.connect(this.context.destination);
    }

    getAmplitude() {
        const data = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        return sum / data.length / 255;
    }
}
