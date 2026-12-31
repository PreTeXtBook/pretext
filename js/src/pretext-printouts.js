/*******************************************************************************
 * pretext-printouts.js
 *******************************************************************************
 * Logic for HTML print previews: paginating a worksheet/handout (or a
 * project-like standalone printout) into `.onepage` sections, fitting
 * workspace (blank writing space) to the page, headers/footers, footnotes,
 * and the hide-hint/answer/solution controls used on the print preview page.
 *
 * Split out of pretext_add_on.js so this large, self-contained subsystem has
 * its own file. Bundled into pretext-core.js by jsbuilder.mjs; see js/src/pretext-core.js.
 *
 * Homepage: pretextbook.org
 * Repository: https://github.com/PreTeXtBook/JS_core
 ******************************************************************************/

// The new method for creating pages and adjusting workspace //

// The element being previewed.  Usually a worksheet or handout section, but a
// project-like block with workspace that lives outside any worksheet/handout
// is previewed as a printout in its own right, in which case this is the
// project's <article>.  loadPrintout() tags whichever it is with "printout",
// which is also the hook the print stylesheet keys on, so nothing downstream
// has to care which kind of element it got.
function getPrintout() {
    return document.querySelector('.printout');
}

// On screen the printout is laid out at the full width of the paper and then
// scaled down to fit a window narrower than that (see fitPrintoutToWindow()),
// so the text wraps exactly as it will on the sheet whatever the window.  The
// scaling is a transform, which leaves the layout alone: offsetHeight and
// computed styles still report the paper's own pixels.  A bounding rectangle
// does not -- it reports the box as drawn -- so its numbers cannot be compared
// with those, nor written back as a length.
//
// This is how much the printout is drawn scaled by: 1 at full size and in
// print.  Read off the printout itself, as drawn width over laid out width, so
// it holds however the scaling came about.
function printoutScale() {
    const printout = getPrintout();
    if (!printout || !printout.offsetWidth) {
        return 1;
    }
    return printout.getBoundingClientRect().width / printout.offsetWidth || 1;
}

// The bounding rectangle of an element inside the printout, in the pixels the
// printout is laid out in rather than those it is drawn in.  Use this in place
// of getBoundingClientRect() for anything measured against offset heights or
// lengths from the stylesheet.  The printout scales about its top left corner,
// so that corner is the fixed point the rectangle is scaled back from.
function layoutRect(element) {
    const rect = element.getBoundingClientRect();
    const scale = printoutScale();
    if (scale === 1) {
        return rect;
    }
    const origin = getPrintout().getBoundingClientRect();
    return new DOMRect(
        origin.left + (rect.left - origin.left) / scale,
        origin.top + (rect.top - origin.top) / scale,
        rect.width / scale,
        rect.height / scale
    );
}

// The room kept clear on each side of the sheet in a window too narrow for it,
// in pixels: enough for the drop shadow the stylesheet gives a page.
const PRINTOUT_GUTTER = 36;

// Scale the printout to fit the window.  The stylesheet does the scaling, from
// two custom properties set here on the root element: the scale, and the
// height the scaled printout no longer fills, which a transform leaves behind
// as blank space below it.  Never more than 1, so a wide window shows the sheet
// at its true size.
function fitPrintoutToWindow() {
    const printout = getPrintout();
    if (!printout || !printout.offsetWidth) {
        return;
    }
    const root = document.documentElement;
    // The width the page is laid out in, which does not change when a reader
    // zooms in on a phone, where window.innerWidth may.  The stylesheet keeps
    // room for a scrollbar whether or not one is shown, and the root element's
    // box leaves that room out, so this does not change with the height the
    // slack below gives the page.  (root.clientWidth would: it leaves out only
    // a scrollbar that is shown.)
    const available = root.getBoundingClientRect().width - 2 * PRINTOUT_GUTTER;
    const scale = Math.max(0.1, Math.min(1, available / printout.offsetWidth));
    const properties = {
        '--ptx-printout-scale': String(scale),
        '--ptx-printout-slack': `${(scale - 1) * printout.offsetHeight}px`,
    };
    // Written only when changed, since every write restyles the whole page and
    // a window being resized calls this on every frame.
    for (const [name, value] of Object.entries(properties)) {
        if (root.style.getPropertyValue(name) !== value) {
            root.style.setProperty(name, value);
        }
    }
}

// Keep the printout fitted as the window is resized, and as the printout
// itself changes size: a different paper size, pages added or removed.  Only
// the printout is observed.  Its laid out size is the paper's, which the scale
// and the slack do not change, so fitting it never sets off another
// observation; the page around it changes height with every new scale.
function watchPrintoutFit() {
    fitPrintoutToWindow();
    window.addEventListener('resize', fitPrintoutToWindow);
    if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(fitPrintoutToWindow).observe(getPrintout());
    }
}

// Unwrap section.paragraphs containers so their children flow directly
// into the parent, enabling CSS page breaks between the inner elements.
function flattenParagraphsSections(printout) {
    const paragraphsSections = printout.querySelectorAll('section.paragraphs');
    paragraphsSections.forEach(section => {
        const parent = section.parentNode;
        // The wrapper is about to go, so the heading keeps a record of what it
        // titled.  The print stylesheet sizes it by this class, since its
        // level (h3, h4, ...) follows the printout's depth in the document.
        const heading = section.querySelector(':scope > .heading');
        if (heading) {
            heading.classList.add('paragraphs-heading');
        }
        // Move all children out of the section wrapper and into the parent
        while (section.firstChild) {
            parent.insertBefore(section.firstChild, section);
        }
        // Remove the now-empty section wrapper
        parent.removeChild(section);
    });
}

// Wait for all images inside a container to finish loading.
// Returns a promise that resolves when every <img> has loaded (or on timeout).
function waitForImages(container, timeoutMs = 5000) {
    const images = container.querySelectorAll('img');
    const promises = [];
    for (const img of images) {
        if (!img.complete) {
            promises.push(new Promise(resolve => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
            }));
        }
    }
    if (promises.length === 0) return Promise.resolve();
    // Race all image loads against a timeout so broken images don't block forever
    return Promise.race([
        Promise.all(promises),
        new Promise(resolve => setTimeout(resolve, timeoutMs))
    ]);
}

// Moving a row between .onepage containers makes any <iframe> inside it
// (e.g. a YouTube video or GeoGebra applet) reload, even when it lands back
// in the same parent.  A single settle loop (repagination/spillover-collapse
// running repeatedly until layout stabilizes) can move a row several times,
// so detach every iframe -- swapped for a same-sized placeholder, to keep
// height measurements accurate -- before a batch of repagination work and
// reattach afterward, capping each toggle at reloading a video once instead
// of once per move.
async function withIframesDetached(fn) {
    const printout = getPrintout();
    const parked = [];
    if (printout) {
        printout.querySelectorAll('iframe').forEach(iframe => {
            const rect = layoutRect(iframe);
            const placeholder = document.createElement('div');
            placeholder.className = 'iframe-placeholder';
            placeholder.style.width = rect.width + 'px';
            placeholder.style.height = rect.height + 'px';
            placeholder.style.display = getComputedStyle(iframe).display;
            iframe.parentNode.insertBefore(placeholder, iframe);
            iframe.remove();
            parked.push({iframe, placeholder});
        });
    }
    try {
        return await fn();
    } finally {
        parked.forEach(({iframe, placeholder}) => {
            placeholder.parentNode.insertBefore(iframe, placeholder);
            placeholder.remove();
        });
    }
}

// The workspace divs in, or at, an element.  In a worksheet a workspace is
// always nested inside an exercise or task, but a project-like standalone
// printout can carry @workspace on itself, and then the block *is* the
// workspace div -- which querySelectorAll, looking only at descendants, misses.
// Whether a top-level row *is* blank writing space, in either of the two
// shapes it can take.  The "highlight workspace" overlay wraps every
// `.workspace` in a `.workspace-container` (see toggleWorkspaceHighlight()),
// and since flattenSolutionsIn() has by then made the workspace a row in its
// own right, that wrapper becomes the row.  The wrapper carries neither the
// `workspace` class nor the group stamp, so testing for `.workspace` alone
// means every workspace rule below -- never opening a page with writing
// space, keeping a question with its own workspace, suppressing a stranded
// one -- silently stops applying the moment the reader ticks that checkbox.
function isWorkspaceRow(elem) {
    return elem.classList.contains('workspace') || elem.classList.contains('workspace-container');
}

// A workspace row that is *actually* blank writing space on the page.  Both
// pagination paths refuse to open a page with writing space -- findPageBreaks()
// when it plans from scratch, addSpilloverPages() when it splits at runtime --
// because a slab of empty space above the question it belongs to reads as a
// mistake.  A row suppressed by hideWidowedWorkspaces() carries `hidden` and
// occupies nothing, so there is no slab to protect the reader from, and
// applying the rule to it only retreats to an earlier break and pushes real
// content onto a later page to make room for something invisible.
function isVisibleWorkspaceRow(elem) {
    return isWorkspaceRow(elem) && !elem.classList.contains('hidden');
}

// If a page that began at rows[k] would open with blank writing space, the
// index of that workspace row; otherwise -1.  What a page opens with is the
// first row on it that shows anything.  A hidden hint/answer/solution shows
// nothing, and sits between a question and its hoisted workspace (see
// flattenSolutionsIn()), so it is looked past.  So is a workspace that
// hideWidowedWorkspaces() has suppressed -- but only while something is
// revealed, since that is the only time it suppresses anything: with nothing
// revealed, a `hidden` still on a workspace is left over from before, and is
// about to be cleared.
function openingWorkspaceIndex(rows, k) {
    const suppressing = anySolutionShown();
    for (let i = k; i < rows.length; i++) {
        const row = rows[i];
        const hidden = row.classList.contains('hidden');
        if (isWorkspaceRow(row)) {
            if (hidden && suppressing) continue;
            return i;
        }
        if (!hidden) return -1;
    }
    return -1;
}

function workspaceDivsIn(elem) {
    if (elem.classList.contains('workspace')) {
        return [elem];
    }
    return [...elem.querySelectorAll('.workspace')];
}

// Split .task (and .conclusion) elements out of an .exercise -- or out of an
// enclosing .task, for sub-tasks -- so each becomes its own top-level child
// of `container`, positioned immediately after the block that used to hold
// it. This is what lets both pagination paths treat a single task as an
// independently placeable/movable unit: for computed pagination it lets
// findPageBreaks() weigh each task on its own, and for authored pagination
// it lets addSpilloverPages() push just the oversized task (and whatever
// follows it on that page) onto a spillover page, instead of being stuck
// with the whole exercise as one atomic block that can't be split when a
// solution inside it grows too long.
function flattenTasksIn(container) {
    for (const child of [...container.children]) {
        if (child.classList.contains('sidebyside')) {
            continue; // sidebyside could have tasks, but we don't split into it
        }
        // A sidebyside nested deeper than `child` itself (e.g. a diagram next
        // to a task's text) is excluded the same way: its tasks stay put.
        const tasks = [...child.querySelectorAll('.task, .conclusion')].filter(el => !el.closest('.sidebyside'));
        if (tasks.length === 0) continue;
        // Tag nesting depth so CSS can indent appropriately once an element
        // is pulled out of its parent .task/.exercise: if its parent (or
        // grandparent) is itself a .task, it was a sub-(sub-)task.
        for (const task of tasks) {
            const parent = task.parentElement;
            const grandparent = parent.parentElement;
            if (grandparent && grandparent.classList.contains('task')) {
                task.classList.add('subsubtask');
            } else if (parent.classList.contains('task')) {
                task.classList.add('subtask');
            }
        }
        // Move every task out, including the first one, in reverse order, so
        // they land in their original order immediately after `child`.
        for (let i = tasks.length - 1; i >= 0; i--) {
            container.insertBefore(tasks[i], child.nextSibling);
        }
    }
}

// Split a long `.introduction` block up so its paragraphs/tables/etc. become
// independent top-level children of `container`, the same way flattenTasksIn
// splits out `.task`/`.conclusion`. Otherwise an introduction is one atomic
// row for pagination purposes, and overflows the page whenever it alone is
// taller than a page, regardless of how the task(s) after it are split.
//
// The print stylesheet displays a heading inline with its first paragraph
// (`article>.heading:first-child+:is(.para,.para.logical,.introduction)`),
// so the introduction's first child is left in place -- replacing the
// .introduction wrapper right where it was -- rather than extracted, and
// only the rest is moved out to become independent top-level rows.
//
// Must run after flattenTasksIn(), since the reverse insertion here also
// targets `child.nextSibling`, and running after keeps reading order correct
// (introduction paragraphs end up before the task, not after it).
//
// A `.introduction` can appear nested inside a top-level child (e.g. an
// exercise's own introduction) or as a top-level child itself (e.g. a
// project-like printout's own opening section). Both are handled: for the
// nested case the wrapper is unwrapped in place and its later children
// extracted to be `child`'s top-level siblings; for the top-level case the
// wrapper *is* `child`, so the first paragraph becomes the new top-level row
// in its place, and later children are extracted as its siblings instead.
function flattenIntroductionsIn(container) {
    for (const child of [...container.children]) {
        if (child.classList.contains('sidebyside')) {
            continue; // sidebyside could have introductions, but we don't split into it
        }
        const isTopLevelIntroduction = child.classList.contains('introduction');
        // A sidebyside nested deeper than `child` itself (e.g. a project
        // description next to a figure) is excluded the same way as above:
        // its introduction stays put.
        const introductions = isTopLevelIntroduction
            ? [child]
            : [...child.querySelectorAll('.introduction')].filter(intro => !intro.closest('.sidebyside'));
        // Where the next introduction's extracted content gets inserted.
        // Starts at `child` and advances to the last row placed by each
        // introduction in turn, so that when `child` contains more than one
        // (e.g. an exercisegroup whose member exercises each carry their own),
        // a later introduction's paragraphs land after an earlier one's
        // instead of before it -- inserting every one of them relative to the
        // same fixed `child` would put the last-processed introduction first.
        let insertionAnchor = child;
        introductions.forEach(intro => {
            const introParent = intro.parentNode;
            const introChildren = [...intro.children];
            if (introChildren.length === 0) {
                intro.remove();
                return;
            }
            // Leave the first paragraph in place, right where .introduction was,
            // so it stays adjacent to whatever precedes it (typically the heading).
            introParent.insertBefore(introChildren[0], intro);
            // When `intro` was itself the top-level child, `child` no longer
            // occupies a slot in `container` -- the first paragraph just placed
            // above does instead -- so anchor off that rather than insertionAnchor.
            const anchor = intro === child ? introChildren[0] : insertionAnchor;
            for (let i = introChildren.length - 1; i >= 1; i--) {
                container.insertBefore(introChildren[i], anchor.nextSibling);
            }
            intro.remove();
            insertionAnchor = introChildren[introChildren.length - 1];
        });
    }
}

// The classes flattenTasksIn() and flattenSolutionsIn() stamp on a row before
// hoisting it, so the print stylesheet can re-create the indentation the hoist
// destroys.  Ordered shallowest first.
const DEPTH_CLASSES = ['subtask', 'subsubtask', 'subsubsubtask'];

// The depth class a row hoisted out of `owner` needs to keep lining up with
// it.  Read off `owner`'s own classes rather than its ancestry: flattenTasksIn()
// has already run, so the nesting that would have said how deep `owner` sat is
// gone, and the class it stamped on the way out is the only record left.
//
// The names mean the same thing here as they do there -- "subtask" is "I came
// out of a task" -- so a row out of a plain task takes `subtask`, one out of a
// task that was itself a subtask takes `subsubtask`, and so on.  A row belongs
// at its owner's own level, not one step further in, exactly as a `.conclusion`
// does; the print stylesheet is what turns that into the matching margin.
function depthClassForRowOut(owner) {
    if (owner.classList.contains('subsubtask')) return 'subsubsubtask';
    if (owner.classList.contains('subtask')) return 'subsubtask';
    if (owner.classList.contains('task')) return 'subtask';
    return null;
}

// Move whichever depth class `from` carries onto `to`.  Used when the
// "highlight workspace" overlay wraps a workspace, since the wrapper then
// stands in as the row: the indent has to move with that role.  A margin left
// on the workspace itself would not do -- it is `width: 100%` of the wrapper,
// so a margin widens it past the wrapper's right edge instead of shifting it
// over, and with both elements carrying the class the indent would double.
function moveDepthClass(from, to) {
    for (const cls of DEPTH_CLASSES) {
        if (from.classList.contains(cls)) {
            from.classList.remove(cls);
            to.classList.add(cls);
        }
    }
}

// Serial number behind the `data-block-group` stamps below.  Module-level and
// monotonic, deliberately: an id has to be unique among every row that could
// ever share a page, and a counter local to the call does not achieve that.
// adjustPrintoutPages() runs flattenSolutionsIn() once per authored page, so a
// call-local counter hands every page its own `bg-0` -- and hideWidowedWorkspaces(),
// which decides whether a workspace still has its question by looking that id
// up among the page's rows, would accept a completely unrelated group's
// question as the answer if two such pages were ever merged onto one.  Nothing
// merges them today (a full recompute only runs when there are no authored
// pages, and collapseSpilloverPages() folds a spillover page back only into
// the page it was split from), but nothing declares that they cannot be.
//
// Surviving a repagination costs nothing, because the ids are meant to persist
// anyway: a second createPrintoutPages() finds the `.solutions` wrappers
// already consumed by the first pass, reissues nothing, and the stamps left
// behind by that first pass are what keep the groups intact.  It is the
// stamping *not* being redone that makes the scheme work.
let blockGroupSeq = 0;

