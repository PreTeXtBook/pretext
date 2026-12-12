<?xml version='1.0'?>

<!--********************************************************************
Copyright (C) 2020-2026  Robert A. Beezer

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
*********************************************************************-->

<!-- We build a very basic HTML page intended for MathJax    -->
<!-- to process with its *-page tools                        -->
<!--                                                         -->
<!-- Pro: faster than a new system call for each and         -->
<!--      every math element                                 -->
<!-- Pro: if MathJax produces output that is not XHTML       -->
<!--      any defects will be minimal and controllable       -->
<!-- Con: one massive cache of font info, which could be     -->
<!--      much more than an eventual chunked page might need -->
<!--                                                         -->
<!-- The result is meant to be processed by the              -->
<!-- package-math.xsl  stylesheet for eventual use           -->

<!-- NB: string functions can leave if latex macros get fixed elsewhere -->
<xsl:stylesheet
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"
    xmlns:xml="http://www.w3.org/XML/1998/namespace"
    xmlns:str="http://exslt.org/strings"
    xmlns:pi="http://pretextbook.org/2020/pretext/internal"
    extension-element-prefixes="str"
    exclude-result-prefixes="pi"
>

<!-- Get internal ID's for filenames, etc -->
<!-- Standard conversion groundwork       -->
<xsl:import href="../publisher-variables.xsl"/>
<xsl:import href="../pretext-assembly.xsl"/>
<xsl:import href="../pretext-common.xsl"/>

<!-- Use the HTML variants, as we are making input for MathJax -->
<xsl:import href="../pretext-html.xsl" />

<!-- Extraction infrastructure, plus redefinition -->
<!-- of entry template, so *after* HTML template  -->
<xsl:import href="../extract-identity.xsl" />

<!-- Write XML, since 'output="html"' creates things  -->
<!-- like unclosed "meta" and these get replicated by  -->
<!-- the MathJax tools, producing a non-XML file. -->

<!-- Output an HTML for MathJax to consume page -->
<xsl:output method="xml" encoding="UTF-8" omit-xml-declaration="yes" doctype-system="about:legacy-compat"/>

<!-- This variable controls representations of interactive exercises   -->
<!-- built in  pretext-assembly.xsl.  The imported  pretext-html.xsl   -->
<!-- stylesheet sets it to "dynamic".  But for this stylesheet we want -->
<!-- to utilize the "standard" PreTeXt exercise versions built with    -->
<!-- "static".  See both  pretext-assembly.xsl  and  pretext-html.xsl  -->
<!-- for more discussion. -->
<xsl:variable name="exercise-style" select="'static'"/>

<!-- This stylesheet is parameterized by how trailing punctuation       -->
<!-- is handled by math elements.  An  xsl:param  immediately overrides -->
<!-- the global cross-stylesheet variable, to counteract how the HTML   -->
<!-- routinely incorporates trailing punctuation into the LaTeX math.   -->
<!-- The param default is the same as the variable default.             -->
<!-- NB: a stylesheet that eventually consumes this math will need to   -->
<!-- use the modal "get-clause-punctuation" template to coordinate with -->
<!-- what happens here.  Give the global varible the same value and     -->
<!-- then the "get-clause-punctuation" used at the end of the           -->
<!-- construction of the math element should produce the right action.  -->
<xsl:param name="math.punctuation" select="'none'"/>
<xsl:variable name="math.punctuation.include" select="$math.punctuation"/>

