import { type SDF, type SDFBounds, type Vec3 } from './geometry.js';
export declare function boundsOf(geometry: SDF): SDFBounds | undefined;
export declare function axialRadius(geometry: SDF, normal: Vec3): number | undefined;