// Split a `.solutions` block up so each hint/answer/solution knowl becomes
// an independent top-level row, the same way flattenTasksIn splits out
// `.task` and flattenIntroductionsIn splits out `.introduction`. Otherwise
// a task or exercise with a large solution is one atomic row that overflows
// the page whenever its prompt plus its solution content together are
// taller than a page, even if the prompt alone would fit comfortably.
//
// Unlike `.introduction`, `.solutions` has no adjacent-heading display rule
// to preserve, so every child is extracted -- none needs to stay behind.
//
// Must run after flattenTasksIn() so that, when the `.solutions` belongs to
// a task rather than directly to an exercise, `child` is already that task
// (a top-level row in its own right) -- keeping the extracted solution
// content ordered right after its own task instead of after a sibling task.
//
// The block's `.workspace` is hoisted out along with the solutions, and
// lands after them.  The XSL emits an exercise as statement, then
// `div.solutions`, then `div.workspace` (the workspace is applied after
// "wrapped-content" and so is the block's last real child).  Extracting only
// the solutions would leave the workspace behind *inside* the block, which
// renders it before the rows just hoisted out -- so a revealed hint or
// solution would appear below a slab of blank writing space instead of
// directly under its question.  Moving the workspace out too, after the
// solution rows, restores the authored reading order and makes the blank
// space an independently placeable row like every other.
//
// Rows split out of one block are stamped with a shared `data-block-group`
// so pagination can try to keep a question with its solutions and workspace
// (see findPageBreaks(), which will not start a page with a workspace row,
// and hideWidowedWorkspaces(), which suppresses writing space stranded away
// from its question).
function flattenSolutionsIn(container) {
    for (const child of [...container.children]) {
        if (child.classList.contains('sidebyside') || child.classList.contains('solutions')) {
            continue;
        }
        // Nested sidebyside excluded, same reasoning as flattenTasksIn/
        // flattenIntroductionsIn.
        const solutionsBlocks = [...child.querySelectorAll('.solutions')].filter(solutions => !solutions.closest('.sidebyside'));
        // Advances after each block, same reasoning as flattenIntroductionsIn:
        // when `child` has more than one solutions block (e.g. an
        // exercisegroup whose member exercises each have their own), a later
        // block's content must land after an earlier block's, not before it.
        let insertionAnchor = child;
        solutionsBlocks.forEach(solutions => {
            // Captured before the block is removed below.  This is the
            // exercise or task the solutions belong to -- after
            // flattenTasksIn() that is usually `child` itself, but for an
            // exercisegroup `child` holds several such owners, each with
            // its own solutions and its own workspace to keep together.
            const owner = solutions.parentElement;
            // Captured for the same reason, and before the rows move for the
            // same reason: once they are top-level children of `container`
            // nothing about them says they came out of a task.  See
            // depthClassForRowOut().
            const depthClass = depthClassForRowOut(owner);
            const group = `bg-${blockGroupSeq++}`;
            const solChildren = [...solutions.children];
            for (let i = solChildren.length - 1; i >= 0; i--) {
                container.insertBefore(solChildren[i], insertionAnchor.nextSibling);
                if (depthClass) {
                    solChildren[i].classList.add(depthClass);
                }
            }
            solutions.remove();
            if (solChildren.length > 0) {
                insertionAnchor = solChildren[solChildren.length - 1];
            }
            // Follow the solutions out, so reading order stays
            // statement -> hint/answer/solution -> blank writing space.
            const workspace = owner.querySelector(':scope > .workspace');
            if (workspace) {
                container.insertBefore(workspace, insertionAnchor.nextSibling);
                // Indented along with them: a task's writing space is only
                // hoisted when that task has solutions, so leaving it flush
                // left would set it apart from the workspace of every sibling
                // task that has none and so stayed put, indented, inside.
                if (depthClass) {
                    workspace.classList.add(depthClass);
                }
                insertionAnchor = workspace;
            }
            // Tag the whole set, including the question row that stayed put,
            // so the group can be kept together (or deliberately broken)
            // later.  When `owner` is nested deeper than `child` (the
            // exercisegroup case) the question row is the whole group and
            // is shared by several owners, so it is left untagged rather
            // than bound to whichever owner happened to be processed last.
            const questionRow = owner === child ? child : null;
            const anchors = [questionRow, ...solChildren].filter(el => el && el.parentElement === container);
            // A group needs at least one row that is not the workspace for it
            // to be anchored to; otherwise (an empty `.solutions` inside an
            // exercisegroup, say) hideWidowedWorkspaces() would find no
            // question on the page and suppress perfectly good writing space.
            if (anchors.length === 0) return;
            for (const el of [...anchors, workspace]) {
                if (el && el.parentElement === container) {
                    el.dataset.blockGroup = group;
                }
            }
        });
    }
}

// This is used multiple places to set height of workspace divs to their author-provided heights
function setInitialWorkspaceHeights() {
    const workspaces = document.querySelectorAll('.workspace');
    workspaces.forEach(ws => {
        ws.style.height = ws.getAttribute('data-space') || '0px';
        ws.setAttribute("contenteditable", "true");
    });
}

// If a printout (worksheet or handout) includes authored pages, we only need to put content before the first page and after the last page into the first and last pages, respectively.
function adjustPrintoutPages(margins) {
    console.log("*** Adjusting printout pages.");
    const printout = getPrintout();
    if (!printout) {
        console.warn("No printout found, exiting adjustPrintoutPages.");
        return;
    }
    const pages = printout.querySelectorAll('.onepage');
    if (pages.length === 0) {
        console.warn("No pages found in printout, exiting adjustPrintoutPages.");
        return;
    }
    // Find all children before the first .onepage element:
    const firstPage = pages[0];
    const lastPage = pages[pages.length - 1];
    // Move all children before the first page into the first page
    const pageFirstChild = firstPage.firstChild;
    let currentChild = printout.firstChild;
    while (currentChild && currentChild !== firstPage) {
        const nextChild = currentChild.nextSibling; // Save the next sibling before removing
        firstPage.insertBefore(currentChild, pageFirstChild); // Move to the first page
        currentChild = nextChild; // Move to the next child
    }
    // Now find all children after the last .onepage element:
    let nextChild = lastPage.nextSibling;
    while (nextChild) {
        const tempChild = nextChild;
        nextChild = nextChild.nextSibling;
        lastPage.appendChild(tempChild);
    }
    // Split nested tasks out to be top-level children of their page (see
    // flattenTasksIn), so overflowing solutions inside a single task can be
    // spilled onto a new page instead of dragging the whole exercise along
    // as one unsplittable block. Then do the same for introductions (see
    // flattenIntroductionsIn); must run second so reading order stays correct.
    // Nothing here re-plans the page breaks, which the author fixed.  A block
    // too long for its page is cut by addSpilloverPages(), where the page is
    // full.
    pages.forEach(page => {
        flattenTasksIn(page);
        flattenIntroductionsIn(page);
        flattenSolutionsIn(page);
    });
    console.log("Moved all content before the first page and after the last page into the respective pages, and split nested tasks, introductions, and solutions for independent repagination.");
    // Last, so that a page laid out on several sheets is planned with the
    // content just moved into it, and from the rows just made.
    planPageGroups(margins);
}

// Page groups //

// An author's "page" is one sheet of paper, unless its "pages" attribute says
// otherwise, which reaches here as `data-pages` on the `.onepage`: a number of
// sheets to lay the page out on, or "multiple" for however many its content
// and writing space need.  Such a page is replaced by a *page group*: the
// pages of a plan made for its rows alone, by the planner that lays out a
// printout with no authored pages at all (see findPageBreaks()), so writing
// space is honoured and shared out over the sheets as it is there.
//
// The pages of a group are ordinary `.onepage` sections and part of the base
// layout, as the author's own pages are, so everything that works on top of
// that layout -- revealing a solution, a change of text -- treats them as it
// treats any other page.  In particular they are not `.spillover` pages, which
// collapseSpilloverPages() would fold away.  The first of them keeps what
// identified the author's page, and the rest are marked `page-continuation`,
// which is what foldPageGroups() needs to put the author's page back together.

// Whether any authored page of the printout asks for more than one sheet.
function hasPageGroups() {
    const printout = getPrintout();
    return !!(printout && printout.querySelector(':scope > .onepage[data-pages]'));
}

// Replace each authored page that asks for several sheets by its page group.
function planPageGroups(margins) {
    const printout = getPrintout();
    if (!printout) return;
    const contentHeight = conservativePageBox(margins).contentHeight;
    const authoredPages = [...printout.querySelectorAll(':scope > .onepage[data-pages]')];
    authoredPages.forEach(page => {
        const requested = page.dataset.pages;
        // "multiple" leaves the count to the planner
        const pageCount = requested === 'multiple' ? undefined : parseInt(requested, 10);
        if (requested !== 'multiple' && !(pageCount > 1)) {
            // One sheet, or nothing that can be read as a count
            return;
        }
        // Furniture belongs to a page, not to its content, and is rebuilt
        // once the pages are (see addHeadersAndFootersToPrintout()).
        [...page.children].filter(isPageFurnitureEl).forEach(el => el.remove());
        const { blockList, footnoteChrome } = measureRows(printout, [...page.children], margins);
        const pageBreaks = findPageBreaks(blockList, contentHeight, {
            allowSqueeze: anySolutionShown(),
            footnoteChrome,
            pageCount,
        });
        const groupPages = buildPages(blockList, pageBreaks);
        if (groupPages.length === 0) {
            // Nothing on the page shows anything, so it stays the one blank
            // sheet the author made.
            return;
        }
        groupPages.forEach((groupPage, i) => {
            if (i === 0) {
                // The first sheet stands for the author's page
                if (page.id) groupPage.id = page.id;
                groupPage.dataset.pages = requested;
            } else {
                groupPage.classList.add('page-continuation');
            }
        });
        page.replaceWith(...groupPages);
        console.log("Laid out an authored page on", groupPages.length, "sheets; requested:", requested);
    });
}

// Put each author's page back together from the pages of its group, ready to
// be planned again.  Any spillover page is folded back first, since it holds
// rows of the page before it.
function foldPageGroups(margins) {
    const printout = getPrintout();
    if (!printout) return;
    collapseSpilloverPages(margins);
    const pages = [...printout.querySelectorAll(':scope > .onepage')];
    // Last to first, so the page a continuation folds into is still there
    for (let i = pages.length - 1; i >= 1; i--) {
        const page = pages[i];
        if (!page.classList.contains('page-continuation')) continue;
        const contentChildren = [...page.children].filter(c => !isPageFurnitureEl(c));
        appendPageContent(pages[i - 1], contentChildren);
        page.remove();
    }
    printout.querySelectorAll(':scope > .onepage').forEach(joinBlocksIn);
}

// Plan every page group again, from the heights its rows have now.  Content
// can still be settling into its final size when the groups are first planned
// (see the safety net for a printout with no authored pages, in the page-load
// handler), and a plan is only as good as the heights it was made from.
function replanPageGroups(margins) {
    foldPageGroups(margins);
    planPageGroups(margins);
    // Only the pages just replaced came without furniture, so take it off the
    // rest too, or they would carry it twice.
    getPrintout().querySelectorAll(':scope > .onepage').forEach(page => {
        [...page.children].filter(isPageFurnitureEl).forEach(el => el.remove());
    });
    addHeadersAndFootersToPrintout();
}

// The paper a plan is made against: A4's width and Letter's height, the
// narrower and the shorter of the two, so that a plan made here holds on
// either.  The content height is what is left of that once the print margins
// are taken off.
function conservativePageBox(margins) {
    // Assumptions: needs to work for both letter (8.5in x 11in) and a4 (210mm x 297mm) paper sizes.  We will work in pixels (96/in): those are 816px x 1056px and 794px x 1122.5px respectively (1 inch = 96 px, 1 cm = 37.8 px).  We assume that the printing interface of the browser will do the right thing with these.

    // For purposes of finding page breaks, we will use 794 as our width and 1056 as our height (so A4 width and letter height).  Then we will rescale workspace on each page to fit the actual paper size selected.
    return {
        paperWidth: 794,   // A4 is narrower than Letter's 816
        contentHeight: 1056 - (margins.top + margins.bottom), // in pixels
    };
}

// Measure `rows` as findPageBreaks() needs them: each row's height, how much of
// that is writing space, and what its footnotes will take.  The rows are the
// rows of a whole printout (see createPrintoutPages()) or of one authored page
// that is to be laid out on several sheets (see planPageGroups()).
//
// Returns the list of measured rows, which leaves out any row that shows
// nothing and never will, along with the fixed overhead of a footnote block.
// The rows come back detached from the document, for the caller to place on
// the pages it builds from them (see buildPages()); a row left off the list is
// simply never placed.
function measureRows(printout, rows, margins) {
    const { paperWidth: conservativePaperWidth, contentHeight: conservativeContentHeight } = conservativePageBox(margins);
    // Narrow the printout to our conservative paper width while we measure row
    // heights below, so text wraps at least as much as it will once placed in
    // the real .onepage box -- otherwise rows measure shorter than their
    // actual rendered height and pagination overflows.
    //
    // The *paper* width, not the content width.  A `.onepage` is `border-box`
    // and pads itself by the print margins, so it takes its content width from
    // the paper width by subtracting them itself; handing it a width that has
    // already had them taken off subtracts them twice.  That is not merely
    // conservative, it is wrong by a wide margin -- at 0.75in margins the rows
    // were measured in a 506px column and then laid out in a 672px one -- and
    // since every row measures taller than it renders, each page was planned
    // full and came out a third empty.  The error scales with how many rows a
    // page holds, so it went unnoticed while rows were whole exercises and
    // became glaring as soon as an over-long list was cut into one row per
    // item (see cutLongBlocksIn()).
    printout.style.width = conservativePaperWidth + 'px';
    // Set the height of each workspace based on its data-space attribute
    setInitialWorkspaceHeights(printout);
    // Measure the rows in the context they will actually be rendered in.
    //
    // The print stylesheet scopes a good deal to `.onepage` -- most sharply
    // `.onepage .instructions { display: none }`, which suppresses tool chrome
    // such as diagcess's "Diagram Exploration Keyboard Controls" panel. Taking
    // heights while the rows are still children of the printout means none of
    // those rules are in force, so such a row measures as real content, is
    // given space in the page-break plan, and then renders as nothing once it
    // lands in a `.onepage` -- which is how a worksheet ends up with a
    // completely blank sheet in the middle of it.
    //
    // So park the rows in a throwaway `.onepage` for the duration of the
    // measuring loop. Its width is pinned to the conservative paper width for
    // the same reason the printout's was, and in the same units: this element
    // carries the real `.onepage` padding, so it is the paper width that leaves
    // it the content width the rows will really be laid out in.
    const measuringPage = document.createElement('section');
    measuringPage.classList.add('onepage');
    measuringPage.style.width = conservativePaperWidth + 'px';
    // The real page box is a fixed height; this one has to grow with whatever
    // it holds, or every row past the first page's worth would measure clipped.
    measuringPage.style.height = 'auto';
    printout.appendChild(measuringPage);
    rows.forEach(row => measuringPage.appendChild(row));
    // Now that the rows are parked where their real rendered heights can be
    // read, cut up every long block, so there is something for a page break to
    // fall between, and re-read the rows, since doing so replaces one of them
    // with several.
    const partHeights = cutLongBlocksIn(measuringPage, conservativeContentHeight);
    if (partHeights.size > 0) {
        rows = [...measuringPage.children];
    }
    // Measure the footnote block here too, while the rows are parked in the
    // same scaffold, for the same reason: it has to wrap at the real page width
    // and under the rules that only apply inside a .onepage.
    const footnoteMetrics = measureFootnotes(rows, measuringPage);
    // Loop through the blocks and create a list of objects including the block, its height, and its workspace height.  Only include blocks that have height (this will remove autopermalinks, as desired).
    let blockList = [];
    for (const row of rows) {
        const blockHeight = partHeights.has(row) ? partHeights.get(row) : getElementTotalHeight(row);
        // A currently-hidden hint/answer/solution row also measures zero
        // height, but unlike an autopermalink it's meaningful content that
        // may be revealed later -- it still needs a page to call home. Rows
        // never added to blockList never get placed on a page by the caller,
        // and so are dropped from the printout, which is correct for a
        // genuinely-empty row but was silently destroying hidden solution
        // content (and, since printout.children is a live collection there,
        // corrupting the position of whatever survived that by accident).
        // Keeping it in blockList with height 0 costs nothing towards
        // findPageBreaks()'s page-height budget -- it just rides along onto
        // whichever page its neighbors land on, ready to be revealed in place.
        // Tested against the row's own box, which carries no margins, so a
        // row with nothing in it, such as an autopermalink, is dropped
        // whatever margins the stylesheet gives it.  Kept, such a row would
        // claim a page of its own whenever its neighbour is a block too tall
        // to share with (findPageBreaks() gives such a block a page to
        // itself), and the reader would get a completely blank sheet.
        if (row.offsetHeight === 0 && !row.classList.contains('hidden')) {
            console.log("Skipping row with zero height:", row);
            continue;
        }
        let totalWorkspaceHeight = 0;
        let squeezableHeight = 0;
        if (workspaceDivsIn(row).length > 0) {
            // Workspace height is not just sum of workspace heights; we need to be careful with sidebyside and columns
            totalWorkspaceHeight = getElemWorkspaceHeight(row);
            squeezableHeight = getElemSqueezableHeight(row);
        }
        blockList.push({
            elem: row,
            height: blockHeight,
            workspaceHeight: totalWorkspaceHeight,
            squeezableHeight,
            // Set by flattenSolutionsIn() on the rows split out of a single
            // exercise or task, so findPageBreaks() can tell which rows want
            // to stay together on one page.  Undefined for rows that were
            // never split out of anything.  Every part of a block that has been
            // cut belongs to the group the block does.
            group: authoredElementOf(row).dataset.blockGroup,
            // The block this row is part of, which is the row itself unless the
            // block has been cut (see cutLongBlocksIn()).
            block: authoredElementOf(row),
            // A row that *is* a hoisted workspace, as opposed to one that
            // merely contains a workspace nested inside it.  Such a row is
            // pure blank writing space, so it must never be what a page
            // opens with -- see findPageBreaks().  Suppressed writing space
            // does not count; see isVisibleWorkspaceRow().
            isWorkspace: isVisibleWorkspaceRow(row),
            // A currently-hidden hint/answer/solution (see above), which shows
            // nothing, so a page cannot be said to open with it -- see
            // findPageBreaks().
            hidden: row.classList.contains('hidden'),
            // How much room this row's own footnotes will take at the foot of
            // whichever page it lands on.  Charged to the row rather than to
            // the page because that is what makes the cost move with the row:
            // the DP in findPageBreaks() then accumulates it over exactly the
            // rows a candidate page holds, with no circularity to resolve.
            footnoteHeight: footnoteMetrics.heights.get(row) || 0,
        });
    }


    // Done measuring: drop the scaffold, which takes the rows out of the
    // document with it, and let the printout go back to its normal width so
    // the .onepage sections built from these rows render at their real size.
    measuringPage.remove();
    printout.style.width = "";

    return { blockList, footnoteChrome: footnoteMetrics.chrome };
}

// Build the pages of a plan: one `.onepage` section for each entry of
// `pageBreaks` (see findPageBreaks()), holding the rows of `blockList` that
// the plan puts there.  Parts of a block that are on the same page are joined.
// The pages are returned in order, not yet in the document.
function buildPages(blockList, pageBreaks) {
    const pages = [];
    for (let i = 0; i < pageBreaks.length; i++) {
        const pageDiv = document.createElement('section');
        pageDiv.classList.add('onepage');
        // The pageBreaks array gives the indices of blocks that should start a page.
        // So we will want to look for go through the blocks selecting those starting with the previous index (or 0) up to but not including the current index.
        const start = pageBreaks[i-1] || 0;
        const end = pageBreaks[i];
        for (let j = start; j < end; j++) {
            pageDiv.appendChild(blockList[j].elem);
        }
        joinBlocksIn(pageDiv);
        pages.push(pageDiv);
    }
    return pages;
}