<!-- A consumer that renders the math SVG into a single-file target  -->
<!-- (such as the XSL-FO conversion to PDF) can make a               -->
<!-- cross-reference inside math an active link by setting this to   -->
<!-- 'yes': the "xref" then emits a \href{#id} that MathJax turns    -->
<!-- into an SVG "a" element. The "#id" is the shared "unique-id" of -->
<!-- the target, so it matches the anchor that conversion places on  -->
<!-- the target. Off ('no') by default, since a chunked target       -->
<!-- (HTML, EPUB) needs a filename, not a bare fragment, and not     -->
<!-- every reader honors the SVG link.                               -->
<xsl:param name="math.cross-references" select="'no'"/>

<!-- Braille places the label of a numbered display at the left of its   -->
<!-- expression, wherever print puts it, as the first symbol of its      -->
<!-- braille line [Nemeth Code 2022, 26.4.4].  With 'column', a display  -->
<!-- with a numbered or tagged row is written as an alignment whose      -->
<!-- first column holds the labels, so the Speech Rule Engine translates -->
<!-- each label and pads the columns, keeping labels and the author's    -->
<!-- alignment in line.  The default, 'tag', writes \tag{} for the right -->
<!-- margin of print.                                                    -->
<!--                                                                     -->
<!-- [Nemeth Code 2022]  Braille Authority of North America, "The Nemeth -->
<!-- Braille Code for Mathematics and Science Notation, 2022",           -->
<!-- https://www.brailleauthority.org/sites/default/files/2024-02/       -->
<!--     Nemeth_2022.pdf                                                 -->
<xsl:param name="math.display-labels" select="'tag'"/>

<!-- We import the HTML stylesheet since we want HTML versions of -->
<!-- the math bits, but we don't need all the chunking machinery  -->
<!-- for extracting math, since we are building a single file,    -->
<!-- so we set the level to control associated templates          -->
<xsl:variable name="chunk-level" select="number(0)"/>

<!-- Base HTML conversion (which we have imported) wraps mathematics   -->
<!-- with a class "process-math", which is specified in the MathJax 3  -->
<!-- configuration so we can ignore non-math bits and not get confused -->
<!-- by stray LaTeX/ASCIIMath/MathJax markup.  Here we just rip out    -->
<!-- and package math for subsequent processing, so no such            -->
<!-- contortions are necessary and a simpler wrapping is possible.     -->

<!-- Accidentals inside music notation are the Unicode characters    -->
<!-- the HTML conversion writes, which MathJax renders from its own  -->
<!-- fonts, except the double sharp and double flat, for which it    -->
<!-- has no glyph: it emits them as fallback text in a generic serif -->
<!-- face, which a PDF or EPUB font may lack (FOP prints a "#"), and -->
<!-- the Speech Rule Engine can neither speak nor braille them.  So  -->
<!-- the extracted LaTeX doubles the single characters instead,      -->
<!-- braced so that a superscript takes both.  Written as characters -->
<!-- rather than \sharp and \flat, they are legal inside the \text{} -->
<!-- that holds a chord's alterations.                               -->
<xsl:template name="doublesharp">
    <xsl:text>{&#x266F;&#x266F;}</xsl:text>
</xsl:template>
<xsl:template name="doubleflat">
    <xsl:text>{&#x266D;&#x266D;}</xsl:text>
</xsl:template>

<!-- Inline math does not need a "span", just delimiters -->
<xsl:template name="inline-math-wrapper">
     <xsl:param name="math"/>
     <xsl:text>\(</xsl:text>
     <xsl:value-of select="$math"/>
     <xsl:text>\)</xsl:text>
 </xsl:template>

<!-- No special wrapping needed for display  -->
<!-- mathematics, so just copy the content   -->
<xsl:template match="md[mrow]" mode="display-math-wrapper">
    <xsl:param name="content" />
    <xsl:copy-of select="$content" />
</xsl:template>

<!-- Build a super-simple HTML page, whose only -->
<!-- purpose is to serve as input to a MathJax  -->
<!-- *-page routine.                            -->
<!-- calling context is $root, or subtree root  -->
<xsl:template match="*" mode="extraction-wrapper">
    <html>
        <!-- no "head" at all -->
        <body>
            <!-- MathJax predefines \lt and \gt to avoid XML's <, >      -->
            <!-- We therefore define these for LaTeX use to be           -->
            <!-- universal.  Usually no harm having them in HTML output, -->
            <!-- BUT MathJax puts raw LaTeX into the @alttext attribute, -->
            <!-- where our definitions with unescaped version of <, >    -->
            <!-- are a syntax violation.  So we scrub them.              -->
            <!-- TODO: move this and make two $latex-macros,             -->
            <!-- one for HTML and one for LaTeX                          -->
            <xsl:variable name="no-less-than"      select="str:replace($latex-macros, '\newcommand{\lt}{&lt;}&#xa;', '')"/>
            <xsl:variable name="latex-macros-html" select="str:replace($no-less-than, '\newcommand{\gt}{&gt;}&#xa;', '')"/>
            <!-- put macros and packages early for MJ to find         -->
            <!-- give the div an @id so we can trash it as a leftover -->
            <!-- NB: "math support" macros (fillin-math, sfrac) must  -->
            <!-- be defined here AND in the "latex-macros" named      -->
            <!-- template in  pretext-html.xsl                        -->
            <div id="latex-macros">
                <xsl:call-template name="inline-math-wrapper">
                    <xsl:with-param name="math">
                        <xsl:value-of select="$latex-packages-mathjax"/>
                        <xsl:value-of select="$latex-macros-html"/>
                        <xsl:call-template name="fillin-math"/>
                        <!-- legacy built-in support for "slanted|beveled|nice" fractions -->
                        <xsl:if test="$b-has-sfrac">
                            <xsl:text>\newcommand{\sfrac}[2]{{#1}/{#2}}&#xa;</xsl:text>
                        </xsl:if>
                    </xsl:with-param>
                </xsl:call-template>
            </div>
            <!-- initiate tree-walker "extraction" templates -->
            <xsl:apply-imports/>
        </body>
    </html>
</xsl:template>

<!-- Associate IDs with the LaTeX so we know where     -->
<!-- the processed results belong when reinserted.     -->
<!-- Flag the context as "inline" v. "displaymath"     -->
<!-- so that we can do things like place a CSS class   -->
<!-- for MathJax to see when processing the math bits. -->
<!-- Music notation ("n", "scaledeg", "timesignature", "chord") is  -->
<!-- LaTeX built by the -common templates and set as inline math, so -->
<!-- it needs a representation exactly as an "m" does.               -->
<xsl:template match="m|md|n|scaledeg|timesignature|chord" mode="extraction">
    <xsl:variable name="context">
        <xsl:choose>
            <xsl:when test="self::m or self::n or self::scaledeg or self::timesignature or self::chord">
                <xsl:text>inline</xsl:text>
            </xsl:when>
            <xsl:when test="self::md">
                <xsl:text>displaymath</xsl:text>
            </xsl:when>
        </xsl:choose>
    </xsl:variable>
    <div context="{$context}">
        <!-- NB: stylesheets receiving these representations will  -->
        <!-- want to *also* mark math bits via the "unique-id"   -->
        <!-- The speed of the "unique-id" is critical here       -->
        <xsl:attribute name="id">
            <xsl:apply-templates select="." mode="unique-id"/>
        </xsl:attribute>
        <xsl:choose>
            <xsl:when test="($math.display-labels = 'column') and self::md[mrow[(@pi:numbered = 'yes') or @tag]]">
                <xsl:apply-templates select="." mode="labels-in-column"/>
            </xsl:when>
            <xsl:otherwise>
                <xsl:apply-templates select="."/>
            </xsl:otherwise>
        </xsl:choose>
    </div>
</xsl:template>

<!-- A leading pair of columns holds the label: an empty right-aligned   -->
<!-- column, then the label, so the author's own pairs of columns keep   -->
<!-- their places.  "align*" accepts any number of columns and makes no  -->
<!-- numbers of its own.  A row with no label has an empty group in its  -->
<!-- place: with both leading cells empty, the Speech Rule Engine moves  -->
<!-- the row left, out of alignment.  The label is mathematics, so it is -->
<!-- in Nemeth like the display around it, as [Nemeth Code 2022, 26.4.4] -->
<!-- permits, and its period is a decimal point.  Each "mrow" supplies   -->
<!-- its own line break.  The behavior of the Speech Rule Engine         -->
<!-- described here was found by testing its version 5.0.0-rc.4.         -->
<xsl:template match="md" mode="labels-in-column">
    <xsl:text>&#xa;\begin{align*}&#xa;</xsl:text>
    <xsl:for-each select="mrow">
        <xsl:text>&amp;</xsl:text>
        <xsl:choose>
            <xsl:when test="@tag">
                <xsl:text>(</xsl:text>
                <xsl:apply-templates select="@tag" mode="tag-symbol"/>
                <xsl:text>)</xsl:text>
            </xsl:when>
            <xsl:when test="@pi:numbered = 'yes'">
                <xsl:text>(</xsl:text>
                <xsl:apply-templates select="." mode="number"/>
                <xsl:text>)</xsl:text>
            </xsl:when>
            <xsl:otherwise>
                <xsl:text>{}</xsl:text>
            </xsl:otherwise>
        </xsl:choose>
        <xsl:text>&amp;</xsl:text>
        <xsl:apply-templates select=".">
            <xsl:with-param name="b-needs-tags" select="false()"/>
        </xsl:apply-templates>
    </xsl:for-each>
    <xsl:text>\end{align*}&#xa;</xsl:text>
</xsl:template>

<!-- The symbols of a local tag come from the HTML conversion, characters  -->
<!-- for the text of a \tag{}.  With labels in a column, the Speech Rule   -->
<!-- Engine also reads a symbol, in the label column and in the \text{} of -->
<!-- a cross-reference inside mathematics.  The Speech Rule Engine makes   -->
<!-- the HTML dagger, double dagger and \# into the Nemeth dagger, double  -->
<!-- dagger and number sign [Nemeth Code 2022, 9.1 and 20.3] in both       -->
<!-- places, but has no braille for the HTML star (U+2736).  A "star" is   -->
<!-- shorthand for the typographic asterisk, so with labels in a column    -->
<!-- it is the character "*", which becomes the Nemeth asterisk            -->
<!-- [Nemeth Code 2022, 9.1], not the Nemeth star; a macro such as \ast    -->
<!-- fails in a \text{}.  The other branch repeats the HTML character,     -->
<!-- since an override cannot call the template it replaces.  The          -->
<!-- behavior of the Speech Rule Engine was found by testing its version   -->
<!-- 5.0.0-rc.4.                                                           -->
<xsl:template name="tag-star">
    <xsl:choose>
        <xsl:when test="$math.display-labels = 'column'">
            <xsl:text>*</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>&#x2736;</xsl:text>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- The Nemeth Code has no Maltese cross, so a transcriber devises a     -->
<!-- symbol [Nemeth Code 2022, 9.1]: here the indicator of a              -->
<!-- transcriber-defined shape and the letters "mc", dots 4, 1246, 134,   -->
<!-- 14, on the model of the checkmark that the errata to the Code,       -->
<!-- approved August 2024, recommend in 9.1.  Such a shape is the same in -->
<!-- Nemeth and in UEB [Nemeth Code 2022, 9.4], and a transcriber's note  -->
<!-- describes it.  The Speech Rule Engine copies braille cells to its    -->
<!-- output unchanged, in the label column and in a \text{}.              -->
<xsl:template name="tag-maltese">
    <xsl:choose>
        <xsl:when test="$math.display-labels = 'column'">
            <xsl:text>&#x2808;&#x282B;&#x280D;&#x2809;</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>&#x2720;</xsl:text>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>


<!-- An "xref" inside of math is a delicate matter.                                   -->
<!--                                                                                  -->
<!--   1.  A number is computed based on various numbering switches so this           -->
<!--       sort of information needs to be available to this conversion.              -->
<!--                                                                                  -->
<!--   2.  A \href{} is recognized by MathJax and puts an "a" element into            -->
<!--       an output SVG.  But Calibre (for example) does not seem to recognize this. -->
<!--       See "xLinks" section of https://wiki.mobileread.com/wiki/SVG (2020-03-25), -->
<!--       perhaps the MathJax version does not have enough namespace info, etc.      -->
<!--       The \knowl{} extension of the conversion to HTML is not understood at all. -->
<!--       A knowl requires that PreTeXt Javascript named like "mathjaxknowl.js"      -->
<!--       loaded as a MathJax extension for knowls to possibly render                -->
<!--                                                                                  -->
<!--   3.  Our links' base filename will depend on chunking level, and the file       -->
<!--       extension may need to ".xhtml" (not ".html") if the destination is EPUB.   -->
<!--       And the lxml parser complains when a global XSL variable is redefined      -->
<!--       in an override/import.                                                     -->
<!--                                                                                  -->
<!-- We drop in text (1, the computed number, already wrapped in a LaTeX \text{}),    -->
<!-- which is all a chunked target (3) can use, and is the default ('no') because not -->
<!-- every reader honors an SVG link (2). But when "math.cross-references" is 'yes' a -->
<!-- single-file target (such as the XSL-FO conversion to PDF) wants the live link of -->
<!-- (2): wrap that same text in a \href to the target's "#id", which MathJax renders -->
<!-- as an "a" element in the SVG.                                                    -->
<xsl:template match="*" mode="xref-link-display-math">
    <xsl:param name="target"/>
    <xsl:param name="content"/>
    <xsl:choose>
        <xsl:when test="$math.cross-references = 'yes'">
            <xsl:text>\href{#</xsl:text>
            <xsl:apply-templates select="$target" mode="unique-id"/>
            <xsl:text>}{</xsl:text>
            <xsl:choose>
                <!-- an electronic PDF colors the reference like every    -->
                <!-- other link (the dark blue of "link-attributes" in    -->
                <!-- pretext-fo.xsl), via MathJax's \color; print leaves   -->
                <!-- it black, exactly as the other links do               -->
                <xsl:when test="$b-latex-print">
                    <xsl:value-of select="$content"/>
                </xsl:when>
                <xsl:otherwise>
                    <xsl:text>\color{#000080}{</xsl:text>
                    <xsl:value-of select="$content"/>
                    <xsl:text>}</xsl:text>
                </xsl:otherwise>
            </xsl:choose>
            <xsl:text>}</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:value-of select="$content"/>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- Knowls -->
<!-- No cross-reference should be a knowl      -->
<!-- Turn off knowls so SVG production goes OK -->
<!-- TODO: Need to know desired chunk level for links to be -->
<!-- correct, possibly in the publisher file once revisited -->
<xsl:template match="*" mode="xref-as-knowl">
    <xsl:value-of select="false()" />
</xsl:template>

</xsl:stylesheet>
