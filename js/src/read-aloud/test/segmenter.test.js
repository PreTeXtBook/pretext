/*******************************************************************************
 * Unit tests for the read-aloud segmenter (pure IR → utterance plan).
 *
 * Run from the repository root (or anywhere) with:
 *     node --test js/src/read-aloud/test/
 *
 * These are the first JavaScript unit tests in core PreTeXt; they use Node's
 * built-in test runner so there is no framework dependency.
 ******************************************************************************/

import { test } from "node:test";
import assert from "node:assert/strict";
import {
    buildPlan,
    collapseWhitespace,
    sentenceBoundaries,
} from "../segmenter.js";
import { cleanMathSpeech } from "../collector.js";

// Convenience IR constructors
const text = (value) => ({ kind: "text", value });
const math = (speech, display = false) => ({ kind: "math", speech, display });
const announce = (stringId) => ({ kind: "announce", stringId });
const block = (...tokens) => ({ tokens });

//------------------------------------------------------------------
// collapseWhitespace

test("collapseWhitespace collapses runs and maps back to original offsets", () => {
    const { text: t, map } = collapseWhitespace("a  b\n\tc");
    assert.equal(t, "a b c");
    // 'c' in collapsed position 4 came from original position 6
    assert.equal(map[4], 6);
    assert.equal("a  b\n\tc"[map[2]], "b");
});

//------------------------------------------------------------------
// Sentence splitting

test("two plain sentences become two utterances", () => {
    const plan = buildPlan(
        [block(text("The dog barks. The cat meows."))],
        { locale: "en" }
    );
    assert.equal(plan.length, 2);
    assert.equal(plan[0].text, "The dog barks.");
    assert.equal(plan[1].text, "The cat meows.");
});

test("common abbreviations do not split sentences (Intl.Segmenter)", () => {
    const plan = buildPlan(
        [block(text("See Dr. Smith for details. Then rest."))],
        { locale: "en" }
    );
    assert.equal(plan.length, 2);
    assert.equal(plan[0].text, "See Dr. Smith for details.");
});

test("dotted initialisms do not split sentences", () => {
    // The final period of "e.g." is preceded by a lone letter, not by a word
    // in the abbreviation list, so it needs the shape rule to survive.
    for (const abbr of ["e.g.", "i.e.", "U.S."]) {
        const plan = buildPlan(
            [block(text(`As in ${abbr} Theorem 3.2, we are done. Then rest.`))],
            { locale: "en" }
        );
        assert.equal(plan.length, 2, `split inside ${abbr}`);
        assert.equal(plan[0].text, `As in ${abbr} Theorem 3.2, we are done.`);
    }
});

test("abbreviations after an opening bracket do not split sentences", () => {
    const plan = buildPlan(
        [block(text("A result (e.g. Theorem 3.2) holds. Then rest."))],
        { locale: "en" }
    );
    assert.equal(plan.length, 2);
    assert.equal(plan[0].text, "A result (e.g. Theorem 3.2) holds.");
});

test("the read-aloud demo abbreviation sentence stays whole", () => {
    const sentence =
        "The abbreviations in this one: see Dr. Smith, or e.g. Theorem 3.2, " +
        "or cf. Fig. 4 for details.";
    const plan = buildPlan([block(text(sentence))], { locale: "en" });
    assert.equal(plan.length, 1);
    assert.equal(plan[0].text, sentence);
});

test("the initials of a name do not split sentences", () => {
    const plan = buildPlan([
        block(text("Conrey, J. B. and D. W. Farmer, Mean values, Journal 24 no. 1 (1993). Next entry.")),
    ]);
    assert.deepEqual(
        plan.map((u) => u.text),
        ["Conrey, J. B. and D. W. Farmer, Mean values, Journal 24 no. 1 (1993).", "Next entry."]
    );
});

test("an abbreviation after a dash does not split the sentence", () => {
    const plan = buildPlan([block(text("―Dr. Seuss"))]);
    assert.equal(plan.length, 1);
});