// This is the main function we will call then a printout does not come from the XSL with pages already defined (for now, the XSL will keep the <page> behavior as an option).
function createPrintoutPages(margins) {
    console.log("*** Creating printout pages with margins:", margins);

    const printout = getPrintout();
    if (!printout) {
        console.warn("No printout found, exiting createPrintoutPages.");
        return;
    }

    // We want to consider each "block" of the printout.  Some of these will be direct children of the printout, some will be nested inside these children (e.g. tasks inside an exercise).  Split those out into their own top-level blocks first (see flattenTasksIn), then every block we care about is simply a direct child of the printout.
    // Skipping separate treatment of exercisegroups for now.
    flattenTasksIn(printout);
    // Same treatment for introductions (see flattenIntroductionsIn) and for
    // task solutions (see flattenSolutionsIn); both must run after
    // flattenTasksIn so reading order comes out right.
    flattenIntroductionsIn(printout);
    flattenSolutionsIn(printout);

    const { blockList, footnoteChrome } = measureRows(printout, [...printout.children], margins);

    // Now find pageBreaks so that extra workspace is as uniform as possible.
    // Squeezing blank writing space below its authored height is only on the
    // table once something is revealed that needs the room (see pageCost()).
    const pageBreaks = findPageBreaks(blockList, conservativePageBox(margins).contentHeight, {
        allowSqueeze: anySolutionShown(),
        footnoteChrome,
    });

    // Create the pages and put them in the printout
    const pages = buildPages(blockList, pageBreaks);
    pages.forEach((pageDiv, i) => {
        if (i === 0) {
            pageDiv.classList.add('firstpage');
        }
        // A single page will be both first and last
        if (i === pages.length - 1) {
            pageDiv.classList.add('lastpage');
        }
        printout.appendChild(pageDiv);
    });

    // remove any old content that is not in a page
    // Snapshot the children first: `printout.children` is a live collection,
    // so removing through its own iterator shifts every later element down one
    // and skips the next candidate.  A row that survives this loop by accident
    // is left outside every page -- and now that rows carry group stamps that
    // pagination relies on, one going missing takes its group's cohesion with
    // it.
    for (const child of [...printout.children]) {
        if (!child.classList.contains('onepage')) {
            console.log("Removing old child not in a page:", child);
            printout.removeChild(child);
        }
    }
}

function getPageContentBottom(page) {
    // The page element's own bottom edge includes its bottom padding, which
    // corresponds to the print margin. Content that lands in that padding
    // area still fits within the page's outer box, but real printing
    // respects the margin strictly and will push it to the next page.
    // So overflow must be measured against the content area, not the raw box.
    const pRect = layoutRect(page);
    const paddingBottom = parseFloat(getComputedStyle(page).paddingBottom) || 0;
    return pRect.bottom - paddingBottom;
}

// Where the content area of `page` starts, for the same reason.
function getPageContentTop(page) {
    return layoutRect(page).top + (parseFloat(getComputedStyle(page).paddingTop) || 0);
}

function pageOverflows() {
    const pages = document.querySelectorAll('.onepage');
    for (const page of pages) {
        for (const child of page.children) {
            const r = layoutRect(child);
            if (r.bottom > getPageContentBottom(page) + 1) {
                return true;
            }
        }
    }
    return false;
}

// Blank writing space only means something directly beneath the question it
// was authored for.  findPageBreaks() will not plan a page that opens with a
// workspace row, but a group can still be pulled apart afterwards -- most
// often by addSpilloverPages(), which pushes whatever overflows onto a fresh
// page at runtime.  When that leaves a workspace on a page without the
// question it belongs to, a slab of blank space with no prompt above it is
// worse than no writing space at all, so it is suppressed.
//
// Hidden rather than removed, and recomputed from scratch on every call, so
// that a later toggle which brings the group back onto one page brings the
// writing space back with it.  Suppressing a workspace only ever frees
// vertical space, so this can never introduce a new overflow.
// Only applies while something is revealed, for the same reason pageCost()
// will not squeeze: with nothing shown, the authored writing space is what the
// reader is meant to get, and suppressing it would quietly take that away.
//
// Suppression is the `hidden` class, not an inline `display`, and every pass
// clears it from every workspace and wrapper in the printout before deciding
// again.  Clearing everything first is what makes "recomputed from scratch"
// above actually true: a workspace is the row only until the reader ticks
// "highlight workspace", after which toggleWorkspaceHighlight() wraps it and
// the `.workspace-container` is the row instead (see isWorkspaceRow()).
// Writing only to whichever element holds that role at the time leaves the
// suppression stranded on the other one -- hide a workspace while unwrapped,
// tick the box, and un-hiding restores the container while the `.workspace`
// inside it stays suppressed for the rest of the session.
//
// The class rather than an inline style because createPrintoutPages() skips
// zero-height rows and then deletes whatever never landed in a `.onepage`,
// exempting only `.hidden`.  A workspace suppressed with `display:none`
// measures zero, carries no such exemption, and would be destroyed outright
// by the next full recompute instead of restored by it.  Nothing reaches that
// today -- every recompute is chained ahead of the first reveal, so nothing is
// ever suppressed while one runs -- but that is an accident of ordering, not
// an invariant.  `.hidden` also measures 0 in getElemWorkspaceHeight(), which
// reads the height of its box, so pagination correctly stops reserving room
// for writing space the reader cannot see.
function hideWidowedWorkspaces() {
    const printout = getPrintout();
    if (!printout) return;
    const stranding = anySolutionShown();
    // Start from a clean slate, so no earlier pass's decision can survive on an
    // element that is no longer the row.  Safe to own the class outright here:
    // nothing else in the printout ever hides a workspace -- solutions and
    // headers/footers carry `hidden` on their own elements.
    printout.querySelectorAll('.workspace, .workspace-container').forEach(ws => ws.classList.remove('hidden'));
    printout.querySelectorAll(':scope > .onepage').forEach(page => {
        const rows = [...page.children].filter(c => !isPageFurnitureEl(c));
        const questionGroupsOnPage = new Set(
            rows.filter(r => !isWorkspaceRow(r))
                .map(r => r.dataset.blockGroup)
                .filter(Boolean)
        );
        for (const row of rows) {
            if (!isWorkspaceRow(row) || !row.dataset.blockGroup) continue;
            if (stranding && !questionGroupsOnPage.has(row.dataset.blockGroup)) {
                console.log("Hiding workspace stranded from its question:", row);
                row.classList.add('hidden');
            }
        }
    });
}

function adjustWorkspaceOrRepaginate({paperSize, margins, fullRecompute = false}) {
    const squeezed = adjustWorkspaceToFitPage({paperSize, margins});
    const squeezedTooFar = squeezed && holdsAuthoredWorkspace();
    if (pageOverflows() || squeezedTooFar) {
        if (fullRecompute) {
            resetPrintoutPagination(margins);
        } else {
            if (squeezedTooFar) {
                // The squeeze made room that is not there at the authored
                // heights, so put those back first: the rows that then no
                // longer fit are the ones addSpilloverPages() moves on.
                setInitialWorkspaceHeights();
            }
            addSpilloverPages(margins);
        }
        adjustWorkspaceToFitPage({paperSize, margins});
    }
    // After the layout has settled, drop writing space that ended up separated
    // from its question by whichever repagination path ran above.
    hideWidowedWorkspaces();
}

function unwrapOnepages() {
    const printout = getPrintout();
    if (!printout) return;
    const pages = [...printout.querySelectorAll(':scope > .onepage')];
    pages.forEach(page => {
        [...page.children].filter(isPageFurnitureEl).forEach(el => el.remove());
        while (page.firstChild) {
            printout.insertBefore(page.firstChild, page);
        }
        printout.removeChild(page);
    });
    joinBlocksIn(printout);
}

function resetPrintoutPagination(margins) {
    unwrapOnepages();
    createPrintoutPages(margins);
    addHeadersAndFootersToPrintout();
}

// Furniture that trails a page's content: the block of collected footnote text
// and the footer band, in that order.
function isPageTailEl(el) {
  return el.classList.contains('footnotes') ||
         el.classList.contains('first-page-footer') || el.classList.contains('running-footer');
}

// Everything a page carries that is not authored content: the header band, and
// the tail furniture above.  None of it is a movable row -- it is a property of
// whatever content ends up on the page, not content in its own right -- so
// pagination must never push it onto a spillover page or merge it into a
// previous one.  All of it is destroyed and rebuilt from scratch by
// addHeadersAndFootersToPrintout() after every repagination.
function isPageFurnitureEl(el) {
  return el.classList.contains('first-page-header') || el.classList.contains('running-header') ||
         isPageTailEl(el);
}

// Throw away the furniture of every page and build it again, to match what is on
// each page now.
function rebuildPageFurniture() {
  document.querySelectorAll('.printout > .onepage').forEach(page => {
    [...page.children].filter(isPageFurnitureEl).forEach(el => el.remove());
  });
  addHeadersAndFootersToPrintout();
}

// Whether a new page could legally start at `contentChildren[index]`: not
// with blank writing space (see openingWorkspaceIndex()), and not splitting a
// question from its own solutions/workspace. Shared by both directions
// addSpilloverPages() searches, so they agree on what "legal" means.
function isLegalSplit(contentChildren, index) {
  const row = contentChildren[index];
  const prev = contentChildren[index - 1];
  const opensWithWorkspace = openingWorkspaceIndex(contentChildren, index) !== -1;
  const splitsGroup = !!(row.dataset.blockGroup &&
                         row.dataset.blockGroup === prev.dataset.blockGroup);
  return !opensWithWorkspace && !splitsGroup;
}

// Cut `row`, a row of `page`, after as much of it as fits above
// `contentBottom`, and return its continuation, or null if it cannot be cut
// there.  With `atLeastOne`, for a row no page can hold, its first piece counts
// as fitting whether it does or not, so that the rest can move on without it.
function cutRowToFit(page, row, contentBottom, pageHeight, { atLeastOne = false } = {}) {
  const pieces = piecesOfRow(page, row, pageHeight);
  let fitting = pieces.findIndex(piece => piece.some(unit => layoutRect(unit).bottom > contentBottom));
  if (fitting === -1) {
    // Only the padding or margin that closes the row is over
    fitting = pieces.length - 1;
  }
  if (fitting <= 0 && atLeastOne) {
    fitting = 1;
  }
  if (fitting <= 0 || pieces.length < 2) return null;
  return cutBlock(row, pieces[fitting][0]);
}

function addSpilloverPages(margins) {
  const printout = getPrintout();
  if (!printout) return;
  // Drop any bottom-anchoring offset before measuring.  adjustWorkspaceToFitPage()
  // grows a footnote block's top margin to push it to the foot of a page that
  // has room to spare; that padding is slack, not content, and reserving room
  // for it below would split a page that already fits.  The blocks are torn
  // down and rebuilt at the end of this function anyway.
  printout.querySelectorAll(':scope > .onepage > .footnotes').forEach(block => {
    block.style.marginTop = "";
  });
  let pages = [...printout.querySelectorAll(':scope > .onepage')];

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const contentChildren = [...page.children].filter(c => !isPageFurnitureEl(c));

    // The footnote block sits below every row, as does the footer, so the room a
    // page has for content is its own height less whatever they take.  Measuring the
    // rows against that reduced bottom is what makes a page carrying footnotes
    // split early enough to hold them.
    //
    // This is the only thing reserving that room on an authored-page printout:
    // those pages are the author's, so they never go through findPageBreaks(),
    // where the same budget is applied when pages are planned from scratch.
    // Without it the block simply rendered past the foot of the sheet -- and
    // since a page box only clips when actually printing, on screen it spilled
    // into the gap below and read as the top of the next page.
    //
    // Reserving the block's *current* height is always enough, and never traps
    // the layout in a cycle: rows only ever move off this page, and every
    // footnote leaving with one makes the block smaller, never bigger.
    const contentBottom = [...page.children].filter(isPageTailEl)
      .reduce((bottom, el) => bottom - getElementTotalHeight(el), getPageContentBottom(page));

    let overflowStartIndex = -1;
    for (let j = 0; j < contentChildren.length; j++) {
      const r = layoutRect(contentChildren[j]);
      if (r.bottom > contentBottom + 1) {
        overflowStartIndex = j;
        break;
      }
    }
    if (overflowStartIndex === -1) {
      // This page fits fine, so nothing has to leave it, but one added here may
      // have room for the rest of the block it ends with.
      if (page.classList.contains('spillover')) {
        takeRestOfBlock(page, pages[i + 1], contentBottom);
      }
      continue;
    }
    // The most any one row on this page could take
    const contentTop = [...page.children].filter(el => isPageFurnitureEl(el) && !isPageTailEl(el))
      .reduce((top, el) => top + getElementTotalHeight(el), getPageContentTop(page));
    const pageHeight = contentBottom - contentTop;
    // Move `continuation`, just cut from the row at `index`, and every row after it
    const spillFrom = (continuation, index) => {
      contentChildren.splice(index + 1, 0, continuation);
      overflowStartIndex = index + 1;
    };
    if (overflowStartIndex === 0) {
      // The very first row alone is already too tall to fit on any page, so the
      // only thing for it is to cut it, if it can be.
      const continuation = cutRowToFit(page, contentChildren[0], contentBottom, pageHeight, { atLeastOne: true });
      if (continuation) {
        spillFrom(continuation, 0);
      } else {
        // If there are other rows after it, they shouldn't be trapped here
        // too: move everything after the oversized first row onto a fresh page.
        // Forced, so taken unconditionally rather than run through
        // isLegalSplit() below -- except that the fresh page still must not
        // open with blank writing space, so any that follows the row stays
        // here with it, squeezed as far as it will go, as findPageBreaks()
        // keeps it with an oversized row.
        if (contentChildren.length <= 1) continue; // truly nothing else to move
        overflowStartIndex = 1;
        let opening = openingWorkspaceIndex(contentChildren, overflowStartIndex);
        while (opening !== -1) {
          overflowStartIndex = opening + 1;
          opening = openingWorkspaceIndex(contentChildren, overflowStartIndex);
        }
        if (overflowStartIndex >= contentChildren.length) continue;
      }
    } else {
      // This is the runtime counterpart of the rules findPageBreaks() applies
      // when it plans pages from scratch, and it has to enforce them too: a
      // reveal goes through here (applySolutionVisibility() repaginates with
      // fullRecompute false), so without this a revealed solution can push
      // its own workspace onto the next page and open that page with a slab
      // of blank writing space, or tear a question away from its solutions.
      //
      // Retreat to the nearest legal split. Bounded at 0, not 1: a split
      // right at index 1 is exactly as capable of being illegal as any
      // other candidate, and has to be checked like every other one.
      const firstOver = overflowStartIndex;
      let candidate = firstOver;
      while (candidate > 0 && !isLegalSplit(contentChildren, candidate)) {
        candidate--;
      }
      // Splitting there leaves everything below it blank.  When that is too
      // much, or there is no such split, end the page inside the row that does
      // not fit instead, if it can be cut.
      const gap = candidate > 0 ? contentBottom - layoutRect(contentChildren[candidate]).top : Infinity;
      const continuation = gap > BLOCK_BREAK_GAP_PAGES * pageHeight
        ? cutRowToFit(page, contentChildren[firstOver], contentBottom, pageHeight)
        : null;
      if (continuation) {
        spillFrom(continuation, firstOver);
      } else if (candidate > 0) {
        overflowStartIndex = candidate;
      } else {
        // No legal split before the overflow point -- likely an oversized
        // group whose own solutions/workspace lie ahead, which retreating
        // can never get past. Search forward instead for the next legal
        // boundary, so at least what follows the group lands on a fresh
        // page, and the group gets a page of its own to be squeezed onto.
        candidate = firstOver + 1;
        while (candidate < contentChildren.length && !isLegalSplit(contentChildren, candidate)) {
          candidate++;
        }
        const groupHeight = contentChildren.slice(0, candidate)
          .reduce((height, row) => height + getUnsqueezableHeight(row), 0);
        if (groupHeight > pageHeight && openingWorkspaceIndex(contentChildren, firstOver) === -1) {
          // No squeezing will fit the group on a page, so it has to be split.
          candidate = firstOver;
        }
        if (candidate >= contentChildren.length) {
          // No legal split in either direction: one group, too tall for a
          // page by itself, like the "row taller than a page" case above.
          continue;
        }
        overflowStartIndex = candidate;
      }
    }

    const overflowElems = contentChildren.slice(overflowStartIndex);
    const newPage = document.createElement('section');
    newPage.classList.add('onepage', 'spillover');
    if (page.classList.contains('lastpage')) {
      page.classList.remove('lastpage');
      newPage.classList.add('lastpage');
    }
    overflowElems.forEach(el => newPage.appendChild(el));
    page.parentNode.insertBefore(newPage, page.nextSibling);

    // The new page is about to be measured, and needs its furniture for that: a
    // header takes room, and even a hidden one keeps the first row from being
    // the first child of the page, which the print stylesheet gives no margin.
    rebuildPageFurniture();

    pages.splice(i + 1, 0, newPage); // let the loop also check the new page for cascading overflow
  }

  rebuildPageFurniture();
}

// For each page that has given up the part of a block it opened with, the first
// element of that part, which is where to cut the block to give it back.
const surrenderedParts = new WeakMap();

// A page planned to end inside a block may have the part before the break moved
// off it, onto the spillover page `page`, while the part after the break still
// opens `nextPage`.  There is then no reason to break the block, and each part
// could be left nearly alone on a page, so join the two on `page` if they fit
// above `contentBottom`.  Only a page with something else to show gives up its
// part, and only if what is left may start a page.  collapseSpilloverPages()
// undoes this.
function takeRestOfBlock(page, nextPage, contentBottom) {
  if (!nextPage) return;
  const part = [...page.children].filter(c => !isPageFurnitureEl(c)).pop();
  const nextRows = [...nextPage.children].filter(c => !isPageFurnitureEl(c));
  const rest = nextRows[0];
  if (!rest || !isContinuationOf(rest, part)) return;
  if (nextRows.length < 2 || !isLegalSplit(nextRows, 1)) return;
  // A continuation carries no group of its own, so ask the block it came from
  const group = authoredElementOf(rest).dataset.blockGroup;
  if (group && nextRows[1].dataset.blockGroup === group) return;
  if (layoutRect(part).bottom + getElementTotalHeight(rest) > contentBottom) return;
  let first = rest;
  while (authoredElements.has(first)) {
    first = first.firstElementChild;
  }
  surrenderedParts.set(nextPage, first);
  joinBlockParts(part, rest);
  rebuildPageFurniture();
}

// Append `children` onto the end of a page's *content*, i.e. ahead of whatever
// tail furniture is already attached. Pages being merged in
// collapseSpilloverPages() still have their old footnote block and footer in
// place (furniture isn't stripped until after the whole merge pass finishes),
// so a plain appendChild would land new content after them -- corrupting both
// the reading order and the overflow measurement used to judge the merge.
function appendPageContent(page, children) {
    const tail = [...page.children].find(isPageTailEl);
    children.forEach(c => page.insertBefore(c, tail || null));
}

