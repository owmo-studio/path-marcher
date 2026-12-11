/** Where each line of an assembled shader came from: a module name and its 1-based line. */
export type LineOrigin = {
    module: string;
    line: number;
};
export declare function rememberOrigins(source: string, lines: LineOrigin[]): void;
/**
 * Append the module and local line for each line a compile log names, such as
 * "ERROR: 0:812: ..." from ANGLE. Unknown sources fall back to the assembled line text.
 */
export declare function explainCompileLog(source: string, log: string): string;
