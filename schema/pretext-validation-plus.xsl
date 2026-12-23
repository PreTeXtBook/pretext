<?xml version='1.0'?> <!-- As XML file -->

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

<!-- http://pimpmyxslt.com/articles/entity-tricks-part2/ -->
<!-- NB: directories affect location -->
<!DOCTYPE xsl:stylesheet [
    <!ENTITY % entities SYSTEM "../xsl/entities.ent">
    %entities;
]>
<!-- Identify as a stylesheet -->
<xsl:stylesheet
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"
    xmlns:xml="http://www.w3.org/XML/1998/namespace">

<!-- Report on console, or redirect/option to a file -->
<xsl:output method="text" encoding="UTF-8"/>

<!-- Single line output allows for sorting on "fields" with the     -->
<!-- sort utility. So design messages to *lead* with something      -->
<!-- precise and unique that will sort cleanly with other messages. -->
<xsl:param name="single.line.output" select="'no'"/>
<xsl:variable name="b-single-line" select="$single.line.output = 'yes'"/>

<!-- The stylesheet makes checks that no RELAX-NG schema could ever      -->
<!-- express, and offers extra advice and explanation besides.  So a     -->
<!-- check may deliberately overlap the schema, when an explanation      -->
<!-- is more helpful than a bare schema violation.                       -->

<!-- Walk the tree, so messages appear in document order, not topically.  -->
<!-- Be sure to recurse into larger elements after interrupting to        -->
<!-- process certain situations.  This is not necessary for templates     -->
<!-- matching attributes or elements guarnteed to be empty and without    -->
<!-- any attributes, ever.                                                -->
<!--                                                                      -->
<!-- Sections:                                                            -->
<!--   * Deprecations:                                                    -->
<!--       moved here once old, to minimize usual start-up times,         -->
<!--       includes explanations of necessity and alternatives,           -->
<!--   * Real-Time Checks:                                                -->
<!--       items the usual schema checking cannot compute                 -->
<!--   * WeBWorK:                                                         -->
<!--       WW-specific items that the schema suggests are OK, but are not -->

<!-- ############ -->
<!-- Deprecations -->
<!-- ############ -->

<!-- Comments are copied from original warnings in -common templates -->

<!-- 2014-05-04  @filebase has been replaced in function by @xml:id -->
<!-- 2018-07-21  remove all relevant code                           -->
<xsl:template match="@filebase">
    <xsl:apply-templates select="parent::*" mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'deprecated-filebase'"/>
        <xsl:with-param name="message">
            <xsl:text>The @filebase attribute is deprecated (2014-05-04) and no code&#xa;</xsl:text>
            <xsl:text>remains (2018-07-21), convert to using @xml:id for this purpose</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
</xsl:template>

<!-- 2014-06-25  xref once had cite as a variant -->
<!-- 2018-07-21  remove all relevant code        -->
<xsl:template match="cite">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'deprecated-cite'"/>
        <xsl:with-param name="message">
            <xsl:text>The &lt;cite&gt; element is deprecated (2014-06-25) and no&#xa;</xsl:text>
            <xsl:text>code remains (2018-07-21), convert to an &lt;xref&gt;</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- 2015-01-28  once both circum and circumflex existed, circumflex won -->
<!-- 2018-07-21  remove all relevant code                                -->
<xsl:template match="circum">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'deprecated-circum'"/>
        <xsl:with-param name="message">
            <xsl:text>The &lt;circum&gt; element is deprecated (2015-01-28) and no&#xa;</xsl:text>
            <xsl:text>code remains (2018-07-22), convert to a &lt;circumflex&gt;</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
</xsl:template>

<!-- 2017-12-21 remove sage/@copy               -->
<!-- 2021-02-25 remove all code due to id() use -->
<xsl:template match="sage[@copy]">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'deprecated-sage-copy'"/>
        <xsl:with-param name="message">
            <xsl:text>@copy on a &quot;sage&quot; element was deprecated (2017-12-21)</xsl:text>
            <xsl:text>Use the xinclude mechanism with common code in an external file</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
</xsl:template>

<!-- 2017-12-21 remove image/@copy              -->
<!-- 2021-02-25 remove all code due to id() use -->
<xsl:template match="image[@copy]">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'deprecated-image-copy'"/>
        <xsl:with-param name="message">
            <xsl:text>@copy on an &quot;image&quot; element was deprecated (2017-12-21)</xsl:text>
            <xsl:text>Perhaps use the xinclude mechanism with common code in an external file</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
</xsl:template>


<!-- ################ -->
<!-- Real-Time Checks -->
<!-- ################ -->

<!-- Checks that the schema cannot perform since some -->
<!-- sort of look-up or source analysis is necessary  -->

<!-- More information about an "author" is achieved   -->
<!-- with a cross-reference to a "contributor". Only. -->
<xsl:template match="author/xref">
    <xsl:if test="not(id(@ref)/self::contributor)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'author-xref-not-contributor'"/>
            <xsl:with-param name="message">
                <xsl:text>An &lt;xref&gt; within an &lt;author&gt; is meant to point&#xa;</xsl:text>
                <xsl:text>to a &lt;contributor&gt;, not to a &lt;</xsl:text>
                <xsl:value-of select="local-name(id(@ref))"/>
                <xsl:text>&gt;</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- A "datafile" marked to start hidden is meant to be read by a  -->
<!-- program, not by the reader, so it is not a target of an xref. -->
<xsl:template match="xref">
    <xsl:if test="id(@ref)/self::datafile[@hide = 'yes']">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'xref-hidden-datafile'"/>
            <xsl:with-param name="message">
                <xsl:text>An &lt;xref&gt; points to a &lt;datafile&gt; that starts hidden,&#xa;</xsl:text>
                <xsl:text>so the cross-reference shows the reader a file that the&#xa;</xsl:text>
                <xsl:text>&lt;datafile&gt; itself does not.  Remove @hide, or point elsewhere.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- Docinfo should have at most one latex-image-preamble -->