// Eagerly fold every spillover page's content back into the page before it,
// unconditionally -- i.e. without checking whether the merged page fits yet.
// That check is intentionally left to the caller (via adjustWorkspaceOrRepaginate,
// which shrinks workspace boxes to fit before measuring overflow, then
// re-splits with addSpilloverPages() if something still doesn't fit).
// Deciding here, before workspace has a chance to shrink back down from
// whatever size it was left at by the previous, more spread-out layout,
// is unreliable: a page can measure as overflowing purely because its
// workspace boxes are still sized for the old layout, when shrinking them
// would actually make room.
//
// Processing pages highest-index-first guarantees that a spillover page's
// merge target (the page right before it) hasn't itself already been
// removed by an earlier step in this same pass, so chains of cascaded
// spillover pages collapse correctly in a single pass.
function collapseSpilloverPages(margins) {
  const printout = getPrintout();
  if (!printout) return;
  const pages = [...printout.querySelectorAll(':scope > .onepage')];

  for (let i = pages.length - 1; i >= 1; i--) {
    const page = pages[i];
    if (!page.classList.contains('spillover')) continue;
    const prevPage = pages[i - 1];

    const contentChildren = [...page.children].filter(c => !isPageFurnitureEl(c));
    appendPageContent(prevPage, contentChildren);
    if (page.classList.contains('lastpage')) {
      prevPage.classList.add('lastpage');
    }
    page.remove();
  }

  const plannedPages = [...printout.querySelectorAll(':scope > .onepage')];
  plannedPages.forEach(joinBlocksIn);
  // Give back what takeRestOfBlock() took.
  plannedPages.forEach((page, i) => {
    const first = surrenderedParts.get(page);
    if (!first) return;
    surrenderedParts.delete(page);
    const row = [...plannedPages[i - 1].children].find(child => child.contains(first));
    page.prepend(cutBlock(row, first));
  });
  rebuildPageFurniture();
}

// Blocks //

// A long block -- an example of several paragraphs, a theorem with a long
// statement, a hint, answer, or solution -- is one row, and a row is placed on
// a page whole.  Kept so, it leaves a gap at the foot of the page before it as
// tall as itself, less a line, and when it is taller than a page it does not
// fit anywhere.  So a page may end inside such a block, between two of the
// blocks it holds: cutBlock() parts it there into two rows, the second wrapped
// in a copy of the elements that held it, and joinBlockParts() puts the two
// back together.
//
// A copy is shallow, so it carries every class of the element it copies.  That
// is what lets a part go on being treated as the hint, answer, or solution it
// came out of: applySolutionVisibility() finds every part by the type's class
// and hides or reveals them together, the print stylesheet sets each in the
// same type and with the same indent, and the same class-scoped rules the
// original obeys -- such as `.knowl__content .para` -- reach the content inside.
//
// A block is only ever left in parts where a page ends between them.  While
// pages are planned, every long block is cut everywhere it could be (see
// cutLongBlocksIn()), so that the planner can weigh each place, and the parts
// that end up on one page are joined as the page is built.  When something on
// a finished page grows -- a solution is revealed, the reader picks larger
// text -- addSpilloverPages() cuts a block just where its page is full, and
// collapseSpilloverPages() joins it again.

// How much room at the foot of a page is worth ending the page inside a block
// to fill, as a part of the height of a page.  Less than this is left blank,
// and the block kept whole on the next page.  This is also how tall a block has
// to be before it is long enough to cut, since cutting a shorter one could
// never fill as much.
const BLOCK_BREAK_GAP_PAGES = 0.2;

// The elements a cut may be made inside of: blocks that are nothing more than a
// stack of other blocks, so that cutting between two of them loses nothing but
// the decoration around the whole.  `.born-hidden-knowl > div` is the plain
// wrapper rewriteSolutions() puts around a knowl's body.  A list may be cut
// between its items, but an item may not be cut inside, since its continuation
// would be drawn with a marker of its own.
// A description list is cut ahead of a term, never between a term and its
// description (see blockPiecesFrom()).
// `.exercisegroup-exercises` and `.named-list-content` are wrappers inside an
// exercise group and a named list, met only once that group or list is being cut
// (see OVERSIZED_BLOCK_SELECTOR).  A wrapper may be shorter than a page when the
// group or list around the wrapper is taller, so no height is asked of a wrapper.
// Anything not named here or in OVERSIZED_BLOCK_SELECTOR -- a table, a figure, a
// side-by-side, a display of mathematics -- is moved whole or not at all.
const SPLITTABLE_BLOCK_SELECTOR = 'article, .born-hidden-knowl, .born-hidden-knowl > div, .solution-like, .knowl__content, .para.logical, .exercisegroup-exercises, .named-list-content, ol, ul, dl';

// More elements that are only a stack of other blocks, but which a reader takes
// in as a unit: a quotation, a conclusion, a group of exercises, a named list.
// A cut is made inside one of these only when it is taller than a page, since
// whatever runs past the foot of a page is lost when it is printed.
const OVERSIZED_BLOCK_SELECTOR = 'blockquote, .conclusion, .exercisegroup, figure.list';

// Whether a cut may be made inside `element`.  Must be called with `element`
// shown, since it may measure.  A side-by-side panel is laid out against the
// others, and a list in columns would lose them, so neither is cut.
// An element holding text of its own, outside any child, cannot be cut either:
// its children could move, but the text could not move with them, and would end
// up out of order.
function isSplittableBlock(element, pageHeight) {
    return (element.matches(SPLITTABLE_BLOCK_SELECTOR) ||
            (element.matches(OVERSIZED_BLOCK_SELECTOR) && getUnsqueezableHeight(element) > pageHeight)) &&
        !element.closest('.sidebyside') &&
        ![...element.classList].some(className => /^cols\d+$/.test(className)) &&
        ![...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== '');
}

// How tall `element` is with all of its writing space squeezed away, which is
// the least room it can ever be given.  A row that fits on a page this way is
// left whole: findPageBreaks() squeezes it to fit, and cutting it instead would
// let a page break fall inside an exercise whose only excess is writing space.
function getUnsqueezableHeight(element) {
    return getElementTotalHeight(element) - getElemSqueezableHeight(element);
}

// How tall `row`, a row of `container`, may be before a page may end inside it.
//
// A question is read again and again while it is answered, so one with writing
// space, its own or in a row of the same group, stays whole unless no page can
// hold it.  Its hints, answers, and solutions are in that group too, but are
// only read, so they are cut like any other block.
function wholeBlockLimit(container, row, pageHeight) {
    const group = row.classList.contains('solution-like') ? undefined : row.dataset.blockGroup;
    const hasWorkspace = workspaceDivsIn(row).length > 0 ||
        (group && [...container.children].some(other => other.dataset.blockGroup === group && isWorkspaceRow(other)));
    return hasWorkspace ? pageHeight : BLOCK_BREAK_GAP_PAGES * pageHeight;
}

// The blocks `element` is to be cut between, in document order: each of its
// children, except that one which is itself taller than `limit` is cut between
// its own children in turn, as far down as isSplittableBlock() allows.  Must be
// called with `element` shown, since it measures.
function blockUnitsIn(element, limit, pageHeight) {
    const units = [];
    for (const child of element.children) {
        if (getUnsqueezableHeight(child) > limit && isSplittableBlock(child, pageHeight)) {
            units.push(...blockUnitsIn(child, limit, pageHeight));
        } else {
            units.push(child);
        }
    }
    return units;
}

// Whether `element` is a heading, which must never be the last thing on a page.
// The title of a named list is a `figcaption` ahead of its items.
function isHeading(element) {
    return /^H[1-6]$/.test(element.tagName) || element.tagName === 'FIGCAPTION' || element.classList.contains('heading');
}

// Gather `units` into the pieces a row is cut into, each an array of the units
// that must stay together on a page.  A heading goes with the block after it,
// as does anything invisible ahead of the first block.  Anything invisible after
// that, such as an autopermalink, goes with the block before it, where it would
// otherwise make a piece of its own that shows nothing; so does writing space,
// which belongs under the block it was authored for, and the description of a
// description list's term.  Must be called with the units shown, since it
// measures.
function blockPiecesFrom(units) {
    const pieces = [];
    let leading = [];
    for (const unit of units) {
        const invisible = unit.offsetHeight === 0;
        if (isHeading(unit) || (invisible && (pieces.length === 0 || leading.length > 0))) {
            leading.push(unit);
        } else if ((invisible || isWorkspaceRow(unit) || unit.tagName === 'DD') && pieces.length > 0 && leading.length === 0) {
            pieces[pieces.length - 1].push(unit);
        } else {
            pieces.push([...leading, unit]);
            leading = [];
        }
    }
    if (leading.length > 0) {
        if (pieces.length > 0) {
            pieces[pieces.length - 1].push(...leading);
        } else {
            pieces.push(leading);
        }
    }
    return pieces;
}

// The pieces `row`, a row of `container`, may be cut into: none when it has to
// stay whole.  A hidden row takes no room, and is never cut.
function piecesOfRow(container, row, pageHeight) {
    if (!isSplittableBlock(row, pageHeight)) return [];
    const limit = wholeBlockLimit(container, row, pageHeight);
    if (getUnsqueezableHeight(row) <= limit) return [];
    const pieces = blockPiecesFrom(blockUnitsIn(row, limit, pageHeight));
    return pieces.length > 1 ? pieces : [];
}

// The element each copy made by cutBlock() was copied from: always the element
// as authored, however many times a part of it has been cut again.
const authoredElements = new WeakMap();

function authoredElementOf(element) {
    return authoredElements.get(element) || element;
}

// For each continuation cutBlock() has made, the margins it had to hold in
// place, as [element, property, inline value before], for joinBlockParts().
const heldMargins = new WeakMap();

// A copy of `element` to hold the part of it that comes after a cut.  The copy
// gives up the identification value, which belongs to `element` alone, and the
// `data-block-group` stamp: a part after the first is free to start a page,
// which isLegalSplit() would forbid between two rows of one group.
function partialCopyOf(element) {
    const copy = element.cloneNode(false);
    copy.removeAttribute('id');
    delete copy.dataset.blockGroup;
    authoredElements.set(copy, authoredElementOf(element));
    return copy;
}

// Cut `row` in two just before `unit`, one of the elements inside it (see
// blockPiecesFrom()), and return the new row, its continuation, which goes in
// immediately after it.  What comes before `unit` is left where it is, so the
// row keeps its place, its heading, and its group, and with them a question
// keeps the start of its solution.
//
// The continuation is a copy of `row`, marked `split-continuation`, holding a
// copy of every element between `row` and `unit`, so that a paragraph from
// inside a knowl's content, say, sits at the same depth and under the same
// classes as before.  An ordered list among those copies carries `start`, so
// its numbering runs on.  `row` is marked `split-continued`.  The stylesheet
// drops the decoration of both, since a border drawn around one part would read
// as though the block ended there.
//
// An element that is cut gives up its vertical margins and padding where it is
// cut: the part before the cut those at its bottom, and the part after it those
// at its top.  They belong to the start and the end of the whole element, and
// whole it had only one of each.  They are set inline, since only this knows
// which parts are cut, and since a rule in the stylesheet would have to
// outweigh whatever rule gives each such element its margin or padding.
//
// The contents keep the margins they had.  One that opens a continuation is the
// first child of a copy, and one left to close a part is its last, and the
// stylesheet has rules for such children -- no margin above the first block of
// an `article`, say -- that would close up a gap between two blocks which were
// never first or last where they were authored.  So the margins are read before
// anything moves, and held inline wherever the move changes them.
function cutBlock(row, unit) {
    // Cutting just inside the start of an element would leave an empty box
    // behind, so cut ahead of the element instead.
    let first = unit;
    while (first.parentElement !== row && !first.previousElementSibling) {
        first = first.parentElement;
    }
    const margins = [];
    for (let element = first.parentElement; ; element = element.parentElement) {
        for (const child of element.children) {
            const style = getComputedStyle(child);
            margins.push([child, 'marginTop', style.marginTop], [child, 'marginBottom', style.marginBottom]);
        }
        if (element === row) break;
    }
    // Work outward from the cut, copying each element that is cut, and moving
    // into the copy the copy just made inside it and all that follows.
    let continuation = null;
    const cutElements = new Set();
    for (let element = first.parentElement, inner = first; ; inner = element, element = element.parentElement) {
        const copy = partialCopyOf(element);
        const moving = [];
        for (let node = continuation ? inner.nextSibling : inner; node; node = node.nextSibling) {
            moving.push(node);
        }
        if (element.tagName === 'OL') {
            const itemsBefore = [...element.children].filter(item => item.tagName === 'LI' && !moving.includes(item)).length;
            // An item is never cut inside, so none is on both sides
            copy.setAttribute('start', String((parseInt(element.getAttribute('start'), 10) || 1) + itemsBefore));
        }
        if (continuation) copy.appendChild(continuation);
        copy.append(...moving);
        element.style.marginBottom = '0';
        element.style.paddingBottom = '0';
        copy.style.marginTop = '0';
        copy.style.paddingTop = '0';
        cutElements.add(element);
        continuation = copy;
        if (element === row) break;
    }
    row.classList.add('split-continued');
    continuation.classList.add('split-continuation');
    row.after(continuation);
    const held = [];
    for (const [element, property, authored] of margins) {
        if (cutElements.has(element)) continue;
        if (getComputedStyle(element)[property] !== authored) {
            held.push([element, property, element.style[property]]);
            element.style[property] = authored;
        }
    }
    heldMargins.set(continuation, held);
    return continuation;
}

// Whether `row` is the part of a block that comes right after `previous`, given
// that the two are next to each other.
function isContinuationOf(row, previous) {
    return !!previous && row.classList.contains('split-continuation') &&
        authoredElementOf(row) === authoredElementOf(previous);
}

// Undo cutBlock(): put `continuation` back on the end of `part`, the part of the
// same block just before it.
function joinBlockParts(part, continuation) {
    const join = (before, after) => {
        const last = before.lastElementChild;
        const first = after.firstElementChild;
        // An element cut in turn is the last thing in one and the first in the other
        if (last && first && authoredElements.has(first) && authoredElementOf(first) === authoredElementOf(last)) {
            join(last, first);
        }
        before.append(...after.childNodes);
        // `after` was copied before `before` gave these up
        before.style.marginBottom = after.style.marginBottom;
        before.style.paddingBottom = after.style.paddingBottom;
        after.remove();
    };
    join(part, continuation);
    for (const [element, property, value] of heldMargins.get(continuation) || []) {
        element.style[property] = value;
    }
    // Unless another part follows on a later page, this one now ends the block
    if (!continuation.classList.contains('split-continued')) {
        part.classList.remove('split-continued');
    }
}

// Join every two parts of one block that are next to each other in `container`.
function joinBlocksIn(container) {
    let previous = null;
    for (const row of [...container.children]) {
        if (isContinuationOf(row, previous)) {
            joinBlockParts(previous, row);
        } else {
            previous = row;
        }
    }
}

// Cut every long block among the rows of `container` everywhere it may be cut,
// so that pagination has somewhere to break inside it.
//
// Returns a map from each part made to the height it takes up in the block, for
// the caller to plan with, and empty if nothing was cut.  A part measured by
// itself would come out taller, since the margins on either side of a cut
// collapse together only once the parts are joined.  So the block is measured
// before it is cut: a part runs from the foot of the part before it to its own,
// the first from the top of the block and the last to the end of it.
function cutLongBlocksIn(container, pageHeight) {
    const heights = new Map();
    for (const child of [...container.children]) {
        const pieces = piecesOfRow(container, child, pageHeight);
        if (pieces.length === 0) continue;
        const total = getElementTotalHeight(child);
        const top = layoutRect(child).top - parseFloat(getComputedStyle(child).marginTop);
        const feet = pieces.map(piece => Math.max(...piece.map(unit => layoutRect(unit).bottom)) - top);
        feet[feet.length - 1] = total;
        let part = child;
        pieces.forEach((piece, i) => {
            if (i > 0) part = cutBlock(part, piece[0]);
            heights.set(part, feet[i] - (i > 0 ? feet[i - 1] : 0));
        });
    }
    return heights;
}

// Footnotes //

// A printout sets footnotes the way a book does: the marker stays inline where
// the reference is, and the text is collected into a block at the foot of
// whichever page that reference lands on.  Everything below is built on
// *cloning* the text into that block rather than moving it there, which is what
// keeps the whole scheme compatible with a paginator that moves rows around
// freely: the authored DOM is never touched, so a row can be pushed onto a
// spillover page, merged back, or re-measured without anything needing to be
// restored, and the block is simply thrown away and rebuilt from scratch on the
// far side (see rebuildFootnotes(), called from addHeadersAndFootersToPrintout()
// alongside the header and footer bands, which are handled exactly this way).
//
// The original footnote stays inline as a closed <details>, showing its marker
// and nothing else; the print stylesheet keeps its contents out of sight even
// if the <details> is somehow opened.

// The footnotes referenced somewhere inside `root`, in document order.
//
// A footnote inside a hidden hint/answer/solution is not on the page, so it
// gets no entry at the foot of it -- and picks one up, through the ordinary
// repagination that a reveal already triggers, as soon as it is shown.
function footnoteDetailsIn(root) {
    return [...root.querySelectorAll('details.ptx-footnote')].filter(fn => !fn.closest('.hidden'));
}

// The number a footnote is marked with inline, which is also what its entry at
// the foot of the page is labelled with.  Read off the marker the XSL emitted
// rather than counted here, so the numbering in a printout is the same
// numbering the same footnote carries everywhere else in the book.
function footnoteMark(details) {
    const sup = details.querySelector('.ptx-footnote__number sup');
    return sup ? sup.textContent.trim() : '';
}

// One entry -- number plus text -- for the block at the foot of the page.
function buildFootnoteItem(details) {
    const item = document.createElement('div');
    item.classList.add('footnote-item');
    const number = document.createElement('sup');
    number.classList.add('footnote-item__number');
    number.textContent = footnoteMark(details);
    item.appendChild(number);
    const contents = details.querySelector('.ptx-footnote__contents');
    if (contents) {
        const clone = contents.cloneNode(true);
        // The original stays in the document, so every id in the copy would be
        // a duplicate of one still live elsewhere on the page -- including the
        // footnote's own, which the XSL already puts on both the <details> and
        // the contents div.  Nothing needs to address the copy, and
        // getElementById() picking it over the real element (loadPrintout()
        // resolves ?printpreview= that way) is a real hazard, so drop them all.
        clone.removeAttribute('id');
        clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
        // Down here it is a run of text after a number, not the bordered knowl
        // box the class styles it as in the body of the page.
        clone.classList.remove('ptx-footnote__contents');
        clone.classList.add('footnote-item__contents');
        item.appendChild(clone);
    }
    return item;
}

function buildFootnotesBlock(detailsList) {
    const block = document.createElement('div');
    block.classList.add('footnotes');
    detailsList.forEach(details => block.appendChild(buildFootnoteItem(details)));
    return block;
}

// Give every page the footnote text its own content references, replacing
// whatever it was given last time.  Idempotent by construction -- it clears
// before it builds -- so it is safe to call after any repagination, however
// much or little actually moved.
function rebuildFootnotes() {
    const printout = getPrintout();
    if (!printout) return;
    printout.querySelectorAll(':scope > .onepage > .footnotes').forEach(block => block.remove());
    printout.querySelectorAll(':scope > .onepage').forEach(page => {
        const notes = footnoteDetailsIn(page);
        if (notes.length === 0) return;
        appendPageContent(page, [buildFootnotesBlock(notes)]);
    });
}

