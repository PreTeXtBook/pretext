/*******************************************************************************
 * collector.js — live DOM → IR stage of the read-aloud pipeline
 *******************************************************************************
 * Walks the main content region at *play time* and emits the intermediate
 * representation consumed by segmenter.js (see that file for the IR shape).
 * Because collection happens at play time, content revealed since page load
 * (opened knowls, unfolded solutions) is naturally included, and content
 * still hidden is naturally excluded.
 *
 * Content policy (decision #6 in the design doc): read what a sighted reader
 * would read aloud — headings, paragraphs, lists and the markers of their
 * items, display math, captions, image alt text; announce-and-skip tables,
 * code, and interactives; silently skip anything hidden, including
 * screen-reader-only text (read-aloud mimics *visual* reading, so e.g. the
 * assistive watermark is skipped).
 *
 * An interactive *exercise* is the one place that policy needs care.  A
 * Runestone component is not a black box like a video: its prompt and its
 * answer choices are prose, and skipping the whole widget threw away the
 * question along with the machinery.  So a component that Runestone has
 * finished building is entered — prose read, controls skipped, kind announced
 * first — while one it has not yet built is still announced and skipped,
 * because the authoring markup underneath holds the answers.
 *
 * Two exceptions to "hidden means skipped", both about <details>: content
 * inside a *closed* one is collected anyway, and each block records its
 * ancestry in the document tree.  Together those let the listener navigate
 * asides (see navigation.js) without re-collecting or re-fetching anything.
 * Collection is complete and static; the listening mode governs traversal,
 * and opening a <details> is a presentation side effect of arriving there.
 ******************************************************************************/

import { nodeDescriptor } from "./nodes.js";

// Blocks announced-and-skipped rather than read.  Order matters: the first
// matching selector wins, so put more specific selectors first.
const ANNOUNCE_SELECTORS = [
    { selector: ".table-like, table", stringId: "read-aloud-skip-table" },
    {
        selector:
            "pre, .code-box, .program, .console, .sage, .sagecell-practice, " +
            // A Sage cell once its own JavaScript has built the editor: as
            // one thing, or each of its panes is announced in turn and the
            // "Evaluate" button is read out after them.
            ".ptx-sagecell, " +
            // Runestone's two code surfaces: the ActiveCode editor and the
            // scrambled blocks of a Parsons problem.  Both are code, and the
            // Parsons blocks are in a deliberately wrong order besides.
            ".ac_code_div, .sortable-code-container",
        stringId: "read-aloud-skip-code",
    },
    {
        selector:
            "iframe, audio, video, .video-box, .jxgbox, " +
            ".interactive-iframe-container, .exercise-interactive",
        stringId: "read-aloud-skip-interactive",
    },
];

// A Runestone component: an interactive exercise whose prompt and answer
// choices are ordinary prose worth reading, wrapped around machinery that is
// not.  PreTeXt emits the container; Runestone's own JavaScript rewrites what
// is inside it at page load and marks the result "ready".
const RUNESTONE_SELECTOR = ".ptx-runestone-container, .runestone";
const RUNESTONE_READY = ".runestone-component-ready";
const RUNESTONE_CAPTION = ".runestone_caption";

// Before Runestone rewrites it, a component is still the authoring markup:
// for a multiple-choice question that means every wrong answer *and its
// feedback*, in the DOM, waiting to be read out.  So an unrewritten component
// is announced and skipped, exactly as the whole category used to be.
const RUNESTONE_UNBUILT = "[data-component]";

// Machinery inside a rendered component.  A listener cannot press a button or
// fill a box by ear, and the labels on them ("Check me", "Reset") are chrome
// rather than content.  The caption is spoken up front instead (see
// runestoneKind), and PreTeXt's CSS hides it anyway.
const RUNESTONE_CONTROL_SELECTOR = [
    "button",
    "input",
    "textarea",
    "select",
    // ActiveCode's toolbar, whose history slider reads out as "Original - 1
    // of 1" — a control's state, not anything the exercise says.
    ".ac_actions",
    RUNESTONE_CAPTION,
].join(", ");

