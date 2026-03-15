import Decimal from 'decimal.js';

// CONFIGURAÇÃO DE PRECISÃO
Decimal.set({ 
    precision: 20, 
    rounding: Decimal.ROUND_HALF_EVEN,
    toExpNeg: -15,
    toExpPos: 15
});

// CONSTANTES FÍSICAS OTIMIZADAS
const REFERENCE_DPI = new Decimal(480);
const PHYSICS_CONSTANTS = {
    ANGULAR_VELOCITY_BASE: new Decimal(1.047), // Radianos por unidade
    HEADSHOT_OPTIMAL_RATIO: new Decimal(0.65), // Proporção ideal HS
    SENSITIVITY_CURVE: new Decimal(0.725),     // Curva de resposta
    TIME_DECAY: new Decimal(0.0015),           // Decaimento temporal
    HUMAN_REACTION: new Decimal(215)           // Tempo reação humana (ms)
};

// MATRIZES DE PERFORMANCE
const PERFORMANCE_MATRICES = {
    PULL_STYLE: {
        aggressive: { very_fast: 1.32, fast: 1.22, medium: 1.13, slow: 1.06 },
        balanced: { very_fast: 1.20, fast: 1.11, medium: 1.00, slow: 0.91 },
        precise: { very_fast: 1.09, fast: 1.00, medium: 0.88, slow: 0.80 }
    },
    
    STICK_STRENGTH: { 
        strong: { base: 0.75, curve: 0.92 },
        medium: { base: 1.00, curve: 1.00 },
        weak: { base: 1.35, curve: 1.08 }
    },
    
    RANGE_PROFILE: {
        high: { high: 0.95, medium: 1.05, low: 1.15 },
        medium: { high: 0.90, medium: 1.00, low: 1.10 },
        low: { high: 0.80, medium: 0.88, low: 0.95 }
    }
};

// LIMITES DE SEGURANÇA OTIMIZADOS
const SAFETY_BOUNDS = {
    general: { min: 28, max: 112, optimal: 65 },
    redDot: { min: 24, max: 95, optimal: 58 },
    scope2x: { min: 22, max: 88, optimal: 52 },
    scope4x: { min: 20, max: 78, optimal: 45 },
    awm: { min: 18, max: 68, optimal: 40 },
    freeLook: { min: 35, max: 120, optimal: 75 }
};

export interface ConfigInputs {
    dpi: number;
    pullMode: 'aggressive' | 'balanced' | 'precise';
    pullSpeed: 'very_fast' | 'fast' | 'medium' | 'slow';
    stickMode: 'strong' | 'medium' | 'weak';
    stickTime: number;
    fireTime: number;
    closeRange: 'high' | 'medium' | 'low';
    longRange: 'high' | 'medium' | 'low';
    headshotRatio: number;
}

export interface SensitivityResults {
    general: number;
    redDot: number;
    scope2x: number;
    scope4x: number;
    awm: number;
    freeLook: number;
}

function calculateDPIFactor(dpi: Decimal): Decimal {
    try {
        const ratio = dpi.div(REFERENCE_DPI);
        const exponent = ratio.ln().div(new Decimal(1.5).ln());
        const factor = new Decimal(0.9).pow(exponent);
        return Decimal.max(0.7, Decimal.min(1.3, factor));
    } catch (error) {
        console.warn('Erro cálculo DPI, usando padrão 1.0:', error);
        return new Decimal(1.0);
    }
}

function calculateHeadshotFactor(hsRatio: Decimal): Decimal {
    try {
        const x = hsRatio.div(100); 
        const term1 = x.times(0.7);
        const term2 = x.pow(2).times(0.25);
        const term3 = x.pow(3).times(0.1);
        const term4 = x.pow(4).times(0.05);
        
        let result = new Decimal(1.5)
            .minus(term1)
            .minus(term2)
            .plus(term3)
            .minus(term4);
        
        const min = new Decimal(0.68);
        const max = new Decimal(1.32);
        
        if (result.lt(min)) {
            const diff = min.minus(result);
            result = min.minus(diff.times(0.3));
        } else if (result.gt(max)) {
            const diff = result.minus(max);
            result = max.plus(diff.times(0.3));
        }
        
        return result;
    } catch (error) {
        console.warn('Erro cálculo headshot, usando 1.0:', error);
        return new Decimal(1.0);
    }
}