// What the footnote block will cost a page, measured in the same throwaway
// .onepage the rows themselves are being measured in (see createPrintoutPages())
// so that it wraps at the real page width and under the real print stylesheet.
//
// Footnote text does not sit where its reference does, so it is not part of any
// row's own height, and a page planned without it overflows by exactly the
// amount it takes.  Returns the height each row's own footnotes contribute,
// which findPageBreaks() charges to that row, and separately the block's fixed
// overhead -- its rule, padding and margins -- which a page pays once if it
// carries any footnote at all.
function measureFootnotes(rows, measuringPage) {
    const heights = new Map();
    const owners = [];
    for (const row of rows) {
        for (const details of footnoteDetailsIn(row)) {
            owners.push({details, row});
        }
    }
    if (owners.length === 0) return {heights, chrome: 0};
    const probe = buildFootnotesBlock(owners.map(o => o.details));
    measuringPage.appendChild(probe);
    let itemTotal = 0;
    [...probe.children].forEach((item, i) => {
        const height = getElementTotalHeight(item);
        itemTotal += height;
        const row = owners[i].row;
        heights.set(row, (heights.get(row) || 0) + height);
    });
    // Whatever the block costs beyond its entries.  Derived by subtraction
    // rather than read off the stylesheet so that restyling the block cannot
    // quietly desynchronise the budget from what actually gets rendered.
    const chrome = Math.max(0, getElementTotalHeight(probe) - itemTotal);
    probe.remove();
    return {heights, chrome};
}

// Mark a header or footer box that has nothing in it, so the print stylesheet
// can let it shrink away and give its room to the boxes beside it.  Judged by
// what a reader would see rather than with :empty, since a box that has been
// typed in and then cleared is usually left holding a stray <br>.
function markBlankHeaderFooterBox(box) {
    box.classList.toggle('blank', box.textContent.trim() === '' && !box.querySelector('img'));
}

// Add headers and footers to all pages in a printout.  Start with this set to be hidden by default; a toggle later will show/hide them.
function addHeadersAndFootersToPrintout() {
    const printout = getPrintout();
    if (!printout) {
        console.warn("No printout found, exiting addHeadersAndFootersToPrintout.");
        return;
    }
    // The footnote block is page furniture on the same terms as the bands
    // below -- derived from whatever content the page ended up with, and so
    // rebuilt whenever that changes -- and it goes on first, since it belongs
    // between the content and the footer.
    rebuildFootnotes();
    const pages = printout.querySelectorAll('.onepage');
    // Loop through pages and add header and footer divs. This function gets
    // called every time pagination is rebuilt (resetPrintoutPagination(),
    // addSpilloverPages(), collapseSpilloverPages(), ...), not just once at
    // initial load, so the hidden/visible state has to be decided here from
    // localStorage directly -- not left hidden for some later one-time setup
    // step to correct, which would only ever apply to the *first* build and
    // leave every rebuild after it hidden regardless of the checkbox state.
    pages.forEach((page, index) => {
        const isFirstPage = index === 0;
        const headerClass = isFirstPage ? 'first-page-header' : 'running-header';
        const footerClass = isFirstPage ? 'first-page-footer' : 'running-footer';
        // Add header
        const headerDiv = document.createElement('div');
        headerDiv.classList.add(headerClass);
        if (localStorage.getItem(`print-${headerClass}`) !== "true") {
            headerDiv.classList.add('hidden');
        }
        headerDiv.innerHTML = `<div class="header-left" contenteditable="true"></div><div class="header-center" contenteditable="true"></div><div class="header-right" contenteditable="true"></div>`;
        page.insertBefore(headerDiv, page.firstChild);
        // Add footer
        const footerDiv = document.createElement('div');
        footerDiv.classList.add(footerClass);
        if (localStorage.getItem(`print-${footerClass}`) !== "true") {
            footerDiv.classList.add('hidden');
        }
        footerDiv.innerHTML = `<div class="footer-left" contenteditable="true"></div><div class="footer-center" contenteditable="true"></div><div class="footer-right" contenteditable="true"></div>`;
        page.appendChild(footerDiv);
    });
    // Add content based on local storage if available, otherwise from data-attributes on the printout
    const headerFooterKeys = ['header-first-left', 'header-first-center', 'header-first-right', 'footer-first-left', 'footer-first-center', 'footer-first-right', 'header-running-left', 'header-running-center', 'header-running-right', 'footer-running-left', 'footer-running-center', 'footer-running-right'];
    const headerFooterContent = {};
    headerFooterKeys.forEach(key => {
        headerFooterContent[key] = localStorage.getItem(key) || printout.getAttribute(`data-${key}`) || '';
    });
    // First page header and footer
    document.querySelector('.first-page-header').querySelector('.header-left').innerHTML = headerFooterContent['header-first-left'];
    document.querySelector('.first-page-header').querySelector('.header-center').innerHTML = headerFooterContent['header-first-center'];
    document.querySelector('.first-page-header').querySelector('.header-right').innerHTML = headerFooterContent['header-first-right'];
    document.querySelector('.first-page-footer').querySelector('.footer-left').innerHTML = headerFooterContent['footer-first-left'];
    document.querySelector('.first-page-footer').querySelector('.footer-center').innerHTML = headerFooterContent['footer-first-center'];
    document.querySelector('.first-page-footer').querySelector('.footer-right').innerHTML = headerFooterContent['footer-first-right'];
    // Running headers and footers
    document.querySelectorAll('.running-header').forEach(headerDiv => {
        headerDiv.querySelector('.header-left').innerHTML = headerFooterContent['header-running-left'];
        headerDiv.querySelector('.header-center').innerHTML = headerFooterContent['header-running-center'];
        headerDiv.querySelector('.header-right').innerHTML = headerFooterContent['header-running-right'];
    });
    document.querySelectorAll('.running-footer').forEach(footerDiv => {
        footerDiv.querySelector('.footer-left').innerHTML = headerFooterContent['footer-running-left'];
        footerDiv.querySelector('.footer-center').innerHTML = headerFooterContent['footer-running-center'];
        footerDiv.querySelector('.footer-right').innerHTML = headerFooterContent['footer-running-right'];
    });
    // Add event listeners to update local storage when content is edited
    headerFooterKeys.forEach(key => {
        const selectorMap = {
            'header-first-left': '.first-page-header .header-left',
            'header-first-center': '.first-page-header .header-center',
            'header-first-right': '.first-page-header .header-right',
            'footer-first-left': '.first-page-footer .footer-left',
            'footer-first-center': '.first-page-footer .footer-center',
            'footer-first-right': '.first-page-footer .footer-right',
            'header-running-left': '.running-header .header-left',
            'header-running-center': '.running-header .header-center',
            'header-running-right': '.running-header .header-right',
            'footer-running-left': '.running-footer .footer-left',
            'footer-running-center': '.running-footer .footer-center',
            'footer-running-right': '.running-footer .footer-right'
        };
        const elements = document.querySelectorAll(selectorMap[key]);
        elements.forEach(elem => {
            markBlankHeaderFooterBox(elem);
            elem.addEventListener('input', () => {
                localStorage.setItem(key, elem.innerHTML);
                markBlankHeaderFooterBox(elem);
            });
        });
    });
}


// How much taller to make the writing space of a sheet, in all, given the
// `room` the sheet has to spare with its writing space as authored.  Negative
// for writing space to be made shorter, as `room` is for a sheet that is over.
// Always a pixel less than the room there is, so a sheet is filled to a pixel
// short of its height: a browser that rounds a height a fraction of a pixel
// differently then still fits the sheet, where a sheet filled exactly would
// print an extra, nearly blank one.
function workspaceChangeFor(room) {
    return room - 1;
}

// We look at each page and adjust the heights of the workspaces to fit it nicely into the page.
// The width and height of the page will now depend on the letter or a4 setting.
// Returns whether any page only fit by squeezing its writing space below the
// authored heights (see holdsAuthoredWorkspace()).
function adjustWorkspaceToFitPage({paperSize, margins}) {
    console.log("*** Adjusting workspace to fit page size:", paperSize, "with margins:", margins);

    // Toggle off workspace highlight if it is on, so it doesn't interfere with resizing
    const highlightWorkspaceCheckbox = document.getElementById("highlight-workspace-checkbox");
    const wasHighlighted = highlightWorkspaceCheckbox && highlightWorkspaceCheckbox.checked;
    if (wasHighlighted) {
        toggleWorkspaceHighlight(false);
    }

    let paperWidth, paperHeight;
    if (paperSize === 'a4' || document.body.classList.contains('a4')) {
        console.log("Setting page size to A4");
        paperWidth = 794; // 210mm in px
        paperHeight = 1122.5; // 297mm in px 794px x 1122.5px
    } else {
        console.log("Setting page size to Letter");
        paperWidth = 816; // 8.5in in px
        paperHeight = 1056; // 11in in px
    }
    const paperContentHeight = paperHeight - (margins.top + margins.bottom);

    // Reset the heights of workspace divs to their author-provided heights
    setInitialWorkspaceHeights();
    // Bottom-anchoring a footnote block (below) is done by growing its top
    // margin, so clear that first: left in place it measures as content, and
    // each pass would push the block down by the slack the previous pass had
    // already taken up.
    document.querySelectorAll('.onepage > .footnotes').forEach(block => {
        block.style.marginTop = "";
    });

    let squeezed = false;
    const pages = document.querySelectorAll('.onepage');
    pages.forEach(page => {
        console.log("Adjusting workspace height for page:", page);
        // Set width to get accurate calculations
        page.style.width = paperWidth + 'px';
        const rows = page.children;
        let totalContentHeight = 0;
        let totalWorkspaceHeight = 0;
        for (const row of rows) {
            totalContentHeight += getElementTotalHeight(row);
            totalWorkspaceHeight += getElemWorkspaceHeight(row);
        }
        if (totalWorkspaceHeight === 0) {
            // With no writing space to stretch, nothing else on this page will
            // grow to fill it, so a footnote block would sit directly beneath
            // the last line of content, stranded mid-page.  A book sets its
            // footnotes at the foot of the page, so push the block down into
            // whatever room is left over.  Only ever into slack that already
            // exists -- and a pixel short of it -- so this can never be what
            // makes a page overflow.
            const footnotes = [...page.children].find(c => c.classList.contains('footnotes'));
            if (footnotes) {
                // Measured from where the block has actually been laid out,
                // rather than from the summed row heights: read off the page
                // itself, the push can only ever close a gap that is really
                // there, so no error in that accounting can drive the block
                // off the foot of the sheet.
                const gap = getPageContentBottom(page) - layoutRect(footnotes).bottom - 1;
                if (gap > 0) {
                    const baseMargin = parseFloat(getComputedStyle(footnotes).marginTop) || 0;
                    footnotes.style.marginTop = (baseMargin + gap) + "px";
                }
            }
            console.log("No workspaces on this page, skipping workspace adjustment.");
            // Reset the style for the page
            page.style.width = "";
            return;
        }
        // The room the sheet has to spare with its writing space as authored
        const room = paperContentHeight - totalContentHeight;
        // A pixel of slack, so that rounding alone never counts as squeezing
        if (room < -1) {
            squeezed = true;
        }
        const extraHeight = workspaceChangeFor(room);
        console.log("Extra height to distribute across workspaces:", extraHeight, "px.");
        // Stretching is measured against the most writing space any column
        // holds, so the page cannot outgrow the paper; squeezing against what
        // the rows actually give back, so the page does not stay taller than
        // it -- see getElemSqueezableHeight().
        let scalableHeight = totalWorkspaceHeight;
        if (extraHeight < 0) {
            scalableHeight = 0;
            for (const row of rows) {
                scalableHeight += getElemSqueezableHeight(row);
            }
        }
        // Determine the factor by which to multiply each workspace to make the total height fit the paperContentHeight.
        // Never below zero: a page that does not fit even with no writing
        // space at all gets none.  A negative height would be ignored, leaving
        // the writing space at full height to spill onto a sheet of its own
        // when printed.
        const workspaceAdjustmentFactor = scalableHeight > 0
            ? Math.max(0, (scalableHeight + extraHeight) / scalableHeight)
            : 1;
        console.log("Workspace adjustment factor for page:", workspaceAdjustmentFactor);
        // Now adjust each workspace in the page by this factor
        const pageWorkspaces = page.querySelectorAll('.workspace');
        pageWorkspaces.forEach(ws => {
            // Unrounded, as getElementTotalHeight() measures the rows: a sheet
            // filled to whole-pixel heights can come out a fraction of a
            // pixel too tall, and print an extra, nearly blank sheet.
            const originalHeight = layoutRect(ws).height;
            const newHeight = originalHeight * workspaceAdjustmentFactor;
            ws.style.height = newHeight + "px";
        });
        // Reset the style for the page
        page.style.width = "";
    });
    console.log("Set page sizes to content area of paper size.");

    // Reset the highlight workspace checkbox state
    if (wasHighlighted) {
        toggleWorkspaceHighlight(true);
    }
    return squeezed;
}

// Helper functions for calculating heights and workspace sizes
function getElementTotalHeight(elem) {
    // Calculate the total height of the element, including padding, border, and top margin.
    // An element that generates no box -- display: none on it or on an
    // ancestor, as for a hidden hint/answer/solution row or a header/footer
    // band that is switched off -- takes up no room at all.  Its margins still
    // read as nonzero in getComputedStyle(), though, so without this check
    // they get counted, and every page they sit on is planned short.
    if (elem.getClientRects().length === 0) {
        return 0;
    }
    const style = getComputedStyle(elem);
    const marginTop = parseFloat(style.marginTop);
    const marginBottom = parseFloat(style.marginBottom);
    // Unrounded, since offsetHeight rounds to a whole pixel, and the rows of a
    // sheet summed that way can fall short of what they really take.
    const height = layoutRect(elem).height;
    return height + marginTop + marginBottom;
}

function getElemWorkspaceHeight(elem) {
    // Calculate the total height of all workspaces in the element.
    // This is easy for elements stacked vertically, but we must be careful for side-by-side workspaces.  Since we will multiply each workspace by a factor to fit the page, taking the largest workspace height should give us an upper bound for the amount of vertical space that is workspace.
    // Note that this won't work well if we need to reduce the workspace, since there we would want to take the minimum heights.
    // Unrounded, as every height is that goes into the factor the writing
    // space of a sheet is scaled by (see adjustWorkspaceToFitPage()): that
    // factor multiplies the unrounded heights, so a total made of whole
    // pixels fills the sheet to a little more or less than its height.
    if (elem.classList.contains('sidebyside')) {
        const sbspanels = elem.querySelectorAll('.sbspanel');
        let max = 0;
        sbspanels.forEach(panel => {
            const workspaces = panel.querySelectorAll('.workspace');
            let totalHeight = 0;
            workspaces.forEach(workspace => {
                const workspaceHeight = layoutRect(workspace).height;
                if (workspaceHeight) {
                    totalHeight += workspaceHeight;
                }
            });
            if (totalHeight > max) {
                max = totalHeight; // Take the maximum height of workspaces in sidebyside
            }
        });
        return max; // Return the maximum height of workspaces in sidebyside
    }
    // We can take care of exercisegroups and single colomn regular layout together.
    let columns = 1;
    if (elem.classList.contains('exercisegroup')) {
        // Check for column classes and set columns accordingly
        for (let i = 2; i <= 6; i++) {
            if (elem.querySelector(`.cols${i}`)) {
            columns = i;
            console.log("Found exercisegroup with columns:", columns);
            break;
            }
        }
    }
    const workspaces = workspaceDivsIn(elem);
    let totalHeight = 0;
    workspaces.forEach(ws => {
        const workspaceHeight = layoutRect(ws).height;
        if (workspaceHeight) {
            totalHeight += workspaceHeight;
        }
    });
    return totalHeight / columns; // Divide by columns if sidebyside to get average height per column
}

// How much shorter `elem` gets with all of its writing space squeezed away.
// In a single column that is just its writing space, but side-by-side panels
// and exercise group columns share rows, each as tall as the tallest cell in
// it, and a tallest cell with little writing space holds a row up however much
// the others give back.  getElemWorkspaceHeight() is the right bound for
// stretching, which can make any cell the tallest, but taken as what squeezing
// frees up it promises room that never appears, and the page overflows.  The
// cells' own boxes cannot say which one holds a row up -- a grid stretches
// them all to the row, and a side-by-side panel can have no box at all -- so
// measure: empty the writing space, and see.  Not quite to nothing, though: a
// workspace with no height at all lets the margins either side of it collapse
// together, and so gives back room that no factor above zero ever would.
function getElemSqueezableHeight(elem) {
    if (!elem.classList.contains('sidebyside') && !elem.classList.contains('exercisegroup')) {
        return getElemWorkspaceHeight(elem);
    }
    const workspaces = [...elem.querySelectorAll('.workspace')];
    if (workspaces.length === 0) return 0;
    const heights = workspaces.map(ws => ws.style.height);
    const full = layoutRect(elem).height;
    workspaces.forEach(ws => { ws.style.height = "1px"; });
    const emptied = layoutRect(elem).height;
    workspaces.forEach((ws, k) => { ws.style.height = heights[k]; });
    return Math.max(0, full - emptied);
}

// Cost of one candidate page holding rows [i..j], in the same units as the
// original objective: (px of wasted space)^2, so that the penalties below
// trade off directly against blank space -- a penalty of P is "worth" about
// sqrt(P) px of waste at the foot of a page.
//
//   naturalHeight   total height with every workspace at its authored size
//   workspaceHeight how much of that is blank writing space, i.e. on a page
//                   that fits, how much of the leftover room will be soaked up
//                   rather than left blank, since adjustWorkspaceToFitPage()
//                   stretches the workspaces on an under-full page to fill it
//   squeezableHeight
//                   how much of it can be given back by squeezing (the same
//                   function scales workspaces by a factor below 1 when a page
//                   is over budget, so a page may legitimately be planned as
//                   "fits only once squeezed") -- no more than workspaceHeight,
//                   and less where writing space shares a row with taller
//                   content beside it (see getElemSqueezableHeight())
//   splitsGroup     true when the break after row j separates a question from
//                   its own solutions or workspace
//   splitsBlock     true when the break after row j falls inside a block, between
//                   two parts of it (see cutLongBlocksIn())
//   isLastPage      true when this page ends the printout, so the room left at
//                   its foot is where the remainder is *meant* to collect
//
// Returns Infinity for a page that cannot be made to fit at all.
//
// NB the two constants are the tuning knobs for "keep an exercise with its
// solutions and workspace together, and only spill over if absolutely
// necessary": raising GROUP_BREAK_PENALTY_PAGES buys cohesion at the price of
// more blank space, and lowering SQUEEZE_COST_SCALE makes the layout more
// willing to eat into writing space before it gives up and splits.
//
// The group penalty is expressed in whole wasted pages rather than as a raw
// number so that it scales with paper size instead of being tuned for one:
// at 1, separating a question from its own solutions or workspace is judged
// exactly as costly as leaving a whole page blank, which is what makes the
// optimiser exhaust every other option -- including squeezing away all the
// writing space, and pushing the whole group to the next page -- first.
const GROUP_BREAK_PENALTY_PAGES = 1;
const SQUEEZE_COST_SCALE = 0.25;        // squeezing s px of workspace costs 0.25*s^2

