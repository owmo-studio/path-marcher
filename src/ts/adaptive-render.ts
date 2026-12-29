import {BLOCK_SIZE, makeBatches, makeNoisePlan, makeWorkPacer, NOISE_STEPS, SAMPLE_STEP} from './adaptive-sampling.js';
import type {makeBlocksPass} from './passes/blocks.js';
import type {makeDrawPass} from './passes/draw.js';
import type {makeViewPass} from './passes/view.js';
import type {RenderTile} from './render-buckets.js';
import type {Size} from './webgl.js';

export interface AdaptiveSettings {
    /** The most samples that any pixel gets, and the least. */
    samples: number;
    least: number;
    noiseThreshold: number;
    /** Finish each tile before the next one starts. */
    tileByTile: boolean;
    exportEvery?: number;
    /** Hand over each tile when it has all its samples. */
    handsOver: boolean;
}

/** One submission of work. */
export interface AdaptiveStep {
    /** Slots drawn, for the pacer. */
    work: number;
    /** Whether the next step needs this one's results. */
    waits?: boolean;
    /** Whether the picture should be exported now. */
    exports?: boolean;
    /** Number of a tile that has all its samples. */
    finishedTile?: number;
}

const inBlocks = ({width, height}: Size): Size => ({width: Math.ceil(width / BLOCK_SIZE), height: Math.ceil(height / BLOCK_SIZE)});

/** The parts of the canvas that are planned one after another. A larger part keeps the GPU busier, and a tile needs less memory. */
export function planParts(canvas: Size, buckets: RenderTile[], tileByTile: boolean) {
    const parts = tileByTile
        ? buckets.map((bucket, i) => ({x: bucket.x, y: bucket.y, size: {width: Math.min(bucket.size, canvas.width - bucket.x), height: Math.min(bucket.size, canvas.height - bucket.y)}, tiles: [i]}))
        : [{x: 0, y: 0, size: canvas, tiles: buckets.map((_, i) => i)}];
    const grids = parts.map(({size}) => inBlocks(size));
    return {
        parts: parts.map((part, i) => ({...part, grid: grids[i]})),
        largest: {width: Math.max(...grids.map(({width}) => width)), height: Math.max(...grids.map(({height}) => height))},
    };
}

interface Params {
    draw: ReturnType<typeof makeDrawPass>;
    view: ReturnType<typeof makeViewPass>;
    blocks: ReturnType<typeof makeBlocksPass>;
    canvas: Size;
    /** Where the canvas starts in the whole picture. */
    corner: {x: number; y: number};
    buckets: RenderTile[];
    parts: ReturnType<typeof planParts>['parts'];
    settings: AdaptiveSettings;
}

