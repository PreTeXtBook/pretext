/*******************************************************************************
 * Unit tests for the collector's element-level decisions.
 *
 * Run from the repository root with:
 *     node --test js/src/read-aloud/test/*.test.js
 *
 * The full walk needs a live DOM (and, for Runestone components, Runestone's
 * own JavaScript to have rewritten the page), so it is exercised by hand
 * against the sample book rather than here.  What *is* testable without a
 * browser are the per-element judgements the walk defers to, so those are the
 * ones pinned down below.  Plain objects stand in for elements, as in
 * nodes.test.js; the class names and captions are copied from real rendered
 * Runestone output.
 ******************************************************************************/

import { test } from "node:test";
import assert from "node:assert/strict";
import {
    isEmptyOfContent,
    listItemMarker,
    markupName,
    numberWantsPause,
    readingOrder,
    runestoneKind,
} from "../collector.js";

const STRINGS = {
    "read-aloud-interactive-kind": "{kind} exercise.",
    "read-aloud-interactive": "Interactive exercise.",
};

// A stand-in element: `caption` is what querySelector(".runestone_caption")
// finds, if anything.
const component = (caption) => ({
    querySelector: (sel) =>
        sel === ".runestone_caption" && caption !== null
            ? { textContent: caption }
            : null,
});

test("a component announces the name Runestone rendered for it", () => {
    assert.equal(
        runestoneKind(component("Multiple Choice"), STRINGS),
        "Multiple Choice exercise."
    );
    assert.equal(
        runestoneKind(component("Fill in the Blank"), STRINGS),
        "Fill in the Blank exercise."
    );
});

test("the caption is trimmed and its whitespace collapsed", () => {
    // Runestone lays the caption out across several source lines.
    assert.equal(
        runestoneKind(component("\n  Drag-N-Drop\n"), STRINGS),
        "Drag-N-Drop exercise."
    );
});

test("a component with no caption falls back to the generic name", () => {
    // The newer <matching> component renders none.
    assert.equal(runestoneKind(component(null), STRINGS), "Interactive exercise.");
    assert.equal(runestoneKind(component("   "), STRINGS), "Interactive exercise.");
});

test("without strings the announcement is the bare caption, never a key", () => {
    assert.equal(runestoneKind(component("Parsons")), "Parsons");
    assert.equal(runestoneKind(component(null)), null);
});

// isEmptyOfContent guards the announce-and-skip categories: every ActiveCode
// ships with an output <pre> that stays empty until the reader runs the
// program, and announcing "Code. Skipping." over it is noise.
const el = (text, media = false) => ({
    textContent: text,
    matches: () => false,
    querySelector: () => (media ? {} : null),
});

test("an element with no text and no media has nothing to announce", () => {
    assert.equal(isEmptyOfContent(el("")), true);
    assert.equal(isEmptyOfContent(el("\n   \n")), true);
});

test("an element with text is never judged empty", () => {
    assert.equal(isEmptyOfContent(el("print('hi')")), false);
});

test("media counts as content even though it carries no text", () => {
    // A figure holding only an image, or a JSXGraph box whose canvas the
    // library has already inserted.
    assert.equal(isEmptyOfContent(el("", true)), false);
    // The media element itself, which contains nothing at all.
    assert.equal(
        isEmptyOfContent({
            textContent: "",
            matches: (sel) => sel.includes("iframe"),
            querySelector: () => null,
        }),
        false
    );
});

// readingOrder decides where a caption is heard.  PreTeXt sets a figure's
// caption below its image, so by ear the alt text would otherwise arrive
// before the listener knows what is being described.
const container = (children, caption = null) => ({
    childNodes: children,
    querySelector: (sel) => (sel === ":scope > figcaption" ? caption : null),
});

test("a figure's caption is heard before the image it captions", () => {
    const caption = "figcaption";
    const image = "image-box";
    const order = readingOrder(container([image, caption], caption));
    assert.deepEqual(order, [caption, image]);
});

test("a caption already on top stays where it is", () => {
    // Tables, listings and named lists caption above the content already.
    const caption = "figcaption";
    const tabular = "tabular";
    assert.deepEqual(
        readingOrder(container([caption, tabular], caption)),
        [caption, tabular]
    );
});

