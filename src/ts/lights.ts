/** A sun or another distant light that the scene's environment() draws. */
export interface SunLight {
    type: 'sun';
    /** Direction from the scene toward the center of the sun, of any length. */
    direction: [number, number, number];
    /** Degrees from the sun's center to where its brightness falls to half, above 0 and up to 90. */
    angle: number;
}

export type Light = SunLight;

const float = (value: number) => value.toExponential(9);

function fail(index: number, message: string): never {
    throw Error(`lights[${index}]${message}`);
}

function unitVector(index: number, name: string, value: unknown): number[] {
    if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) {
        fail(index, `.${name} must be three finite numbers`);
    }
    const length = Math.hypot(...value);
    if (!(length > 0 && Number.isFinite(length))) fail(index, `.${name} must not be zero`);
    return value.map(component => component / length);
}

/** Check the scene's lights and turn them into GLSL constants. No lights gives no code. */
export function lightConstants(lights: Light[] = []) {
    const suns = lights.map((light, index) => {
        if (light?.type !== 'sun') fail(index, `.type must be 'sun', received ${JSON.stringify(light?.type)}`);
        const direction = unitVector(index, 'direction', light.direction);
        const {angle} = light;
        if (!(Number.isFinite(angle) && angle > 0 && angle <= 90)) {
            fail(index, `.angle must be more than 0 and at most 90 degrees, received ${angle}`);
        }
        // exp(-concentration * (1 - cos)) falls to half at this angle. 1 - cos(a) = 2 sin²(a / 2).
        const concentration = Math.LN2 / (2 * Math.sin(angle * Math.PI / 360) ** 2);
        return `vec4(${[...direction, concentration].map(float).join(', ')})`;
    });
    if (!suns.length) return '';
    return `#define SUN_COUNT ${suns.length}\nconst vec4 SUNS[SUN_COUNT] = vec4[SUN_COUNT](${suns.join(', ')});`;
}
