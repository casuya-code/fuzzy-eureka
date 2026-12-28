/**
 * ImpactComboEffect
 * A master effect demonstrating how to trigger multiple sub-effects at once.
 */
const ImpactComboEffect = {
    setup(p, params) {
        if (typeof ShockwaveEffect.setup === 'function') ShockwaveEffect.setup(p, params);
        if (typeof ImpactSparksEffect.setup === 'function') ImpactSparksEffect.setup(p, params);
    },
    onTrigger(p, x, y, params) {
        if (typeof ShockwaveEffect.onTrigger === 'function') ShockwaveEffect.onTrigger(p, x, y, params);
        if (typeof ImpactSparksEffect.onTrigger === 'function') ImpactSparksEffect.onTrigger(p, x, y, params);
    },
    draw(p, params) {
        if (typeof ShockwaveEffect.draw === 'function') ShockwaveEffect.draw(p, params);
        if (typeof ImpactSparksEffect.draw === 'function') ImpactSparksEffect.draw(p, params);
    }
};