test("a container with no caption of its own is left alone", () => {
    // Including a "sidebyside" whose captions all belong to its panels: the
    // direct-child query finds none, so the panels keep their own order.
    const children = ["panel", "panel", "panel"];
    assert.deepEqual(readingOrder(container(children)), children);
});

// listItemMarker supplies the marker a browser draws beside a list item,
// which is not in the document for the walk to find.
const orderedList = (style, count, start = null) => {
    const list = {
        tagName: "OL",
        classList: { contains: (name) => name === style },
        getAttribute: (name) => (name === "start" ? start : null),
        children: [],
    };
    for (let i = 0; i < count; i++) {
        list.children.push({ tagName: "LI", parentElement: list });
    }
    return list;
};

test("an item of a numbered list is announced by its number", () => {
    const list = orderedList("decimal", 3);
    assert.deepEqual(list.children.map(listItemMarker), ["1.", "2.", "3."]);
});

test("a lettered item is announced by a capital letter", () => {
    const list = orderedList("lower-alpha", 28);
    assert.equal(listItemMarker(list.children[0]), "A.");
    assert.equal(listItemMarker(list.children[25]), "Z.");
    assert.equal(listItemMarker(list.children[27]), "AB.");
});

test("a roman numeral is announced as its number", () => {
    const list = orderedList("upper-roman", 4);
    assert.equal(listItemMarker(list.children[3]), "4.");
});

test("a list that starts at zero counts from zero", () => {
    const list = orderedList("decimal", 2, "0");
    assert.deepEqual(list.children.map(listItemMarker), ["0.", "1."]);
});

test("only an item of an ordered list has a marker to announce", () => {
    const bullets = orderedList("disc", 1);
    bullets.tagName = "UL";
    assert.equal(listItemMarker(bullets.children[0]), null);
    // An ordered list PreTeXt did not number, such as the search results.
    assert.equal(listItemMarker(orderedList("ptx-search-results", 1).children[0]), null);
    assert.equal(listItemMarker({ tagName: "DIV", parentElement: null }), null);
});

// numberWantsPause decides whether a heading's number is set off from what
// follows it.  The siblings are as PreTeXt writes a heading.
const span = (cls, next = null) => ({
    matches: (sel) => sel === `.${cls}`,
    nextElementSibling: next,
});
const codenumber = (text, next) => ({ textContent: text, nextElementSibling: next });

test("a number followed by a title is set off from it", () => {
    assert.equal(numberWantsPause(codenumber("4.1", span("space", span("title")))), true);
    // A theorem with no title, but a creator.
    assert.equal(numberWantsPause(codenumber("4.1", span("space", span("attribution")))), true);
});

test("a number that already ends, or ends the heading, gains nothing", () => {
    assert.equal(numberWantsPause(codenumber("4.16", span("period"))), false);
    assert.equal(numberWantsPause(codenumber("4.16", null)), false);
    assert.equal(numberWantsPause(codenumber("A.", span("space", span("title")))), false);
});

// markupName finds the element or attribute a piece of inline code names, so
// that its signs are not read out: "less than", "greater than", "at".
test("a tag is spoken as the name of its element", () => {
    assert.deepEqual(markupName("<image>"), { name: "image", offset: 1 });
    assert.deepEqual(markupName("<xi:include/>"), { name: "xi:include", offset: 1 });
    assert.deepEqual(markupName("<short-description />"), { name: "short-description", offset: 1 });
});

test("code that is not one whole tag is read as it is written", () => {
    assert.equal(markupName("a < b"), null);
    assert.equal(markupName("</p>"), null);
    assert.equal(markupName('<p xml:id="a">'), null);
    assert.equal(markupName("<p> and <li>"), null);
    assert.equal(markupName("<>"), null);
});

test("an attribute is spoken as its name", () => {
    assert.deepEqual(markupName("@width"), { name: "width", offset: 1 });
    assert.deepEqual(markupName("@xml:id"), { name: "xml:id", offset: 1 });
    assert.equal(markupName("user@example.org"), null);
    assert.equal(markupName("@"), null);
});