/** A render that stops each block of pixels once it's clean, and spends the time on the noisy ones. */
export function makeAdaptiveRender({draw, view, blocks, canvas, corner, buckets, parts, settings}: Params) {
    const {samples: limit, least, noiseThreshold, exportEvery, handsOver} = settings;
    const pacer = makeWorkPacer(), whole = inBlocks(canvas), side = buckets[0].size / BLOCK_SIZE;
    const samples = new Int32Array(whole.width * whole.height), noise = new Float32Array(samples.length).fill(Infinity);
    const progress = {done: 0, sweeps: 0};
    // Sweeps of the parts that are finished, together.
    let sweptBefore = 0;
    // Whether the host has shown a picture of its own. Tiles that don't change any more would keep it.
    let covered = false;

    /** The most samples that a pixel of the tile has. */
    function reached(tile: number) {
        const left = buckets[tile].x / BLOCK_SIZE, bottom = buckets[tile].y / BLOCK_SIZE;
        let most = 0;
        for (let y = bottom; y < Math.min(bottom + side, whole.height); y++) for (let x = left; x < Math.min(left + side, whole.width); x++) most = Math.max(most, samples[y * whole.width + x]);
        return most;
    }

    function* render({x, y, grid, tiles}: Params['parts'][number], number: number): Generator<AdaptiveStep, void> {
        const plan = makeNoisePlan(grid, {samples: limit, least, threshold: noiseThreshold * NOISE_STEPS}), {taken, next} = plan;
        const left = x / BLOCK_SIZE, bottom = y / BLOCK_SIZE;
        /** Copy numbers of this part's blocks to their place on the canvas. */
        const place = <T extends Int32Array | Float32Array>(from: T, to: T) => {
            for (let row = 0; row < grid.height; row++) to.set(from.subarray(row * grid.width, (row + 1) * grid.width), (bottom + row) * whole.width + left);
        };
        // Tile by tile, so that a batch changes few tiles.
        const tileOf = new Int32Array(next.length), order = new Int32Array(next.length);
        let ordered = 0;
        for (const tile of tiles) {
            const u = buckets[tile].x / BLOCK_SIZE - left, v = buckets[tile].y / BLOCK_SIZE - bottom;
            for (let row = v; row < Math.min(v + side, grid.height); row++) for (let column = u; column < Math.min(u + side, grid.width); column++) {
                const block = row * grid.width + column;
                tileOf[block] = tile;
                order[ordered++] = block;
            }
        }
        const tilesOf = (list: Iterable<number>) => [...new Set(Array.from(list, block => tileOf[block]))].map(tile => buckets[tile]);
        const layOut = makeBatches(grid, order, blocks.slots);
        // Whether the GPU has another table than that of the last batch.
        let replaced = false;
        const shift = {x: corner.x + x, y: corner.y + y};

        // The share of the render that was done before the round, and is after it, and the samples of blocks in the round.
        let doneBefore = 0, doneAfter = 0, ofRound = 0, inRound = 0;
        // The most samples that any block has, before the round and after it.
        let before = 0, after = 0;
        const submit = (work: number): AdaptiveStep => {
            ofRound += work;
            const share = Math.min(1, ofRound / inRound);
            progress.done = Math.min(doneAfter, doneBefore + (doneAfter - doneBefore) * share);
            // A round goes over the picture this often, even if only the noisy parts take part.
            progress.sweeps = Math.floor((sweptBefore + before + (after - before) * share) / parts.length + 1e-6);
            return {work};
        };
        /** Show the picture, with `latest` in one of its tiles. */
        const show = (bucket?: RenderTile, latest?: WebGLTexture) => {
            if (covered && !settings.tileByTile) view.developAll(draw.beauty());
            covered = false;
            if (bucket) view.develop(bucket, latest!);
            view.showAll();
        };
        /** List some blocks as changed, for blocks.compare(). */
        const listChanged = (changed: Iterable<number>) => {
            const table = new Float32Array(next.length * 4);
            for (const block of changed) table[4 * block + 1] = 1;
            blocks.setTable(table);
            replaced = true;
        };

        /** Take all samples after number `from` up to `to` in every block, a tile at a time, as a render without noise checks does. */
        function* takeTogether(from: number, to: number, compares: boolean): Generator<AdaptiveStep, void> {
            if (compares) listChanged(order);
            let work = 0;
            for (const tile of tiles) {
                const bucket = buckets[tile], across = Math.min(side, whole.width - bucket.x / BLOCK_SIZE), down = Math.min(side, whole.height - bucket.y / BLOCK_SIZE);
                draw.setTile(bucket, corner, from > 0);
                for (let sample = from + 1; sample <= to; sample++) {
                    draw.drawTile(bucket, sample);
                    draw.nextSample();
                    work += across * down;
                    if (sample < to && (sample - from) % SAMPLE_STEP === 0) show(bucket, draw.latest());
                    if (sample < to && pacer.full(work)) {
                        yield submit(work);
                        work = 0;
                    }
                }
                draw.gatherSlots(bucket, (_, drawn) => drawn, (before, now) => {
                    if (compares) blocks.compare(bucket, before, {texture: now, x: 0, y: 0});
                    view.develop(bucket, now);
                });
                show();
                yield submit(work);
                work = 0;
            }
        }

        /** Take samples in some blocks, and bring them into the picture. */
        function* take(have: Int32Array, more: Int32Array, compares: boolean): Generator<AdaptiveStep, void> {
            for (const {slots, samples: each, blocks: list, table, rows} of layOut(have, more)) {
                const count = slots.length / 4;
                draw.setSlots(slots, shift);
                let work = 0;
                for (let sample = 1; sample <= each; sample++) {
                    // Long draws are split. That doesn't change the picture, because slots don't depend on each other.
                    for (let first = 0; first < count;) {
                        const drawn = pacer.drawSize(count - first);
                        draw.drawSlots(first, drawn, sample);
                        first += drawn;
                        work += drawn;
                        if (pacer.full(work)) {
                            yield submit(work);
                            work = 0;
                        }
                    }
                    draw.nextSample();
                }
                blocks.setTable(table, replaced ? undefined : rows);
                replaced = false;
                for (const bucket of tilesOf(list)) {
                    draw.gatherSlots(bucket, (from, slots) => blocks.gather(bucket, from, slots), (before, now) => {
                        const light = {texture: now, x: 0, y: 0};
                        if (compares) blocks.compare(bucket, before, light);
                        view.develop(bucket, now);
                    });
                }
                show();
                yield submit(work);
            }
        }

        blocks.setPart({x, y}, grid);
        let exported = true;
        while (plan.plan()) {
            before = after;
            after = plan.reach();
            doneBefore = progress.done;
            doneAfter = Math.max(doneBefore, (number + plan.done()) / parts.length);
            ofRound = 0;
            inRound = next.reduce((sum, count) => sum + count, 0);
            // The round pauses wherever the first blocks get to another multiple of exportEvery. That doesn't change what the
            // blocks take, or how their noise is measured.
            const pauses: number[] = [];
            if (exportEvery) for (let at = exportEvery * (Math.floor(before / exportEvery) + 1); at <= after && at < limit; at += exportEvery) pauses.push(at);
            const stops = pauses[pauses.length - 1] === after ? pauses : [...pauses, after], splits = stops.length > 1;
            const measures = plan.measures(), kept = measures && splits ? blocks.keepBeauty(draw.beauty()) : undefined;
            let have = taken.slice();
            for (const stop of stops) {
                const more = have.map((count, i) => Math.max(0, Math.min(taken[i] + next[i], stop) - count));
                if (plan.together) yield* takeTogether(have[0], have[0] + more[0], measures && !splits);
                else yield* take(have, more, measures && !splits);
                have = have.map((count, i) => count + more[i]);
                place(have, samples);
                exported = pauses.includes(stop);
                if (exported) yield {work: 0, exports: true};
            }
            if (kept) {
                const changed = order.filter(block => next[block] > 0);
                listChanged(changed);
                for (const bucket of tilesOf(changed)) blocks.compare(bucket, {...bucket, texture: kept}, {...bucket, texture: draw.beauty()});
            }
            plan.finish();
            if (!measures) continue;
            blocks.request();
            yield {work: 0, waits: true};
            plan.measure(blocks.collect());
            place(plan.noise().map(steps => steps / NOISE_STEPS), noise);
        }
        sweptBefore += after;
        if (exportEvery && !exported) yield {work: 0, exports: true};
        if (handsOver) for (const finishedTile of tiles) yield {work: 0, finishedTile};
    }

    function* renderAll() {
        for (const [i, part] of parts.entries()) yield* render(part, i);
        progress.done = 1;
    }

    return {
        steps: renderAll(), pacer, progress, reached, samples, noise, grid: whole,
        /** Note that the host has drawn over the picture. The next draw shows all of it again. */
        cover() { covered = true; },
    };
}