// Elements never entered at all: invisible-to-the-eye content, chrome, and
// duplicated assistive text.
const SKIP_SELECTOR = [
    "[aria-hidden='true']",
    "[hidden]",
    ".hidden-content",
    ".autopermalink",
    // Material Symbols draw their glyph from the element's *text*, so an icon
    // is literally the word "content_copy" or "expand_more" in the DOM.  Most
    // are marked aria-hidden already; the copy-code button's is not, and read
    // out as "content copy" beside every program listing.
    ".material-symbols-outlined",
    "mjx-assistive-mml",
    "script",
    "style",
    "noscript",
    ".ptx-content-footer",
    ".instructions", // WW instructor-only material
    // Runestone's drag-and-drop parks one off-screen live region per card
    // ("Incorrect drop zone for Monroe Doctrine") at the end of the page.
    // Positioned rather than hidden, so checkVisibility() reports it visible
    // and only naming it keeps it out of the reading.
    ".vh-dnd-error",
].join(", ");

// Elements whose children form their own paragraph-level blocks.  Reaching
// one of these flushes the inline token run in progress.
const CONTAINER_SELECTOR = [
    "div.para",
    "section",
    "article",
    "ul",
    "ol",
    "dl",
    "li",
    "dt",
    "dd",
    "blockquote",
    "figure",
    "details",
    // A <summary> must end its block, or an aside whose body is not itself a
    // block element (a footnote's contents div) gets appended to the title's
    // block and inherits its always-spoken status.
    "summary",
    ".exercise-statement",
    ".knowl__content",
    ".ptx-runestone-container",
    // Runestone writes real <p> for the prose it generates, where PreTeXt
    // uses div.para; without this every choice of a multiple-choice question
    // runs into the next as one block.  PreTeXt's own <p> (author bylines)
    // are standalone blocks too, so nothing else changes.
    "p",
    // One block per answer: a choice, a card to drag, a drop target.  Kept
    // separate so a listener hears them apart and can step between them.
    "label",
    "legend",
    ".draggable-drag",
    ".draggable-drop",
    ".matching-workspace .box",
].join(", ");

// Leaf-ish elements that start a fresh text block of their own.
const HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6, figcaption, caption";

// Media elements carry no text but are certainly content, so they are never
// judged empty; anything else with no text in it has nothing to announce.
const MEDIA_SELECTOR = "img, svg, canvas, iframe, video, audio, object, embed";

export function isEmptyOfContent(el) {
    if (el.textContent.trim() !== "") return false;
    return !el.matches(MEDIA_SELECTOR) && !el.querySelector(MEDIA_SELECTOR);
}

/**
 * The child nodes of `el` in the order they should be *heard*.
 *
 * PreTeXt sets a figure's caption below the thing it captions, which is right
 * for the eye: a reader takes in the picture first and then reads what it was.
 * Heard in that order it inverts, because a listener has no picture to take
 * in — the alt text arrives with nothing yet to attach it to, and the caption
 * that would have framed it lands only once the description is over.  So a
 * caption is spoken ahead of its figure's contents wherever it sits in the
 * document.  Captions PreTeXt already places on top (tables, listings, named
 * lists) are untouched, since hoisting a first child moves nothing.
 */
export function readingOrder(el) {
    const children = Array.from(el.childNodes);
    // Direct child only: each panel of a "sidebyside" is its own figure with
    // its own caption, and those belong to the panels rather than the whole.
    const caption = el.querySelector(":scope > figcaption");
    if (!caption) return children;
    return [caption, ...children.filter((child) => child !== caption)];
}

/**
 * Name the kind of component `el` is, for the announcement that precedes it.
 *
 * Runestone labels each rendered component with its own name for it —
 * "Multiple Choice", "Fill in the Blank", "Drag-N-Drop", "Parsons" — so that
 * name is read back out of the page rather than duplicated here as a table of
 * component classes that would drift as Runestone grows new ones.  Components
 * that render no caption fall back to the generic announcement.
 */
export function runestoneKind(el, strings = {}) {
    const caption = el.querySelector(RUNESTONE_CAPTION);
    const name = caption && caption.textContent.trim().replace(/\s+/g, " ");
    if (!name) return strings["read-aloud-interactive"] || null;
    const template = strings["read-aloud-interactive-kind"];
    return template ? template.replace("{kind}", name) : name;
}

// The classes PreTeXt puts on an ordered list, one per numbering style.  A
// browser draws the marker of each item from the class, so the marker is
// nowhere in the document to be collected and is worked out here instead.
const ORDERED_LIST_STYLES = [
    "decimal",
    "lower-alpha",
    "upper-alpha",
    "lower-roman",
    "upper-roman",
];