// The least part of its authored height that writing space should be left with
// when a plan has to squeeze it, as one for a set number of pages may (see
// fixedPageCountFallback()).  A page that leaves it less is charged for that as
// for leaving SCANT_WORKSPACE_GAP_PAGES of a page blank.  That is more than a
// break inside a block costs (see BLOCK_BREAK_GAP_PAGES), so the planner makes
// one of those instead where it helps, rather than keep a long block whole at
// the expense of the writing space beside it while another page has room to
// spare.  And it is less than a whole page, so that a question too tall for a
// page is not parted from what introduces it for the sake of writing space it
// cannot have anyway.
const LEAST_WORKSPACE_SHARE = 0.5;
const SCANT_WORKSPACE_GAP_PAGES = 0.5;

// How leftover room at the foot of a page is charged when nothing on that page
// will grow into it -- see deadSpaceCost().  Below 1 the cost is concave, which
// is what makes the optimiser pack the early pages full and let the remainder
// gather at the end: of two layouts that waste the same total, the one that
// wastes it all in a single gap is cheaper than the one that spreads it evenly.
// (The squared cost used for room a workspace will soak up does the opposite,
// deliberately -- see pageCost().)
const DEAD_SPACE_EXPONENT = 0.75;

// Whether any hint/answer/solution is currently revealed in the printout.
// Checks effective visibility -- the element and every ancestor free of
// "hidden" -- because rewriteSolutions() puts the "hidden" class on the
// wrapper it builds, while the original `.knowl__content` div inside it never
// carries the class itself.
function anySolutionShown() {
    const printout = getPrintout();
    if (!printout) return false;
    return [...printout.querySelectorAll('.hint, .answer, .solution')].some(el => !el.closest('.hidden'));
}

// What `slack` px of unused room at the foot of a page costs when no workspace
// on the page will grow into it -- blank paper the reader gets nothing for.
//
// Free on the final page: a printout almost never ends exactly at a page
// boundary, so *some* page has to carry the remainder, and the last one is
// where a reader expects it.  Charging for it is what used to make a long list
// come out halved, with a matching gap at the foot of both pages: with the cost
// squared, two gaps of h/2 beat one gap of h, so the optimiser preferred to
// split the difference rather than fill the first page.
//
// Everywhere else the cost is concave (DEAD_SPACE_EXPONENT below 1), so that
// preference is reversed at every page count, not just the last: leaving a
// little room on each of several pages costs more than leaving all of it on
// one, so each page is filled as far as the rows allow and what is left over
// is pushed towards the end.
//
// Scaled so that a wholly blank page still costs pageHeight^2 -- exactly one
// wasted page, the same as before -- which keeps GROUP_BREAK_PENALTY_PAGES
// calibrated: no single page's blank space can outweigh keeping a question
// with its own solutions and workspace, whatever the paper size.
function deadSpaceCost(slack, pageHeight, isLastPage) {
    if (isLastPage) return 0;
    return pageHeight ** 2 * (slack / pageHeight) ** DEAD_SPACE_EXPONENT;
}

function pageCost({ pageHeight, naturalHeight, workspaceHeight, squeezableHeight, splitsGroup, splitsBlock, allowSqueeze, squeezeIsForced, isLastPage }) {
    // A page that ends inside a block is charged what a page with a gap of
    // BLOCK_BREAK_GAP_PAGES at its foot is, so that the planner cuts a block
    // only where that saves a larger gap than that.
    const breakPenalty = splitsBlock ? deadSpaceCost(BLOCK_BREAK_GAP_PAGES * pageHeight, pageHeight, false)
        : splitsGroup ? GROUP_BREAK_PENALTY_PAGES * pageHeight ** 2
        : 0;
    if (naturalHeight <= pageHeight) {
        // Fits as authored.  What the room left over is worth depends on what
        // becomes of it once the page is built.
        const slack = pageHeight - naturalHeight;
        if (workspaceHeight > 0) {
            // adjustWorkspaceToFitPage() will hand every px of it to the
            // writing space on this page, so none of it is actually wasted --
            // it turns into room the author asked for.  Squared, as it always
            // has been, precisely because that spreads the extra evenly over a
            // run of such pages: every workspace grows a little, rather than
            // one page's workspace growing enormously so that another's can
            // stay at its authored size.
            return slack ** 2 + breakPenalty;
        }
        // Nothing here grows, so the room is simply blank paper.
        return deadSpaceCost(slack, pageHeight, isLastPage) + breakPenalty;
    }
    // Over budget at the authored workspace sizes.  Blank writing space is
    // compressible, but eating into it to merely pack pages tighter is only
    // acceptable once a hint/answer/solution is on the page taking up the
    // room -- with nothing revealed, the author asked for that much space to
    // write in and must get at least that much, even at the cost of extra
    // pages.
    //
    // The exception is a page holding a row that is taller than the page all
    // by itself.  There, squeezing is not an optimisation, it is the only way
    // that row is ever going to fit, and refusing it does not preserve any
    // writing space -- it just strands the row on a page of its own and, worse,
    // leaves whatever small thing preceded it (a worksheet title, typically)
    // alone on the page before.  So allow it whenever it is forced.
    if (!allowSqueeze && !squeezeIsForced) {
        return Infinity;
    }
    const squeeze = naturalHeight - pageHeight;
    if (squeeze > squeezableHeight) {
        return Infinity; // no amount of squeezing saves this page
    }
    // Nothing is wasted (the page is exactly full), but squeezing writing
    // space has its own cost, so a merely-tight page still loses to a roomy one.
    const scantPenalty = squeeze > (1 - LEAST_WORKSPACE_SHARE) * squeezableHeight
        ? deadSpaceCost(SCANT_WORKSPACE_GAP_PAGES * pageHeight, pageHeight, false)
        : 0;
    return SQUEEZE_COST_SCALE * squeeze ** 2 + scantPenalty + breakPenalty;
}

// Functions for finding the optimal page breaks.
//
// `allowSqueeze` permits planning a page that only fits once its blank
// writing space is compressed.  It is off unless a hint/answer/solution is
// actually being shown: a worksheet with nothing revealed must honour the
// authored workspace heights in full.
//
// `footnoteChrome` is the fixed overhead of the footnote block (see
// measureFootnotes()), charged once to any page that carries a footnote.
//
// `pageCount` asks for a plan of exactly that many pages, which is what an
// authored page with a number for its "pages" attribute wants (see
// planPageGroups()).  Left out, the plan has as many pages as cost the least.
// When the rows cannot be laid out on exactly that many pages with their
// writing space as authored, the plan is whatever fixedPageCountFallback()
// settles for.
function findPageBreaks(rows, pageHeight, { allowSqueeze = false, footnoteChrome = 0, pageCount } = {}) {
    console.log("*** Finding page breaks for", rows.length, "rows with page height:", pageHeight);
    const options = { allowSqueeze, footnoteChrome };
    if (!pageCount) {
        return planPages(rows, pageHeight, options).pageBreaks;
    }
    // A page is never empty, so there is no plan with more pages than rows
    if (pageCount <= rows.length) {
        const exact = planPages(rows, pageHeight, { ...options, pageCount });
        if (exact.feasible) {
            return exact.pageBreaks;
        }
    }
    return fixedPageCountFallback(rows, pageHeight, pageCount, options);
}

// What to plan when `rows` cannot be laid out on exactly `pageCount` pages
// with their writing space at its authored heights.  That happens two ways:
// there is too much for that many pages, or there are fewer places a page may
// start than pages asked for.  `options` is {allowSqueeze, footnoteChrome}, as
// findPageBreaks() was given them.  Returns page breaks, as findPageBreaks()
// does.
//
// The count is the author's, so it is kept if anything will keep it: first by
// squeezing the writing space below its authored heights, which is what a
// page on a single sheet does when it is too full.  Failing that, the count
// comes down a page at a time, for rows with too few places to break, and each
// smaller count is tried as authored before it is tried squeezed.  No count
// above the number of rows is tried, since a page is never empty: however
// large the count asked for, it costs no more than one the rows can meet.
// Rows that are too much for the count even squeezed fit no smaller one
// either, and get as many pages as they need.
function fixedPageCountFallback(rows, pageHeight, pageCount, options) {
    const squeezed = { ...options, allowSqueeze: true };
    let plan = { feasible: false };
    for (let count = Math.min(pageCount, rows.length); !plan.feasible && count >= 1; count--) {
        // findPageBreaks() has already tried the count asked for as authored
        if (count < pageCount) {
            plan = planPages(rows, pageHeight, { ...options, pageCount: count });
        }
        if (!plan.feasible) {
            plan = planPages(rows, pageHeight, { ...squeezed, pageCount: count });
        }
    }
    if (!plan.feasible) {
        plan = planPages(rows, pageHeight, options);
    }
    if (plan.pageBreaks.length === pageCount) {
        console.log("A page only fits on", pageCount, "sheets with its writing space squeezed.");
    } else {
        console.warn("A page cannot be laid out on exactly", pageCount, "sheets; using", plan.pageBreaks.length, "instead.");
    }
    return plan.pageBreaks;
}

// The planner behind findPageBreaks().  Returns {pageBreaks, feasible}: the
// breaks of the cheapest plan, and whether there is a plan at all, which there
// always is unless a `pageCount` was asked for.
function planPages(rows, pageHeight, { allowSqueeze = false, footnoteChrome = 0, pageCount } = {}) {
    // An array for the page breaks.  The nth element will be the index of the first row on page n+1.
    let pageBreaks = [];
    // Whether a page that started at row k would open with blank writing
    // space, which it must never do: the first row there that shows anything
    // is a workspace.  Every hint/answer/solution is hidden while pages are
    // planned (see rewriteSolutions()), and a hidden one shows nothing -- so
    // it is looked past, or it would let a question's workspace, hoisted out
    // behind its solutions, open the next page.
    const opensWithWorkspace = Array(rows.length + 1).fill(false);
    for (let k = rows.length - 1; k >= 0; k--) {
        opensWithWorkspace[k] = rows[k].hidden ? opensWithWorkspace[k + 1] : rows[k].isWorkspace;
    }
    // Whether a page that started at row k would show nothing at all, every
    // row from there to the end being hidden.  Such rows take no room, so they
    // can always stay on the page before, and a page of their own would be a
    // blank sheet at the end of the printout.  A hidden solution after a block
    // cut up by cutLongBlocksIn() is such a row, and the parts of the block
    // after the first belong to no group that would hold it to the page before.
    const opensWithNothing = Array(rows.length + 1).fill(false);
    for (let k = rows.length - 1; k >= 0; k--) {
        opensWithNothing[k] = rows[k].hidden && (k === rows.length - 1 || opensWithNothing[k + 1]);
    }
    // Whether a page may start at row k.
    const illegalStart = k => opensWithWorkspace[k] || opensWithNothing[k];
    // The first row after row i that a page may start with.
    const nextLegalStart = i => {
        let k = i + 1;
        while (k < rows.length && illegalStart(k)) k++;
        return k;
    };

    // Fill in one layer of the plan: for every row i, the cheapest page that
    // starts there, given in `restCost` what the rows after any page cost.
    //
    // With no page count asked for there is a single layer, and it is its own
    // `restCost`: rows are visited last to first, and a page starting at row i
    // only ever looks up rows after it.  With a page count, layer p holds the
    // cost of rows i to the end on exactly p pages, and looks up layer p - 1.
    const fillLayer = (minCost, nextPageBreak, restCost) => {
        // Now loop through the rows in reverse order to find the optimal page breaks.
        for (let i = rows.length - 1; i >= 0; i--) {
            let cumulativeHeight = 0;
            let cumulativeWorkspaceHeight = 0;
            let cumulativeSqueezableHeight = 0;
            let cumulativeFootnoteHeight = 0;
            let tallestRow = 0;
            // Loop through the rows starting from i to find the best page break
            for (let j = i; j < rows.length; j++) {
                cumulativeHeight += rows[j].height;
                cumulativeWorkspaceHeight += rows[j].workspaceHeight;
                cumulativeSqueezableHeight += rows[j].squeezableHeight;
                cumulativeFootnoteHeight += rows[j].footnoteHeight || 0;
                // The footnote block is only on the page if something on the page
                // referenced a footnote, and then it costs its own rule and padding
                // once, however many entries it ends up holding.
                const footnotesHeight = cumulativeFootnoteHeight > 0
                    ? cumulativeFootnoteHeight + footnoteChrome
                    : 0;
                // A row taller than a whole page cannot be placed at its authored
                // size no matter how the breaks fall, so squeezing is forced for
                // any page that has to hold it -- see pageCost().  A row drags its
                // own footnotes onto the page with it, so it is the pair that has
                // to fit, not the row alone.
                const rowWithNotes = rows[j].footnoteHeight
                    ? rows[j].height + rows[j].footnoteHeight + footnoteChrome
                    : rows[j].height;
                tallestRow = Math.max(tallestRow, rowWithNotes);
                const next = rows[j + 1];

                const thisPage = pageCost({
                    pageHeight,
                    naturalHeight: cumulativeHeight + footnotesHeight,
                    workspaceHeight: cumulativeWorkspaceHeight,
                    squeezableHeight: cumulativeSqueezableHeight,
                    splitsGroup: !!(next && rows[j].group && rows[j].group === next.group),
                    splitsBlock: !!(next && rows[j].block === next.block),
                    allowSqueeze,
                    squeezeIsForced: tallestRow > pageHeight,
                    isLastPage: j === rows.length - 1,
                });
                if (thisPage === Infinity) {
                    // This page overflows even with all its writing space squeezed
                    // away, and every longer page would too, so stop extending it.
                    if (j === i) {
                        // The page height is too big for a single row.  We make this row its own page and move on
                        // -- along with any writing space that follows it, which must not open the next page.
                        console.log("Row", i, "exceeds page height by itself, setting as its own page.");
                        nextPageBreak[i] = nextLegalStart(i);
                        // No cost for a single row.  With a page count, though,
                        // the pages after it must still come out to the count.
                        minCost[i] = pageCount ? restCost[nextPageBreak[i]] : 0;
                    }
                    break;
                }
                // A page must never open with blank writing space: a workspace
                // row belongs under the question it was authored for, so breaking
                // right before one is simply not a legal break.  (When the group
                // genuinely cannot be held together, the page ends after the
                // workspace instead -- see the fallback below.)
                // Nor may one open with nothing but hidden rows to the end.
                if (illegalStart(j + 1)) continue;

                const cost = thisPage + restCost[j + 1]; // plus the cost of the following pages
                if (cost < minCost[i]) {
                    minCost[i] = cost;
                    nextPageBreak[i] = j + 1; // Set the next page break to be after row j
                }
            }
            // Every candidate break was illegal: the only places to end the page
            // before it overflowed would open the next one with writing space.
            // Typically that is a question whose workspace, at its authored
            // height, does not fit on the page with it.  End the page after that
            // workspace instead, where adjustWorkspaceToFitPage() squeezes it into
            // the room there is -- still under its question, which blank space at
            // the top of the next page would not be.  This also keeps backtracking
            // below making progress rather than looping on nextPageBreak === -1.
            if (nextPageBreak[i] === -1) {
                const end = nextLegalStart(i);
                nextPageBreak[i] = end;
                minCost[i] = restCost[end];
            }
        }
    };

    if (pageCount) {
        // Layer 0 is no pages at all, which only no rows can be laid out on.
        const noPages = Array(rows.length + 1).fill(Infinity);
        noPages[rows.length] = 0;
        const costs = [noPages];
        const breaks = [null];
        for (let p = 1; p <= pageCount; p++) {
            // No rows cannot be laid out on a page: a page is never empty
            costs.push(Array(rows.length + 1).fill(Infinity));
            breaks.push(Array(rows.length).fill(-1));
            fillLayer(costs[p], breaks[p], costs[p - 1]);
        }
        if (rows.length === 0 || costs[pageCount][0] === Infinity) {
            return { pageBreaks, feasible: false };
        }
        // Backtrack down the layers, one page from each
        let nextPage = 0;
        for (let p = pageCount; p >= 1; p--) {
            nextPage = breaks[p][nextPage];
            pageBreaks.push(nextPage);
        }
        return { pageBreaks, feasible: true };
    }

    // An array for the minimum cost possible for rows i to the end.
    let minCost = Array(rows.length + 1).fill(Infinity);
    minCost[rows.length] = 0; // No cost for no rows
    // An array to keep track of the next row to start a new page after i in minCost.
    let nextPageBreak = Array(rows.length).fill(-1);
    fillLayer(minCost, nextPageBreak, minCost);
    // Backtrack to find the actual page breaks based on nextPageBreak
    // Note: nextPage used to be set to 1.
    // This meant the very first page's title height was never counted against that page's budget during optimization, even though it still occupied real space once pages were built.
    // This caused the first page to sometimes exceed capacity, and the resulting correction to cascade into large wasted-space gaps on later pages.
    let nextPage = 0;
    while (nextPage < rows.length) {
        pageBreaks.push(nextPageBreak[nextPage]);
        nextPage = nextPageBreak[nextPage];
    }
    return { pageBreaks, feasible: true };
}

// Function to set CSS variables and @page rules for page geometry.  This will be called whenever the paper size or margins change (in practice, only when page size changes, since margins are fixed for now).
function setPageGeometryCSS({paperSize, margins}) {
    console.log("*** Setting page geometry CSS for paper size:", paperSize, "with margins:", margins);
    // Remove any existing geometry CSS to avoid duplicates
    const existingStyle = document.getElementById("page-geometry-css");
    if (existingStyle) {
        existingStyle.remove();
    }
    let wsWidth = paperSize === "letter" ? "816px" : "794px"; // 8.5in for Letter, 210mm for A4
    let wsHeight = paperSize === "letter" ? "1056px" : "1123px"; // 11in for Letter, 297mm for A4
    // Create a new style element for geometry CSS
    const style = document.createElement("style");
    // Add an identifier to the style element to avoid conflicts
    style.id = "page-geometry-css";
    // NB we need to add the fallback values for the margins in @page because some browsers do not support CSS variables in @page rules.
    style.textContent = `
        :root {
            --ws-width: ${wsWidth};
            --ws-height: ${wsHeight};
            --ws-top-margin: ${margins.top}px;
            --ws-right-margin: ${margins.right}px;
            --ws-bottom-margin: ${margins.bottom}px;
            --ws-left-margin: ${margins.left}px;
        }
        @page {
            margin: var(--ws-top-margin, ${margins.top}px) var(--ws-right-margin, ${margins.right}px) var(--ws-bottom-margin, ${margins.bottom}px) var(--ws-left-margin, ${margins.left}px);
        }
    `;
    document.head.appendChild(style);
}

