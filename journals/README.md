<!--********************************************************************
Copyright (C) 2025-2026  Robert A. Beezer

This file is part of PreTeXt.

PreTeXt is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 2 or version 3 of the
License (at your option).

PreTeXt is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with PreTeXt.  If not, see <http://www.gnu.org/licenses/>.
*****************************************************************-->

# Journals supported by PreTeXt

This folder contains a single `journals.xml` file which holds all relevant data about the journals currently supported by PreTeXt.

This file is the one source of truth for data about these journals.  It is used in the following ways:

- By running the `build.sh` file, the `journals.xml` file will be transformed into a pretext table (via the `journals-to-table.xsl` file) that is placed in the correct location for when the pretext guide is built.
- The publisher variables (`xsl/publisher-variables.xsl`) read `journals.xml` to resolve the journal code in an author's publication file: the journal's LaTeX style, its texstyle file, its numbering, and its default bibliography style.  This is the only place a code is resolved; the `pretext/pretext` script reads the LaTeX style and texstyle file from the report of publisher variables.

## A journal's numbering

A journal whose class or package fixes how divisions, blocks, or equations are numbered records its numbering in its texstyle file, as a `numbering` child of `texstyle`.  The element has children and attributes from the `numbering` element of a publication file:

    <!-- e-jc.sty: "\newtheorem{theorem}{Theorem}", one counter through the article -->
    <numbering>
        <blocks level="0"/>
        <equations level="0"/>
        <footnotes level="0"/>
        <figures level="0" distinct="yes"/>
    </numbering>

- When a publication file names the journal, this element replaces the publication file's `numbering` element entirely, for every conversion, so that numbers and cross-references agree with the journal's pages.  Nothing in the publication file's element is used, and an author whose publication file sets any numbering is warned.
- The element describes the journal's whole numbering, including what its class or package leaves to the document class.  What it does not record takes PreTeXt's default, not the author's choice.
- A journal that lets its authors choose their numbering has no `numbering` element.
- A comment beside the element says where each entry comes from, such as the line of the journal's package that sets it.
- A texstyle file that extends another inherits the element of its base, unless it has a `numbering` element of its own.
- The sample research article, `examples/sample-research-article`, has a publication file for each journal style, to test this.

## Texstyle features for journals with their own conventions

Any texstyle file may use these, which serve journals such as those of the Mathematical Association of America.

- `<ptx-preamble main-font="journal">`: the journal's class or package sets the text font (as `mathmag.sty` sets Times), so under pdflatex PreTeXt keeps the T1 font encoding but does not load Latin Modern.
- `<appendices>`: the first appendix is preceded by `\appendix`, or by the command named in `@cmd` (without its backslash); inside an environment (`@env`) nothing more is written.  Each appendix is a `\section`.  `@title-prefix` (for example `"Appendix: "`) goes before each appendix title, for journals whose sections are unnumbered.
- `<biographies>`: authors' biographies, from `author/biography`, for journals that set them at the end of an article.  The children are applied once for each author who has a biography, as in an `<author-list>`, with `<ptx-personname/>` and `<ptx-biography/>` available.  `@env` or `@heading` wraps the list, and nothing is written if no author has a biography.
- `<text>` may be a child of `<texstyle>` itself, for raw LaTeX between other elements, as in the Monthly's submission title page.
- The `theorem` counter, which theorem-like environments share, resets at the division where the numbering of blocks resets: the journal's numbering when its texstyle file has a `numbering` element, and otherwise the publication file's.
- `<ptx-email before="(" after=")"/>`: the text of `@before` and `@after` is written only when the author has an email, so an author without one leaves no empty parentheses.
- `<mainmatter title-punctuation="yes"/>`: the titles of sections, subsections, and subsubsections end with a period, for a journal whose template has its authors type one, as the Monthly's does for its run-in headings.  The same attribute on `<appendices>` does this for the titles of appendices.  A title that already ends with a question mark or an exclamation point gets no period, and a cross-reference by title does not include the period.
- A `<keywords>` with `<keywords>` children wraps them, in an environment (`@env`) or after a heading (`@heading`).  The wrapper is written only when the document has keywords with the `@authority` that one of the children asks for, so an article without keywords gets no empty environment.
