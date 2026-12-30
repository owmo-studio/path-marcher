// Draws the pages for the pitch test on the Lenticulars page, one for each kind of lens sheet: node scripts/draw-pitch-tests.mjs
//
// Every row has upright black lines at a slightly different pitch, with a line in the middle of the page. Under a lens sheet, only the
// row whose pitch fits the sheet, the printer and the viewing distance looks the same from side to side. The lines are shapes with exact
// positions instead of pixels, so their pitch doesn't depend on the resolution of the printer.
import fs from 'node:fs';
import {deflateSync} from 'node:zlib';

const out = new URL('../docs/assets/pitch-tests/', import.meta.url);
// The pitch of the sheet, and the step from one row to the next. Sheets and printers are rarely off by more than 1%.
const sheets = {20: 0.02, 30: 0.02, 40: 0.02, 50: 0.03, 60: 0.03, 75: 0.04, 100: 0.05};

// PDF lengths are in points, 72 per inch, from the bottom left. It's a Letter page, and nothing on it is cut off on A4.
const INCH = 72, PAGE = [8.5 * INCH, 11 * INCH], MIDDLE = PAGE[0] / 2, LEFT = 0.6 * INCH;
const ROWS = 41, ROW = 0.2 * INCH, GAP = 1.2, HALF = 3.2 * INCH, TOP = 9.02 * INCH;
const round = value => Number(value.toFixed(3));
const text = (x, y, size, string, bold = false) =>
    `BT /${bold ? 'B' : 'F'} ${size} Tf ${round(x)} ${round(y)} Td (${string.replace(/[\\()]/g, '\\$&')}) Tj ET`;

function drawRow(pitch, y, bold) {
    const spacing = INCH / pitch, width = spacing / 2, label = pitch.toFixed(2), lines = [];
    for (let i = -Math.floor((HALF - width / 2) / spacing); i * spacing + width / 2 <= HALF; i++) {
        lines.push(`${round(MIDDLE + i * spacing - width / 2)} ${round(y)} ${round(width)} ${round(ROW - GAP)} re`);
    }
    // Digits are 0.556 of the font size wide, and the point is half as wide.
    const wide = (label.length - 0.5) * 0.556 * 9;
    return `${lines.join('\n')}\nf\n${text(MIDDLE - HALF - 8 - wide, y + 3.6, 9, label, bold)}\n${text(MIDDLE + HALF + 8, y + 3.6, 9, label, bold)}`;
}

function drawPage(sheet, step) {
    const parts = [
        text(LEFT, 10.35 * INCH, 17, `Pitch test for a ${sheet} LPI lens sheet`, true),
        ...[
            '1.  Print at 100% (actual size), on the paper and with the settings of the final print.',
            '2.  Lay the sheet on the rows with the ridges up, so that they run up and down. Keep the numbers visible.',
            '3.  Close one eye and look from the viewing distance of the print. Turn the sheet until the stripes that you see are upright.',
            '4.  Move your head slowly from side to side. In most rows, dark and light stripes move along the row.',
            '5.  Find the row that turns dark or light all at once. If several do, take the middle one.',
        ].map((line, i) => text(LEFT, (10.11 - i * 0.17) * INCH, 9, line)),
        text(LEFT, 9.2 * INCH, 9, 'Its number is the opticalPitch.', true),
    ];
    for (let row = 0; row < ROWS; row++) {
        const offset = row - (ROWS - 1) / 2;
        parts.push(drawRow(sheet + offset * step, TOP - (row + 1) * ROW, offset === 0));
    }
    // A ruler to check the size of the print.
    const ruler = 0.52 * INCH, start = MIDDLE - 3 * INCH;
    parts.push(`${start} ${ruler - 0.25} ${6 * INCH} 0.5 re`);
    for (let inch = 0; inch <= 6; inch++) parts.push(`${start + inch * INCH - 0.25} ${ruler} 0.5 ${inch % 6 ? 5 : 9} re`);
    parts.push('f', text(start, ruler - 11, 9, 'This line is exactly 6 inches (152.4 mm) long.'));
    return parts.join('\n');
}

function savePage(name, content) {
    const stream = deflateSync(Buffer.from(content, 'latin1'), {level: 9});
    const font = bold => `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica${bold ? '-Bold' : ''} /Encoding /WinAnsiEncoding >>`;
    const objects = [
        // PrintScaling asks the print dialog to start at 100% instead of fitting the page to the paper.
        '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.join(' ')}] /Resources << /Font << /F 5 0 R /B 6 0 R >> >> /Contents 4 0 R >>`,
        Buffer.concat([Buffer.from(`<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n`), stream, Buffer.from('\nendstream')]),
        font(false), font(true),
    ];
    const chunks = [Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'latin1')], starts = [];
    let length = chunks[0].length;
    const add = chunk => { chunks.push(Buffer.from(chunk)); length += chunks.at(-1).length; };
    objects.forEach((object, i) => { starts.push(length); add(`${i + 1} 0 obj\n`); add(object); add('\nendobj\n'); });
    const table = length;
    add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map(start => `${String(start).padStart(10, '0')} 00000 n \n`).join('')}`);
    add(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
    fs.writeFileSync(new URL(name, out), Buffer.concat(chunks));
}

fs.mkdirSync(out, {recursive: true});
for (const [sheet, step] of Object.entries(sheets)) savePage(`pitch-test-${sheet}-lpi.pdf`, drawPage(Number(sheet), step));
console.log(`Drew ${Object.keys(sheets).length} pitch tests.`);
