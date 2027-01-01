/*******************************************************************************
 * segmenter.js — pure IR → utterance-plan stage of the read-aloud pipeline
 *******************************************************************************
 * No DOM access here: input and output are plain data so this file can be
 * unit-tested with Node's built-in test runner (see test/segmenter.test.js).
 *
 * INPUT — blocks, as produced by collector.js:
 *   Block: { el?, tokens: Token[] }
 *   Token:
 *     { kind: "text",     value, node?, offset? } one token per DOM text node;
 *                                                 `value` is the text of the
 *                                                 node from `offset` on;
 *                                                 with no node, text that the
 *                                                 collector supplied itself
 *     { kind: "math",     speech, display, el? }  speech text from MathJax
 *     { kind: "announce", stringId, el? }         "Table. Skipping." etc.
 *
 * OUTPUT — plan, consumed by speech-queue.js and highlighter.js:
 *   Utterance: {
 *     kind: "speech" | "announce",
 *     text,                    what speechSynthesis will say
 *     blockIndex,              index into the input blocks array
 *     ranges: Range[]          source map for highlighting
 *   }
 *   Range:
 *     { tokenIndex, start, end }   char span in a text token's ORIGINAL value
 *     { tokenIndex }               a math or announce token, highlighted whole
 *
 * Sentence boundaries come from Intl.Segmenter when available (locale-aware),
 * with a regex fallback.  Two invariants the tests enforce:
 *   - a boundary never falls inside spliced math speech (which may contain
 *     periods, e.g. "equals 3.2"), and
 *   - utterances longer than maxLength are split at clause boundaries, and
 *     inside math only at a pause that the math speech itself marks.
 ******************************************************************************/

// Default maximum utterance length in characters.  Chrome's speech synthesis
// silently dies partway through very long utterances (notoriously ~15s with
// network voices), so outliers are clamped at clause boundaries.
const DEFAULT_MAX_LENGTH = 250;

/**
 * Collapse runs of whitespace to single spaces, keeping a map from each
 * collapsed-string index back to the index in the original string.  The map
 * is what lets highlight ranges refer to original DOM text-node offsets even
 * though sentence math is done on normalized text.
 */
export function collapseWhitespace(value) {
    let text = "";
    const map = [];
    let inSpace = false;
    for (let i = 0; i < value.length; i++) {
        if (/\s/.test(value[i])) {
            if (!inSpace && text.length > 0) {
                text += " ";
                map.push(i);
            }
            inSpace = true;
        } else {
            text += value[i];
            map.push(i);
            inSpace = false;
        }
    }
    // Drop a trailing space introduced by trailing whitespace
    if (text.endsWith(" ")) {
        text = text.slice(0, -1);
        map.pop();
    }
    return { text, map };
}