test("a closing quotation mark stays with the sentence it closes", () => {
    const plan = buildPlan([
        block(text("« La liberté commence où l’ignorance finit. » Ensuite, autre chose.")),
    ], { locale: "fr" });
    assert.deepEqual(
        plan.map((u) => u.text),
        ["« La liberté commence où l’ignorance finit. »", "Ensuite, autre chose."]
    );
});

test("suppression does not swallow ordinary sentence ends", () => {
    // A single letter plus period is an ordinary end, not an initialism.
    const plan = buildPlan(
        [block(text("The unknown is x. Then we solve for y."))],
        { locale: "en" }
    );
    assert.equal(plan.length, 2);
    assert.equal(plan[0].text, "The unknown is x.");
});

test("regex fallback boundaries look reasonable", () => {
    // Exercise the fallback path directly (as if Intl.Segmenter were absent)
    const boundaries = sentenceBoundaries("One two. Three four! Five?", "en");
    // Either engine should find at least the two obvious boundaries
    assert.ok(boundaries.includes(9));
    assert.ok(boundaries.includes(21));
});

//------------------------------------------------------------------
// Math splicing

test("inline math mid-sentence yields a single spliced utterance", () => {
    const plan = buildPlan(
        [
            block(
                text("Consider the function "),
                math("f of x equals x squared"),
                text(" which opens upward.")
            ),
        ],
        { locale: "en" }
    );
    assert.equal(plan.length, 1);
    assert.equal(
        plan[0].text,
        "Consider the function f of x equals x squared which opens upward."
    );
    // The math token participates in the range map
    assert.ok(plan[0].ranges.some((r) => r.tokenIndex === 1 && r.start === undefined));
});

test("punctuation directly after math hugs the math speech", () => {
    const plan = buildPlan(
        [block(text("We define "), math("f of x"), text(". Then we continue."))],
        { locale: "en" }
    );
    assert.equal(plan[0].text, "We define f of x.");
    assert.equal(plan[1].text, "Then we continue.");
});

test("math at sentence start and end", () => {
    const plan = buildPlan(
        [block(math("x"), text(" is small but "), math("y"))],
        { locale: "en" }
    );
    assert.equal(plan.length, 1);
    assert.equal(plan[0].text, "x is small but y");
});

test("adjacent math tokens are separated by a space", () => {
    const plan = buildPlan(
        [block(math("alpha"), math("beta"))],
        { locale: "en" }
    );
    assert.equal(plan[0].text, "alpha beta");
});

test("periods inside math speech never split the sentence", () => {
    const plan = buildPlan(
        [
            block(
                text("The answer "),
                math("x equals 3.2. approximately"),
                text(" is small.")
            ),
        ],
        { locale: "en" }
    );
    assert.equal(plan.length, 1);
});

test("display math becomes its own utterance from its own block", () => {
    const plan = buildPlan(
        [
            block(text("We compute the following.")),
            block(math("integral from 0 to 1 of x squared d x", true)),
            block(text("The result is one third.")),
        ],
        { locale: "en" }
    );
    assert.equal(plan.length, 3);
    assert.equal(plan[1].text, "integral from 0 to 1 of x squared d x");
    assert.deepEqual(plan[1].ranges, [{ tokenIndex: 0 }]);
});

//------------------------------------------------------------------
// Announcements

test("announce tokens become localized announcement utterances", () => {
    const plan = buildPlan(
        [block(announce("read-aloud-skip-table"))],
        { strings: { "read-aloud-skip-table": "Table. Skipping." } }
    );
    assert.equal(plan.length, 1);
    assert.equal(plan[0].kind, "announce");
    assert.equal(plan[0].text, "Table. Skipping.");
});

test("announce token without a string falls back to its id", () => {
    const plan = buildPlan([block(announce("read-aloud-skip-code"))], {});
    assert.equal(plan[0].text, "read-aloud-skip-code");
});