function toggleWorkspaceHighlight(isChecked) {
    if (isChecked) {
        // Toggle the highlight class on the body based on the checkbox state
        document.body.classList.add("highlight-workspace");
        // If we haven't already inserted divs to show the original workspace heights, do that now
        if (!document.querySelector('.workspace-container')) {
            console.log("adding original workspace divs");
            // Insert divs to show the original workspace
            document.querySelectorAll('.workspace').forEach(workspace => {
                // Create a container div to hold the workspace div and the original div
                const container = document.createElement('div');
                container.classList.add('workspace-container');
                // Deliberately no fixed height on the container.
                //
                // A height snapshotted here goes stale the moment
                // adjustWorkspaceToFitPage() resizes the workspace -- and
                // because flattenSolutionsIn() has already hoisted the
                // workspace out to be a top-level row, this container *is*
                // that row, so the stale value is what createPrintoutPages()
                // measures.  setInitialWorkspaceHeights() resets the
                // `.workspace` back to its authored height but knows nothing
                // about the wrapper, so pagination would plan against the
                // previous, stretched size, hand each page more slack than it
                // really has, and stretch the workspaces again -- a feedback
                // loop that made the whole layout depend on whether the
                // "highlight workspace" box happened to be ticked.
                //
                // Letting the container size to its content keeps it exactly
                // as tall as the workspace at all times, with no value to
                // synchronise.  The marker below is taken out of flow so that
                // it cannot contribute height either.
                container.style.position = 'relative';
                const original = document.createElement('div');
                original.classList.add('original-workspace');
                const originalHeight = workspace.getAttribute('data-space') || '0px';
                original.setAttribute('title', 'Author-specified workspace height (' + originalHeight + ')');
                // Use the data-space attribute for height of original workspace
                original.style.height = originalHeight;
                // Overlaid rather than laid out beside the workspace: it still
                // shows the authored height (overflowing visibly when that is
                // taller than what the workspace was squeezed to, which is the
                // point of the marker) without affecting the row's own height.
                original.style.position = 'absolute';
                original.style.top = '0';
                original.style.left = '0';
                // insert original div before the workspace content
                container.appendChild(original);
                // The container stands in for the workspace as a pagination
                // row while the overlay is on, so it has to carry the group
                // stamp too -- otherwise the question and its writing space
                // stop being seen as one unit.  See isWorkspaceRow().
                if (workspace.dataset.blockGroup) {
                    container.dataset.blockGroup = workspace.dataset.blockGroup;
                }
                // ...and, for the same reason, the indent that keeps a hoisted
                // workspace lined up with its task.  See moveDepthClass().
                moveDepthClass(workspace, container);
                // Move the workspace into the container
                workspace.parentNode.insertBefore(container, workspace);
                container.appendChild(workspace);
                // Flag the marker when the author asked for more room than the
                // workspace was ultimately given.  Measured only now that both
                // elements are actually in the document -- offsetHeight on a
                // detached node is always 0, so checking this before the insert
                // above (as this did previously) could never be true, and the
                // warning never appeared.
                if (original.offsetHeight > workspace.offsetHeight) {
                    original.classList.add('warning');
                }
            });
        }
    } else {
        document.body.classList.remove("highlight-workspace");
        // Remove the original workspace divs.  We don't want to keep these in, as they interfere with changing page sizes and workspace heights.
        document.querySelectorAll('.workspace-container').forEach(container => {
            const workspace = container.querySelector('.workspace');
            // The workspace is about to be the row again, so it takes the
            // indent back with the role.
            moveDepthClass(container, workspace);
            // Move the workspace out of the container
            container.parentNode.insertBefore(workspace, container);
            // Remove the container
            container.remove();
        });
    }
}

function getPaperSize() {
    let paperSize = localStorage.getItem("papersize");
    if (paperSize) {
      return paperSize;
    } else {
        // Try to set papersize based on user's geographic region
        // Default to 'letter' for North and South America, 'a4' elsewhere
        try {
          fetch('https://ipapi.co/json/')
            .then(response => response.json())
            .then(data => {
          let continent = data && data.continent_code ? data.continent_code : "";
          paperSize = (continent === "NA" || continent === "SA") ? "letter" : "a4";
          const radio = document.querySelector(`input[name="papersize"][value="${paperSize}"]`);
          if (radio) {
            radio.checked = true;
            localStorage.setItem("papersize", paperSize);
          }
          document.body.classList.remove("a4", "letter");
          document.body.classList.add(paperSize);
          console.log("Setting papersize to", paperSize);
            })
            .catch((err) => {
            // rethrow to be caught by the outer catch
            throw err;
            });
        } catch (e) {
          // fallback: default to letter
          const radio = document.querySelector(`input[name="papersize"][value="letter"]`);
          if (radio) radio.checked = true;
        }
    }
    return paperSize || "letter";
}

// A project-like born hidden as a knowl (the publisher's knowl-project) renders
// as
//   <details id="..."><summary><h2 class="heading"/><div class="print-links"/></summary>
//     <article class="knowl__content">...</article></details>
// so the id lands on the <details>, the title sits in the <summary>, and the
// content is a separate article with no title of its own.  Rebuild it as the
// single block a visible project would have produced, title first, so the rest
// of the preview needs to know nothing about knowls.  Returns the block to
// preview, or the <details> unchanged if it is not shaped as expected.
function flattenKnowledPrintout(details) {
    const content = details.querySelector(':scope > .knowl__content');
    if (!content) {
        console.warn("Born-hidden printout has no knowl content; previewing as-is:", details);
        return details;
    }
    const heading = details.querySelector(':scope > summary > .heading');
    if (heading) {
        content.insertBefore(heading, content.firstChild);
    }
    // It is the page now, not knowl content.  Carry the id over so the preview
    // keeps the identity named in the URL.
    content.classList.remove('knowl__content');
    content.id = details.id;
    // Moves content out of details, then drops the details (and its summary).
    details.replaceWith(content);
    return content;
}

// The print icon has to live inside the <summary> of a born-hidden knowl to be
// visible while the knowl is closed, but a click in a <summary> is the knowl's
// own open/close toggle.  So follow the link ourselves and swallow the toggle.
document.addEventListener("click", (ev) => {
    const link = ev.target.closest("a.print-link");
    if (!link || !link.closest("summary")) return;
    ev.preventDefault();
    ev.stopPropagation();
    window.location.assign(link.href);
});

// Function to load the printout section and switch to print stylesheet.  This will run whenever a user clicks on a print preview link (which adds ?printpreview=sectionID to the URL).
async function loadPrintout(printableSectionID) {

    // Switch to print-worksheet.css for print preview
    const themeStylesheetLink = document.querySelector('link[rel="stylesheet"][href*="theme"]');
    // get the href of the theme stylesheet link
    const themeStylesheetHref = themeStylesheetLink ? themeStylesheetLink.getAttribute('href') : null;
    if (themeStylesheetHref) {
        // replace 'theme.css' with 'print-worksheet.css' in the href
        const printStylesheetHref = themeStylesheetHref.replace(/theme.*\.css/, 'print-worksheet.css');
        // Swap stylesheets by replacing the <link> element rather than by
        // rewriting the href of the existing one.
        //
        // Everything below depends on the print stylesheet actually being in
        // force -- every height this file measures is measured under it -- so
        // the swap has to be waited on.  But Chromium does not fire "load" on a
        // link whose href is rewritten in place: the new stylesheet is fetched
        // and applied, and no event is ever dispatched, so waiting on one hangs
        // here forever and the preview is left as an unpaginated page.  A
        // freshly created element fires load, and error, reliably.
        //
        // The new link goes in alongside the old one and the old one comes out
        // only once the new one has loaded, so the preview is never briefly
        // unstyled.  Resolving on "error" too means a print stylesheet that is
        // missing or fails to fetch degrades to a preview styled by the theme,
        // rather than to no preview at all.
        const printStylesheetLink = document.createElement('link');
        printStylesheetLink.setAttribute('rel', 'stylesheet');
        printStylesheetLink.setAttribute('type', 'text/css');
        const stylesheetSettled = new Promise((resolve) => {
            printStylesheetLink.addEventListener('load', resolve, { once: true });
            printStylesheetLink.addEventListener('error', resolve, { once: true });
        });
        printStylesheetLink.setAttribute('href', printStylesheetHref);
        themeStylesheetLink.after(printStylesheetLink);
        await stylesheetSettled;
        themeStylesheetLink.remove();
    }

    // Find the element with this ID.  For a worksheet or handout this is the
    // division's section; for a standalone project-like printout it is the
    // project's article, nested somewhere inside a division section, or a
    // <details> if the project is born hidden as a knowl.
    let printableSection = document.getElementById(printableSectionID);
    if (!printableSection) {
        console.error("No printable element found with ID:", printableSectionID);
        return;
    }
    if (printableSection.tagName === "DETAILS") {
        printableSection = flattenKnowledPrintout(printableSection);
    }
    // Mark it as the printout so the stylesheet and the pagination code below
    // can find it without knowing which kind of element it is.
    printableSection.classList.add("printout");
    // Remove any existing sections from .ptx-content and add only the printable
    // section.  Removing a section that contains the printout is harmless: we
    // still hold a reference to it, and re-attach it on the next line.
    const ptxContent = document.querySelector('.ptx-content');
    const existingSections = ptxContent.querySelectorAll(':scope > section');
    existingSections.forEach(sec => ptxContent.removeChild(sec));
    ptxContent.appendChild(printableSection);
}

// Whether hint/answer/solution divs of `solutionType` start hidden when the
// reader has not said otherwise: answers and solutions do, hints don't.
// Single source of truth for that default so rewriteSolutions() (which needs
// it immediately, before the checkbox that owns it has even been set up), the
// checkbox setup loop below, and the dialog's reset button can't drift apart.
function solutionTypeHiddenByDefault(solutionType) {
    return solutionType === "answer" || solutionType === "solution";
}

// Whether hint/answer/solution divs of `solutionType` should be hidden: the
// user's stored choice if there is one, otherwise the default.
function solutionTypeHidden(solutionType) {
    const stored = localStorage.getItem(`hide-${solutionType}`);
    if (stored !== null) {
        return stored === "true";
    }
    return solutionTypeHiddenByDefault(solutionType);
}

// Function to redo solutions details to divs with summary as title
async function rewriteSolutions() {
    // A footnote is a <details> too, but it is not a knowl to be unfolded in
    // place: rebuildFootnotes() clones its text into a block at the foot of
    // whichever page the reference lands on, the way a book sets footnotes, and
    // only the marker stays inline.  Rewriting one here would instead drop its
    // number into the text as an <h5> heading and its contents as a bordered
    // box, in the middle of the sentence that referenced it.
    // Innermost first: rewriting a knowl copies its content, so a hint inside an
    // exercise that is a knowl itself has to be rewritten before the exercise,
    // or it is the copy left behind that gets rewritten.
    const born_hidden_knowls = [...document.querySelectorAll('.printout details:not(.ptx-footnote)')].reverse();
    born_hidden_knowls.forEach(function(detail) {
        const summary = detail.querySelector('summary');
        const content = detail.innerHTML.replace(summary.outerHTML, '');
        const div = document.createElement('div');
        div.classList = detail.classList;
        // Unconditionally hidden here, regardless of the stored/default
        // preference for this solutionType: the very first pagination pass
        // needs one single, reproducible "everything hidden" starting point
        // to lay pages out against (see the DOMContentLoaded handler below,
        // where whichever types should actually start visible get revealed
        // afterward, through the same incremental show/hide path a checkbox
        // toggle uses). Basing initial layout on the *actual* visibility
        // instead would make that layout as reachable only from that one
        // specific combination of shown/hidden types, instead of from the
        // one common base every hide always returns to.
        for (const solutionType of ["hint", "answer", "solution"]) {
            if (div.classList.contains(solutionType)) {
                div.classList.add("hidden");
                break;
            }
        }
        if (summary) {
            const title = document.createElement('h5');
            title.innerHTML = summary.innerHTML;
            div.appendChild(title);
        }
        const body = document.createElement('div');
        body.innerHTML = content;
        div.appendChild(body);
        detail.parentNode.replaceChild(div, detail);
    });
    if (typeof MathJax !== "undefined" && MathJax.typesetPromise) {
        await MathJax.typesetPromise();
    }
}

// Utility to convert various CSS length units to pixels
function toPixels(value) {
    if (typeof value === "number") return value;
    if (typeof value !== "string") return 0;
    value = value.trim();
    if (value.endsWith("px")) {
        return parseFloat(value);
    } else if (value.endsWith("in")) {
        return Math.floor(parseFloat(value) * 96);
    } else if (value.endsWith("cm")) {
        return Math.floor(parseFloat(value) * 37.8);
    } else if (value.endsWith("mm")) {
        return Math.floor(parseFloat(value) * 3.78);
    } else if (value.endsWith("pt")) {
        return Math.floor(parseFloat(value) * (96 / 72));
    } else {
        // fallback: try to parse as px
        return parseFloat(value) || 0;
    }
}

// A cheap fingerprint of the current page layout: how many pages there are
// and each one's height. Good enough to tell "still changing" from "settled"
// without needing to know *why* something might still be resizing (MathJax,
// an image, a browser reflow after a class toggle, etc).
function pageLayoutSignature() {
    return [...document.querySelectorAll('.onepage')]
        .map(page => Math.round(layoutRect(page).height))
        .join(',');
}

// Repeatedly call `settle` (a synchronous pagination/layout pass) on an
// interval, stopping as soon as the page layout looks the same for
// `stableTicks` ticks in a row -- i.e. nothing is left to settle -- rather
// than always running for the full `timeoutMs` window. `timeoutMs` is a hard
// cap for content that can never fully converge (e.g. a single block
// permanently too tall for one page -- see addSpilloverPages()); without it,
// content still actively resizing (a solution knowl settling into its final
// size, a late-typesetting equation) could stop being watched too early.
//
// Without the early stop, `settle` -- which can call
// addHeadersAndFootersToPrintout(), destroying and recreating every
// header/footer contenteditable div -- would otherwise run unconditionally
// on every tick for the whole window, on every checkbox toggle, even long
// after nothing is actually still changing: wasted layout work at best, and
// at worst it yanks the cursor out from under someone mid-edit in a header
// or footer field.
async function pollUntilSettled(settle, {timeoutMs = 2000, intervalMs = 100, stableTicks = 3} = {}) {
    const deadline = Date.now() + timeoutMs;
    let lastSignature = null;
    let stableCount = 0;
    while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, intervalMs));
        settle();
        const signature = pageLayoutSignature();
        if (signature === lastSignature) {
            if (++stableCount >= stableTicks) return;
        } else {
            stableCount = 0;
            lastSignature = signature;
        }
    }
}

// Show or hide every div of `solutionType` and adjust pagination to match.
// Shared by the checkbox change handler and by the initial application of
// stored/default visibility right after the base layout is built, so both
// paths are guaranteed to behave identically.
//
// Always incremental -- addSpilloverPages()/collapseSpilloverPages() acting
// on the existing .onepage structure -- never a full recompute
// (resetPrintoutPagination()/createPrintoutPages()). The base layout (built
// with every hint/answer/solution hidden -- see rewriteSolutions()) assigns
// each row to a page exactly once; a full recompute after that would
// re-derive page breaks from whatever happens to be visible at the time,
// which depends on which other types happen to be shown, so a show/hide
// round trip on one type wasn't guaranteed to land back on the same layout
// it started from. Collapsing always folds back toward that one base, and
// showing only ever pushes overflow forward onto a new page, so hiding
// reliably undoes exactly what showing did.
//
// Runs under withIframesDetached() since the repagination and collapse work
// below can move a row -- and any iframe inside it -- several times over the
// course of one toggle.
async function applySolutionVisibility(solutionType, hidden, {paperSize, margins}) {
    document.querySelectorAll(`div.${solutionType}`).forEach(elem => {
        if (hidden) { elem.classList.add("hidden"); }
        else { elem.classList.remove("hidden"); }
    });
    await withIframesDetached(async () => {
        if (hidden) {
            collapseSpilloverPages(margins);
            adjustWorkspaceOrRepaginate({paperSize, margins, fullRecompute: false});
            // Content just hidden (e.g. a long solution) can take a moment to
            // finish settling into its final, compact size, so an immediate
            // measurement can miss a page that's actually able to collapse.
            await pollUntilSettled(() => {
                collapseSpilloverPages(margins);
                adjustWorkspaceOrRepaginate({paperSize, margins, fullRecompute: false});
            });
        } else {
            // A spillover page made for what was shown before is not where the
            // page is full now: it can start inside a block (see cutBlock()), or
            // hold writing space that a reveal lets be squeezed again (see
            // holdsAuthoredWorkspace()).  So fold back first, as hiding does, or
            // those pages would outlive their reason, and the layout would
            // depend on the order things were revealed in.
            collapseSpilloverPages(margins);
            adjustWorkspaceOrRepaginate({paperSize, margins, fullRecompute: false});
            await pollUntilSettled(() => {
                if (pageOverflows()) {
                    addSpilloverPages(margins);
                    adjustWorkspaceToFitPage({paperSize, margins});
                }
            });
        }
    });
}

// Text options //

// The reader's choices of type size, line and letter spacing, and typeface for
// the printout, made in the "Printing options" dialog: the menu each is chosen
// from, and where the choice is kept between visits.  Every menu's standard is
// the empty value (see the "print-text-options" template in the XSL).
const PRINT_TEXT_OPTIONS = [
    {name: 'fontSize',      selectId: 'ptx-print-font-size',      storageKey: 'print-font-size'},
    {name: 'lineSpacing',   selectId: 'ptx-print-line-spacing',   storageKey: 'print-line-spacing'},
    {name: 'letterSpacing', selectId: 'ptx-print-letter-spacing', storageKey: 'print-letter-spacing'},
    {name: 'font',          selectId: 'ptx-print-font',           storageKey: 'print-font'},
];

// The choices currently made in the dialog, as {fontSize, lineSpacing,
// letterSpacing, font}.
function readPrintTextChoices() {
    const choices = {};
    for (const option of PRINT_TEXT_OPTIONS) {
        const select = document.getElementById(option.selectId);
        choices[option.name] = select ? select.value : '';
    }
    return choices;
}

// Put text choices on the printout, where print-worksheet.css acts on them.
// An empty choice is the standard, and puts nothing there at all, so the
// stylesheet's own values stand.  The two numeric choices go on as custom
// properties; the named ones as attributes, which the stylesheet maps to the
// spacing or typeface they stand for.
function setPrintTextChoices(printout, {fontSize, lineSpacing, letterSpacing, font}) {
    if (fontSize) {
        printout.style.setProperty('--ptx-print-font-size', `${fontSize}pt`);
    } else {
        printout.style.removeProperty('--ptx-print-font-size');
    }
    if (lineSpacing) {
        printout.style.setProperty('--ptx-print-line-height', lineSpacing);
    } else {
        printout.style.removeProperty('--ptx-print-line-height');
    }
    if (letterSpacing) {
        printout.dataset.printLetterSpacing = letterSpacing;
    } else {
        delete printout.dataset.printLetterSpacing;
    }
    if (font) {
        printout.dataset.printFont = font;
    } else {
        delete printout.dataset.printFont;
    }
}

// The choices setPrintTextChoices() last put on the printout, in the same form
// readPrintTextChoices() gives them.  The dialog can run ahead of these, since
// its changes are queued behind any layout work in progress.
function appliedPrintTextChoices(printout) {
    return {
        fontSize: printout.style.getPropertyValue('--ptx-print-font-size').replace(/pt$/, ''),
        lineSpacing: printout.style.getPropertyValue('--ptx-print-line-height'),
        letterSpacing: printout.dataset.printLetterSpacing || '',
        font: printout.dataset.printFont || '',
    };
}