// 1 is "A", 26 is "Z", 27 is "AA", as a browser letters a long list.
function alphabeticMarker(ordinal) {
    let letters = "";
    for (let rest = ordinal; rest > 0; rest = Math.floor((rest - 1) / 26)) {
        letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;
    }
    return letters;
}

/**
 * What to say ahead of an item of an ordered list, or null for any other
 * element: an item of an unordered list has a bullet, which nobody reads.
 *
 * Items are read one after another with nothing else to tell them apart, so
 * a sentence that refers to "item 3" or "part (b)" has nothing to point at
 * unless the marker is spoken.  A letter is spoken as a capital, which a
 * voice reads as the letter's name where a lowercase "a" is the article.  A
 * roman numeral is spoken as its number, because a voice spells "iii" out.
 */
export function listItemMarker(el) {
    const list = el.parentElement;
    if (el.tagName !== "LI" || !list || list.tagName !== "OL") return null;
    const style = ORDERED_LIST_STYLES.find((name) =>
        list.classList.contains(name)
    );
    if (!style) return null;
    const items = Array.from(list.children).filter(
        (child) => child.tagName === "LI"
    );
    const start = parseInt(list.getAttribute("start"), 10);
    const ordinal = (Number.isNaN(start) ? 1 : start) + items.indexOf(el);
    const alphabetic = style.endsWith("alpha") && ordinal > 0;
    return `${alphabetic ? alphabeticMarker(ordinal) : ordinal}.`;
}

// Whether an element that is none of the known containers is laid out on
// lines of its own, as a line of a poem or of an address is.  PreTeXt has
// more kinds of element than a list of selectors will keep up with, so the
// layout is asked.
function isLaidOutAsBlock(el) {
    const display = getComputedStyle(el).display;
    return display !== "contents" && !display.startsWith("inline");
}

// The box of one character of a text node: its last, or its first.
function characterBox(node, last) {
    const offset = last ? node.length - 1 : 0;
    const range = document.createRange();
    range.setStart(node, offset);
    range.setEnd(node, offset + 1);
    return range.getBoundingClientRect();
}

/**
 * Whether two text nodes that meet with no white space between them are
 * nonetheless apart on the page, so that their words are two words.
 *
 * Markup alone cannot say.  The letters of the logo "LaTeX" are five nodes
 * of one word, while a run-in title and the sentence after it are two nodes
 * parted only by a margin, or by a space that the stylesheet generates.  So
 * the page is asked: the nodes are apart when a gap shows between the last
 * character of one and the first of the next, or when they are on different
 * lines.  Text that is not displayed, inside a closed knowl, has no place
 * on the page to measure and is taken to be joined.
 */
function visiblyApart(previous, next) {
    if (!previous.length || !next.length) return false;
    // Hidden text can still have boxes, but they say nothing of the page.
    if (!isElementVisible(previous.parentElement)) return false;
    if (!isElementVisible(next.parentElement)) return false;
    const before = characterBox(previous, true);
    const after = characterBox(next, false);
    if (!before.height || !after.height) return false;
    if (after.top >= before.bottom || before.top >= after.bottom) return true;
    // A tenth of the line is wider than any kerning and narrower than a
    // thin space.
    const gap = after.left - before.right;
    return gap > 0.1 * Math.min(before.height, after.height);
}

/**
 * Whether the number in a heading wants a pause put after it.
 *
 * A heading is set as "4.1 Second Version" with only a space, and a change
 * of type, between the number and the title, so a voice runs the two
 * together.  Where PreTeXt ends the number with a period of its own, as in
 * "Checkpoint 4.16.", or nothing follows the number, there is nothing to add.
 */
export function numberWantsPause(el) {
    if (/^$|[.,;:]$/.test(el.textContent.trim())) return false;
    let next = el.nextElementSibling;
    while (next && next.matches(".space")) next = next.nextElementSibling;
    return !!next && !next.matches(".period");
}

// A name of a markup language as PreTeXt writes it in inline code: an
// element as its tag, "<image>" or the empty "<image/>", and an attribute
// behind its sign, "@width".  The name is captured.
const MARKUP_NAME_RE = /^(?:<([\p{L}_][\p{L}\p{N}._:-]*)\s*\/?>|@([\p{L}_][\p{L}\p{N}._:-]*))$/u;

/**
 * The name inside a tag, or an attribute, that is the whole of a piece of
 * inline code, with where the name starts, or null when the code is anything
 * else.
 *
 * A voice reads the brackets of a tag as the signs they also are, "less
 * than image greater than", and the sign of an attribute as "at".  A person
 * reading aloud says the name.
 */