test("announce token splits a mixed block", () => {
    const plan = buildPlan(
        [block(text("Before."), announce("read-aloud-skip-code"), text("After."))],
        { locale: "en", strings: { "read-aloud-skip-code": "Code. Skipping." } }
    );
    assert.deepEqual(
        plan.map((u) => u.text),
        ["Before.", "Code. Skipping.", "After."]
    );
});

//------------------------------------------------------------------
// Length clamping

test("over-long sentences are clamped at clause boundaries", () => {
    const clause = "we continue the argument with great care and patience";
    const long = Array(8).fill(clause).join(", ") + ".";
    assert.ok(long.length > 250);
    const plan = buildPlan([block(text(long))], { locale: "en" });
    assert.ok(plan.length > 1, "long sentence should be split");
    for (const u of plan) {
        assert.ok(u.text.length <= 250, `chunk too long: ${u.text.length}`);
    }
    // Chunks reassemble the original (modulo the collapsed join spaces)
    assert.equal(plan.map((u) => u.text).join(" "), long);
});

test("clamping never bisects a math span", () => {
    const mathSpeech = "a very long spoken form of an expression " +
        "that goes on and on and on for quite a while indeed";
    const plan = buildPlan(
        [
            block(
                text("Start of a sentence that runs long "),
                math(mathSpeech),
                text(" and then keeps going with more prose after the mathematics ".repeat(4))
            ),
        ],
        { locale: "en", maxLength: 80 }
    );
    // The full math speech text must appear intact in exactly one utterance
    const containing = plan.filter((u) => u.text.includes(mathSpeech));
    assert.equal(containing.length, 1);
});

test("over-long math speech is cut at the pauses it marks", () => {
    const lines = [];
    for (let i = 1; i <= 12; i++) {
        lines.push(`Line ${i}. x squared plus y squared equals z squared`);
    }
    const plan = buildPlan([block(math(`12 lines. ${lines.join(". ")}`, true))], {
        maxLength: 120,
    });
    assert.ok(plan.length > 1);
    for (const utterance of plan) {
        assert.ok(utterance.text.length <= 120);
        // Each chunk opens with a label and never ends on one.
        assert.match(utterance.text, /^(12 lines\. )?Line \d+\. x/);
        assert.doesNotMatch(utterance.text, /Line \d+\.$/);
    }
});

//------------------------------------------------------------------
// Range-map integrity

test("text ranges index real substrings of the original token values", () => {
    const tokens = [
        text("First sentence here.  Second\n sentence, with  a clause."),
        math("x plus y"),
        text(" Tail text."),
    ];
    const plan = buildPlan([block(...tokens)], { locale: "en" });
    for (const u of plan) {
        for (const r of u.ranges) {
            if (r.start === undefined) continue;
            const original = tokens[r.tokenIndex].value;
            const slice = original.slice(r.start, r.end);
            // Every mapped slice must appear in the utterance text once
            // whitespace is normalized the same way.
            const normalized = slice.replace(/\s+/g, " ").trim();
            assert.ok(
                u.text.includes(normalized),
                `range slice "${normalized}" not in utterance "${u.text}"`
            );
        }
    }
});

test("ranges of one utterance stay within its sentence", () => {
    const t = text("Alpha beta. Gamma delta.");
    const plan = buildPlan([block(t)], { locale: "en" });
    assert.equal(plan.length, 2);
    const [u1, u2] = plan;
    const slice1 = t.value.slice(u1.ranges[0].start, u1.ranges[0].end);
    const slice2 = t.value.slice(u2.ranges[0].start, u2.ranges[0].end);
    assert.equal(slice1.trim(), "Alpha beta.");
    assert.equal(slice2.trim(), "Gamma delta.");
});

//------------------------------------------------------------------
// Math speech cleanup (SRE's screen-reader region marker)

test("trailing math region marker is stripped", () => {
    assert.equal(
        cleanMathSpeech("f of x equals x squared, math"),
        "f of x equals x squared"
    );
    assert.equal(cleanMathSpeech("x plus y math"), "x plus y");
    assert.equal(cleanMathSpeech("x plus y, Math."), "x plus y");
});