// Whether the printout's text is set any differently from the standard its
// page breaks were planned against.
function printTextChanged() {
    const printout = getPrintout();
    if (!printout) return false;
    return Object.values(appliedPrintTextChoices(printout)).some(choice => choice !== '');
}

// Whether blank writing space must keep its authored height, with rows that no
// longer fit moved onto a spillover page instead.
//
// Pages are planned so that, with nothing revealed, every workspace gets at
// least the room the author asked for (see pageCost()), and whatever is left
// over on a page is added to it.  Larger text eats that surplus first, and
// then -- since adjustWorkspaceToFitPage() makes any page fit that some
// squeezing can -- the writing space itself, so that on a page with workspace
// the text would never flow anywhere.  A reader who enlarged the text still
// has to write their answers, so here the rule the planner follows is kept.
//
// Only once the text has changed, so that the layout at the standard -- and
// in particular an author's own overfull <page>, which has always been
// squeezed to fit -- is exactly as it was.  And not while anything is
// revealed, for the same reason pageCost() allows squeezing then.
function holdsAuthoredWorkspace() {
    return printTextChanged() && !anySolutionShown();
}

// Wait for the printout's typeface to be ready to measure.  A face that no text
// has used yet is only fetched once some text asks for it, and until it
// arrives that text is set in a fallback with different metrics -- so measuring
// straight away plans against letters the reader will never see.  Bold and
// italic are separate files, and headings and emphasis need them.
async function printFontsLoaded(printout) {
    if (!document.fonts) return;
    const style = getComputedStyle(printout);
    try {
        await Promise.all(['normal', 'bold', 'italic'].map(variant =>
            document.fonts.load(`${variant} ${style.fontSize} ${style.fontFamily}`)));
    } catch (err) {
        console.warn("Could not load the printout's font; measuring with what is available:", err);
    }
    await document.fonts.ready;
}

// Apply the reader's text choices and repaginate to match.
//
// The page breaks are always planned at the standard, and a change of text is
// then handled the way a revealed solution is: incrementally, on top of that
// one base layout, with whatever no longer fits spilled onto extra pages.  Every
// spillover page is folded back first and the overflow split off afresh (see
// collapseSpilloverPages()), so however a reader arrives at a combination of
// choices it comes out the same, and returning to the standard returns to the
// base layout.
async function applyPrintTextChoices(choices, {paperSize, margins}) {
    const printout = getPrintout();
    if (!printout) return;
    // Choices can be queued faster than they are laid out.  Callers pass the
    // dialog as it stands when their turn comes, so all but the first of a
    // burst find nothing left to do.
    const applied = appliedPrintTextChoices(printout);
    if (PRINT_TEXT_OPTIONS.every(option => choices[option.name] === applied[option.name])) return;
    setPrintTextChoices(printout, choices);
    await printFontsLoaded(printout);
    await withIframesDetached(async () => {
        collapseSpilloverPages(margins);
        adjustWorkspaceOrRepaginate({paperSize, margins, fullRecompute: false});
        // Same as hiding a solution: a change in size can take a moment to
        // settle, so keep folding back and re-splitting until it has.
        await pollUntilSettled(() => {
            collapseSpilloverPages(margins);
            adjustWorkspaceOrRepaginate({paperSize, margins, fullRecompute: false});
        });
    });
}

// Event listener for page load to handle print preview setup
window.addEventListener("DOMContentLoaded", async function(event) {
    const urlParams = new URLSearchParams(window.location.search);
    let pendingSettle = Promise.resolve();
    // We condition on the existence of the papersize radio buttons, which only appear in the printout print preview.
    if (urlParams.has("printpreview")) {
        const printableSectionID = urlParams.get("printpreview");
        await loadPrintout(printableSectionID);

        // loadPrintout bails out if the id names nothing printable (a stale or
        // hand-edited URL), so there may be no printout to lay out.
        const printout = getPrintout();
        if (!printout) {
            console.warn("Nothing to preview for printpreview=" + printableSectionID + "; leaving the page as it is.");
            return;
        }

        // Fit the sheet to the window from here on.  Nothing below waits on
        // this: every measurement is in the printout's own pixels, which the
        // scaling does not change (see layoutRect()).
        watchPrintoutFit();

        // If the printout has authored pages, there will be at least one .onepage
        // element. That's purely a property of the source HTML, so it's safe to
        // read this early, before anything below has a chance to touch the DOM.
        // Declared up here (rather than right before its first use, closer to
        // adjustPrintoutPages()) because the hide/reveal checkbox handlers set
        // up below close over it too, and a forward reference to a `const`
        // declared later in this same function only happens to work today
        // because those handlers can't fire before this function finishes
        // running -- moving it here removes that fragility outright.
        const hasAuthoredPages = document.querySelectorAll('.onepage').length > 0;

        // First, get the margins for pages to be passed around as needed.
        const marginList = (printout.getAttribute('data-margins') || "").split(' ');
        // Convert margin values to pixels if they are not already numbers
        const margins = {
            top: toPixels(marginList[0] || "0.75in"), // Default to 0.75in if not specified
            right: toPixels(marginList[1] || "0.75in"),
            bottom: toPixels(marginList[2] || "0.75in"),
            left: toPixels(marginList[3] || "0.75in")
        }

        // Every control below lives in the "Printing options" dialog.  Set it
        // up first, so the button works at once.
        const printOptionsButton = document.getElementById("ptx-print-options-button");
        const printOptionsPopup = document.getElementById("ptx-print-options-popup");
        if (printOptionsButton && printOptionsPopup && window.PTXDialog) {
            new window.PTXDialog(printOptionsPopup, printOptionsButton, {
                closeButton: document.getElementById("ptx-print-options-close-button")
            });
        }

        // Transform all solutions details elements to divs with the summary as a title
        await rewriteSolutions();

        // Get the papersize from localStorage or set it based on user's geographic region.  This will always return a value (defaulting to 'letter' if all else fails).
        let paperSize = getPaperSize();
        if (paperSize) {
        const radio = document.querySelector(`input[name="papersize"][value="${paperSize}"]`);
        if (radio) {
            radio.checked = true;
        }
        // Set the papersize class on body
        document.body.classList.remove("a4", "letter");
        document.body.classList.add(paperSize);
        setPageGeometryCSS({paperSize: paperSize, margins: margins});
        } else {
            console.warn("Bug: paperSize should always have a value here.");
        }
        // Add event listeners to the papersize radio buttons to handle changes
        const papersizeRadios = document.querySelectorAll('input[name="papersize"]');
        papersizeRadios.forEach(radio => {
            radio.addEventListener('change', function() {
                if (this.checked) {
                    // The handlers below read this when they run, so it has to
                    // follow the reader's choice.
                    paperSize = this.value;
                    document.body.classList.remove("a4", "letter");
                    document.body.classList.add(this.value);
                    localStorage.setItem("papersize", this.value);
                    setPageGeometryCSS({paperSize: this.value, margins: margins});
                    adjustWorkspaceToFitPage({paperSize: this.value, margins: margins});
                }
            });
        });

        // Set up (but don't yet apply) the hide hints/answers/solutions
        // checkboxes. Actually showing whichever types should start visible
        // happens later, in one place, after the base layout (built with
        // everything hidden -- see rewriteSolutions()) is fully settled;
        // see the applySolutionVisibility() call near the end of this handler.
        for (const solutionType of ["hint", "answer", "solution"]) {
            const checkbox = document.getElementById(`hide-${solutionType}-checkbox`);
            if (!checkbox) continue;
            // The XSL only generates this checkbox at all if *some* worksheet
            // on the page has this type of content, since one print-preview
            // control panel can be shared by several worksheets (the one
            // actually shown is picked at runtime via ?printpreview=<id>).
            // Whether it applies to *this* worksheet specifically can only be
            // decided here, against the printout that actually got loaded --
            // if not, hide the whole row rather than leave a checkbox with
            // nothing for it to toggle.
            if (!printout.querySelector(`.${solutionType}`)) {
                const row = checkbox.closest('.hide-option');
                if (row) row.classList.add('hidden');
                continue;
            }
            const storageKey = `hide-${solutionType}`;
            checkbox.checked = solutionTypeHidden(solutionType);
            // Persist the default immediately (not just once the user
            // makes an explicit choice), so it's already on record the
            // next time anything -- e.g. rewriteSolutions() -- needs it.
            if (localStorage.getItem(storageKey) === null) {
                localStorage.setItem(storageKey, checkbox.checked ? "true" : "false");
            }
            checkbox.addEventListener("change", async function() {
                await pendingSettle;
                localStorage.setItem(storageKey, this.checked);
                pendingSettle = applySolutionVisibility(solutionType, this.checked, {paperSize, margins});
            });
        }
        // If none of the three applied to this worksheet, every row above
        // just got hidden -- also hide the now-empty group container so it
        // doesn't leave a stray gap in the print-options panel.
        const hideSolutionsOptions = document.querySelector('.hide-solutions-options');
        if (hideSolutionsOptions && !hideSolutionsOptions.querySelector('.hide-option:not(.hidden)')) {
            hideSolutionsOptions.classList.add('hidden');
        }

        // Show the reader's stored text choices in the dialog, but do not
        // apply them yet: pages are planned at the standard, and the choices
        // go on top of that afterward -- see applyPrintTextChoices() below.
        for (const option of PRINT_TEXT_OPTIONS) {
            const select = document.getElementById(option.selectId);
            if (!select) continue;
            select.value = localStorage.getItem(option.storageKey) || "";
            // A stored choice the menu no longer offers selects nothing at all
            if (select.selectedIndex === -1) {
                select.value = "";
            }
        }

        // Finally, with everything set up, we create or adjust the printout pages as needed.

        // Flatten paragraphs sections so page breaks can occur inside them.
        const printoutSection = getPrintout();
        if (printoutSection) {
            flattenParagraphsSections(printoutSection);
        }

        // Wait for all images to load so height measurements are accurate.
        if (printoutSection) {
            await waitForImages(printoutSection);
        }

        // Add explicit await before initial pagination step so all math is settled before measuring content height.
        if (typeof MathJax !== "undefined" && MathJax.typesetPromise) {
            await MathJax.typesetPromise([getPrintout()]);
        }

        // hasAuthoredPages (computed above) picks the right strategy here:
        // preserve authored structure vs. safely recompute a computed layout.
        if (hasAuthoredPages) {
            adjustPrintoutPages(margins);
            if (hasPageGroups()) {
                // The same safety net as below, for the pages that were
                // planned here: an authored page laid out on several sheets.
                pendingSettle = (async () => {
                    await new Promise(r => setTimeout(r, 300));
                    replanPageGroups(margins);
                    adjustWorkspaceOrRepaginate({paperSize: paperSize, margins: margins, fullRecompute: false});
                })();
            }
        } else {
            createPrintoutPages(margins);
            // Safety net: content heights (e.g. proof knowls, large matrices) can
            // still be settling into their final size at this point, which can
            // cause createPrintoutPages to make suboptimal page-break decisions
            // that don't overflow but leave large amounts of wasted space. Since
            // that failure mode isn't detectable via pageOverflows(), just
            // unconditionally re-run pagination once more after a brief settle delay.
            // Tracked via pendingSettle so any checkbox toggle that happens in the
            // meantime waits for this to finish first, instead of racing it.
            pendingSettle = (async () => {
                await new Promise(r => setTimeout(r, 300));
                unwrapOnepages();
                createPrintoutPages(margins);
                addHeadersAndFootersToPrintout();
                adjustWorkspaceToFitPage({paperSize: paperSize, margins: margins});
            })();
        }

        // Add headers and footers to all pages in the printout
        addHeadersAndFootersToPrintout();

        // Add event listeners to the print header/footer checkboxes
        for (const hf of ["first-page-header", "running-header", "first-page-footer", "running-footer"]) {
            const checkbox = document.getElementById(`print-${hf}-checkbox`);
            if (checkbox) {
                // set visibility based on current checkbox state
                checkbox.checked = localStorage.getItem(`print-${hf}`) === "true";
                document.querySelectorAll(`.${hf}`).forEach(elem => {
                    // add hidden to class list
                    if (checkbox.checked) {
                        elem.classList.remove("hidden");
                    } else {
                        elem.classList.add("hidden");
                    }
                });
                // Add event listener to toggle visibility
                checkbox.addEventListener("change", function() {
                    localStorage.setItem(`print-${hf}`, this.checked);
                    // toggle visibility of header/footer divs
                    document.querySelectorAll(`.${hf}`).forEach(elem => {
                        if (checkbox.checked) {
                            elem.classList.remove("hidden");
                        } else {
                            elem.classList.add("hidden");
                        }
                    });
                    // Recompute layout once, after all elements of this type have been toggled
                    adjustWorkspaceToFitPage({paperSize: paperSize, margins: margins});
                });
            }
        }

        // After pages are set up, we adjust the workspace heights to fit the page (based on the paper size),
        // falling back to a spillover page if content still overflows even with workspace at zero.
        adjustWorkspaceOrRepaginate({paperSize: paperSize, margins: margins, fullRecompute: !hasAuthoredPages});
        // Chain onto pendingSettle (rather than overwrite it) so this loop waits
        // for the non-authored-pages safety net scheduled above, if one was
        // scheduled, to finish first. Overwriting it would silently orphan that
        // safety net's promise -- it would still fire on its own timer and mutate
        // the printout unsynchronized with this loop and with whatever a checkbox
        // toggled in the meantime is doing, despite the whole point of
        // pendingSettle being to let a checkbox toggle await "settling in
        // progress" as a single, serialized thing.
        pendingSettle = pendingSettle.then(() => pollUntilSettled(() => {
            if (hasAuthoredPages) {
                // Content still settling into its final size right after
                // load (e.g. a solution knowl, an embedded matrix) can make
                // the very first pass above split content onto a spillover
                // page it doesn't actually need once things settle down.
                // Eagerly try collapsing spillover pages back on every tick
                // and let addSpilloverPages() re-split only what still
                // doesn't fit -- see collapseSpilloverPages()'s comment for
                // why collapsing first, unconditionally, is the reliable order.
                collapseSpilloverPages(margins);
                adjustWorkspaceOrRepaginate({paperSize: paperSize, margins: margins, fullRecompute: false});
            } else if (pageOverflows()) {
                resetPrintoutPagination(margins);
                adjustWorkspaceToFitPage({paperSize: paperSize, margins: margins});
            }
        }));

        // Now that the base layout (built with every hint/answer/solution
        // hidden -- see rewriteSolutions()) has fully settled, reveal
        // whichever types should actually start visible per their stored/
        // default preference, through the same incremental path a checkbox
        // toggle uses. Chained onto pendingSettle so this waits for that
        // settling to finish first -- revealing against a layout that's
        // still being rebuilt out from under it would be measuring against
        // a moving target -- and so a checkbox click in the meantime waits
        // for this in turn, rather than raced against it.
        pendingSettle = pendingSettle.then(async () => {
            for (const solutionType of ["hint", "answer", "solution"]) {
                if (printout.querySelector(`.${solutionType}`) && !solutionTypeHidden(solutionType)) {
                    await applySolutionVisibility(solutionType, false, {paperSize, margins});
                }
            }
        });

        // Last, lay the reader's text choices over that layout, and from here
        // on follow the dialog.  Last so that it is exactly what changing the
        // text on a finished page would do, and a stored choice comes out the
        // same as one made live.  Each run reads the dialog when its turn in
        // pendingSettle comes, so a change made while the page was still
        // loading is picked up by the first, and a burst of changes costs one
        // relayout rather than one each.
        const applyTextChoices = () => {
            const choices = readPrintTextChoices();
            for (const option of PRINT_TEXT_OPTIONS) {
                if (choices[option.name]) {
                    localStorage.setItem(option.storageKey, choices[option.name]);
                } else {
                    localStorage.removeItem(option.storageKey);
                }
            }
            return applyPrintTextChoices(choices, {paperSize, margins});
        };
        pendingSettle = pendingSettle.then(applyTextChoices);
        for (const option of PRINT_TEXT_OPTIONS) {
            const select = document.getElementById(option.selectId);
            if (!select) continue;
            select.addEventListener("change", () => {
                pendingSettle = pendingSettle.then(applyTextChoices);
            });
        }

        // Get the 'highlight workspace' checkbox state from localStorage or set it to false by default
        // NB we need to do this after the adjustment of workspace heights so that the additional original workspace divs don't throw off the calculations when the page is reloaded.
        const highlightWorkspaceCheckbox = document.getElementById("highlight-workspace-checkbox");
        if (highlightWorkspaceCheckbox) {
            // Same reasoning as the hide-hint/answer/solution rows above: this
            // control panel can be shared by several worksheets on the same
            // page, so whether this worksheet actually has any workspace to
            // highlight can only be decided here, against the printout that
            // actually got loaded.
            if (workspaceDivsIn(printout).length === 0) {
                const row = highlightWorkspaceCheckbox.closest('.highlight-workspace-option');
                if (row) row.classList.add('hidden');
            } else {
                highlightWorkspaceCheckbox.checked = localStorage.getItem("highlightWorkspace") === "true";
                highlightWorkspaceCheckbox.addEventListener("change", function() {
                    localStorage.setItem("highlightWorkspace", this.checked);
                    toggleWorkspaceHighlight(this.checked);
                });
                // Initial toggle to apply the highlight class if checked
                toggleWorkspaceHighlight(highlightWorkspaceCheckbox.checked);
            }
        }

        // The dialog's reset button: every option back to its standard but the
        // paper size (see the XSL), as one link in pendingSettle so that the
        // relayouts it sets off run one after another, and after anything
        // already under way.  The checkboxes whose handlers do their work at
        // once are reset through those handlers, first, so the relayouts that
        // follow see them.  The hint/answer/solution ones repaginate
        // asynchronously, and are applied directly: firing their change events
        // would leave every handler waiting on this same link, and then running
        // all at once.
        const resetButton = document.getElementById("ptx-print-options-reset-button");
        if (resetButton) {
            resetButton.addEventListener("click", () => {
                pendingSettle = pendingSettle.then(async () => {
                    const offByDefault = ["first-page-header", "running-header", "first-page-footer", "running-footer"]
                        .map(hf => document.getElementById(`print-${hf}-checkbox`))
                        .concat(highlightWorkspaceCheckbox);
                    for (const checkbox of offByDefault) {
                        if (checkbox && checkbox.checked) {
                            checkbox.checked = false;
                            checkbox.dispatchEvent(new Event("change"));
                        }
                    }
                    for (const option of PRINT_TEXT_OPTIONS) {
                        const select = document.getElementById(option.selectId);
                        if (select) select.value = "";
                    }
                    await applyTextChoices();
                    for (const solutionType of ["hint", "answer", "solution"]) {
                        const checkbox = document.getElementById(`hide-${solutionType}-checkbox`);
                        if (!checkbox || !printout.querySelector(`.${solutionType}`)) continue;
                        const hidden = solutionTypeHiddenByDefault(solutionType);
                        localStorage.setItem(`hide-${solutionType}`, hidden);
                        if (checkbox.checked !== hidden) {
                            checkbox.checked = hidden;
                            await applySolutionVisibility(solutionType, hidden, {paperSize, margins});
                        }
                    }
                });
            });
        }

        console.log("finished adjusting workspace");
    }
});
