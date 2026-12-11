/** Where each line of an assembled shader came from: a module name and its 1-based line. */
export type LineOrigin = {module: string; line: number};

// Assembled sources are long strings, so remember the maps of recent ones only.
const MAX_REMEMBERED = 16;
const origins = new Map<string, LineOrigin[]>();

export function rememberOrigins(source: string, lines: LineOrigin[]) {
    origins.delete(source);
    origins.set(source, lines);
    while (origins.size > MAX_REMEMBERED) origins.delete(origins.keys().next().value!);
}

/**
 * Append the module and local line for each line a compile log names, such as
 * "ERROR: 0:812: ..." from ANGLE. Unknown sources fall back to the assembled line text.
 */
export function explainCompileLog(source: string, log: string) {
    const map = origins.get(source);
    const lines = source.split('\n');
    const notes = new Set<string>();
    for (const [, number] of log.matchAll(/\b\d+:(\d+):/g)) {
        const index = Number(number) - 1;
        const text = lines[index]?.trim();
        if (text === undefined) continue;
        const origin = map?.[index];
        notes.add(origin ? `  ${origin.module}:${origin.line}: ${text}` : `  line ${index + 1}: ${text}`);
    }
    return notes.size ? `${log.trimEnd()}\n${[...notes].join('\n')}` : log;
}