test("cleanup leaves ordinary speech untouched", () => {
    assert.equal(cleanMathSpeech("x squared plus y squared"), "x squared plus y squared");
    // "mathematics" must not be mistaken for the marker
    assert.equal(cleanMathSpeech("the set of all mathematics"), "the set of all mathematics");
});

test("cleanup never empties a speech string", () => {
    assert.equal(cleanMathSpeech("math"), "math");
});

test("cleanup normalizes whitespace and handles empties", () => {
    assert.equal(cleanMathSpeech("x  plus\n y, math"), "x plus y");
    assert.equal(cleanMathSpeech(""), null);
    assert.equal(cleanMathSpeech(null), null);
});

test("SSML markup is reduced to the text it wraps and its pauses", () => {
    // speechSynthesis has no SSML support and would read the tags aloud.
    const ssml =
        '<mark name="0"/> <say-as interpret-as="character">f</say-as> ' +
        '<mark name="9"/> of <mark name="2"/> ' +
        '<say-as interpret-as="character">x</say-as> <break time="250ms"/> ' +
        '<mark name="4"/> equals <mark name="5"/> ' +
        '<say-as interpret-as="character">x</say-as> <mark name="6"/> squared';
    assert.equal(cleanMathSpeech(ssml), "F of X, equals X squared");
});

test("a variable is named, and not read as a word", () => {
    assert.equal(
        cleanMathSpeech(
            '<say-as interpret-as="character">a</say-as> plus ' +
            '<say-as interpret-as="character">b</say-as>'
        ),
        "A-plus B"
    );
    // A capital is the same trouble, and the hyphen the same cure.
    assert.equal(cleanMathSpeech("A equals B"), "A-equals B");
    // Nothing to join to: the letter ends the speech, or a pause follows it.
    assert.equal(cleanMathSpeech("negative a"), "negative A");
    assert.equal(cleanMathSpeech('a <break time="250ms"/> b'), "A, b");
    // An unmarked "a" is the variable too; other letters need no help.
    assert.equal(cleanMathSpeech("Row 1: a plus 1 b"), "Row 1. A-plus 1 b");
    assert.equal(cleanMathSpeech("alpha plus a-b"), "alpha plus a-b");
});

test("markup-only speech yields null rather than an empty utterance", () => {
    assert.equal(cleanMathSpeech('<mark name="0"/> <break time="250ms"/>'), null);
});

test("spoken trailing punctuation becomes real punctuation", () => {
    // PreTeXt absorbs the punctuation after inline math into the expression,
    // so SRE says the word; the voice should pause instead.
    assert.equal(
        cleanMathSpeech("f of x equals x squared comma, math"),
        "f of x equals x squared,"
    );
    assert.equal(cleanMathSpeech("x period"), "x.");
    assert.equal(cleanMathSpeech("y semicolon"), "y;");
});

// The pauses of an expression, as MathJax 4 marks them.
test("a break in the speech becomes punctuation a voice pauses at", () => {
    assert.equal(
        cleanMathSpeech(
            '<mark name="13"/> the 2 by 2 matrix <break time="750ms"/> ' +
            '<mark name="3"/> Row 1: 1 <break time="250ms"/> <mark name="5"/> 2 ' +
            '<mark name="8"/> Row 2: 3 <break time="250ms"/> <mark name="10"/> 4'
        ),
        "the 2 by 2 matrix. Row 1. 1, 2. Row 2. 3, 4"
    );
});

test("a numbered label is set off from what precedes it", () => {
    // No break at all ahead of "Row 2:", so the plain rendering runs on.
    assert.equal(
        cleanMathSpeech("the 2 by 2 matrix Row 1: a b Row 2: c d"),
        "the 2 by 2 matrix. Row 1. A-b. Row 2. c d"
    );
});

test("a break beside punctuation leaves one mark, the stronger", () => {
    assert.equal(
        cleanMathSpeech('2 lines <break time="250ms"/> Line 1: x'),
        "2 lines, Line 1. x"
    );
    assert.equal(
        cleanMathSpeech('0 <break time="750ms"/> <break time="250ms"/> 1'),
        "0. 1"
    );
});