export function markupName(code) {
    const found = MARKUP_NAME_RE.exec(code);
    return found ? { name: found[1] || found[2], offset: 1 } : null;
}

function isElementVisible(el) {
    if (typeof el.checkVisibility === "function") {
        return el.checkVisibility();
    }
    // Fallback for browsers without checkVisibility (Safari < 17.4)
    return !!(el.offsetParent || el.getClientRects().length);
}

// SRE builds its speech for screen readers, which identify the expression as
// a math region by appending the word "math".  Spliced into a spoken
// sentence that marker just interrupts the prose — "f of x equals x squared,
// math, which opens upward" — so drop it.  Never strip it down to nothing:
// an expression whose entire speech is "math" keeps that word.
const MATH_REGION_MARKER = /[,;.]?\s*\bmath\b[\s.]*$/i;

// PreTeXt pulls the punctuation that follows inline math *into* the math
// (`\(f(x) = x^2\text{,}\)`) so it sets and line-breaks correctly, and SRE
// duly speaks it as a word: "f of x equals x squared comma".  Put the
// character back so the voice renders it as a pause instead of saying it.
// The words are English, so other SRE locales simply do not match and keep
// their existing behaviour rather than getting it wrong.  A pause that SRE
// marks ahead of the word gives way to the author's own punctuation.
const TRAILING_PUNCTUATION = {
    comma: ",",
    period: ".",
    "full stop": ".",
    semicolon: ";",
    colon: ":",
    "question mark": "?",
    "exclamation mark": "!",
};
// The number of an equation, when it has one, is spoken after the equation
// and so after its punctuation.
const TRAILING_PUNCTUATION_RE = new RegExp(
    `[\\s.;,]*\\b(${Object.keys(TRAILING_PUNCTUATION).join("|")})` +
    `(\\s*\\([^()]*\\))?\\s*$`,
    "i"
);

// SRE marks the pauses of an expression only in its SSML rendering, as
// <break time="750ms"/>; the plain rendering has nothing in their place, so
// a matrix arrives as one unbroken run of numbers.  speechSynthesis takes
// plain text and would read the tags aloud, so each break becomes the
// punctuation a voice pauses at for about that long.
const BREAK_RE = /<break\b[^>]*?\btime="(\d+)ms"[^>]*>/g;

function breakPunctuation(milliseconds) {
    if (milliseconds >= 700) return ".";
    if (milliseconds >= 400) return ";";
    return ",";
}

// Where a break lands beside punctuation of the speech itself ("Row 1:"),
// or beside another break, one mark survives: the strongest.
const PAUSE_STRENGTH = ".;:,";
const PAUSE_RUN_RE = /\s*[.;:,](?:\s*[.;:,])+/g;

function strongestPause(run) {
    return Array.from(PAUSE_STRENGTH).find((mark) => run.includes(mark));
}

// SRE speaks the comma of a set, a sequence or a point as the word, with no
// pause around it: "the set 1 comma 2 comma 3".  A listener wants the pause
// and not the word.  English only, as with the trailing punctuation.
const SPOKEN_COMMA_RE = /\s+comma\b(?=\s+\S)/gi;

// A row of a matrix, a line of an aligned display and a case of a piecewise
// definition each open with a numbered label, "Row 2:".  SRE does not always
// put a break ahead of one, and without it the last entry of one row runs
// into the label of the next.  The shape of the label is the same in each of
// SRE's locales, so it is matched by shape and not by its words.
const NUMBERED_LABEL_RE = /([^\s.;:,])\s+(?=\p{Lu}\p{L}*\s\d+\s?:)/gu;

// SRE reads the number of an equation as "Label open paren 4.1 close paren".
// A listener wants the number, as it is printed: "(4.1)".  English only.
const EQUATION_NUMBER_RE =
    /[\s.;,]*\bLabel[\s,]+open paren[\s,]+(.+?)[\s,]+close paren/g;

// PreTeXt sets every display as lines that can be aligned, so a display of a
// single equation is announced as "1 lines, Line 1:" ahead of the equation.
// The count and the label have the same shape in each of SRE's locales.
const SINGLE_LINE_RE = /^1\s\p{L}+[\s.;:,]+\p{Lu}\p{L}*\s1\s?:\s*/u;