// ICU (via Intl.Segmenter) already keeps "e.g. when" and "Fig. 4" together
// because the continuation is lowercase or a digit; it only mis-splits when
// an abbreviation is followed by a capitalized word ("Dr. Smith",
// "e.g. Theorem").  Suppress boundaries preceded by either
//   - one of these common title/reference abbreviations, or
//   - a dotted initialism: two or more single letters each followed by a
//     period ("e.g.", "i.e.", "a.m.", "U.S.").  These need a shape rule
//     rather than a word list because the piece before the final period is
//     itself a lone letter, so no whitespace precedes it.
//   - a lone capital, the initial of a name: "Conrey, J. B. and D. W. Farmer".
// The abbreviation may be preceded by an opening bracket or quote as well as
// by whitespace, so that "(e.g. Theorem 3.2)" is also handled, or by a dash,
// as in the attribution of a quotation, "―Dr. Seuss".
const ABBREVIATION_RE =
    /(?:^|[\s(\[{"'“‘―—–-])(?:Dr|Mr|Mrs|Ms|Prof|St|Mt|Fig|Eq|Ex|Sec|Ch|Thm|Cor|Lem|Def|Rem|Prop|vs|cf|No|no|Vol|vol|pp?|ed|eds|etc|al|Ph\.D|[A-Z]|(?:[A-Za-z]\.)+[A-Za-z])\.\s*$/;

/**
 * Return sentence-start boundaries (indices > 0) for `text`.
 * Uses Intl.Segmenter when available; otherwise a conservative regex:
 * split after .!?… followed by space + capital/digit/quote.
 */
export function sentenceBoundaries(text, locale) {
    let boundaries = [];
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
        const seg = new Intl.Segmenter(locale || undefined, { granularity: "sentence" });
        for (const s of seg.segment(text)) {
            if (s.index > 0) {
                boundaries.push(s.index);
            }
        }
    } else {
        const re = /[.!?…]["')\]]?\s+(?=["'([]?[A-Z0-9])/g;
        let m;
        while ((m = re.exec(text)) !== null) {
            boundaries.push(m.index + m[0].length);
        }
    }
    return boundaries
        .map((b) => afterClosingMarks(text, b))
        .filter((b) => b < text.length)
        .filter((b) => !ABBREVIATION_RE.test(text.slice(0, b)));
}

// French sets a space inside its quotation marks, « comme ça », and a
// sentence that ends inside them is cut ahead of the closing mark, which
// then opens the next sentence.  A closing mark belongs to what it closes.
const CLOSING_MARKS_RE = /^[»”’)\]]+\s*/;

function afterClosingMarks(text, boundary) {
    const marks = CLOSING_MARKS_RE.exec(text.slice(boundary));
    return marks ? boundary + marks[0].length : boundary;
}

// Insert a joining space between two concatenated parts unless the next part
// begins with punctuation that should hug the previous word (e.g. the "."
// after inline math in "\(f(x)\)."), or the previous part ends with a bracket
// that opens onto the next.
function needsJoinSpace(prev, next) {
    if (prev === "" || next === "") return false;
    if (/\s$/.test(prev)) return false;
    if (/^\s/.test(next)) return false;
    if (/^[.,;:!?…)\]}%]/.test(next)) return false;
    if (/[(\[{]$/.test(prev)) return false;
    return true;
}

/**
 * Flatten a run of text/math tokens into one combined string plus spans.
 * Each span records which slice of the combined string came from which token
 * (and, for text tokens, the offset map back into the original value).
 *
 * Two text nodes of the document that meet are joined as the document has
 * them: with a space where white space stands between them, and with none
 * where it does not.  A word is often several nodes, as the logo "LaTeX" is,
 * or a bracket that hugs an emphasized term, and a space put between those
 * is heard.  Everything else is set off by a space, unless punctuation
 * hugs it: speech for mathematics, text the collector supplied (alt text, a
 * marker), and text nodes the collector found apart on the page, which it
 * records as a token of white space that has no node.
 */
function flattenRun(run) {
    let combined = "";
    const spans = [];
    // Since the previous part: whether it came from a text node, and whether
    // the document's white space, or the collector's, has gone by.
    let previousFromDocument = false;
    let spaceSince = false;
    let breakSince = false;
    for (const { token, tokenIndex } of run) {
        const raw = token.kind === "text" ? token.value : token.speech || "";
        const fromDocument = token.kind === "text" && token.node != null;
        const { text: part, map } = collapseWhitespace(raw);
        if (part === "") {
            if (raw !== "" && fromDocument) spaceSince = true;
            if (raw !== "" && !fromDocument) breakSince = true;
            continue;
        }
        // White space of the document always stands.  Without it, two text
        // nodes that meet are one word, and anything else is set off.
        const documentSpace = spaceSince || (fromDocument && /^\s/.test(raw));
        const joined = fromDocument && previousFromDocument && !breakSince;
        const joinSpace =
            documentSpace || (!joined && needsJoinSpace(combined, part));
        if (combined !== "" && joinSpace) {
            combined += " ";
        }
        spans.push({
            start: combined.length,
            end: combined.length + part.length,
            tokenIndex,
            kind: token.kind,
            map: token.kind === "text" ? map : null,
        });
        combined += part;
        previousFromDocument = fromDocument;
        spaceSince = /\s$/.test(raw);
        breakSince = false;
    }
    return { combined, spans };
}

// True if position `pos` in the combined string falls strictly inside a
// math span — a place a sentence boundary or clamp split must never land.
function insideMath(pos, spans) {
    return spans.some(
        (s) => s.kind === "math" && pos > s.start && pos < s.end
    );
}

/**
 * Split an over-long sentence [start, end) into chunks of at most maxLength.
 * Searching backward from the length limit, the cut goes, in order of
 * preference:
 *   - after clause punctuation ",;:—–" in the prose,
 *   - inside math speech, after a full pause that the speech itself marks
 *     (the end of a row of a matrix, or of a line of a long display),
 *     though never between the label of a row and the row,
 *   - at a space in the prose,
 *   - inside math speech, after a comma.
 * Math speech is never cut anywhere else, so a display of fifty lines is
 * spoken a few lines at a time while a single long row stays whole.
 * Returns an array of [start, end) pairs.
 */
function clampChunks(combined, spans, start, end, maxLength) {
    const chunks = [];
    let s = start;
    const after = (marks, i) =>
        marks.includes(combined[i - 1]) && combined[i] === " ";
    const inProse = (i) => !insideMath(i, spans);
    // A label such as "Row 2." stays with the row it announces.
    const afterLabel = (i) =>
        /\p{Lu}\p{L}*\s\d+\.$/u.test(combined.slice(Math.max(s, i - 40), i));
    const acceptable = [
        (i) => inProse(i) && after(",;:—–", i),
        (i) => !inProse(i) && after(".;", i) && !afterLabel(i),
        (i) => inProse(i) && combined[i] === " ",
        (i) => !inProse(i) && after(",", i),
    ];
    while (end - s > maxLength) {
        const limit = s + maxLength;
        let cut = -1;
        for (const accept of acceptable) {
            for (let i = limit; i > s + 1; i--) {
                if (accept(i)) {
                    cut = i;
                    break;
                }
            }
            if (cut >= 0) break;
        }
        if (cut < 0) {
            // No safe split point at all (one giant unbroken token): hard cut,
            // but step past any math span rather than bisect it.
            cut = limit;
            for (const sp of spans) {
                if (sp.kind === "math" && cut > sp.start && cut < sp.end) {
                    cut = sp.end;
                    break;
                }
            }
        }
        chunks.push([s, cut]);
        s = cut;
    }
    chunks.push([s, end]);
    return chunks;
}

// Build one utterance from a [start, end) slice of the combined string.
function makeUtterance(combined, spans, start, end, blockIndex) {
    // Trim surrounding whitespace off the slice.
    while (start < end && /\s/.test(combined[start])) start++;
    while (end > start && /\s/.test(combined[end - 1])) end--;
    if (start >= end) return null;

    const ranges = [];
    for (const span of spans) {
        const s = Math.max(start, span.start);
        const e = Math.min(end, span.end);
        if (s >= e) continue;
        if (span.kind === "text") {
            // Map combined-string offsets back to original token offsets.
            const localStart = s - span.start;
            const localEnd = e - span.start;
            ranges.push({
                tokenIndex: span.tokenIndex,
                start: span.map[localStart],
                end: span.map[localEnd - 1] + 1,
            });
        } else {
            ranges.push({ tokenIndex: span.tokenIndex });
        }
    }
    return {
        kind: "speech",
        text: combined.slice(start, end),
        blockIndex,
        ranges,
    };
}

/**
 * Main entry: blocks → utterance plan.
 *
 * opts:
 *   locale     BCP-47 tag for sentence segmentation (document language)
 *   maxLength  clamp limit in characters (default 250)
 *   strings    map stringId → localized text for announce tokens
 */
export function buildPlan(blocks, opts = {}) {
    const locale = opts.locale;
    const maxLength = opts.maxLength || DEFAULT_MAX_LENGTH;
    const strings = opts.strings || {};
    const plan = [];

    blocks.forEach((block, blockIndex) => {
        // Announce tokens split the block into runs of speakable tokens.
        let run = [];
        const flushRun = () => {
            if (run.length === 0) return;
            const { combined, spans } = flattenRun(run);
            run = [];
            if (combined.trim() === "") return;

            // Sentence boundaries, merged across math spans.
            const rawBoundaries = sentenceBoundaries(combined, locale);
            const boundaries = rawBoundaries.filter((b) => !insideMath(b, spans));

            const starts = [0, ...boundaries];
            starts.forEach((s, i) => {
                const e = i + 1 < starts.length ? starts[i + 1] : combined.length;
                for (const [cs, ce] of clampChunks(combined, spans, s, e, maxLength)) {
                    const utt = makeUtterance(combined, spans, cs, ce, blockIndex);
                    if (utt) plan.push(utt);
                }
            });
        };

        block.tokens.forEach((token, tokenIndex) => {
            if (token.kind === "announce") {
                flushRun();
                plan.push({
                    kind: "announce",
                    text: strings[token.stringId] || token.stringId,
                    blockIndex,
                    ranges: [{ tokenIndex }],
                });
            } else {
                run.push({ token, tokenIndex });
            }
        });
        flushRun();
    });

    return plan;
}
