type OldNames = Record<string, string>;
export declare const OLD_RENDERER: OldNames;
export declare const OLD_SCENE: OldNames;
export declare const OLD_MARCHING: OldNames;
export declare const OLD_PRINT: OldNames;
export declare const OLD_LIGHT: OldNames;
export declare const OLD_RECT: OldNames;
export declare const OLD_SPOT: OldNames;
/** Stop at a setting that has another name now. Otherwise it would do nothing, without a word. */
export declare function rejectOldNames(settings: object | undefined, names: OldNames, prefix?: string): void;
/** What to use now for each old name that a compile log complains about. */
export declare function explainOldGLSL(source: string, log: string): string[];
export {};