// A line that continues an aligned derivation has nothing left of its
// relation, which SRE announces: "Line 2: blank, equals 3".  English only.
const BLANK_CELL_RE = /(\d\s?:)[\s,]+blank\b[\s,]*(?=\S)/g;

// The colon that ends a numbered label is barely a pause to a voice, and
// ahead of a number it is worse: "Row 1: 1" is read as a ratio, or as a time
// of day.  A period makes the label a statement of its own, "Row 1. 1, 2."
const LABEL_COLON_RE = /(\p{Lu}\p{L}*\s\d+)\s?:/gu;

// SRE marks a variable as a character to be named, which only its SSML
// records.  Read as plain text, the variable "a" is the article, "uh plus
// b", and in other languages "y" is the word for "and".  A voice names a
// capital standing alone, and SRE announces a true capital in words where
// it matters, so nothing is lost by it.
const CHARACTER_RE =
    /<say-as\b[^>]*\binterpret-as="character"[^>]*>\s*(\p{L})\s*<\/say-as>/gu;

// SRE does not mark every variable, the first entry of a row of a matrix
// for one, so an "a" standing alone is taken for the variable wherever it
// is.  In the languages SRE speaks, a lone "a" that is a word is said as
// the letter is, all but the English article, which SRE's own phrases
// never use.
const LONE_A_RE = /(?<![\p{L}\p{N}'’-])a(?![\p{L}\p{N}'’-])/gu;