<!-- of each value for @syntax (including no @syntax)     -->
<xsl:template match="latex-image-preamble[not(@syntax)][1]">
    <xsl:if test="count(parent::docinfo/latex-image-preamble[not(@syntax)]) > 1">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'latex-image-preamble-duplicate'"/>
            <xsl:with-param name="message">
                <xsl:text>There should be at most one &lt;latex-image-preamble&gt; without a&#xa;</xsl:text>
                <xsl:text>@syntax within the &lt;docinfo&gt; element. There are more than one,&#xa;</xsl:text>
                <xsl:text>and they should be consolidated.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- @workspace is only relevant on exercises and tasks that -->
<!-- are within a worksheet or a handout, see the template  -->
<!-- "sanitize-workspace" in pretext-common.xsl             -->
<!-- On a "fillin" it also needs an "exercise", a           -->
<!-- PROJECT-LIKE, or a "task" around it, and not a         -->
<!-- SOLUTION-LIKE, see the template "fillin-workspace" in  -->
<!-- pretext-common.xsl                                     -->
<xsl:template match="*[@workspace]">
    <xsl:choose>
        <xsl:when test="not(ancestor::worksheet) and not(ancestor::handout)">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'workspace-attribute-ignored'"/>
                <xsl:with-param name="message">
                    <xsl:text>The @workspace attribute is only respected within a worksheet&#xa;</xsl:text>
                    <xsl:text>or a handout, and will be ignored here</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:when>
        <xsl:when test="self::fillin and (not(ancestor::exercise or ancestor::*[&PROJECT-FILTER;] or ancestor::task) or ancestor::*[&SOLUTION-FILTER;])">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'fillin-workspace-ignored'"/>
                <xsl:with-param name="message">
                    <xsl:text>The @workspace attribute of a "fillin" is only respected within an&#xa;</xsl:text>
                    <xsl:text>"exercise", a project-like, or a "task", outside of any hint,&#xa;</xsl:text>
                    <xsl:text>answer, or solution, and will be ignored here</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:when>
    </xsl:choose>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- A "jslibrary" says where a dynamic exercise's Javascript extension library    -->
<!-- comes from: @source for one of the project's external directory, @url for     -->
<!-- one fetched from elsewhere.  The schema requires exactly one.                 -->
<!--                                                                               -->
<!-- Each check below is on structure.                                             -->
<xsl:template match="jslibrary">
    <xsl:variable name="source-remote">
        <xsl:apply-templates select="@source" mode="is-remote"/>
    </xsl:variable>
    <xsl:variable name="url-remote">
        <xsl:apply-templates select="@url" mode="is-remote"/>
    </xsl:variable>

    <!-- A @source looks like a @url   -->
    <xsl:if test="$source-remote = 'true'">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'jslibrary-source-with-scheme'"/>
            <xsl:with-param name="message">
                <xsl:text>The @source of a &lt;jslibrary&gt; is a location within the project's&#xa;</xsl:text>
                <xsl:text>external directory, but appears to be a url, naming a library&#xa;</xsl:text>
                <xsl:text>somewhere else.  Use @url for a library that is fetched rather than&#xa;</xsl:text>
                <xsl:text>kept with the project.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>

    <!-- A @url is not remote so looks like a @source  -->
    <xsl:if test="@url and not($url-remote = 'true')">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'jslibrary-url-not-remote'"/>
            <xsl:with-param name="message">
                <xsl:text>The @url of a &lt;jslibrary&gt; names a library to fetch, so it should begin&#xa;</xsl:text>
                <xsl:text>with a scheme: "https://". Use @source for a library kept with&#xa;</xsl:text>
                <xsl:text>the project, written relative to the external directory.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>

    <!-- A @url must begin with "https://" -->
    <xsl:if test="($url-remote = 'true') and not(starts-with(@url, 'https://'))">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'jslibrary-insecure-url'"/>
            <xsl:with-param name="message">
                <xsl:text>The @url of a &lt;jslibrary&gt; must begin with "https://".  A static&#xa;</xsl:text>
                <xsl:text>build runs an imported library on the machine building the book,&#xa;</xsl:text>
                <xsl:text>not sandboxed in a reader's browser, so source is fetched only over&#xa;</xsl:text>
                <xsl:text>a channel that is both authenticated and private.  An insecure&#xa;</xsl:text>
                <xsl:text>"http://" @url would also break the HTML version, once the book&#xa;</xsl:text>
                <xsl:text>itself is served over "https://", since browsers block insecure&#xa;</xsl:text>
                <xsl:text>subresource loads on a secure page.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!--                                                              -->
    <!-- there is no recursing further, a "jslibrary" is always empty -->
    <!--                                                              -->
</xsl:template>

<!-- An "exercise" as a panel of a "sidebyside" supports compact -->
<!-- layout of a "worksheet" or a "handout", where workspace is  -->
<!-- relevant.  The schema allows the arrangement anywhere a     -->
<!-- "sidebyside" can appear, so we restrict it here.            -->
<xsl:template match="sidebyside/exercise">
    <xsl:if test="not(ancestor::worksheet) and not(ancestor::handout)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'sidebyside-exercise-placement'"/>
            <xsl:with-param name="message">
                <xsl:text>An &lt;exercise&gt; as a panel of a &lt;sidebyside&gt; is only supported&#xa;</xsl:text>
                <xsl:text>within a &lt;worksheet&gt; or a &lt;handout&gt;.  Here, results&#xa;</xsl:text>
                <xsl:text>may be unpredictable.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- An "audio", "video", or "interactive" is represented in a static -->