test("the author's punctuation replaces a break at the end", () => {
    assert.equal(
        cleanMathSpeech('Row 2: 3 <break time="250ms"/> 4 <break time="750ms"/> comma'),
        "Row 2. 3, 4,"
    );
    assert.equal(cleanMathSpeech('x squared <break time="250ms"/>'), "x squared");
});

test("a spoken comma inside an expression becomes a pause", () => {
    assert.equal(cleanMathSpeech("the set 1 comma 2 comma 3"), "the set 1, 2, 3");
    assert.equal(cleanMathSpeech("x comma y period"), "x, y.");
});

test("the number of an equation is spoken as it is printed", () => {
    assert.equal(
        cleanMathSpeech("a squared equals c squared Label, open paren, 7.5, close paren"),
        "A-squared equals c squared (7.5)"
    );
    // The period PreTeXt absorbed still ends the equation, ahead of the number.
    assert.equal(
        cleanMathSpeech(
            'equals f of x <break time="250ms"/> period Label ' +
            '<break time="250ms"/> open paren <break time="250ms"/> 4.1 ' +
            '<break time="250ms"/> close paren'
        ),
        "equals f of x. (4.1)"
    );
});

test("a display of one line is not announced as lines", () => {
    assert.equal(
        cleanMathSpeech('1 lines <break time="250ms"/> Line 1: A <break time="250ms"/> equals B'),
        "A, equals B"
    );
    assert.equal(
        cleanMathSpeech("2 lines Line 1: A equals B Line 2: blank equals C"),
        "2 lines. Line 1. A-equals B. Line 2. equals C"
    );
});

test("non-English locales keep their own rendering", () => {
    assert.equal(cleanMathSpeech("f de x égale x carré virgule"), "f de x égale x carré virgule");
});

//------------------------------------------------------------------
// Degenerate input

test("empty and whitespace-only blocks yield no utterances", () => {
    const plan = buildPlan(
        [block(text("   \n  ")), block(), block(text(""))],
        { locale: "en" }
    );
    assert.deepEqual(plan, []);
});

test("math with empty speech is dropped rather than spoken as garbage", () => {
    const plan = buildPlan(
        [block(text("Before "), math(""), text(" after."))],
        { locale: "en" }
    );
    assert.equal(plan.length, 1);
    assert.equal(plan[0].text, "Before after.");
});

//------------------------------------------------------------------
// Text nodes that meet

// A text token as the collector makes it from a node of the document.
const node = (value) => ({ kind: "text", value, node: {} });
// The collector's own record of a break between words.
const wordBreak = () => ({ kind: "text", value: " ", node: null });

test("text nodes that meet inside a word are joined without a space", () => {
    const plan = buildPlan([
        block(node("For "), node("L"), node("a"), node("T"), node("e"), node("X"), node(", see ("), node("edges"), node(").")),
    ]);
    assert.equal(plan[0].text, "For LaTeX, see (edges).");
});

test("text nodes with white space between them stay apart", () => {
    const plan = buildPlan([
        block(node("Theorem"), node(" "), node("2.1"), node(" (Newton)")),
    ]);
    assert.equal(plan[0].text, "Theorem 2.1 (Newton)");
});

test("text nodes found apart on the page are set off, but not from punctuation", () => {
    const plan = buildPlan([
        block(node("Keywords"), wordBreak(), node("samples ("), wordBreak(), node("code"), wordBreak(), node(").")),
    ]);
    assert.equal(plan[0].text, "Keywords samples (code).");
});

test("white space of the document stands beside a bracket", () => {
    const plan = buildPlan([
        block(node("brackets ("), wordBreak(), node("["), wordBreak(), node(" and "), wordBreak(), node("]"), wordBreak(), node(") are")),
    ]);
    assert.equal(plan[0].text, "brackets ([ and ]) are");
});