// A voice takes an "A" for the article when the next word could follow
// one, capital or not: "A squared" is read as "uh squared", though "A
// equals" is read rightly.  Joined to that word by a hyphen, as the letter
// of "A-frame" is, it is always named, and no pause is heard.
const A_BEFORE_WORD_RE = /(?<![\p{L}\p{N}'’-])A\s+(?=[\p{L}\p{N}])/gu;

export function cleanMathSpeech(value) {
    if (!value) return null;
    value = value
        .replace(CHARACTER_RE, (match, letter) => letter.toUpperCase())
        .replace(LONE_A_RE, "A");
    const paused = value.replace(BREAK_RE, (match, milliseconds) =>
        ` ${breakPunctuation(Number(milliseconds))} `
    );
    // The other markup (<mark/>, <say-as>…</say-as>, <prosody>…</prosody>)
    // reduces to the text it wraps.
    const text = paused.replace(/<[^>]*>/g, " ");
    const stripped = text.replace(MATH_REGION_MARKER, "").trim();
    const speech = (stripped || text)
        .replace(EQUATION_NUMBER_RE, " ($1)")
        .replace(BLANK_CELL_RE, "$1 ")
        .replace(SPOKEN_COMMA_RE, ",")
        .replace(NUMBERED_LABEL_RE, "$1. ")
        .replace(PAUSE_RUN_RE, strongestPause)
        .replace(/\s+([.;,])/g, "$1")
        .replace(/\s+/g, " ")
        // A pause before anything is said, or after everything, is no pause.
        .replace(/^[.;,\s]+|[.;,\s]+$/g, "")
        .replace(SINGLE_LINE_RE, "")
        .replace(LABEL_COLON_RE, "$1.")
        .replace(A_BEFORE_WORD_RE, "A-");
    return (
        speech.replace(
            TRAILING_PUNCTUATION_RE,
            (match, word, number) =>
                TRAILING_PUNCTUATION[word.toLowerCase()] +
                (number ? ` ${number.trim()}` : "")
        ) || null
    );
}

// Attributes that can hold speech, in order of preference.  MathJax 4 puts
// SRE's SSML rendering in `data-semantic-speech` and a copy with no markup
// in `data-semantic-speech-none`.  The SSML comes first because it alone
// records where the pauses fall; `aria-label` is where other builds of
// MathJax leave plain speech.
const SPEECH_ATTRIBUTES = [
    "data-semantic-speech",
    "aria-label",
    "data-semantic-speech-none",
];

// The container's own value first, then the outermost descendant carrying
// the attribute.  querySelector walks in document order, so that descendant
// is the top of the expression rather than one of its sub-expressions.
function speechAttribute(el, attribute) {
    const own = el.getAttribute(attribute);
    if (own) return own;
    const node = el.querySelector(`[${attribute}]`);
    return (node && node.getAttribute(attribute)) || null;
}

/**
 * Read the speech text already present for one typeset expression.
 *
 * Where it lives varies by MathJax version and configuration; MathJax 4
 * attaches SRE's output to the mjx-container's subtree (alongside
 * `data-speech-attached`), while other builds use `aria-label` directly.
 * Assistive MathML is off by default in v4, so that branch usually finds
 * nothing.  Returns null when no speech exists yet.
 */
export function readMathSpeech(el) {
    for (const attribute of SPEECH_ATTRIBUTES) {
        const raw = speechAttribute(el, attribute);
        if (raw) return cleanMathSpeech(raw);
    }

    // Assistive MathML, when a publisher has turned it back on.  Only
    // @alttext is usable: the MathML text content is bare glyphs, which is
    // exactly the garbled reading this feature exists to avoid.
    const mml = el.querySelector("mjx-assistive-mml math");
    const alt = mml && mml.getAttribute("alttext");
    return alt ? cleanMathSpeech(alt) : null;
}

// Memoized so the wait is paid at most once per page: a page with no MathJax
// at all would otherwise poll out its full deadline on every play.
let mathTypeset = null;

/**
 * Resolve once MathJax has finished its initial typesetting — or immediately,
 * on a page that has no MathJax.
 *
 * Collection identifies math purely by the presence of mjx-container
 * elements, which do not exist before typesetting: run too early and every
 * expression is collected as ordinary text and read out as raw LaTeX.  A
 * reader clicking play is always late enough for this to be settled; the
 * auto-continue path, which starts at DOMContentLoaded, is not.
 *
 * MathJax is loaded asynchronously and the `window.MathJax` present at parse
 * time is only the configuration object — `startup` is grafted on later — so
 * the promise has to be waited *for* before it can be waited *on*.
 */
export function whenMathTypeset(timeoutMs = 10000) {
    if (mathTypeset) return mathTypeset;
    mathTypeset = (async () => {
        // No configuration object at all: this page never asked for MathJax.
        if (!window.MathJax) return;
        const deadline = Date.now() + timeoutMs;
        while (!(window.MathJax.startup && window.MathJax.startup.promise)) {
            if (Date.now() >= deadline) return;
            await new Promise((r) => setTimeout(r, 50));
        }
        // Never let a MathJax failure hang the reader: the collector degrades
        // to reading whatever is in the DOM, which is the old behaviour.
        await Promise.race([
            window.MathJax.startup.promise.catch(() => {}),
            new Promise((r) => setTimeout(r, Math.max(0, deadline - Date.now()))),
        ]);
    })();
    return mathTypeset;
}

/**
 * Resolve speech text for one mjx-container, waiting briefly if MathJax's
 * speech worker has not finished with this expression yet.  Resolves to null
 * if nothing arrives in time; the caller substitutes the localized
 * "equation" announcement so a reader hears something either way.
 */
function resolveMathSpeech(el, timeoutMs) {
    const direct = readMathSpeech(el);
    if (direct) {
        return Promise.resolve(direct);
    }
    return new Promise((resolve) => {
        let done = false;
        const finish = (value) => {
            if (done) return;
            done = true;
            observer.disconnect();
            clearTimeout(timer);
            resolve(value);
        };
        // Speech generation runs in a web worker and patches the container
        // after typesetting, so watch the whole subtree, not just the
        // container's own attributes.
        const observer = new MutationObserver(() => {
            const speech = readMathSpeech(el);
            if (speech) finish(speech);
        });
        observer.observe(el, {
            attributes: true,
            childList: true,
            subtree: true,
        });
        const timer = setTimeout(() => finish(readMathSpeech(el)), timeoutMs);
    });
}

/**
 * Collect the readable blocks of `root` (usually #ptx-content).
 *
 * opts:
 *   strings         stringId → localized text (for the equation fallback)
 *   mathTimeoutMs   how long to wait for a missing aria-label (default 3000)
 *
 * Returns a Promise of the blocks array; async only because math speech may
 * need a brief wait on freshly loaded pages.
 */
export async function collect(root, opts = {}) {
    const strings = opts.strings || {};
    const mathTimeoutMs = opts.mathTimeoutMs || 3000;
    // Before walking the DOM at all: an untypeset page has no math in it to
    // find.  Resolves instantly once MathJax has run, so this costs a reader
    // who clicks play nothing.
    await whenMathTypeset();
    const blocks = [];
    const pendingMath = [];

    // The block currently accumulating inline tokens, or null.
    let current = null;

    const flush = () => {
        if (current && current.tokens.some(isSpeakable)) {
            blocks.push(current);
        }
        current = null;
    };
    // Punctuation alone says nothing: the period that follows a footnote
    // mark at the end of a sentence is a block to itself once the footnote
    // has been taken out of the sentence around it.
    const isSpeakable = (t) =>
        t.kind !== "text" || /[^\s\p{P}]/u.test(t.value);

    // A break between words that no white space in the document records.
    const wordBreak = () => {
        if (current) current.tokens.push({ kind: "text", value: " ", node: null });
    };

    const ensureBlock = (el, ctx) => {
        if (!current) {
            current = { el, tokens: [], path: ctx.path, summary: ctx.summary };
        }
    };

    /**
     * ctx carries position in the tree down the walk:
     *   path      ancestry so far (nodes.js descriptors), root first
     *   summary   inside an aside's always-read title
     *   closed    inside a closed <details>, so the visibility gate is off
     *   runestone inside a rendered interactive exercise, so its controls
     *             are skipped and its nested containers announce nothing
     */
    const visit = (node, blockEl, ctx) => {
        if (node.nodeType === Node.TEXT_NODE) {
            if (node.nodeValue.trim() !== "") {
                ensureBlock(blockEl, ctx);
                const previous = current.tokens[current.tokens.length - 1];
                if (previous && previous.node && visiblyApart(previous.node, node)) {
                    wordBreak();
                }
                current.tokens.push({ kind: "text", value: node.nodeValue, node });
            } else if (current) {
                // White space between two elements is the only record that
                // their words are apart, so it is kept for the segmenter.
                current.tokens.push({ kind: "text", value: node.nodeValue, node });
            }
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const el = node;

        if (el.matches(SKIP_SELECTOR)) return;
        // Content in a collapsed <details> is hidden only because the reader
        // has not clicked yet — exactly the content the aside modes exist to
        // reach — so the visibility gate is suspended below one.  Genuinely
        // hidden material is still excluded by SKIP_SELECTOR above.
        if (!ctx.closed && !isElementVisible(el)) return;

        const descriptor = nodeDescriptor(el);
        if (descriptor) {
            ctx = { ...ctx, path: ctx.path.concat(descriptor) };
        }
        if (el.tagName === "DETAILS" && !el.open) {
            ctx = { ...ctx, closed: true };
        }
        if (el.tagName === "SUMMARY") {
            ctx = { ...ctx, summary: true };
        }

        // A footnote's clickable summary is a bare superscript numeral, which
        // reads as a stray "one" in the middle of a sentence.  PreTeXt already
        // renders the localized, numbered name into the tooltip ("Footnote
        // 3.1"), so speak that instead of the numeral.
        if (el.matches(".ptx-footnote__number")) {
            const label = (el.getAttribute("title") || "").trim();
            if (label) {
                flush();
                ensureBlock(el, ctx);
                current.tokens.push({ kind: "text", value: label, node: null, el });
                flush();
                return;
            }
        }

        // Runestone interactive exercises.  Handled before the announce list
        // so a rendered component is *entered* for its prose; the code and
        // table rules below then still apply to what is found inside it.
        if (!ctx.runestone && el.matches(RUNESTONE_SELECTOR)) {
            if (el.matches(RUNESTONE_READY) || el.querySelector(RUNESTONE_READY)) {
                flush();
                const kind = runestoneKind(el, strings);
                if (kind) {
                    blocks.push({
                        el,
                        tokens: [{ kind: "text", value: kind, node: null, el }],
                        path: ctx.path,
                        summary: ctx.summary,
                    });
                }
                ctx = { ...ctx, runestone: true };
            } else if (
                el.matches(RUNESTONE_UNBUILT) ||
                el.querySelector(RUNESTONE_UNBUILT)
            ) {
                flush();
                blocks.push({
                    el,
                    tokens: [
                        {
                            kind: "announce",
                            stringId: "read-aloud-skip-interactive",
                            el,
                        },
                    ],
                    path: ctx.path,
                    summary: ctx.summary,
                });
                return;
            }
            // Neither: a container Runestone left empty of any component.
            // Nothing special to do, so fall through and walk it normally.
        }

        if (ctx.runestone && el.matches(RUNESTONE_CONTROL_SELECTOR)) return;

        // Announce-and-skip categories
        for (const { selector, stringId } of ANNOUNCE_SELECTORS) {
            if (el.matches(selector)) {
                // An empty one is a pane waiting to be filled, not content
                // being passed over — every ActiveCode ships with a blank
                // output <pre>, and saying "Code. Skipping." over it twice
                // per exercise is worse than saying nothing.
                if (isEmptyOfContent(el)) return;
                flush();
                blocks.push({
                    el,
                    tokens: [{ kind: "announce", stringId, el }],
                    path: ctx.path,
                    summary: ctx.summary,
                });
                return;
            }
        }

        // Typeset math: a token in the current block; display math becomes
        // its own block so it is spoken with a natural pause around it.
        if (el.tagName === "MJX-CONTAINER") {
            const display = el.getAttribute("display") === "true";
            if (display) flush();
            ensureBlock(display ? el : blockEl, ctx);
            const token = { kind: "math", speech: "", display, el };
            current.tokens.push(token);
            pendingMath.push(token);
            if (display) flush();
            return;
        }

        // Images speak their alt text (part of visual reading).  Alt text is
        // written to stand in for a picture, not to be read as prose, so it
        // is introduced rather than spliced silently into the sentence around
        // it — otherwise a listener cannot tell where the author's sentence
        // stopped and the description of the picture began.
        if (el.tagName === "IMG") {
            const alt = (el.getAttribute("alt") || "").trim();
            if (alt) {
                const label = strings["read-aloud-image-alt"];
                ensureBlock(blockEl, ctx);
                current.tokens.push({
                    kind: "text",
                    value: label ? `${label} ${alt}` : alt,
                    node: null,
                    el,
                });
            }
            return;
        }

        // A container read block by block, whether one PreTeXt is known to
        // write or one that is simply laid out on lines of its own.
        if (
            el.matches(HEADING_SELECTOR) ||
            el.matches(CONTAINER_SELECTOR) ||
            isLaidOutAsBlock(el)
        ) {
            flush();
            const marker = listItemMarker(el);
            if (marker) {
                ensureBlock(el, ctx);
                current.tokens.push({ kind: "text", value: marker, node: null, el });
            }
            for (const child of readingOrder(el)) visit(child, el, ctx);
            flush();
            return;
        }

        // The number of a heading, and the pause that sets it off from the
        // title: a period, as PreTeXt itself ends a number with no title.
        if (el.matches(".codenumber")) {
            for (const child of el.childNodes) visit(child, blockEl, ctx);
            if (current && numberWantsPause(el)) {
                current.tokens.push({ kind: "text", value: ".", node: null, el });
            }
            return;
        }

        // Inline code that is one tag, or one attribute, is spoken as its name.
        // The token keeps the node, and where the name starts in it, so the
        // highlight falls on the name.
        if (el.matches("code.code-inline") && el.childNodes.length === 1) {
            const node = el.firstChild;
            const tag = node.nodeType === Node.TEXT_NODE && markupName(node.nodeValue);
            if (tag) {
                ensureBlock(blockEl, ctx);
                const previous = current.tokens[current.tokens.length - 1];
                if (previous && previous.node && visiblyApart(previous.node, node)) {
                    wordBreak();
                }
                current.tokens.push({
                    kind: "text",
                    value: tag.name,
                    node,
                    offset: tag.offset,
                });
                return;
            }
        }

        // A line break parts the words on either side of it.
        if (el.tagName === "BR") {
            wordBreak();
            return;
        }

        // Anything else is inline: descend with the same block.
        for (const child of el.childNodes) visit(child, blockEl, ctx);
    };

    visit(root, root, {
        path: [],
        summary: false,
        closed: false,
        runestone: false,
    });
    flush();

    // Resolve math speech in parallel under a shared deadline.
    let fallbackCount = 0;
    await Promise.all(
        pendingMath.map(async (token) => {
            const speech = await resolveMathSpeech(token.el, mathTimeoutMs);
            if (!speech) fallbackCount++;
            token.speech =
                speech ||
                strings["read-aloud-equation-fallback"] ||
                "equation";
        })
    );
    if (fallbackCount) {
        // Every expression reading as "equation" means MathJax produced no
        // speech at all — worth saying out loud, since the page otherwise
        // reads perfectly well and the cause is invisible.
        console.warn(
            `PreTeXt read-aloud: no MathJax speech text for ${fallbackCount} of ` +
            `${pendingMath.length} expression(s); reading the fallback instead. ` +
            `Run PTXReadAloud.debugMath() to see what MathJax produced.`
        );
    }

    return blocks;
}