<!-- format by a manufactured "sidebyside" holding a preview image, a -->
<!-- QR code, and links (see the "representations" pass in assembly). -->
<!-- Within a "sidebyside" that representation would nest, and panels -->
<!-- vanish silently.  The schema precludes these elements as panels  -->
<!-- or "stack" content; this check catches every depth, such as      -->
<!-- within a "figure" occupying a panel.                             -->
<xsl:template match="audio|video|interactive">
    <xsl:if test="ancestor::sidebyside">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'sidebyside-media'"/>
            <xsl:with-param name="message">
                <xsl:text>An &lt;audio&gt;, &lt;video&gt;, or &lt;interactive&gt; may not appear within&#xa;</xsl:text>
                <xsl:text>a &lt;sidebyside&gt;, at any depth.  Static formats represent each of&#xa;</xsl:text>
                <xsl:text>these elements as a &lt;sidebyside&gt; holding a preview image, a QR&#xa;</xsl:text>
                <xsl:text>code, and links, and one &lt;sidebyside&gt; cannot appear within&#xa;</xsl:text>
                <xsl:text>another.  Content may go missing.  Relocate the element outside&#xa;</xsl:text>
                <xsl:text>the &lt;sidebyside&gt;.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- A "slate" lays out the panels of an "interactive" and has no   -->
<!-- meaning elsewhere.  The dev schema cannot express the context, -->
<!-- so we restrict it here.                                        -->
<xsl:template match="sidebyside/slate|stack/slate">
    <xsl:if test="not(ancestor::interactive)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'sidebyside-slate-placement'"/>
            <xsl:with-param name="message">
                <xsl:text>A &lt;slate&gt; as a panel of a &lt;sidebyside&gt;, or within a &lt;stack&gt;,&#xa;</xsl:text>
                <xsl:text>is only supported within an &lt;interactive&gt;.  Here, results&#xa;</xsl:text>
                <xsl:text>may be unpredictable.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- One "sidebyside" never appears within another, through any      -->