function calculateTimingFactor(stickTime: Decimal, fireTime: Decimal): Decimal {
    try {
        const optimalTotal = new Decimal(500); 
        const currentTotal = stickTime.plus(fireTime);
        const timeDiff = currentTotal.minus(optimalTotal);
        const normalizedDiff = timeDiff.div(optimalTotal);
        const exponent = normalizedDiff.abs().times(0.28);
        const factor = new Decimal(1.15).times(Decimal.exp(exponent.negated()));
        return Decimal.max(0.85, Decimal.min(1.25, factor));
    } catch (error) {
        console.warn('Erro cálculo timing, usando 1.0:', error);
        return new Decimal(1.0);
    }
}

function calculateBaseSensitivity(config: ConfigInputs): Decimal {
    try {
        const dpiFactor = calculateDPIFactor(new Decimal(config.dpi));
        const pullMatrix = PERFORMANCE_MATRICES.PULL_STYLE;
        const pullFactor = new Decimal(pullMatrix[config.pullMode][config.pullSpeed]);
        
        const stickConfig = PERFORMANCE_MATRICES.STICK_STRENGTH[config.stickMode];
        const stickBase = new Decimal(stickConfig.base);
        const timeDeviation = new Decimal(config.stickTime - 300).div(1000);
        const stickFactor = stickBase.times(new Decimal(1).plus(timeDeviation.times(stickConfig.curve)));
        
        const rangeFactor = new Decimal(PERFORMANCE_MATRICES.RANGE_PROFILE[config.closeRange][config.longRange]);
        const timingFactor = calculateTimingFactor(new Decimal(config.stickTime), new Decimal(config.fireTime));
        const headshotFactor = calculateHeadshotFactor(new Decimal(config.headshotRatio));
        
        const base = new Decimal(100)  
            .times(PHYSICS_CONSTANTS.ANGULAR_VELOCITY_BASE)
            .times(dpiFactor)
            .times(pullFactor)
            .times(stickFactor)
            .times(rangeFactor)
            .times(timingFactor)
            .times(headshotFactor)
            .div(PHYSICS_CONSTANTS.SENSITIVITY_CURVE);
        
        return Decimal.max(25, Decimal.min(150, base));
    } catch (error) {
        console.error('Erro cálculo base:', error);
        return new Decimal(65); 
    }
}

function calculateScopeRelations(config: ConfigInputs): Record<string, Decimal> {
    const baseRelations = {
        general: 1.00,    
        redDot: 0.86,     
        scope2x: 0.72,    
        scope4x: 0.58,    
        awm: 0.44,        
        freeLook: 1.18    
    };
    
    const adjustments = {
        redDot: config.headshotRatio > 70 ? -0.04 : 0,
        scope2x: config.stickTime > 400 ? -0.03 : 0,
        scope4x: config.longRange === 'high' ? -0.06 : 0,
        awm: config.pullMode === 'precise' ? 0.05 : 0,
        freeLook: config.pullSpeed === 'very_fast' ? 0.08 : 0
    };
    
    const relations: Record<string, Decimal> = {};
    for (const [scope, base] of Object.entries(baseRelations)) {
        relations[scope] = new Decimal(base + ((adjustments as any)[scope] || 0));
    }
    
    return relations;
}

function applySafeRounding(value: Decimal, scope: keyof typeof SAFETY_BOUNDS): number {
    const bounds = SAFETY_BOUNDS[scope];
    if (!bounds) return value.toNumber();
    
    const numericValue = value.toNumber();
    const clamped = Math.max(bounds.min, Math.min(bounds.max, numericValue));
    
    let roundTo = 1;
    if (clamped > 40 && clamped <= 80) roundTo = 2;
    if (clamped > 80) roundTo = 3;
    
    const rounded = Math.round(clamped / roundTo) * roundTo;
    return Math.max(bounds.min, Math.min(bounds.max, rounded));
}

export function calculateSensitivity(config: ConfigInputs): SensitivityResults {
    const baseSensitivity = calculateBaseSensitivity(config);
    const scopeRelations = calculateScopeRelations(config);
    
    const results: Partial<SensitivityResults> = {};
    for (const [scope, relation] of Object.entries(scopeRelations)) {
        const value = baseSensitivity.times(relation);
        results[scope as keyof SensitivityResults] = applySafeRounding(value, scope as keyof typeof SAFETY_BOUNDS);
    }
    
    return results as SensitivityResults;
}