<!-- amount of intervening structure (a "figure" occupying a panel,  -->
<!-- say): no conversion realizes a nested panel layout.  The same   -->
<!-- template carries an advisory: a "sidebyside" with a single      -->
<!-- panel is usually better authored as layout control on the panel -->
<!-- element itself; the layout of "slate"s within an "interactive"  -->
<!-- is exempt, where a single panel is routine.                     -->
<xsl:template match="sidebyside">
    <xsl:if test="ancestor::sidebyside">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'sidebyside-nested'"/>
            <xsl:with-param name="message">
                <xsl:text>A &lt;sidebyside&gt; may not appear within another &lt;sidebyside&gt;,&#xa;</xsl:text>
                <xsl:text>no matter how much structure intervenes.  No conversion can&#xa;</xsl:text>
                <xsl:text>realize a nested panel layout.  Relocate the inner content.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <xsl:if test="not(parent::interactive) and (count(*[not(&METADATA-FILTER;)]) = 1)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'sidebyside-single-panel'"/>
            <xsl:with-param name="message">
                <xsl:text>A &lt;sidebyside&gt; normally does not have a single panel.&#xa;</xsl:text>
                <xsl:text>If this construct is only for layout control, try moving&#xa;</xsl:text>
                <xsl:text>layout onto the element used as panel ("</xsl:text>
                <xsl:value-of select="local-name(*[not(&METADATA-FILTER;)])"/>
                <xsl:text>") and remove the &lt;sidebyside&gt;&#xa;</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- ########## -->
<!-- Advisories -->
<!-- ########## -->

<!-- A "figure", "table", "listing", or (named) "list" is numbered and  -->
<!-- carries a caption or title.  Some locations are meant for strictly -->
<!-- unnumbered content, and the schema's "NoNumber" patterns exclude   -->
<!-- these items as immediate children, or as whole panels of a         -->
<!-- "sidebyside".  But one can still sneak in nested, such as a        -->
<!-- "figure" within a list item of a "p".  We catch every depth here.  -->
<!-- The locations: "assemblage", "interactive", "slate", "colophon",   -->
<!-- "headnote", "gi", "biography", "acknowledgement", "preface", and   -->
<!-- the "introduction"/"conclusion" of an "exercisegroup".             -->
<xsl:template match="figure|table|listing|list">
    <xsl:variable name="unnumbered-context" select="(ancestor::*[self::assemblage or self::interactive or self::slate or self::colophon or self::headnote or self::gi or self::biography or self::acknowledgement or self::preface or ((self::introduction or self::conclusion) and parent::exercisegroup)])[last()]"/>
    <xsl:if test="$unnumbered-context">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'numbered-item-unnumbered-container'"/>
            <xsl:with-param name="message">
                <xsl:text>A &lt;</xsl:text>
                <xsl:value-of select="local-name(.)"/>
                <xsl:text>&gt; is numbered, but it is located within a container (&lt;</xsl:text>
                <xsl:value-of select="local-name($unnumbered-context)"/>
                <xsl:text>&gt;) whose content&#xa;</xsl:text>
                <xsl:text>is otherwise unnumbered.  The number may be unreliable and the presentation&#xa;</xsl:text>
                <xsl:text>may suffer.  Consider an unnumbered substitute for the contents (such as&#xa;</xsl:text>
                <xsl:text>&lt;image&gt;, &lt;tabular&gt;, &lt;program&gt;, &lt;console&gt;) or relocate the item.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- A "tabular" is ragged when its rows do not all occupy the same    -->
<!-- number of columns (each cell counting as its @colspan, else one).  -->
<!-- We detect this against a reference count: the number of "col"      -->
<!-- elements when a column group is present, otherwise the first row.  -->
<!-- The reference only makes the test computable; neither it nor any   -->
<!-- row is declared "correct".  The schema cannot count columns, and   -->
<!-- a mismatch leaves the output of the "tabular" unpredictable.       -->
<xsl:template match="tabular">
    <xsl:variable name="reference-count">
        <xsl:choose>
            <xsl:when test="col">
                <xsl:value-of select="count(col)"/>
            </xsl:when>
            <xsl:otherwise>
                <xsl:value-of select="count(row[1]/cell[not(@colspan)]) + sum(row[1]/cell/@colspan)"/>
            </xsl:otherwise>
        </xsl:choose>
    </xsl:variable>
    <xsl:if test="row[(count(cell[not(@colspan)]) + sum(cell/@colspan)) != number($reference-count)]">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'tabular-ragged-rows'"/>
            <xsl:with-param name="message">
                <xsl:text>The rows of this &lt;tabular&gt; do not all span the same number of columns&#xa;</xsl:text>
                <xsl:text>(counting each cell as its @colspan, or as one column otherwise).&#xa;</xsl:text>
                <xsl:text>Compare the rows against the number of &lt;col&gt; elements, if present,&#xa;</xsl:text>
                <xsl:text>or else against the first row.  Results may be unpredictable.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- A note anchored in a table cell is a "tn" table note, lettered   -->
<!-- and placed at the bottom of the table (Notes to tables: CMoS     -->
<!-- 18th ed., 3.77-3.81), never an "fn" footnote.  The schema        -->
<!-- rejects an "fn" as direct cell content, but cannot reach one     -->
<!-- inside a cell's paragraphs, since a paragraph's content is the   -->
<!-- same everywhere.  This check reaches every depth of a "tabular". -->
<xsl:template match="tabular//fn">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'footnote-in-tabular'"/>
        <xsl:with-param name="message">
            <xsl:text>A footnote (&lt;fn&gt;) has no place within a &lt;tabular&gt;: a note anchored&#xa;</xsl:text>
            <xsl:text>in a table belongs at the bottom of the table, not in the numbering of&#xa;</xsl:text>
            <xsl:text>true footnotes.  Use a &lt;tn&gt; table note instead; it will be lettered&#xa;</xsl:text>
            <xsl:text>a, b, c and placed below the table.  A build will honor this footnote&#xa;</xsl:text>
            <xsl:text>as a table note in the meantime.</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
    <xsl:apply-templates/>
</xsl:template>

<xsl:template match="title[m]">
    <xsl:if test="parent::chapter|appendix|preface|acknowledgement|biography|foreword|dedication|colophon|section|subsection|subsubsection|slide|exercises|worksheet|reading-questions|solutions|references|glossary|backmatter and not(following-sibling::shorttitle)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'title-math-no-shorttitle'"/>
            <xsl:with-param name="message">
                <xsl:text>You have a title containing m but no shorttitle.&#xa;</xsl:text>
                <xsl:text>Because this title will be used many places, errors may result.&#xa;</xsl:text>
                <xsl:text>Please add a shorttitle.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- An accessible image carries a "shortdescription" (concise, it -->
<!-- becomes alternative text), possibly augmented by a structured -->
<!-- "description" (a longer account), or else is declared to be   -->
<!-- decorative.  Examined exactly as authored: a legacy text-only -->
<!-- "description" upgraded during a build is not upgraded here.   -->
<xsl:template match="image">
    <xsl:if test="not(@decorative = 'yes') and (not(shortdescription) or shortdescription = '') and (not(description) or description = '')">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'image-description-missing'"/>
            <xsl:with-param name="message">
                <xsl:text>You have an image without any description and do not declare the image to be decorative.&#xa;</xsl:text>
                <xsl:text>Because of this, output may not be accessible.&#xa;</xsl:text>
                <xsl:text>If the image does not add information that is not already present, use @decorative="yes".&#xa;</xsl:text>
                <xsl:text>Otherwise, provide a &lt;shortdescription&gt; (concise, it becomes alternative text),&#xa;</xsl:text>
                <xsl:text>perhaps augmented by a structured &lt;description&gt;.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- The schema also forbids descriptions of a decorative image, but -->
    <!-- a schema violation cannot explain itself; this message can.     -->
    <xsl:if test="@decorative = 'yes' and ((shortdescription and not(shortdescription = '')) or (description and not(description = '')))">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'image-decorative-with-description'"/>
            <xsl:with-param name="message">
                <xsl:text>You have an image with @decorative="yes" that also has a &lt;shortdescription&gt; or &lt;description&gt;.&#xa;</xsl:text>
                <xsl:text>These may not appear in output.&#xa;</xsl:text>
                <xsl:text>Either remove them, remove @decorative, or change @decorative to "no".</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <xsl:if test="string-length(shortdescription) > 125">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'advice'"/>
            <xsl:with-param name="message-id" select="'image-shortdescription-length'"/>
            <xsl:with-param name="message">
                <xsl:text>You have an image &lt;shortdescription&gt; that is more than 125 characters long.&#xa;</xsl:text>
                <xsl:text>Some screen readers will cut off reading alt text after the 125th character.&#xa;</xsl:text>
                <xsl:text>Rewrite the &lt;shortdescription&gt; to be 125 characters or fewer,&#xa;</xsl:text>
                <xsl:text>perhaps moving detail into a structured &lt;description&gt;.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- A @source is a location within the project's external directory, -->
    <!-- and every conversion prefixes that directory, so a remote one    -->
    <!-- can only produce a broken image.  The schema cannot tell the two -->
    <!-- apart.                                                           -->
    <xsl:variable name="source-remote">
        <xsl:apply-templates select="@source" mode="is-remote"/>
    </xsl:variable>
    <xsl:if test="$source-remote = 'true'">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'image-source-remote'"/>
            <xsl:with-param name="message">
                <xsl:text>The @source of an &lt;image&gt; is a location within the project's&#xa;</xsl:text>
                <xsl:text>external directory, but appears to be a url, naming an image&#xa;</xsl:text>
                <xsl:text>somewhere else.  An image is never fetched: keep a copy of the&#xa;</xsl:text>
                <xsl:text>file with the project, and write its @source relative to the&#xa;</xsl:text>
                <xsl:text>external directory.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- A Parsons blocks/@randomize="no" without any @order on  -->
<!-- the child "block" elements is meaningless: the fixed    -->
<!-- order would just match the authored order.  Warn so the -->
<!-- author either supplies @order values or drops the       -->
<!-- @randomize attribute.                                   -->
<xsl:template match="blocks[@randomize = 'no']">
    <xsl:if test="not(block/@order)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'blocks-randomize-no-order'"/>
            <xsl:with-param name="message">
                <xsl:text>A &lt;blocks&gt; element with @randomize="no" has no &lt;block&gt; carrying @order.&#xa;</xsl:text>
                <xsl:text>The fixed rendering order will just be the authored order.&#xa;</xsl:text>
                <xsl:text>Either add @order to each &lt;block&gt;, or remove @randomize.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>


<!-- A fill-in-the-blank "evaluation" pairs one "evaluate" with each   -->
<!-- "fillin" of the sibling "statement", by @name where both carry    -->
<!-- one and by position otherwise.  So the two counts must agree.  An -->
<!-- "evaluate" with @all="yes" supplies a single test across all the  -->
<!-- blanks at once, so it takes no slot and is excluded from the      -->
<!-- count.  An "evaluate" may be empty of "test" elements (the        -->
<!-- correct test is then synthesized from the @answer or @ansobj of   -->
<!-- the paired "fillin"), but the element itself must be present:     -->
<!-- that is why this is a count of elements and not of tests.         -->
<!--                                                                   -->
<!-- No RELAX-NG grammar can express this.  It relates the number of   -->
<!-- children of one element to the number of descendants, at          -->
<!-- arbitrary depth in mixed content, of a sibling.                   -->
<!--                                                                   -->
<!-- Both checks below run against the assembled "version" tree, the   -->
<!-- second pass of assembly.  That is safe because no pass creates or -->
<!-- removes an "evaluate" or a "fillin"; the later "exercise" pass    -->
<!-- only adds a "test" inside an "evaluate" that already exists.  A   -->
<!-- check on the presence of a correct "test" could NOT live here,    -->
<!-- since synthesis has not yet happened at this point.               -->
<xsl:template match="evaluation">
    <!-- Too few leaves blanks with no feedback path at all, so it is  -->
    <!-- an error; too many only leaves elements unconsumed, so it is  -->
    <!-- a warning.                                                    -->
    <xsl:if test="count(evaluate[not(@all = 'yes')]) &lt; count(../statement//fillin)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'evaluation-too-few-evaluate'"/>
            <xsl:with-param name="message">
                <xsl:text>This &lt;evaluation&gt; has </xsl:text>
                <xsl:value-of select="count(evaluate[not(@all = 'yes')])"/>
                <xsl:text> &lt;evaluate&gt; elements, but the corresponding&#xa;</xsl:text>
                <xsl:text>&lt;statement&gt; has </xsl:text>
                <xsl:value-of select="count(../statement//fillin)"/>
                <xsl:text> &lt;fillin&gt; elements; they must correspond one-to-one.&#xa;</xsl:text>
                <xsl:text>Blanks without an &lt;evaluate&gt; have no way to be judged.  An&#xa;</xsl:text>
                <xsl:text>&lt;evaluate&gt; may be left empty when the paired &lt;fillin&gt; carries&#xa;</xsl:text>
                <xsl:text>@answer or @ansobj, but it must still be present.  Note that an&#xa;</xsl:text>
                <xsl:text>&lt;evaluate&gt; with @all="yes" is not counted, since it tests all&#xa;</xsl:text>
                <xsl:text>of the blanks together rather than one of them.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <xsl:if test="count(evaluate[not(@all = 'yes')]) &gt; count(../statement//fillin)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'evaluation-too-many-evaluate'"/>
            <xsl:with-param name="message">
                <xsl:text>This &lt;evaluation&gt; has </xsl:text>
                <xsl:value-of select="count(evaluate[not(@all = 'yes')])"/>
                <xsl:text> &lt;evaluate&gt; elements, but the corresponding&#xa;</xsl:text>
                <xsl:text>&lt;statement&gt; has only </xsl:text>
                <xsl:value-of select="count(../statement//fillin)"/>
                <xsl:text> &lt;fillin&gt; elements; they must correspond&#xa;</xsl:text>
                <xsl:text>one-to-one.  The surplus will be ignored.  Note that an&#xa;</xsl:text>
                <xsl:text>&lt;evaluate&gt; with @all="yes" is not counted, since it tests all&#xa;</xsl:text>
                <xsl:text>of the blanks together rather than one of them.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- A global test across all the blanks presumes there are        -->
    <!-- several.  With a single blank the conversion discards it, so  -->
    <!-- an author who put the only correct test there would be left   -->
    <!-- with no way to judge the answer.                              -->
    <xsl:if test="evaluate[@all = 'yes'] and (count(../statement//fillin) = 1)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'evaluation-all-single-blank'"/>
            <xsl:with-param name="message">
                <xsl:text>This &lt;evaluation&gt; has an &lt;evaluate&gt; with @all="yes", but the&#xa;</xsl:text>
                <xsl:text>corresponding &lt;statement&gt; has only one &lt;fillin&gt;.  A global test&#xa;</xsl:text>
                <xsl:text>across all of the blanks is only meaningful with several, so this&#xa;</xsl:text>
                <xsl:text>element will be ignored.  Move its &lt;test&gt; into the &lt;evaluate&gt;&#xa;</xsl:text>
                <xsl:text>for the blank.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- A "fillin" inside mathematics is a rule to write on: the schema     -->
<!-- allows it only @fill or @characters, never @mode, @answer or        -->
<!-- @ansobj.  In an ordinary exercise that is exactly right.  In the    -->
<!-- statement of an interactive fill-in exercise it cannot work, since  -->
<!-- every blank there must pair with an "evaluate" and be answerable,   -->
<!-- and there is no mechanism in PreTeXt for placing an "input" inside  -->
<!-- mathematics rendered by MathJax.  Such a blank is counted, consumes -->
<!-- an "evaluate", and then renders as nothing at all.                  -->
<!--                                                                     -->
<!-- No RELAX-NG grammar can express this either.  The blank is legal    -->
<!-- where it sits; what makes it wrong is an "evaluation" element that  -->
<!-- is a sibling of an ancestor, arbitrarily far up.                    -->
<!--                                                                     -->
<!-- The test for "interactive fill-in" mirrors pretext-assembly.xsl:    -->
<!-- an "evaluation" alongside the statement, and no "var" in the        -->
<!-- statement (a "var" makes it the older "fillin-basic" type instead,  -->
<!-- where a decorative blank in mathematics is unremarkable).  The      -->
<!-- @exercise-interactive attribute cannot be used here: it is not set  -->
<!-- until a later pass than the one this stylesheet runs against.       -->
<!-- Blanks in a "hint", "answer" or "solution" have no "statement"      -->
<!-- ancestor, so they do not reach the test.                            -->
<xsl:template match="fillin[ancestor::m or ancestor::md]">
    <xsl:if test="ancestor::statement[1]/../evaluation and not(ancestor::statement[1]//var)">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'error'"/>
            <xsl:with-param name="message-id" select="'fillin-in-mathematics'"/>
            <xsl:with-param name="message">
                <xsl:text>This &lt;fillin&gt; is inside mathematics, in the &lt;statement&gt; of an&#xa;</xsl:text>
                <xsl:text>interactive fill-in exercise.  Every blank in such a statement must&#xa;</xsl:text>
                <xsl:text>pair with an &lt;evaluate&gt; and be answerable, and a blank inside&#xa;</xsl:text>
                <xsl:text>mathematics cannot be: there is no way to place an input field&#xa;</xsl:text>
                <xsl:text>within mathematics rendered by MathJax, and the schema does not&#xa;</xsl:text>
                <xsl:text>allow @mode, @answer or @ansobj there in any case.  This blank&#xa;</xsl:text>
                <xsl:text>will consume an &lt;evaluate&gt; and then render as nothing.&#xa;</xsl:text>
                <xsl:text>Move it outside the mathematics, as in&#xa;</xsl:text>
                <xsl:text>    &lt;m&gt;f(x) = &lt;/m&gt; &lt;fillin mode="math" ansobj="answer"/&gt;</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- recurse further -->
    <xsl:apply-templates select="@*|node()"/>
</xsl:template>


<!-- ####### -->
<!-- WeBWorK -->
<!-- ####### -->

<!-- Certain constructions are only meant for use in WW problems, -->
<!-- but we allow them (apparently) everywhere when writing the   -->
<!-- official schema.  We indicate these situations here.         -->

<!-- pausing is specific to slideshows -->
<xsl:template match="*[@pause][not(ancestor::slideshow)]">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'pause-outside-slideshow'"/>
        <xsl:with-param name="message">
            <xsl:text>The @pause attribute stages the incremental appearance&#xa;</xsl:text>
            <xsl:text>of material in a &lt;slideshow&gt;, and has no meaning in any&#xa;</xsl:text>
            <xsl:text>other document type.  It will be ignored.</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- an image drawn by PG code is specific to WW -->
<xsl:template match="image[@pg-name][not(ancestor::webwork)]">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'pg-image-outside-webwork'"/>
        <xsl:with-param name="message">
            <xsl:text>An &lt;image&gt; with a @pg-name attribute is drawn by the PG&#xa;</xsl:text>
            <xsl:text>code of a WeBWorK problem, and so must only appear within&#xa;</xsl:text>
            <xsl:text>a &lt;webwork&gt; element, not here.  It will be ignored.</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- "var" is specific to WW -->
<xsl:template match="var[not(ancestor::webwork)]">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'error'"/>
        <xsl:with-param name="message-id" select="'var-outside-webwork'"/>
        <xsl:with-param name="message">
            <xsl:text>The &lt;var&gt; element is exclusive to a WeBWorK problem,&#xa;</xsl:text>
            <xsl:text>and so must only appear within a &lt;webwork&gt; element,&#xa;</xsl:text>
            <xsl:text>not here.  It will be ignored.</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- WW tables can't express the range of borders/rules that PreTeXt can -->

<xsl:template match="webwork//tabular/col/@top">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'warn'"/>
        <xsl:with-param name="message-id" select="'webwork-tabular-col-top'"/>
        <xsl:with-param name="message">
            <xsl:text>Column-specific top border attributes are not implemented for the&#xa;</xsl:text>
            <xsl:text>output of a WeBWorK PG table produced by WeBWorK's hardcopy production engine</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
</xsl:template>

<xsl:template match="webwork//tabular/cell/@bottom">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'warn'"/>
        <xsl:with-param name="message-id" select="'webwork-tabular-cell-bottom'"/>
        <xsl:with-param name="message">
            <xsl:text>Cell-specific bottom border border attributes are not implemented for the&#xa;</xsl:text>
            <xsl:text>output of a WeBWorK PG table produced by WeBWorK's hardcopy production engine</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
</xsl:template>

<xsl:template match="webwork//tabular/*[@top='medium' or @bottom='medium' or @left='medium' or @right='medium' or @top='major' or @bottom='major' or @left='major' or @right='major']">
    <xsl:apply-templates select="." mode="messaging">
        <xsl:with-param name="severity" select="'warn'"/>
        <xsl:with-param name="message-id" select="'webwork-tabular-rule-thickness'"/>
        <xsl:with-param name="message">
            <xsl:text>'medium' or 'major' table rule attributes will be handled as 'minor' in the&#xa;</xsl:text>
            <xsl:text>output of a WeBWorK PG table produced by WeBWorK's hardcopy production engine</xsl:text>
        </xsl:with-param>
    </xsl:apply-templates>
    <!-- recurse further -->
    <xsl:apply-templates/>
</xsl:template>

<!-- ############################### -->
<!-- Text and Troublesome Characters -->
<!-- ############################### -->

<!-- When converting from other sources (Word, Google Drive, etc.) we -->
<!-- often see smart quotes, fancy apostrophes, em-dashes, etc that   -->
<!-- come through as Unicode characters.  They may not be obvious     -->
<!-- (rendered similarly) or they may even be actual entities         -->
<!-- (&#dddd in decimal or &#xhhhh in hex).                           -->
<!--     ** They are all the same character to the   **               -->
<!--     ** XML processor once we get to this point. **               -->
<!-- We employ the hex versions to match the U+hhhh notation common   -->
<!-- for Unicode.  Note: some characters, like a dumb apostrophe      -->
<!-- (U+0027), might be entities in source, but invisible to us here. -->

<!-- Note: a single text node can have many problems, -->
<!-- we catch such a node and then test for problems  -->
<xsl:template match="text()[contains(., '&#x00B0;') or contains(., '&#x00D7;') or contains(., '&#x200B;') or contains(., '&#x2013;') or contains(., '&#x2014;') or contains(., '&#x2018;') or contains(., '&#x2019;') or contains(., '&#x201C;') or contains(., '&#x201D;')]">
    <!-- A zero-width space is always worth reporting: the advice is to    -->
    <!-- delete it, which an author can act on anywhere, and an invisible  -->
    <!-- character does more damage in code or in a LaTeX fragment than in -->
    <!-- prose.  So it is tested outside the guard below.                  -->
    <xsl:if test="contains(., '&#x200B;')">
        <xsl:apply-templates select="." mode="messaging">
            <xsl:with-param name="severity" select="'warn'"/>
            <xsl:with-param name="message-id" select="'unicode-zero-width-space'"/>
            <xsl:with-param name="message">
                <xsl:text>A run of text contains a Unicode character for zero-width character (U+200B, decimal 8203).&#xa;</xsl:text>
                <xsl:text>Likely this was introduced in a conversion of source material authored in a word-processor.&#xa;</xsl:text>
                <xsl:text>It is unnecessary and likely to cause errors.  It should be removed.</xsl:text>
            </xsl:with-param>
        </xsl:apply-templates>
    </xsl:if>
    <!-- The remaining advice is to replace the character with a PreTeXt    -->
    <!-- element, so it is withheld where no element could go.  Math is     -->
    <!-- LaTeX, where these characters process properly and are useful in   -->
    <!-- \text{}.  The elements of &TEXT-ONLY-FILTER; take text and nothing -->
    <!-- else.  A text-only element has no element children, so testing the -->
    <!-- parent reaches every such run of text.                             -->
    <xsl:if test="not(parent::m or parent::md or parent::mrow) and not(parent::*[&TEXT-ONLY-FILTER;])">
        <!-- Unicode Character 'DEGREE SIGN' (U+00B0) decimal: 176 -->
        <xsl:if test="contains(., '&#x00B0;')">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'unicode-degree'"/>
                <xsl:with-param name="message">
                    <xsl:text>A run of text contains a Unicode character for a degree symbol (U+00B0, decimal 176).&#xa;</xsl:text>
                    <xsl:text>Likely this was introduced in a conversion of source material authored in a word-processor.&#xa;</xsl:text>
                    <xsl:text>Where the markup is allowed, the symbol will behave better as the empty element "&lt;degree/&gt;"</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:if>
        <!-- Unicode Character 'MULTIPLICATION SIGN' (U+00D7) decimal: 215 -->
        <xsl:if test="contains(., '&#x00D7;')">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'unicode-multiplication-sign'"/>
                <xsl:with-param name="message">
                    <xsl:text>A run of text contains a Unicode character for a multiplication sign (U+00D7, decimal 215).&#xa;</xsl:text>
                    <xsl:text>Likely this was introduced in a conversion of source material authored in a word-processor.&#xa;</xsl:text>
                    <xsl:text>Where the markup is allowed, the symbol will behave better as the empty element "&lt;times/&gt;"</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:if>
        <!-- Unicode Character 'EN DASH' (U+2013) decimal: 8211 -->
        <xsl:if test="contains(., '&#x2013;')">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'unicode-en-dash'"/>
                <xsl:with-param name="message">
                    <xsl:text>A run of text contains a Unicode character for an en-dash (U+2013, decimal 8211).&#xa;</xsl:text>
                    <xsl:text>Likely this was introduced in a conversion of source material authored in a word-processor.&#xa;</xsl:text>
                    <xsl:text>Where the markup is allowed, the en-dash will behave better as the empty element "&lt;ndash/&gt;".&#xa;</xsl:text>
                    <xsl:text>Understand the difference between an en-dash and an em-dash before editing.&#xa;</xsl:text>
                    <xsl:text>An en-dash is used for a range, such as the years 2013-22.</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:if>
        <!-- Unicode Character 'EM DASH' (U+2014) decimal: 8212 -->
        <xsl:if test="contains(., '&#x2014;')">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'unicode-em-dash'"/>
                <xsl:with-param name="message">
                    <xsl:text>A run of text contains a Unicode character for an em-dash (U+2014, decimal 8212).&#xa;</xsl:text>
                    <xsl:text>Likely this was introduced in a conversion of source material authored in a word-processor.&#xa;</xsl:text>
                    <xsl:text>Where the markup is allowed, the em-dash will behave better as the empty element "&lt;mdash/&gt;".&#xa;</xsl:text>
                    <xsl:text>Understand the difference between an en-dash and an em-dash before editing.&#xa;</xsl:text>
                    <xsl:text>An em-dash is used for a pause in a sentence, and should not be authored with a space on either side.</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:if>
        <!-- Unicode Character 'LEFT SINGLE QUOTATION MARK' (U+2018) decimal: 8216 -->
        <!-- Unicode Character 'RIGHT SINGLE QUOTATION MARK' (U+2019) decimal: 8217 -->
        <xsl:if test="contains(., '&#x2018;') or contains(., '&#x2019;')">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'unicode-single-quotes'"/>
                <xsl:with-param name="message">
                    <xsl:text>A run of text contains Unicode characters for single quotation marks (U+2018, decimal 8216; U+2019, decimal 8217).&#xa;</xsl:text>
                    <xsl:text>Likely this was introduced in a conversion of source material authored in a word-processor.&#xa;</xsl:text>
                    <xsl:text>A U+2019 in isolation could be an apostrophe.  Replace it with the keyboard version: U+0027.&#xa;</xsl:text>
                    <xsl:text>Where the markup is allowed, a matching pair U+2018, U+2019 should be replaced by the "&lt;sq&gt;" element enclosing content.&#xa;</xsl:text>
                    <xsl:text>In rare cases, U+2018 might be replaced by the empty element "&lt;lsq/&gt;".&#xa;</xsl:text>
                    <xsl:text>In rare cases, U+2019 might be replaced by the empty element "&lt;rsq/&gt;".</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:if>
        <!-- Unicode Character 'LEFT DOUBLE QUOTATION MARK' (U+201C) decimal: 8220 -->
        <!-- Unicode Character 'RIGHT DOUBLE QUOTATION MARK' (U+201D) decimal: 8221-->
        <xsl:if test="contains(., '&#x201C;') or contains(., '&#x201D;')">
            <xsl:apply-templates select="." mode="messaging">
                <xsl:with-param name="severity" select="'warn'"/>
                <xsl:with-param name="message-id" select="'unicode-double-quotes'"/>
                <xsl:with-param name="message">
                    <xsl:text>A run of text contains Unicode characters for double quotation marks (U+201C, decimal 8220; U+201D, decimal 8221).&#xa;</xsl:text>
                    <xsl:text>Likely this was introduced in a conversion of source material authored in a word-processor.&#xa;</xsl:text>
                    <xsl:text>Where the markup is allowed, a matching pair U+201C, U+201D should be replaced by the "&lt;q&gt;" element enclosing content.&#xa;</xsl:text>
                    <xsl:text>In rare cases, U+201C might be replaced by the empty element "&lt;lq/&gt;".&#xa;</xsl:text>
                    <xsl:text>In rare cases, U+201D might be replaced by the empty element "&lt;rq/&gt;".</xsl:text>
                </xsl:with-param>
            </xsl:apply-templates>
        </xsl:if>
    </xsl:if>
    <!--                                                              -->
    <!-- there is no recursing further, a text() node has no children -->
    <!--                                                              -->
</xsl:template>


<!-- ############## -->
<!-- Infrastructure -->
<!-- ############## -->

<!-- Entry template -->
<xsl:template match="/">
    <xsl:apply-templates/>
</xsl:template>

<!-- Traverse the tree, looking for trouble -->
<xsl:template match="@*|node()">
    <xsl:apply-templates select="@*|node()"/>
</xsl:template>

<!-- An attribute holding a location names a remote one when it begins  -->
<!-- with a scheme, or with "//", a url taking its scheme from the page -->
<!-- that holds it.  A scheme is a name, then a colon, before any       -->
<!-- slash.  So "https://x" and "//x" are remote, while "code/lib.js"   -->
<!-- is not, and neither is "a/b:c".  The result is "true" or "false",  -->
<!-- and an absent attribute, selecting nothing, gives an empty result. -->
<xsl:template match="@*" mode="is-remote">
    <xsl:variable name="before-colon" select="substring-before(., ':')"/>
    <xsl:value-of select="(($before-colon != '') and not(contains($before-colon, '/'))) or starts-with(., '//')"/>
</xsl:template>

<!-- ######### -->
<!-- Messaging -->
<!-- ######### -->

<!-- Every message carries a "message-id": a short kebab-case mnemonic -->
<!-- naming its check.  The id trails the message text, becomes a      -->
<!-- field of machine-readable reports, and so clusters occurrences    -->
<!-- of the same check.  The default value below signals an omission   -->
<!-- (and could warrant a bug report): a new message must always       -->
<!-- provide an id, something to check in a review of a pull request.  -->
<xsl:template match="*|text()" mode="messaging">
    <xsl:param name="severity"/>
    <xsl:param name="message"/>
    <xsl:param name="message-id" select="'no-validation-message-id-assigned'"/>

    <!-- Separator is noise for (sortable) single-line output -->
    <xsl:if test="not($b-single-line)">
        <xsl:text>################################################################&#xa;</xsl:text>
    </xsl:if>
    <xsl:text>PTX:</xsl:text>
    <xsl:choose>
        <xsl:when test="$severity = 'error'">
            <xsl:text>ERROR</xsl:text>
        </xsl:when>
        <xsl:when test="$severity = 'warn'">
            <xsl:text>WARNING</xsl:text>
        </xsl:when>
        <xsl:when test="$severity = 'advice'">
            <xsl:text>ADVICE</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:message>################################################################</xsl:message>
            <xsl:message>Validation+ stylesheet is passing incorrect severity ("<xsl:value-of select="$severity"/>")</xsl:message>
            <xsl:message>################################################################</xsl:message>
            <xsl:message terminate='yes'/>
        </xsl:otherwise>
    </xsl:choose>
    <xsl:text>: </xsl:text>
    <xsl:apply-templates select="." mode="numbered-path"/>
    <!-- Consolidating output on a single line? space or newline here -->
    <!-- Then consolidate $message into one line, or leave alone      -->
    <xsl:choose>
        <xsl:when test="$b-single-line">
            <xsl:text>&#x20;</xsl:text>
            <xsl:value-of select="translate($message, '&#xa;', '&#x20;')"/>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>&#xa;</xsl:text>
            <xsl:value-of select="$message"/>
        </xsl:otherwise>
    </xsl:choose>
    <!-- the message id trails, on the same line when consolidated -->
    <xsl:choose>
        <xsl:when test="$b-single-line">
            <xsl:text>&#x20;</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>&#xa;</xsl:text>
        </xsl:otherwise>
    </xsl:choose>
    <xsl:text>[</xsl:text>
    <xsl:value-of select="$message-id"/>
    <xsl:text>]</xsl:text>
    <!-- supply final newline always -->
    <xsl:text>&#xa;</xsl:text>
</xsl:template>

<xsl:template match="*|text()" mode="numbered-path">
    <!-- If "self" is a text node, then this variable will not include it -->
    <!-- since it is not an element, but it will begin with the element   -->
    <!-- *containing* the text node of interest, and hence be locatable.  -->
    <!-- Paths here are complete: every element carries its count, so a   -->
    <!-- program may consume them uniformly.  Presentation for a human    -->
    <!-- (the consolidated report of the "pretext/pretext" script) may    -->
    <!-- squelch the count of an element with no like-named siblings.     -->
    <xsl:variable name="ancestors" select="ancestor-or-self::*"/>
    <xsl:for-each select="$ancestors">
        <xsl:text>/</xsl:text>
        <xsl:value-of select="local-name(.)"/>
        <xsl:text>[</xsl:text>
        <xsl:number/>
        <xsl:text>]</xsl:text>
    </xsl:for-each>
</xsl:template>

</xsl:stylesheet>
