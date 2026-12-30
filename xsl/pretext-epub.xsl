<?xml version='1.0'?> <!-- As XML file -->
<!-- http://stackoverflow.com/questions/10173139/empty-blank-namespace-declarations-being-generated-within-result-document -->

<!-- http://pimpmyxslt.com/articles/entity-tricks-part2/ -->
<!DOCTYPE xsl:stylesheet [
    <!ENTITY % entities SYSTEM "entities.ent">
    %entities;
]>

<!-- Building XHTML for the EPUB spec, which requires the    -->
<!-- XHTML namespace on elements.  But since we import the   -->
<!-- base HTML conversion, no amount of messing around can   -->
<!-- make it happen correctly.  So we write literal elements -->
<!-- as XML and after-the-fact we stich-up the necessary     -->
<!-- namespace on the output files with regular expressions  -->
<!-- in Python.  So...we have no namespace at all.           -->
<xsl:stylesheet xmlns:pi="http://pretextbook.org/2020/pretext/internal"
                xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"
                xmlns:svg="http://www.w3.org/2000/svg"
                xmlns:math="http://www.w3.org/1998/Math/MathML"
                xmlns:epub="http://www.idpf.org/2007/ops"
                xmlns:exsl="http://exslt.org/common"
                xmlns:date="http://exslt.org/dates-and-times"
                xmlns:str="http://exslt.org/strings"
                xmlns:pf="https://prefigure.org"
                exclude-result-prefixes="pi svg math epub pf"
                extension-element-prefixes="exsl date str">

<!-- Trade on HTML markup, numbering, chunking, etc. -->
<!-- Override as pecularities of EPUB conversion arise -->
<xsl:import href="./pretext-common.xsl" />
<xsl:import href="./pretext-assembly.xsl" />
<xsl:import href="./pretext-html.xsl" />

<!-- TODO: free chunking level -->
<!-- TODO: liberate GeoGebra, videos -->
<!-- TODO: style Sage display-only code in a similar padded box -->

<!-- Output as well-formed xhtml -->
<!-- This may have no practical effect -->
<xsl:output method="xml" encoding="UTF-8" doctype-system="about:legacy-compat" indent="no" />

<!-- This variable controls representations of interactive exercises   -->
<!-- built in  pretext-assembly.xsl.  The imported  pretext-html.xsl   -->
<!-- stylesheet sets it to "dynamic".  But for this stylesheet we want -->
<!-- to utilize the "standard" PreTeXt exercise versions built with    -->
<!-- "static".  See both  pretext-assembly.xsl  and  pretext-html.xsl  -->
<!-- for more discussion. -->
<xsl:variable name="exercise-style" select="'static'"/>

<!-- Content will go into EPUB directory           -->
<!-- package.opf is main metadata file             -->
<!-- (META-INF/container.xml will point to it)     -->
<!-- Unlikely to need to change this, but we could -->
<xsl:variable name="content-dir">
    <xsl:text>EPUB</xsl:text>
</xsl:variable>
<xsl:variable name="css-dir">
    <xsl:text>css</xsl:text>
</xsl:variable>
<xsl:variable name="xhtml-dir">
    <xsl:text>xhtml</xsl:text>
</xsl:variable>
<xsl:variable name="package-file">
    <xsl:text>package.opf</xsl:text>
</xsl:variable>
<xsl:variable name="endnote-file">
    <xsl:text>endnotes.xhtml</xsl:text>
</xsl:variable>

<!-- The value of the unique-identifier attribute of -->
<!-- the package element of the container file must  -->
<!-- match the value of the id attribute of the      -->
<!-- dc:identifier element in the metadata section   -->
<!-- So we fix it here for uniformity                -->
<!-- TODO: determine a better way to provide this    -->
<xsl:variable name="uid-string">
    <xsl:text>pub-id</xsl:text>
</xsl:variable>
<xsl:variable name="mock-UUID">mock-123456789-0-987654321</xsl:variable>

<!-- The level a document's structure implies, with no publisher    -->
<!-- choice consulted: a reader is served by files that are neither -->
<!-- so large that a reading system labors over one nor so numerous -->
<!-- that it labors over the set.  See "chunking-level-warnings".   -->
<xsl:variable name="chunk-level" select="$chunk-level-default"/>

<!-- Force level 2 as the top level heading for chunks     -->
<!-- by overriding this variable rather than the original. -->
<xsl:variable name="chunk-heading-level" select="2"/>

<!-- The navigation document lists every file of the spine, so its   -->
<!-- depth is the chunking level and there is nothing left for a     -->
<!-- table of contents level to say.  See "chunking-level-warnings". -->
<xsl:variable name="toc-level" select="number(0)"/>

<!-- XHTML files as output -->
<xsl:variable name="file-extension" select="'.xhtml'" />

<xsl:param name="tmpdir"/>
<xsl:param name="mathfile"/>
<xsl:variable name="math-repr" select="document($mathfile)/pi:math-representations"/>
<!-- For MathML math, the "speechfile" is not used and an       -->
<!-- empty string is passed in.  This does not seem to cause    -->
<!-- an error here, or in any subsequent uses in the empty case -->
<xsl:param name="speechfile"/>
<xsl:variable name="speech-repr" select="document($speechfile)/pi:math-representations"/>

<!-- One of 'svg", 'mml', 'kindle', or 'speech', always     -->
<!-- Also 'kindle' dictates MathML output, but is primarily -->
<!-- responsible for integrating PNG images in place of SVG -->
<xsl:param name="math.format"/>

<!-- The  mathjax_latex()  routine in  pretext.py  is parameterized    -->
<!-- by the format of the math being generated:                        -->
<!--     'svg', 'mml', 'nemeth', 'speech', 'kindle'                    -->
<!-- In turn, this dictates if clause-ending punctuation is absorbed   -->
<!-- into the math or not:                                             -->
<!--     'svg', 'mml', 'kindle' -> absorbed into display math only     -->
<!--     'nemeth', 'speech'     -> never absorbed                      -->
<!-- For this stylesheet, which consumes this math, we need to set     -->
<!-- the matching behavior for the adjacent text nodes via an override -->
<!-- of the global  math.punctuation.include  variable.                -->
<xsl:variable name="math.punctuation.include">
    <xsl:choose>
        <xsl:when test="($math.format = 'svg') or ($math.format = 'mml') or ($math.format = 'kindle')">
            <xsl:text>display</xsl:text>
        </xsl:when>
        <xsl:when test="($math.format = 'speech')">
            <xsl:text>none</xsl:text>
        </xsl:when>
    </xsl:choose>
</xsl:variable>

<!-- For WeBWorK in EPUB, we force WeBWorK to be static -->
<xsl:variable name="b-webwork-inline-static" select="true()" />
<xsl:variable name="b-webwork-divisional-static" select="true()" />
<xsl:variable name="b-webwork-reading-static" select="true()" />
<xsl:variable name="b-webwork-worksheet-static" select="true()" />

<!-- Kindle needs various tweaks, way beyond just math as MathML -->
<!-- and PNG images.  So a misnomer to call it a "math format",  -->
<!-- but a a boolean sure helps                                  -->
<xsl:variable name="b-kindle" select="$math.format = 'kindle'"/>

<!-- A file holding mathematics must say so in the "properties" of -->
<!-- its manifest "item", and which property depends only on the   -->
<!-- format of the mathematics.  Mathematics as speech is text, so -->
<!-- it has no property, and the value is empty.                   -->
<xsl:variable name="manifest-math-property">
    <xsl:choose>
        <xsl:when test="$math.format = 'mml' or $math.format = 'kindle'">
            <xsl:text>mathml</xsl:text>
        </xsl:when>
        <xsl:when test="$math.format = 'svg'">
            <xsl:text>svg</xsl:text>
        </xsl:when>
    </xsl:choose>
</xsl:variable>

<!-- HTML sets based on theme. EPUB should always use 600 -->
<xsl:variable name="design-width" select="'600'" />

<!-- If there are footnotes, we'll build and package a "endnotes.xhtml" file -->
<xsl:variable name="b-has-endnotes" select="boolean($document-root//fn|$document-root//aside|$document-root//biographical|$document-root//historical)"/>

<xsl:variable name="endnotes-have-math">
    <xsl:if test="$b-has-endnotes">
        <xsl:choose>
            <xsl:when test="$document-root//fn//m">
                <xsl:text>true</xsl:text>
            </xsl:when>
            <xsl:when test="$document-root//aside//m or
                            $document-root//aside//md[mrow]">
                <xsl:text>true</xsl:text>
            </xsl:when>
            <xsl:when test="$document-root//biographical//m or
                            $document-root//biographical//md[mrow]">
                <xsl:text>true</xsl:text>
            </xsl:when>
            <xsl:when test="$document-root//historical//m or
                            $document-root//historical//md[mrow]">
                <xsl:text>true</xsl:text>
            </xsl:when>
        </xsl:choose>
    </xsl:if>
</xsl:variable>

<xsl:variable name="b-endnotes-have-math" select="$endnotes-have-math = 'true'"/>

<!-- Disable clipboardable -->
<xsl:template name="insert-clipboardable-class"/>

<!-- Printables -->
<!-- Worksheets and handouts get a near-duplicate HTML file designed for printing.  -->
<!-- That is initiated very close to the entry template via a named template        -->
<!-- "make-printout-printables".  We explicitly *do not* include any call to this   -->
<!-- template in the entry template here, so these pages are not built (good).      -->
<!-- But we do get little buttons to elect a printable version.  We have to kill    -->
<!-- those buttons, since EPUB wants to go looking for the printable-version files. -->
<!-- PROJECT-LIKE is here for the same reason: a project with workspace    -->
<!-- outside a printout earns a print preview button in HTML, which is     -->
<!-- meaningless in EPUB.                                                  -->
<xsl:template match="&PRINTOUT;|&PROJECT-LIKE;" mode="standalone-printout-links"/>


<!-- ############## -->
<!-- Entry Template -->
<!-- ############## -->

<!-- Deprecation warnings are universal analysis of source and parameters   -->
<!-- There is always a "document root" directly under the root element,     -->
<!-- and we process it with the chunking template called below              -->
<!-- Note that "docinfo" is at the same level and not structural, so killed -->
<xsl:template match="/">
    <!-- no hope for an "article" so fail immediately, with warning -->
    <xsl:if test="not($b-is-book or $b-is-article or $b-is-course)">
        <xsl:call-template name="banner-warning">
            <xsl:with-param name="warning">PTX:FATAL: EPUB creation is only implemented for a "book", an "article", or a "course",&#xa;not a "<xsl:value-of select="local-name($document-root)"/>", and we cannot recover</xsl:with-param>
        </xsl:call-template>
        <xsl:message terminate="yes">PTX:FATAL:   Quitting...</xsl:message>
    </xsl:if>
    <!-- analyze authored source -->
    <xsl:apply-templates select="$original" mode="generic-warnings"/>
    <xsl:apply-templates select="$original" mode="element-deprecation-warnings"/>
    <xsl:apply-templates select="$original" mode="parameter-deprecation-warnings"/>
    <!-- Following should use $root or $document-root as defined -->
    <!-- by the "assembly" template.  Checked 2020-07-16.        -->
    <xsl:call-template name="chunking-level-warnings"/>
    <xsl:call-template name="setup" />
    <xsl:apply-templates select="$root"/>
    <xsl:call-template name="package-document" />
    <xsl:call-template name="packaging-info"/>
</xsl:template>

<!-- Two publisher choices under "common" do not reach this    -->
<!-- conversion, and an author who set one deserves to hear so -->
<!-- rather than wonder why the output never changed.          -->
<xsl:template name="chunking-level-warnings">
    <xsl:if test="$chunk-level-entered != ''">
        <xsl:message>PTX:FALLBACK: the publisher file  common/chunking/@level  entry is being ignored for the conversion to EPUB, which always divides a document at the default level for its structure.  The choice matters little here: a reading system presents the files as one continuous reading order, and the level only governs how large the files are.  The default keeps them at a size reading systems handle well.</xsl:message>
    </xsl:if>
    <xsl:if test="$publication/common/tableofcontents/@level">
        <xsl:message>PTX:FALLBACK: the publisher file  common/tableofcontents/@level  entry is being ignored for the conversion to EPUB, whose navigation lists every file of the document, leaving a reading system to provide its own control over how much of that to show at once.</xsl:message>
    </xsl:if>
</xsl:template>

<!-- First, create the cover page and table of contents files, which are          -->
<!-- necessary for every EPUB, even when the source has no "frontmatter"          -->
<!-- We process structural nodes via chunking routine in  xsl/mathbook-common.xsl -->
<!-- This in turn calls specific modal templates defined elsewhere in this file   -->
<xsl:template match="/pretext">
    <xsl:call-template name="cover-page-file"/>
    <xsl:call-template name="table-contents-file"/>
    <xsl:call-template name="endnotes"/>
    <xsl:apply-templates mode="chunking" />
</xsl:template>

<!-- ################ -->
<!-- Structural Nodes -->
<!-- ################ -->

<!-- Read the code and documentation for "chunking" in xsl/pretext-common.xsl -->

<!-- Normally a "conclusion" would be on a "summary" page, or a -->
<!-- component of the page for its containing division.  In the -->
<!-- EPUB conversion with "chapter" having "section" it gets an -->
<!-- HTML page of its own as part of the "summary" hack.  Ditto -->
<!-- for "outcomes" which might appear in a different order.    -->
<xsl:template match="&STRUCTURAL;|&DIVISION-COMPANION;" mode="file-wrap">
    <xsl:param name="content" />
    <xsl:variable name="file">
        <xsl:value-of select="$content-dir" />
        <xsl:text>/</xsl:text>
        <xsl:value-of select="$xhtml-dir" />
        <xsl:text>/</xsl:text>
        <xsl:apply-templates select="." mode="containing-filename" />
    </xsl:variable>
    <!-- do not use "doctype-system" here        -->
    <!-- do not create faux <!DOCTYPE html> here -->
    <!-- NB:  If we add  xmlns="http://www.w3.org/1999/xhtml"  to <html> here, -->
    <!-- then we get plenty of top-level-ish  xmlns="" which do not validate   -->
    <!-- Any XML declaration seems to get scrubbed by the MathJax processing   -->
    <!-- (converted to a comment), so we explicitly suppress it here, and in   -->
    <!-- other exsl:document uses.                                             -->
    <exsl:document href="{$file}" method="xml" omit-xml-declaration="yes" encoding="UTF-8" indent="no">
        <html>
            <xsl:call-template name="html-theme-attributes"/>
            <xsl:call-template name="language-attributes"/>
            <head>
                <xsl:text>&#xa;</xsl:text> <!-- a little formatting help -->
                <xsl:call-template name="converter-blurb-html" />
                <xsl:call-template name="epub-kindle-css"/>
                <title>
                    <xsl:apply-templates select="." mode="type-name-number" />
                </title>
            </head>
            <!-- use class to repurpose HTML CSS work -->
            <body class="ptx-content epub">
                <xsl:copy-of select="$content" />
                <!-- Copy MathJax's font information to the bottom -->
                <xsl:copy-of select="document($mathfile)/pi:math-representations/svg:svg[@id='font-data']"/>
            </body>
        </html>
    </exsl:document>
</xsl:template>

<!-- The "backmatter" has no page of its own (see above), so   -->
<!-- a summary page never links to it: the links pass through  -->
<!-- to its children, each of which is a genuine page          -->
<xsl:template match="backmatter" mode="summary-nav">
    <xsl:apply-templates select="*" mode="summary-nav"/>
</xsl:template>

<!-- A book, or a course, gets mined in various ways,        -->
<!-- but the "usual" HTML treatment can/should be thrown out -->
<!-- At fixed level 2, this is a summary page from an        -->
<!-- intermediate node, so we kill it                        -->
<xsl:template match="book|course" mode="intermediate" />

<!-- This seems a bit dangerous, but this content is fairly small -->
<!-- and they are going into their own files.  So it seems the    -->
<!-- right thing to do, while making minimal changes elsewhere.   -->
<xsl:template match="chapter/conclusion|chapter/outcomes[preceding-sibling::section]|module/conclusion|module/outcomes[preceding-sibling::section]" mode="containing-filename">
    <xsl:apply-templates select="." mode="unique-id"/>
    <xsl:text>.xhtml</xsl:text>
</xsl:template>

<!-- If a "book" has some "chapter" subdivided by "section" then -->
<!-- at a chunking level of 2, the "chapter" is an intermediate  -->
<!-- node and will produce a "summary" page.  We implement that  -->
<!-- to produce content that is a faux chapter that is just the  -->
<!-- heading and the lead-in material.  Anything after the last  -->
<!-- division (conclusion, outcomes) will create s of their own, -->
<!-- which will appear as a continuation/ending of the chapter.  -->
<!-- NB: based on version in  pretext-html.xsl                   -->
<xsl:template match="frontmatter|chapter|module|syllabus|appendix" mode="intermediate">
    <xsl:apply-templates select="." mode="file-wrap">
        <xsl:with-param name="content">
            <!-- location info for debugging efforts -->
            <xsl:apply-templates select="." mode="debug-location" />
            <!-- Heading, div for this structural subdivision -->
            <section class="{local-name(.)}">
                <xsl:apply-templates select="." mode="html-id-attribute"/>
                <!-- the heading of each page starts at the same level, -->
                <!-- so the chapter's title ranks with its sections'    -->
                <xsl:apply-templates select="." mode="section-heading">
                    <xsl:with-param name="heading-level" select="$chunk-heading-level"/>
                </xsl:apply-templates>
                <xsl:apply-templates select="author|titlepage|abstract" />
                <!-- deleted "nav" and summary links here -->
                <!-- division companions become their own files, in the spine -->
            </section>
        </xsl:with-param>
    </xsl:apply-templates>
</xsl:template>

<!-- At level 2, the backmatter summary is useless, since it is  -->
<!-- all links, so just kill the intermediate chunking template.  -->
<!-- Also do not include entries in the manifest or spine. -->
<xsl:template match="backmatter" mode="intermediate" />



<!-- ##################### -->
<!-- Setup, Infrastructure -->
<!-- ##################### -->

<!-- The two fixed files of any EPUB                        -->
<!-- (1) mimetype at top-level with prescribed content      -->
<!-- (2) META-INF/container.xml with one variable attribute -->
<xsl:template name="setup">
    <!-- No carriage return at the end (20 byte file) -->
    <exsl:document href="mimetype" method="text">
        <xsl:text>application/epub+zip</xsl:text>
    </exsl:document>
    <!-- Do not use "doctype-system" here                            -->
    <!-- Automatically writes XML header at version 1.0, no encoding -->
    <!-- Points to OPF metadata file (in two variables)              -->
    <exsl:document href="META-INF/container.xml" method="xml" omit-xml-declaration="yes" indent="no">
        <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
            <rootfiles>
                <rootfile full-path="{$content-dir}/{$package-file}" media-type="application/oebps-package+xml" />
            </rootfiles>
        </container>
    </exsl:document>
</xsl:template>

<!-- Every page, and every passage in another language, declares     -->
<!-- its language, as in HTML.  XHTML has two attributes for the     -->
<!-- language, "lang" and "xml:lang", and a reading system may       -->
<!-- consult either attribute, so both attributes hold the same      -->
<!-- language.                                                       -->
<xsl:template name="language-declaration">
    <xsl:param name="language"/>
    <xsl:attribute name="lang">
        <xsl:value-of select="$language"/>
    </xsl:attribute>
    <xsl:attribute name="xml:lang">
        <xsl:value-of select="$language"/>
    </xsl:attribute>
</xsl:template>

<!-- ############################## -->
<!-- EPUB 3.0 Package Document file -->
<!-- ############################## -->

<!-- The primary index into various files -->
<xsl:template name="package-document">
    <!-- Must be XML, UTF-8/16            -->
    <!-- Required on package: version, id -->
    <!-- Trying with no encoding, Gitden rejects? -->
    <exsl:document href="{$content-dir}/{$package-file}" method="xml" omit-xml-declaration="yes" indent="no">
        <package xmlns="http://www.idpf.org/2007/opf"
                 unique-identifier="{$uid-string}" version="3.0"
                 xml:lang="{$root/@xml:lang}" dir="{$document-language-direction}">
            <xsl:call-template name="package-metadata" />
            <xsl:call-template name="package-manifest" />
            <xsl:call-template name="package-spine" />
        </package>
    </exsl:document>
</xsl:template>

<!-- Honest to goodness metadata, no attributes     -->
<!-- Required first child of  package  element      -->
<!-- Required: dc:identifier, dc:title, dc:language -->
<!-- TODO: add publisher etc from Dublin Core           -->
<!-- TODO: see rights info handling in FCLA EPUB sample -->
<xsl:template name="package-metadata">
    <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns="http://www.idpf.org/2007/opf">
        <!-- Optional in EPUB 3.0.1 spec -->
        <xsl:for-each select="$bibinfo/author|$bibinfo/editor">
            <xsl:element name="dc:creator">
                <xsl:apply-templates select="personname"/>
            </xsl:element>
        </xsl:for-each>
        <!-- Required in EPUB 3.0.1 spec                       -->
        <!-- TODO: title-types can refine this                 -->
        <!-- Text only, so any mathematics is its LaTeX source -->
        <!-- (or the author supplies a "plaintitle" instead)   -->
        <xsl:element name="dc:title">
            <xsl:apply-templates select="$document-root" mode="title-plain"/>
        </xsl:element>
        <!-- Required in EPUB 3.0.1 spec                -->
        <!-- Repeatable and more complicated, see spec  -->
        <!-- id must match attribute on package element -->
        <xsl:element name="dc:identifier">
            <xsl:attribute name="id">
                <xsl:value-of select="$uid-string" />
            </xsl:attribute>
            <xsl:value-of select="$mock-UUID" />
        </xsl:element>
        <!-- Required in EPUB 3.0.1 spec         -->
        <!-- Also needed for Kindle conversion   -->
        <!-- Codes according to RFC5646,         -->
        <!-- our double form, eg en-US, seems OK -->
        <!-- The language the author declares,   -->
        <!-- even a language with no             -->
        <!-- localization                        -->
        <xsl:element name="dc:language">
            <xsl:value-of select="$root/@xml:lang" />
        </xsl:element>
        <!-- Required in EPUB 3.0.1 spec    -->
        <!-- Drop time zone, replace with Z -->
        <!-- This is then a mild fiction    -->
        <xsl:element name="meta">
            <xsl:attribute name="property">
                <xsl:text>dcterms:modified</xsl:text>
            </xsl:attribute>
            <xsl:value-of select="substring(date:date-time(),1,19)" />
            <xsl:text>Z</xsl:text>
        </xsl:element>
        <meta name="cover" content="{$xhtml-dir}/{$epub-cover-dest}" />
        <xsl:call-template name="accessibility-metadata"/>
    </metadata>
</xsl:template>

<!-- Accessibility metadata, required of every EPUB, which reading -->
<!-- systems and stores show to a reader before a purchase.  The   -->
<!-- vocabulary is schema.org's, as EPUB Accessibility specifies.  -->
<!-- Each value is written only when the source makes it true.  An -->
<!-- image counts as described when the template that writes its   -->
<!-- "alt" attribute writes one.  Mathematics always has a text    -->
<!-- form: speech inside an SVG image, MathML, or speech as text.  -->
<xsl:template name="accessibility-metadata" xmlns="http://www.idpf.org/2007/opf">
    <xsl:variable name="images" select="$document-root//image"/>
    <xsl:variable name="alternative-texts-rtf">
        <xsl:for-each select="$images">
            <pi:image>
                <xsl:apply-templates select="." mode="alternative-text"/>
            </pi:image>
        </xsl:for-each>
    </xsl:variable>
    <xsl:variable name="b-images-described" select="not(exsl:node-set($alternative-texts-rtf)/pi:image[not(@alt)])"/>
    <xsl:variable name="b-has-math" select="boolean($document-root//m|$document-root//md)"/>
    <xsl:variable name="b-visual" select="$images or ($b-has-math and ($math.format = 'svg'))"/>
    <!-- how the content is perceived -->
    <meta property="schema:accessMode">textual</meta>
    <xsl:if test="$b-visual">
        <meta property="schema:accessMode">visual</meta>
    </xsl:if>
    <!-- which ways of perceiving suffice for the whole -->
    <xsl:if test="$b-visual">
        <meta property="schema:accessModeSufficient">textual,visual</meta>
    </xsl:if>
    <xsl:if test="$b-images-described">
        <meta property="schema:accessModeSufficient">textual</meta>
    </xsl:if>
    <!-- features, each one a promise -->
    <meta property="schema:accessibilityFeature">tableOfContents</meta>
    <meta property="schema:accessibilityFeature">readingOrder</meta>
    <meta property="schema:accessibilityFeature">structuralNavigation</meta>
    <xsl:if test="$images and $b-images-described">
        <meta property="schema:accessibilityFeature">alternativeText</meta>
    </xsl:if>
    <xsl:if test="$images/description">
        <meta property="schema:accessibilityFeature">longDescription</meta>
    </xsl:if>
    <xsl:if test="$b-has-math">
        <xsl:choose>
            <xsl:when test="$math.format = 'svg'">
                <meta property="schema:accessibilityFeature">describedMath</meta>
            </xsl:when>
            <xsl:when test="($math.format = 'mml') or $b-kindle">
                <meta property="schema:accessibilityFeature">MathML</meta>
            </xsl:when>
        </xsl:choose>
    </xsl:if>
    <xsl:if test="$document-root/backmatter/index">
        <meta property="schema:accessibilityFeature">index</meta>
    </xsl:if>
    <!-- Hazards are the author's to declare, in "docinfo", since no -->
    <!-- conversion can see one inside an author's image.  A list    -->
    <!-- names the hazards present, so a hazard the list omits is    -->
    <!-- absent.  With no declaration, the hazards are unknown.      -->
    <xsl:variable name="hazards" select="normalize-space($docinfo/accessibility/@hazards)"/>
    <xsl:variable name="hazard-tokens" select="str:tokenize($hazards, ' ')"/>
    <xsl:variable name="b-hazards-listed" select="$hazard-tokens and not($hazards = 'unknown') and not($hazards = 'none') and not($hazard-tokens[not(. = 'flashing') and not(. = 'motion-simulation') and not(. = 'sound')])"/>
    <xsl:choose>
        <xsl:when test="$hazards = 'none'">
            <meta property="schema:accessibilityHazard">none</meta>
        </xsl:when>
        <xsl:when test="$b-hazards-listed">
            <meta property="schema:accessibilityHazard">
                <xsl:choose>
                    <xsl:when test="$hazard-tokens[. = 'flashing']">
                        <xsl:text>flashing</xsl:text>
                    </xsl:when>
                    <xsl:otherwise>
                        <xsl:text>noFlashingHazard</xsl:text>
                    </xsl:otherwise>
                </xsl:choose>
            </meta>
            <meta property="schema:accessibilityHazard">
                <xsl:choose>
                    <xsl:when test="$hazard-tokens[. = 'motion-simulation']">
                        <xsl:text>motionSimulation</xsl:text>
                    </xsl:when>
                    <xsl:otherwise>
                        <xsl:text>noMotionSimulationHazard</xsl:text>
                    </xsl:otherwise>
                </xsl:choose>
            </meta>
            <meta property="schema:accessibilityHazard">
                <xsl:choose>
                    <xsl:when test="$hazard-tokens[. = 'sound']">
                        <xsl:text>sound</xsl:text>
                    </xsl:when>
                    <xsl:otherwise>
                        <xsl:text>noSoundHazard</xsl:text>
                    </xsl:otherwise>
                </xsl:choose>
            </meta>
        </xsl:when>
        <xsl:otherwise>
            <xsl:if test="not($hazards = '') and not($hazards = 'unknown')">
                <xsl:message>PTX:WARNING: "docinfo/accessibility/@hazards" is "<xsl:value-of select="$hazards"/>", which is not "unknown", "none", or a list of "flashing", "motion-simulation" and "sound".  The EPUB declares its hazards unknown.</xsl:message>
            </xsl:if>
            <meta property="schema:accessibilityHazard">unknown</meta>
        </xsl:otherwise>
    </xsl:choose>
    <!-- A claim of conformance is made of one format, so a claim   -->
    <!-- for EPUB is in "docinfo/accessibility/epub".  The claim    -->
    <!-- names who evaluated the EPUB, as EPUB Accessibility        -->
    <!-- requires.  The value is a WCAG version and level, such as  -->
    <!-- "wcag-2.2-aa", and any other value makes no claim.         -->
    <xsl:variable name="conformance" select="normalize-space($docinfo/accessibility/epub/@conformance)"/>
    <xsl:variable name="certifier" select="normalize-space($docinfo/accessibility/epub/@certifier)"/>
    <xsl:variable name="wcag" select="substring-after($conformance, 'wcag-')"/>
    <xsl:choose>
        <xsl:when test="$conformance = ''"/>
        <xsl:when test="not(contains(' wcag-2.0-a wcag-2.0-aa wcag-2.1-a wcag-2.1-aa wcag-2.2-a wcag-2.2-aa ', concat(' ', $conformance, ' ')))">
            <xsl:message>PTX:WARNING: "docinfo/accessibility/epub/@conformance" is "<xsl:value-of select="$conformance"/>", which is not a version and level of WCAG, such as "wcag-2.2-aa".  The EPUB makes no claim of conformance.</xsl:message>
        </xsl:when>
        <xsl:when test="$certifier = ''">
            <xsl:message>PTX:WARNING: a claim of conformance for an EPUB needs the name of whoever evaluated it, as "docinfo/accessibility/epub/@certifier".  The EPUB makes no claim of conformance.</xsl:message>
        </xsl:when>
        <xsl:otherwise>
            <meta property="dcterms:conformsTo">
                <xsl:text>EPUB Accessibility 1.1 - WCAG </xsl:text>
                <xsl:value-of select="substring-before($wcag, '-')"/>
                <xsl:text> Level </xsl:text>
                <xsl:value-of select="translate(substring-after($wcag, '-'), 'a', 'A')"/>
            </meta>
            <meta property="a11y:certifiedBy">
                <xsl:value-of select="$certifier"/>
            </meta>
        </xsl:otherwise>
    </xsl:choose>
    <!-- The summary is the author's, in "docinfo": prose that      -->
    <!-- complements the metadata above and names any known         -->
    <!-- deficiency (EPUB Accessibility 1.1,                        -->
    <!-- https://www.w3.org/TR/epub-a11y-11/, section 2.2).         -->
    <!-- Without one, the package has no summary.                   -->
    <xsl:variable name="summary" select="normalize-space($docinfo/accessibility/summary)"/>
    <xsl:if test="not($summary = '')">
        <meta property="schema:accessibilitySummary">
            <xsl:value-of select="$summary"/>
        </meta>
    </xsl:if>
</xsl:template>

<!-- manifest element required as second element of package    -->
<!-- a list of empty  item  elements (order unimportant),      -->
<!-- Each item has                                             -->
<!--    Required: id, for spine ordering                       -->
<!--    Required: href, absolute or relative                   -->
<!--    Required: media-type, critical (see PNG/JPG for cover) -->
<!-- Exactly one item has the "nav" property                   -->
<xsl:template name="package-manifest">
    <!-- cruise all objects within source via modal template -->
    <!-- relevant objects report themselves and then recurse -->
    <!-- create as a legitimate node-set for post-filtering  -->
    <xsl:variable name="discovery">
        <xsl:apply-templates select="$document-root" mode="manifest"/>
    </xsl:variable>
    <xsl:variable name="discovery-manifest" select="exsl:node-set($discovery)"/>
    <!-- start "manifest" with one-off items -->
    <manifest xmlns="http://www.idpf.org/2007/opf">
        <xsl:choose>
            <xsl:when test="$b-kindle">
                <item id="css-kindle" href="{$css-dir}/kindle.css" media-type="text/css"/>
            </xsl:when>
            <xsl:otherwise>
                <item id="css-epub" href="{$css-dir}/epub.css" media-type="text/css"/>
            </xsl:otherwise>
        </xsl:choose>
        <!-- Absent an authored image, the cover page shows the -->
        <!-- document's title, which may hold mathematics       -->
        <item id="cover-page" href="{$xhtml-dir}/cover-page.xhtml" media-type="application/xhtml+xml">
            <xsl:variable name="has-math">
                <xsl:call-template name="file-has-math">
                    <xsl:with-param name="filename" select="'cover-page.xhtml'"/>
                </xsl:call-template>
            </xsl:variable>
            <xsl:if test="$has-math = 'true'">
                <xsl:attribute name="properties">
                    <xsl:value-of select="$manifest-math-property"/>
                </xsl:attribute>
            </xsl:if>
        </item>
        <item id="table-contents"
              href="{$xhtml-dir}/table-contents.xhtml"
              media-type="application/xhtml+xml">
            <!-- The file has been written by now, so rather than    -->
            <!-- predict which division titles the table of contents -->
            <!-- displays, read it and see if any mathematics landed -->
            <!-- there, exactly as "manifest-item" does per chunk    -->
            <xsl:variable name="has-math">
                <xsl:call-template name="file-has-math">
                    <xsl:with-param name="filename" select="'table-contents.xhtml'"/>
                </xsl:call-template>
            </xsl:variable>
            <xsl:attribute name="properties">
                <xsl:text>nav</xsl:text>
                <xsl:if test="($has-math = 'true') and not($manifest-math-property = '')">
                    <xsl:text> </xsl:text>
                    <xsl:value-of select="$manifest-math-property"/>
                </xsl:if>
            </xsl:attribute>
        </item>
        <item id="cover-image" href="{$xhtml-dir}/{$epub-cover-dest}" properties="cover-image">
            <xsl:attribute name="media-type">
                <xsl:variable name="extension">
                    <xsl:call-template name="file-extension">
                        <xsl:with-param name="filename" select="$epub-cover-dest" />
                    </xsl:call-template>
                </xsl:variable>
                <xsl:choose>
                    <xsl:when test="$extension='png'">
                        <xsl:text>image/png</xsl:text>
                    </xsl:when>
                    <xsl:when test="$extension='jpeg' or $extension='jpg'">
                        <xsl:text>image/jpeg</xsl:text>
                    </xsl:when>
                </xsl:choose>
            </xsl:attribute>
        </item>
        <!-- cruise found objects, including comments we generate to help debug       -->
        <!-- NB: * could be just "item", but we generally want all elements           -->
        <!-- Strategy: compare @href of each candidate item with the @href of each    -->
        <!-- preceding item, and only copy into the result tree if the @href is "new" -->
        <!-- Duplication removal inspired by:                                         -->
        <!-- XSLT Cookbook, 2nd Edition, Copyright 2006, O'Reilly Media, Inc.         -->
        <!-- Recipe 5.1, Ignoring Duplicate Elements                                  -->
        <!-- www.oreilly.com/library/view/xslt-cookbook/0596003722/ch04s03.html       -->
        <xsl:for-each select="($discovery-manifest/*|$discovery-manifest/comment())[not(@href = preceding::*/@href)]">
            <xsl:copy-of select="."/>
        </xsl:for-each>
        <xsl:if test="$b-has-endnotes">
            <item id="endnotes" href="{$xhtml-dir}/{$endnote-file}"
                  media-type="application/xhtml+xml">
                <!-- The test examines the source, not the file, so it -->
                <!-- also holds for mathematics as speech, which is    -->
                <!-- text and has no property to declare               -->
                <xsl:if test="$b-endnotes-have-math and not($manifest-math-property = '')">
                    <xsl:attribute name="properties">
                        <xsl:value-of select="$manifest-math-property"/>
                    </xsl:attribute>
                </xsl:if>
            </item>
        </xsl:if>
    </manifest>
</xsl:template>

<!-- Traverse elements only in subtree, looking for   -->
<!-- items that will be files to list in the manifest -->
<xsl:template match="*" mode="manifest">
    <xsl:apply-templates select="*" mode="manifest" />
</xsl:template>

<!-- Build an empty item element for each CHAPTER, -->
<!-- FRONTMATTER, BACKMATTER, -->
<!-- Don't include "backmatter", all summary       -->
<!-- recurse into contents for image files, etc    -->
<!-- See "Core Media Type Resources"               -->
<!-- Add to spine identically                      -->
<!-- A division is a page of the container exactly when the        -->
<!-- chunking machinery makes one: a terminal chunk, or a summary  -->
<!-- page above the chunk level (the document root's own summary   -->
<!-- included).  "backmatter" is the deliberate exception: it is   -->
<!-- a pure container, with no content of its own, so its summary  -->
<!-- page would be nothing but links to its children, and a        -->
<!-- reading system's own navigation provides exactly that, so     -->
<!-- the page is never produced (see mode="intermediate", above).  -->
<!-- Contrast with "frontmatter", whose page renders genuine       -->
<!-- content: a title page, an abstract, and so on.                -->
<!-- The manifest and the spine both consult this one template,    -->
<!-- and the files written are governed by the same machinery, so  -->
<!-- the three can never disagree.                                 -->
<xsl:template match="&STRUCTURAL;" mode="is-epub-page">
    <xsl:variable name="chunk">
        <xsl:apply-templates select="." mode="is-chunk"/>
    </xsl:variable>
    <xsl:variable name="intermediate">
        <xsl:apply-templates select="." mode="is-intermediate"/>
    </xsl:variable>
    <!-- A division with no divisions of its own is a page above the -->
    <!-- chunk level, and then a specialized division at its end, at -->
    <!-- the chunk level, is a part of that page and not another one -->
    <xsl:variable name="parent-chunk">
        <xsl:apply-templates select="parent::*" mode="is-chunk"/>
    </xsl:variable>
    <xsl:choose>
        <xsl:when test="self::backmatter">
            <xsl:text>false</xsl:text>
        </xsl:when>
        <!-- a "book" is the second exception, and a "course" with  -->
        <!-- it: its summary page is also deliberately not produced -->
        <!-- (see the "book" version of mode="intermediate"), the   -->
        <!-- table of contents being the better organizer.  An      -->
        <!-- "article" root DOES produce its summary page, and so   -->
        <!-- is not excepted.                                       -->
        <xsl:when test="self::book or self::course">
            <xsl:text>false</xsl:text>
        </xsl:when>
        <xsl:when test="$parent-chunk = 'true'">
            <xsl:text>false</xsl:text>
        </xsl:when>
        <xsl:when test="($chunk = 'true') or ($intermediate = 'true')">
            <xsl:text>true</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>false</xsl:text>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<xsl:template match="&STRUCTURAL;" mode="manifest">
    <xsl:variable name="is-page">
        <xsl:apply-templates select="." mode="is-epub-page"/>
    </xsl:variable>
    <xsl:if test="$is-page = 'true'">
        <xsl:call-template name="manifest-item"/>
    </xsl:if>
    <!-- recurse, eg from chapter down into a section -->
    <xsl:apply-templates select="*" mode="manifest" />
</xsl:template>

<!-- A division companion is a file exactly when it is a chunk -->
<!-- (its parent is a summary page); it has no children that   -->
<!-- could ever join the manifest, so there is no recursion    -->
<xsl:template match="&DIVISION-COMPANION;" mode="manifest">
    <xsl:variable name="chunk">
        <xsl:apply-templates select="." mode="is-chunk"/>
    </xsl:variable>
    <xsl:if test="$chunk = 'true'">
        <xsl:call-template name="manifest-item"/>
    </xsl:if>
</xsl:template>

<!-- Whether a file of the container holds mathematics, as "true"   -->
<!-- or "false".  There are simply too many edge cases to decide    -->
<!-- this from the structure of the source, so read the XHTML file, -->
<!-- already written, and look for an "svg" or a "math" element.    -->
<!-- (Processing with page2svg makes it appear SVG images exist.)   -->
<xsl:template name="file-has-math">
    <xsl:param name="filename"/>
    <xsl:variable name="contents" select="document(concat($tmpdir, '/', $content-dir, '/', $xhtml-dir, '/', $filename))"/>
    <xsl:value-of select="boolean($contents//svg:svg | $contents//math:math)"/>
</xsl:template>

<!-- One manifest "item" element for the context node's file -->
<xsl:template name="manifest-item">
    <!-- Annotate manifest entries -->
    <xsl:comment>
        <xsl:apply-templates select="." mode="long-name" />
    </xsl:comment>
    <!-- one  item  element per chapter -->
    <xsl:element name="item" xmlns="http://www.idpf.org/2007/opf">
        <xsl:apply-templates select="." mode="html-id-attribute"/>
        <!-- properties are iff, so validator complains if extra -->
        <!-- Study: https://github.com/w3c/epubcheck/issues/420  -->
        <xsl:variable name="has-math">
            <xsl:call-template name="file-has-math">
                <xsl:with-param name="filename">
                    <xsl:apply-templates select="." mode="containing-filename"/>
                </xsl:with-param>
            </xsl:call-template>
        </xsl:variable>
        <xsl:if test="$has-math = 'true'">
            <xsl:attribute name="properties">
                <xsl:value-of select="$manifest-math-property"/>
            </xsl:attribute>
        </xsl:if>
        <!-- TODO: coordinate with manifest/script on xhtml extension -->
        <xsl:attribute name="href">
            <xsl:value-of select="$xhtml-dir" />
            <xsl:text>/</xsl:text>
            <xsl:apply-templates select="." mode="containing-filename" />
        </xsl:attribute>
        <xsl:attribute name="media-type">
            <xsl:text>application/xhtml+xml</xsl:text>
        </xsl:attribute>
    </xsl:element>
    <!-- recurse, eg from chapter down into a section -->
</xsl:template>

<!-- How the files are organized into the spine  -->
<!-- Book opens to first time linear="no"        -->
<!-- Each must reference an id in the manifest   -->
<xsl:template name="package-spine">
    <spine xmlns="http://www.idpf.org/2007/opf">
        <itemref idref="cover-page" linear="yes" />
        <itemref idref="table-contents" linear="yes"/>
        <xsl:apply-templates select="$document-root" mode="spine" />
        <xsl:if test="$b-has-endnotes">
            <itemref idref="endnotes" linear="no" />
        </xsl:if>
    </spine>
</xsl:template>

<!-- Traverse subtree, looking for items to include  -->
<xsl:template match="*" mode="spine">
    <xsl:apply-templates select="*" mode="spine" />
</xsl:template>

<!-- A division companion joins the linear reading order exactly -->
<!-- when it is a file; document order places an "introduction"  -->
<!-- right after its division's summary page, and a "conclusion" -->
<!-- after the last subdivision                                  -->
<xsl:template match="&DIVISION-COMPANION;" mode="spine">
    <xsl:variable name="chunk">
        <xsl:apply-templates select="." mode="is-chunk"/>
    </xsl:variable>
    <xsl:if test="$chunk = 'true'">
        <xsl:element name="itemref" xmlns="http://www.idpf.org/2007/opf">
            <xsl:attribute name="idref">
                <xsl:apply-templates select="." mode="html-id" />
            </xsl:attribute>
            <xsl:attribute name="linear">
                <xsl:text>yes</xsl:text>
            </xsl:attribute>
        </xsl:element>
    </xsl:if>
</xsl:template>

<!-- Simplest scenario is spine matches manifest, all with @linear="yes" -->
<!-- The identical "is-epub-page" question asked by the "manifest"       -->
<!-- templates above, so every spine reference resolves                  -->
<xsl:template match="&STRUCTURAL;" mode="spine">
    <xsl:variable name="is-page">
        <xsl:apply-templates select="." mode="is-epub-page"/>
    </xsl:variable>
    <xsl:if test="$is-page = 'true'">
        <xsl:element name="itemref" xmlns="http://www.idpf.org/2007/opf">
            <xsl:attribute name="idref">
                <xsl:apply-templates select="." mode="html-id" />
            </xsl:attribute>
            <xsl:attribute name="linear">
                <xsl:text>yes</xsl:text>
            </xsl:attribute>
        </xsl:element>
    </xsl:if>
    <xsl:apply-templates select="*" mode="spine" />
</xsl:template>

<!-- This template writes out some information necessary     -->
<!-- for successful organization of the necessary files to   -->
<!-- make a complete package for the eventual EPUB.  This is -->
<!-- the actual output of the stylesheet itself.  There is   -->
<!-- no namespace information, so when the Python script     -->
<!-- gets this, there is no need for any namespace           -->
<!-- provisions with the  lxml  library.                     -->
<!--                                                         -->
<!-- Each image filename is a legitimate image in use in the -->
<!-- EPUB XHTML, but the filename may be duplicated is used  -->
<!-- more than once.  That is OK, the only inefficiency is   -->
<!-- that it will simply be copied onto itself.              -->
<xsl:template name="packaging-info">
    <packaging>
        <filename>
            <!-- for actual EPUB file eventually output -->
            <xsl:apply-templates select="$document-root" mode="title-filesafe"/>
        </filename>
        <!-- Information about the cover file to transmit to the Python build routine -->
        <cover source="{$epub-cover-source}" dest="{$epub-cover-dest}">
            <!-- yes/no on if the authored provided a custom image file -->
            <xsl:attribute name="authored-cover">
                <xsl:choose>
                    <xsl:when test="$b-authored-cover">
                        <xsl:text>yes</xsl:text>
                    </xsl:when>
                    <xsl:otherwise>
                        <xsl:text>no</xsl:text>
                    </xsl:otherwise>
                </xsl:choose>
            </xsl:attribute>
        </cover>
        <!-- Decide what to do with preview images, etc. -->
        <images>
            <xsl:for-each select="$document-root//image">
                <xsl:variable name="write-filename">
                    <xsl:apply-templates select="." mode="epub-base-filename">
                        <xsl:with-param name="purpose" select="'write'"/>
                    </xsl:apply-templates>
                </xsl:variable>
                <!-- a PDF-only image is replaced by a placeholder, -->
                <!-- so the file itself is not copied in            -->
                <xsl:if test="not(substring($write-filename, string-length($write-filename) - 3) = '.pdf')">
                <image>
                    <!-- filename begins with directories from publisher file -->
                    <xsl:attribute name="sourcename">
                        <xsl:apply-templates select="." mode="epub-base-filename">
                            <xsl:with-param name="purpose" select="'read'"/>
                        </xsl:apply-templates>
                    </xsl:attribute>
                    <xsl:attribute name="filename">
                        <xsl:apply-templates select="." mode="epub-base-filename">
                            <xsl:with-param name="purpose" select="'write'"/>
                        </xsl:apply-templates>
                    </xsl:attribute>
                </image>
                </xsl:if>
            </xsl:for-each>
        </images>
    </packaging>
</xsl:template>

<!-- Include the appropriate CSS file depending on output -->
<xsl:template name="epub-kindle-css">
    <xsl:choose>
        <xsl:when test="$b-kindle">
            <link href="../{$css-dir}/kindle.css" rel="stylesheet" type="text/css"/>
        </xsl:when>
        <xsl:otherwise>
            <link href="../{$css-dir}/epub.css" rel="stylesheet" type="text/css"/>
        </xsl:otherwise>
    </xsl:choose>
    <!-- Custom list markers are "@counter-style" rules derived from -->
    <!-- the source, so they ride along in every content file's head -->
    <xsl:if test="$b-needs-custom-marker-css">
        <style>
            <xsl:text>&#xa;</xsl:text>
            <xsl:apply-templates select="exsl:node-set($ol-markers)//ol-marker" mode="ol-marker-style"/>
        </style>
    </xsl:if>
</xsl:template>

<!-- ############# -->
<!-- Content files -->
<!-- ############# -->

<!-- The cover page and table of contents files are listed in the   -->
<!-- manifest and spine of every EPUB, and "package-manifest" reads -->
<!-- the table of contents file once written.  So create both       -->
<!-- unconditionally: their content comes from the document root,   -->
<!-- not the optional "frontmatter".                                -->

<!-- "coverpage.html" comes in two flavors:                            -->
<!--                                                                   -->
<!-- 1.  An author provides a cover image via the publication file and -->
<!--     then this page has no need of any CSS and the body has a      -->
<!--     very specific (short) form. -->
<!--                                                                   -->
<!-- 2.  No cover image is provided by the author.  The core Python    -->
<!--     routines will try very hard to build a simple generic image,  -->
<!--     very similar (but not identical) to what we create here.  But -->
<!--     that process can fail, and when it does, various packaging    -->
<!--     here is backed out.  More immediately, we build a simple page -->
<!--     (with CSS) having title, subtitle, and authors.               -->

<xsl:template name="cover-page-file">
    <exsl:document href="{$content-dir}/{$xhtml-dir}/cover-page.xhtml" method="xml" omit-xml-declaration="yes" encoding="UTF-8" indent="no">
        <html>
            <xsl:call-template name="html-theme-attributes"/>
            <xsl:call-template name="language-attributes"/>
            <!-- head element should not be empty         -->
            <!-- and a "title" in the "head" is text only -->
            <head>
                <meta charset="utf-8"/>
                <title>
                    <xsl:apply-templates select="$document-root" mode="title-plain"/>
                </title>
                <xsl:if test="not($b-authored-cover)">
                    <xsl:call-template name="epub-kindle-css"/>
                </xsl:if>
            </head>
            <body class="ptx-content epub">
                <xsl:choose>
                    <xsl:when test="$b-authored-cover">
                        <section epub:type="cover">
                            <!-- https://ebookflightdeck.com/handbook/coverimage   -->
                            <!-- The alternative text is the title the cover shows -->
                            <img src="{$epub-cover-dest}" role="doc-cover">
                                <xsl:attribute name="alt">
                                    <xsl:apply-templates select="$document-root" mode="title-plain"/>
                                    <xsl:if test="$document-root/subtitle">
                                        <xsl:text>: </xsl:text>
                                        <xsl:apply-templates select="$document-root" mode="subtitle-plain"/>
                                    </xsl:if>
                                </xsl:attribute>
                            </img>
                        </section>
                    </xsl:when>
                    <xsl:otherwise>
                        <section epub:type="cover" class="frontmatter">
                            <h1 class="heading">
                                <span class="title">
                                    <xsl:apply-templates select="$document-root" mode="title-full" />
                                    <xsl:if test="$document-root/subtitle">
                                        <xsl:text>:</xsl:text>
                                    </xsl:if>
                                </span>
                                <xsl:if test="$document-root/subtitle">
                                    <xsl:text> </xsl:text>
                                    <span class="subtitle">
                                        <xsl:apply-templates select="$document-root" mode="subtitle" />
                                    </span>
                                </xsl:if>
                            </h1>
                            <div class="author">
                                <div class="author-name">
                                    <xsl:apply-templates select="$bibinfo/author" mode="name-list"/>
                                </div>
                            </div>
                        </section>
                    </xsl:otherwise>
                </xsl:choose>
            </body>
        </html>
    </exsl:document>
</xsl:template>

<xsl:template name="table-contents-file">
    <exsl:document href="{$content-dir}/{$xhtml-dir}/table-contents.xhtml" method="xml" omit-xml-declaration="yes" encoding="UTF-8" indent="no">
        <html xmlns:epub="http://www.idpf.org/2007/ops">
            <xsl:call-template name="html-theme-attributes"/>
            <xsl:call-template name="language-attributes"/>
            <head>
                <meta charset="utf-8"/>
                <xsl:call-template name="epub-kindle-css"/>
                <title>
                    <xsl:apply-templates select="$document-root" mode="type-name">
                        <xsl:with-param name="string-id" select="'toc'"/>
                    </xsl:apply-templates>
                </title>
            </head>
            <body class="ptx-content epub" epub:type="frontmatter">
                <nav epub:type="toc" role="doc-toc" id="toc">
                    <h2>
                        <xsl:apply-templates select="$document-root" mode="type-name">
                            <xsl:with-param name="string-id" select="'toc'"/>
                        </xsl:apply-templates>
                    </h2>
                    <ol>
                        <!-- The whole document, so the navigation mirrors the spine:   -->
                        <!-- every file of the reading order earns an entry, nested by  -->
                        <!-- the divisions that contain it.  A reading system offers no -->
                        <!-- other way in, so anything omitted here is unreachable.     -->
                        <xsl:apply-templates select="$document-root" mode="nav-entry"/>
                    </ol>
                </nav>
                <!-- The places a reading system offers as direct jumps.  -->
                <!-- "hidden" keeps the list off the page, since reading  -->
                <!-- systems read it from the markup, not from the screen -->
                <nav epub:type="landmarks" hidden="">
                    <ol>
                        <li>
                            <a epub:type="toc" href="#toc">
                                <xsl:apply-templates select="$document-root" mode="type-name">
                                    <xsl:with-param name="string-id" select="'toc'"/>
                                </xsl:apply-templates>
                            </a>
                        </li>
                        <xsl:call-template name="landmark-entry">
                            <xsl:with-param name="division" select="($document-root/part|$document-root/chapter|$document-root/module|$document-root/section|$document-root[not(part|chapter|module|section)])[1]"/>
                            <xsl:with-param name="type" select="'bodymatter'"/>
                        </xsl:call-template>
                        <xsl:call-template name="landmark-entry">
                            <xsl:with-param name="division" select="$document-root/backmatter/index[1]"/>
                            <xsl:with-param name="type" select="'index'"/>
                        </xsl:call-template>
                    </ol>
                </nav>
            </body>
        </html>
    </exsl:document>
</xsl:template>

<!-- One entry of the landmarks, for a division that is present; -->
<!-- the start of the main matter, or the index                  -->
<xsl:template name="landmark-entry">
    <xsl:param name="division"/>
    <xsl:param name="type"/>

    <xsl:if test="$division">
        <li>
            <a epub:type="{$type}">
                <xsl:attribute name="href">
                    <xsl:apply-templates select="$division" mode="containing-filename"/>
                </xsl:attribute>
                <xsl:apply-templates select="$division" mode="title-simple"/>
            </a>
        </li>
    </xsl:if>
</xsl:template>

<!-- One "li" of the navigation document per file of the spine. -->
<!-- The test is "is-epub-page", the very template the manifest -->
<!-- and the spine consult, so the four cannot disagree.  A     -->
<!-- division that is not a file of its own ("book" and         -->
<!-- "backmatter") contributes no entry, and its children rise  -->
<!-- to take its place rather than becoming unreachable.        -->
<xsl:template match="&STRUCTURAL;" mode="nav-entry">
    <xsl:variable name="is-page">
        <xsl:apply-templates select="." mode="is-epub-page"/>
    </xsl:variable>
    <xsl:choose>
        <xsl:when test="$is-page = 'true'">
            <li>
                <xsl:element name="a">
                    <xsl:attribute name="href">
                        <xsl:apply-templates select="." mode="containing-filename"/>
                    </xsl:attribute>
                    <xsl:apply-templates select="." mode="title-simple"/>
                </xsl:element>
                <xsl:call-template name="nav-subentries"/>
            </li>
        </xsl:when>
        <xsl:otherwise>
            <xsl:apply-templates select="*" mode="nav-entry"/>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- A division companion is a file exactly when it is a chunk, -->
<!-- the same test the manifest makes.  It has no children that -->
<!-- could ever be files, so there is no recursion.             -->
<xsl:template match="&DIVISION-COMPANION;" mode="nav-entry">
    <xsl:variable name="chunk">
        <xsl:apply-templates select="." mode="is-chunk"/>
    </xsl:variable>
    <xsl:if test="$chunk = 'true'">
        <li class="no-marker">
            <xsl:element name="a">
                <xsl:attribute name="href">
                    <xsl:apply-templates select="." mode="containing-filename"/>
                </xsl:attribute>
                <xsl:apply-templates select="." mode="division-companion-text"/>
            </xsl:element>
        </li>
    </xsl:if>
</xsl:template>

<!-- Everything else is not a division, so it is not a file, so -->
<!-- it earns no entry.  Without this the default template rule -->
<!-- would spill the text of paragraphs into the navigation.    -->
<xsl:template match="*" mode="nav-entry"/>

<!-- The nested list of a division's own entries, built first so -->
<!-- that a division whose children are all inlined contributes  -->
<!-- no empty "ol", which is invalid in a navigation document.   -->
<xsl:template name="nav-subentries">
    <xsl:variable name="subentries">
        <xsl:apply-templates select="*" mode="nav-entry"/>
    </xsl:variable>
    <xsl:if test="exsl:node-set($subentries)/*">
        <ol>
            <xsl:copy-of select="$subentries"/>
        </ol>
    </xsl:if>
</xsl:template>

<!-- An abstract named template accepts input text and   -->
<!-- output text, then wraps it for the Sage Cell Server -->
<xsl:template match="sage" mode="sage-active-markup">
    <xsl:param name="in" />
    <xsl:param name="out" />
    <xsl:if test="$in!=''">
        <pre class="code input">
            <xsl:value-of select="$in" />
        </pre>
    </xsl:if>
    <xsl:if test="$out!=''">
        <pre class="code output">
            <xsl:value-of select="$out" />
        </pre>
    </xsl:if>
</xsl:template>

<!-- An abstract named template accepts input text   -->
<!-- and provides the display class, so untouchable  -->
<xsl:template name="sage-display-markup">
    <xsl:param name="in" />
    <xsl:if test="$in!=''">
        <pre>
            <xsl:value-of select="$in" />
        </pre>
    </xsl:if>
</xsl:template>

<!-- A block that scrolls sideways must be reachable by keyboard,  -->
<!-- so that a reader without a pointer can scroll it: WCAG 2.2    -->
<!-- Success Criterion 2.1.1, checked by the rule named            -->
<!-- "scrollable-region-focusable" of axe-core 4.11, which Ace by  -->
<!-- DAISY 1.4.6 runs.  Reading systems differ on whether such a   -->
<!-- block takes the focus by itself, so @tabindex asks for it.    -->
<!-- The block becomes a "group" named by its type, which a screen -->
<!-- reader announces when the focus arrives.                      -->
<xsl:template match="program|console|pre|cd|tabular" mode="scrolling-block-attributes">
    <xsl:attribute name="tabindex">
        <xsl:text>0</xsl:text>
    </xsl:attribute>
    <xsl:attribute name="role">
        <xsl:text>group</xsl:text>
    </xsl:attribute>
    <xsl:attribute name="aria-label">
        <xsl:apply-templates select="." mode="scrolling-block-name"/>
    </xsl:attribute>
</xsl:template>

<!-- A "console" or a "cd" displays as a code block, and a "tabular" is a table -->
<xsl:template match="program|pre" mode="scrolling-block-name">
    <xsl:apply-templates select="." mode="type-name"/>
</xsl:template>

<xsl:template match="console|cd" mode="scrolling-block-name">
    <xsl:apply-templates select="." mode="type-name">
        <xsl:with-param name="string-id" select="'pre'"/>
    </xsl:apply-templates>
</xsl:template>

<xsl:template match="tabular" mode="scrolling-block-name">
    <xsl:apply-templates select="." mode="type-name">
        <xsl:with-param name="string-id" select="'table'"/>
    </xsl:apply-templates>
</xsl:template>

<!-- ###### -->
<!-- Images -->
<!-- ###### -->

<!-- We assume each image is a raster image or an SVG -->
<!-- Raster:      @source has an extension (eg PNG)   -->
<!-- Vector/SVG:  @source, no extension               -->
<!-- Code:        eg image/asymptote                  -->
<!-- Need to add to manifest accurately,              -->
<!-- and also include into source                     -->

<!-- Base filename for an image,  -->
<!-- mostly handling the @source case -->

<!-- Parametrized by "read": -->
<!-- 'read' produces path to source file in input folder tree -->
<!-- 'write' produces path to file in output folder tree      -->
<xsl:template match="image" mode="epub-base-filename">
    <xsl:param name="purpose"/>

    <xsl:choose>
        <xsl:when test="@source">
            <xsl:variable name="extension">
                <xsl:call-template name="file-extension">
                    <xsl:with-param name="filename" select="@source" />
                </xsl:call-template>
            </xsl:variable>
            <!-- PDF LaTeX, SVG HTML, PNG Kindle if not indicated -->
            <xsl:choose>
                <xsl:when test="$purpose = 'read'">
                    <xsl:value-of select="$external-directory-source"/>
                </xsl:when>
                <xsl:when test="$purpose = 'write'">
                    <xsl:value-of select="$external-directory"/>
                </xsl:when>
            </xsl:choose>
            <xsl:apply-templates select="@source" />
            <xsl:if test="$extension=''">
                <xsl:call-template name="best-file-extension"/>
            </xsl:if>
        </xsl:when>
        <!-- Various interactive bits get static images as replacements for    -->
        <!-- interactivity and become images with filenames relative to the    -->
        <!-- *generated* directories, and hence are of predictable image types -->
        <!--                                                                   -->
        <!-- Audio, Video, Interactive: automatic screenshot preview, PNG      -->
        <!-- Audio, Video, Interactive: QR code, PNG                           -->
        <!-- Video Play Button (FigLeaf):  PNG stock image                     -->
        <!-- YouTube: provided video preview, JPG                              -->
        <!--                                                                   -->
        <!-- Author-supplied images to be used as previews for audio, video,   -->
        <!-- and interactive become  image/@source  and so are handled above   -->
        <!-- and are "external", not "generated"                               -->
        <xsl:when test="@pi:generated">
            <xsl:variable name="extension">
                <xsl:call-template name="file-extension">
                    <xsl:with-param name="filename" select="@pi:generated" />
                </xsl:call-template>
            </xsl:variable>
            <xsl:choose>
                <xsl:when test="$purpose = 'read'">
                    <xsl:value-of select="$generated-directory-source"/>
                </xsl:when>
                <xsl:when test="$purpose = 'write'">
                    <xsl:value-of select="$generated-directory"/>
                </xsl:when>
            </xsl:choose>
            <!-- Maybe with an extension and OK.  If not, -->
            <!-- we provide a good extension right now.   -->
            <xsl:value-of select="@pi:generated"/>
            <!-- MOM generated files come extensionless since   -->
            <!-- we/MOM can make them in all desirable formats, -->
            <!-- so we switch on Kindle or not.                 -->
            <xsl:if test="$extension = ''">
                <xsl:call-template name="best-file-extension"/>
            </xsl:if>
        </xsl:when>
        <xsl:when test="latex-image|sageplot|asymptote|mermaid|pf:prefigure">
            <xsl:choose>
                <xsl:when test="$purpose = 'read'">
                    <xsl:value-of select="$generated-directory-source"/>
                </xsl:when>
                <xsl:when test="$purpose = 'write'">
                    <xsl:value-of select="$generated-directory"/>
                </xsl:when>
            </xsl:choose>
            <!-- All of the following "source language" images should     -->
            <!-- be available as vector graphics, and thus in SVG format, -->
            <!-- or convertible to SVG format.  We prefer SVG format.     -->
            <!-- However, Kindle is hostile to SVG, so we need to also    -->
            <!-- have PNG versions.                                       -->
            <xsl:choose>
                <xsl:when test="latex-image">
                    <xsl:text>latex-image/</xsl:text>
                    <xsl:apply-templates select="latex-image" mode="image-source-basename"/>
                    <xsl:call-template name="best-file-extension"/>
                </xsl:when>
                <!-- A 2D "sageplot" is just like any other image built from source -->
                <xsl:when test="sageplot[not(@variant) or (@variant = '2d')]">
                    <xsl:text>sageplot/</xsl:text>
                    <xsl:apply-templates select="sageplot" mode="image-source-basename"/>
                    <xsl:call-template name="best-file-extension"/>
                </xsl:when>
                <!-- NB: a 3D "sageplot" only comes in PNG and HTML variants, -->
                <!-- so we cannot manufacture the preferable SVG version,     -->
                <!-- and the PNG is just fine for a Kindle build, so we do    -->
                <!-- not have to condition on a Kindle build.                 -->
                <xsl:when test="sageplot[@variant = '3d']">
                    <xsl:text>sageplot/</xsl:text>
                    <xsl:apply-templates select="sageplot" mode="image-source-basename"/>
                    <xsl:text>.png</xsl:text>
                </xsl:when>
                <xsl:when test="asymptote">
                    <xsl:text>asymptote/</xsl:text>
                    <xsl:apply-templates select="asymptote" mode="image-source-basename"/>
                    <xsl:call-template name="best-file-extension"/>
                </xsl:when>
                <xsl:when test="mermaid">
                    <xsl:text>mermaid/</xsl:text>
                    <xsl:apply-templates select="mermaid" mode="image-source-basename"/>
                    <xsl:call-template name="best-file-extension"/>
                </xsl:when>
                <xsl:when test="pf:prefigure">
                    <xsl:text>prefigure/</xsl:text>
                    <xsl:apply-templates select="pf:prefigure" mode="image-source-basename"/>
                    <xsl:call-template name="best-file-extension"/>
                </xsl:when>
            </xsl:choose>
        </xsl:when>
        <xsl:otherwise>
            <xsl:message>PTX:BUG:     image filename not determined in EPUB conversion</xsl:message>
            <xsl:apply-templates select="." mode="location-report" />
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- Manifest entry with image file information -->
<!-- For each "image" we record basic information in the form the  -->
<!-- manifest expects (an "item").  Later, duplicate files will be -->
<!-- scrubbed from this list based on the @href value, so that a   -->
<!-- given file is not referenced more than once in the manifest.  -->
<xsl:template match="image" mode="manifest">
    <xsl:variable name="extension">
        <xsl:call-template name="file-extension">
            <!-- at most one of these two attributes shold be present -->
            <xsl:with-param name="filename" select="@source|@pi:generated" />
        </xsl:call-template>
    </xsl:variable>
    <xsl:variable name="image-filename">
        <xsl:apply-templates select="." mode="epub-base-filename">
            <xsl:with-param name="purpose" select="'write'"/>
        </xsl:apply-templates>
    </xsl:variable>
    <!-- a PDF-only image is never displayed, never packaged: -->
    <!-- a placeholder appears in its place (see below)       -->
    <xsl:if test="not(substring($image-filename, string-length($image-filename) - 3) = '.pdf')">
    <!-- item  element for manifest -->
    <xsl:element name="item" namespace="http://www.idpf.org/2007/opf">
        <!-- internal id of the image -->
        <xsl:apply-templates select="." mode="html-id-attribute"/>
        <!-- filename relative to EPUB directory -->
        <xsl:attribute name="href">
            <xsl:value-of select="$xhtml-dir" />
            <xsl:text>/</xsl:text>
            <xsl:value-of select="$image-filename"/>
        </xsl:attribute>
        <!-- media attribute -->
        <xsl:attribute name="media-type">
            <xsl:choose>
                <xsl:when test="@source and $extension='png'">
                    <xsl:text>image/png</xsl:text>
                </xsl:when>
                <xsl:when test="@source and ($extension='jpeg' or $extension='jpg')">
                    <xsl:text>image/jpeg</xsl:text>
                </xsl:when>
                <xsl:when test="@source and ($extension = 'svg')">
                    <xsl:text>image/svg+xml</xsl:text>
                </xsl:when>
                <xsl:when test="@source and ($extension = '')">
                    <xsl:call-template name="best-media-type"/>
                </xsl:when>
                <!-- MOM generated images are extensionless -->
                <xsl:when test="@pi:generated and ($extension = '')">
                    <xsl:call-template name="best-media-type"/>
                </xsl:when>
                <!-- QR code, automatic preview, YouuTube fig leaf -->
                <xsl:when test="@pi:generated and ($extension = 'png')">
                    <xsl:text>image/png</xsl:text>
                </xsl:when>
                <!-- YouTube-provided previews (always just *.jpg) -->
                <xsl:when test="@pi:generated and ($extension = 'jpg')">
                    <xsl:text>image/jpeg</xsl:text>
                </xsl:when>
                <!-- these images switch to PNG for a Kindle build (see    -->
                <!-- "best-file-extension") so the media type must express -->
                <!-- the same choice, else a reading system (or validator) -->
                <!-- tries to parse PNG bytes as XML                       -->
                <xsl:when test="latex-image|asymptote|mermaid|pf:prefigure">
                    <xsl:call-template name="best-media-type"/>
                </xsl:when>
                <!-- A 2D "sageplot" is just like any other image built from source -->
                <xsl:when test="sageplot[not(@variant) or (@variant = '2d')]">
                    <xsl:call-template name="best-media-type"/>
                </xsl:when>
                <!-- NB: a 3D "sageplot" only comes in PNG and HTML variants, -->
                <!-- so we cannot manufacture the preferable SVG version,     -->
                <!-- and the PNG is just fine for a Kindle build, so we do    -->
                <!-- not have to condition on a Kindle build.                 -->
                <xsl:when test="sageplot[@variant = '3d']">
                    <xsl:text>image/png</xsl:text>
                </xsl:when>
                <xsl:otherwise>
                    <xsl:message>PTX:BUG:     EPUB image media-type not determined</xsl:message>
                    <xsl:apply-templates select="." mode="location-report" />
                    <!-- an empty media-type is invalid; this is the -->
                    <!-- honest generic type while the bug survives  -->
                    <xsl:text>application/octet-stream</xsl:text>
                </xsl:otherwise>
            </xsl:choose>
        </xsl:attribute>
    </xsl:element>
    </xsl:if>
    <!-- likely a dead-end here, but we examine children anyway -->
    <xsl:apply-templates select="*" mode="manifest" />
</xsl:template>

<!-- Kindle has an upper limit of 25 or so SVG images.  Not sure the       -->
<!-- rationale.  Anyway, we prefer (our) SVG images which are generally    -->
<!-- very tight and compact and scale nicely.  When we know that an image  -->
<!-- (source, or generated) does not have an extension, then we are free   -->
<!-- to choose, on the assumption that such files have actually been       -->
<!-- generated.  These utility templates *only* depend on a Kindle switch. -->

<xsl:template name="best-file-extension">
    <xsl:choose>
        <xsl:when test="$b-kindle">
            <xsl:text>.png</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>.svg</xsl:text>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<xsl:template name="best-media-type">
    <xsl:choose>
        <xsl:when test="$b-kindle">
            <xsl:text>image/png</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>image/svg+xml</xsl:text>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- Now the actual image inclusion where born -->
<!-- EPUB reading systems display no PDF, so an image available     -->
<!-- only in that format (STACK exercises supply these) becomes a   -->
<!-- placeholder, with a warning at build time.  The manifest       -->
<!-- template asks the identical question, so the unusable file is  -->
<!-- not packaged either.                                           -->
<xsl:template match="image">
    <xsl:variable name="filename">
        <xsl:apply-templates select="." mode="epub-base-filename">
            <xsl:with-param name="purpose" select="'write'"/>
        </xsl:apply-templates>
    </xsl:variable>
    <xsl:choose>
        <xsl:when test="substring($filename, string-length($filename) - 3) = '.pdf'">
            <xsl:message>PTX:ERROR:   an image is available only as a PDF, which an EPUB reading system will not display; a placeholder appears in its place</xsl:message>
            <xsl:apply-templates select="." mode="location-report"/>
            <p class="image-placeholder">[An image belongs here, but it is available only in PDF form, which EPUB does not display.]</p>
        </xsl:when>
        <xsl:otherwise>
            <xsl:element name="img">
                <xsl:attribute name="src">
                    <xsl:value-of select="$filename"/>
                </xsl:attribute>
                <xsl:apply-templates select="." mode="alternative-text"/>
                <xsl:if test="@width">
                    <xsl:attribute name="style">
                        <xsl:text>width: </xsl:text>
                        <xsl:value-of select="@width" />
                        <xsl:text>; margin: 0 auto;</xsl:text>
                    </xsl:attribute>
                </xsl:if>
            </xsl:element>
            <xsl:if test="description">
                <details class="image-description">
                    <!-- A word, not an icon: an EPUB carries no icon font, -->
                    <!-- and the word names the control for a screen reader -->
                    <summary>
                        <xsl:apply-templates select="." mode="type-name">
                            <xsl:with-param name="string-id" select="'description'"/>
                        </xsl:apply-templates>
                    </summary>
                    <div>
                        <!-- the target of the image's "aria-describedby" -->
                        <xsl:attribute name="id">
                            <xsl:apply-templates select="." mode="describedby-id"/>
                        </xsl:attribute>
                        <!-- 80% of the available width, however narrow    -->
                        <!-- the image; in a "sidebyside" panel, the panel -->
                        <xsl:if test="not(&SBS-LAYOUT-FILTER;)">
                            <xsl:attribute name="style">
                                <xsl:text>width: 80%; margin-left: 10%;</xsl:text>
                            </xsl:attribute>
                        </xsl:if>
                        <xsl:apply-templates select="description"/>
                    </div>
                </details>
            </xsl:if>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- ######### -->
<!-- OverRides -->
<!-- ######### -->

<!-- Knowls -->
<!-- Nothing should be knowled, since we do not have Javascript for it -->
<!-- We kill both cross-reference and born-hidden knowls by overriding -->
<!-- templates designed partially for this purpose                     -->
<xsl:template match="*" mode="xref-as-knowl">
    <xsl:value-of select="false()" />
</xsl:template>

<!-- Everything configurable by author, 2020-01-02         -->
<!-- Roughly in the order of old  html.knowl.*  switches   -->
<!-- Similar HTML templates return string for boolean test -->
<xsl:template match="&THEOREM-LIKE;|&PROOF-LIKE;|&DEFINITION-LIKE;|&EXAMPLE-LIKE;|&PROJECT-LIKE;|task|&FIGURE-LIKE;|&REMARK-LIKE;|&GOAL-LIKE;|exercise" mode="is-hidden">
    <xsl:text>false</xsl:text>
</xsl:template>


<!-- ######## -->
<!-- Endnotes -->
<!-- ######## -->

<!-- Use "EPUB 3 Structural Semantics Vocabulary" -->
<!-- to get desired behavior from e-reader system -->
<!-- https://help.apple.com/itc/booksassetguide/en.lproj/itccf8ecf5c8.html -->

<!-- Note: Kindle wants "bidirectional" links, so you can "go back" -->
<!-- from the content to the source location.  These HTML ids are   -->
<!-- recognizable by their "-kindle-return" suffix.  See 10.3.12:   -->
<!-- https://kindlegen.s3.amazonaws.com/AmazonKindlePublishingGuidelines.pdf -->

<!-- Asides -->
<!-- EPUB has a semi-natural mechanism for this, though -->
<!-- the text we drop could use some work. The marker,  -->
<!-- a simple title/paragraph, tostyle minimally        -->
<xsl:template match="&ASIDE-LIKE;">
    <xsl:variable name="hid">
        <xsl:apply-templates select="." mode="html-id" />
    </xsl:variable>
    <xsl:element name="div">
        <xsl:attribute name="class">
            <xsl:text>para</xsl:text>
        </xsl:attribute>
        <xsl:attribute name="id">
            <xsl:value-of select="$hid"/>
        </xsl:attribute>
        <a class="url" epub:type="noteref" role="doc-noteref">
            <xsl:attribute name="href">
                <xsl:value-of select="$endnote-file"/>
                <xsl:text>#</xsl:text>
                <xsl:apply-templates select="." mode="endnote-id"/>
            </xsl:attribute>
            <!-- Older Kindles don't always support pop-ups, so -->
            <!-- create infrastructure for endnotes to jump back-->
            <xsl:if test="$b-kindle">
                <xsl:attribute name="id">
                    <xsl:value-of select="$hid"/>
                    <xsl:text>-kindle-return</xsl:text>
                </xsl:attribute>
            </xsl:if>
            <xsl:apply-templates select="." mode="heading-simple" />
        </a>
    </xsl:element>
</xsl:template>

<!-- The content, unwrapped from HTML infrastructure -->
<xsl:template match="&ASIDE-LIKE;" mode="endnote-content">
    <xsl:variable name="hid">
        <xsl:apply-templates select="." mode="html-id" />
    </xsl:variable>
    <!-- Older Kindles don't always support pop-ups, so -->
    <!-- create infrastructure for endnotes to jump back-->
    <xsl:if test="$b-kindle">
        <a epub:type="backlink" role="doc-backlink">
            <xsl:attribute name="href">
                <xsl:apply-templates select="." mode="containing-filename"/>
                <xsl:text>#</xsl:text>
                <xsl:value-of select="$hid"/>
                <xsl:text>-kindle-return</xsl:text>
            </xsl:attribute>
            <xsl:apply-templates select="." mode="heading-full"/>
        </a>
    </xsl:if>
    <aside epub:type="footnote" role="doc-footnote">
        <xsl:attribute name="id">
            <xsl:apply-templates select="." mode="endnote-id"/>
        </xsl:attribute>
        <!-- mode="body" gets too much CSS -->
        <xsl:apply-templates select="." mode="wrapped-content"/>
    </aside>
</xsl:template>

<!-- Footnotes -->
<!-- Drop a marker as a superscript.  Here, and for the notes   -->
<!-- themselves, each "epub:type" has beside it the "role" from -->
<!-- Digital Publishing ARIA, which is what a screen reader     -->
<!-- understands.                                               -->
<xsl:template match="fn">
    <xsl:variable name="hid">
        <xsl:apply-templates select="." mode="html-id" />
    </xsl:variable>
    <!-- drop cross-reference, super-scripted, spaced -->
    <xsl:element name="sup">
        <xsl:attribute name="id">
            <xsl:apply-templates select="." mode="html-id" />
        </xsl:attribute>
        <a epub:type="noteref" role="doc-noteref">
            <xsl:attribute name="href">
                <xsl:value-of select="$endnote-file"/>
                <xsl:text>#</xsl:text>
                <xsl:apply-templates select="." mode="endnote-id"/>
            </xsl:attribute>
            <xsl:if test="$b-kindle">
                <xsl:attribute name="id">
                    <xsl:value-of select="$hid"/>
                    <xsl:text>-kindle-return</xsl:text>
                </xsl:attribute>
            </xsl:if>
            <xsl:apply-templates select="." mode="serial-number" />
        </a>
    </xsl:element>
</xsl:template>

<!-- The content. -->
<xsl:template match="fn" mode="endnote-content">
    <xsl:variable name="hid">
        <xsl:apply-templates select="." mode="html-id" />
    </xsl:variable>
    <aside epub:type="footnote" role="doc-footnote">
        <xsl:attribute name="id">
            <xsl:apply-templates select="." mode="endnote-id"/>
        </xsl:attribute>
        <xsl:choose>
            <xsl:when test="$b-kindle">
                <a epub:type="backlink" role="doc-backlink">
                    <xsl:attribute name="href">
                        <!-- the marker of a footnote inside an aside -->
                        <!-- is in the aside's endnote, in this file  -->
                        <xsl:choose>
                            <xsl:when test="ancestor::*[&ASIDE-FILTER;]">
                                <xsl:value-of select="$endnote-file"/>
                            </xsl:when>
                            <xsl:otherwise>
                                <xsl:apply-templates select="." mode="containing-filename"/>
                            </xsl:otherwise>
                        </xsl:choose>
                        <xsl:text>#</xsl:text>
                        <xsl:value-of select="$hid"/>
                        <xsl:text>-kindle-return</xsl:text>
                    </xsl:attribute>
                    <xsl:apply-templates select="." mode="serial-number"/>
                </a>
            </xsl:when>
            <xsl:otherwise>
                <xsl:apply-templates select="." mode="serial-number"/>
            </xsl:otherwise>
        </xsl:choose>
        <xsl:text>. </xsl:text>
        <!-- process as mixed-content, don't yet allow paragraphs -->
        <xsl:apply-templates select="node()" />
    </aside>
</xsl:template>

<!-- The id of a note in the endnotes file.  The note's marker  -->
<!-- has the plain id, and a marker can land in the endnotes    -->
<!-- file too: a footnote inside an aside has its marker in the -->
<!-- aside's own endnote.  So the note's id differs.            -->
<xsl:template match="fn|&ASIDE-LIKE;" mode="endnote-id">
    <xsl:apply-templates select="." mode="html-id"/>
    <xsl:text>-endnote</xsl:text>
</xsl:template>

<!-- BackMatter Endnotes page -->
<xsl:template name="endnotes">
    <!-- No footnotes or asides, don't bother -->
    <xsl:if test="$b-has-endnotes">
        <!-- cribbed from "file-wrap" elsewhere -->
        <exsl:document href="{$content-dir}/{$xhtml-dir}/{$endnote-file}" method="xml" omit-xml-declaration="yes" encoding="UTF-8" indent="no">
            <html>
                <xsl:call-template name="html-theme-attributes"/>
                <xsl:call-template name="language-attributes"/>
                <head>
                    <xsl:text>&#xa;</xsl:text> <!-- a little formatting help -->
                    <xsl:call-template name="converter-blurb-html" />
                    <xsl:call-template name="epub-kindle-css"/>
                    <title>
                        <xsl:apply-templates select="$document-root" mode="type-name">
                            <xsl:with-param name="string-id" select="'endnotes'"/>
                        </xsl:apply-templates>
                    </title>
                </head>
                <!-- use class to repurpose HTML CSS work -->
                <body class="ptx-content epub">
                    <h2>
                        <xsl:apply-templates select="$document-root" mode="type-name">
                            <xsl:with-param name="string-id" select="'endnotes'"/>
                        </xsl:apply-templates>
                    </h2>
                    <!-- structure according to footnote level -->
                    <xsl:apply-templates select="$document-root//fn|$document-root//aside|$document-root//biographical|$document-root//historical" mode="endnote-content"/>
                </body>
            </html>
        </exsl:document>
    </xsl:if>
</xsl:template>


<!-- ################ -->
<!-- Subsidiary Items -->
<!-- ################ -->

<!-- These tend to "hang" off other structures and/or are routinely -->
<!-- rendered as knowls.  So we turn off automatic knowlization     -->
<xsl:template match="&SOLUTION-LIKE;" mode="is-hidden">
    <xsl:text>false</xsl:text>
</xsl:template>

<!-- ##### -->
<!-- Icons -->
<!-- ##### -->

<!-- Unicode characters will relieve necessity of        -->
<!-- Font Awesome CSS loading, $icon-table is in -common -->
<xsl:template match="icon">
    <!-- the name attribute of the "icon" in text as a string -->
    <xsl:variable name="icon-name">
        <xsl:value-of select="@name"/>
    </xsl:variable>

    <!-- for-each is just one node, but sets context for key() -->
    <xsl:for-each select="$icon-table">
        <xsl:value-of select="key('icon-key', $icon-name)/@unicode" />
    </xsl:for-each>
</xsl:template>

<!-- A hyperlink relative to the document (no scheme in the       -->
<!-- address) points *into* the reading system's container, at a  -->
<!-- file that is not packaged; the visible text appears, with no -->
<!-- dead hyperlink                                                -->
<xsl:template match="url[@href and not(contains(@href, ':'))]">
    <xsl:choose>
        <xsl:when test="node()">
            <xsl:apply-templates/>
        </xsl:when>
        <xsl:otherwise>
            <xsl:value-of select="@visual"/>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- A MyOpenMath problem may arrive with a link whose address    -->
<!-- *is* an entire data file (a "data:" address), defused with a -->
<!-- "denied:" prefix during harvesting.  No reading system can   -->
<!-- use it, so a placeholder states what is missing, naming the  -->
<!-- type of the file, and the link's visible text as an          -->
<!-- identifier, when there is one                                -->
<xsl:template match="url[starts-with(@href, 'denied:')]">
    <xsl:variable name="mime-type" select="substring-before(substring-after(@href, 'denied:data:'), ';')"/>
    <xsl:text>[</xsl:text>
    <xsl:choose>
        <xsl:when test="not($mime-type = '')">
            <xsl:value-of select="translate(substring-after($mime-type, '/'), 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')"/>
            <xsl:text> data file not included here</xsl:text>
        </xsl:when>
        <xsl:otherwise>
            <xsl:text>Data file not included here</xsl:text>
        </xsl:otherwise>
    </xsl:choose>
    <xsl:if test="normalize-space(.) != ''">
        <xsl:text>: "</xsl:text>
        <xsl:value-of select="normalize-space(.)"/>
        <xsl:text>"</xsl:text>
    </xsl:if>
    <xsl:text>]</xsl:text>
</xsl:template>

<!-- A data file packaged into a document is intended for reader  -->
<!-- download, which no reading system offers; the reference      -->
<!-- renders as its visible text, with no dead hyperlink          -->
<xsl:template match="dataurl[@source and not(@href)]">
    <xsl:choose>
        <xsl:when test="node()">
            <xsl:apply-templates/>
        </xsl:when>
        <xsl:otherwise>
            <xsl:value-of select="@visual"/>
        </xsl:otherwise>
    </xsl:choose>
</xsl:template>

<!-- #### -->
<!-- Math -->
<!-- #### -->

<!-- Pluck SVGs from the file full of them, with matching IDs.  -->
<!-- Music notation ("n", "scaledeg", "timesignature", "chord") -->
<!-- is set as inline math, so it has a representation as well. -->
<xsl:template match="m|md[mrow]|n|scaledeg|timesignature|chord">
    <!-- NB: math-representation file writes with "unique-id" -->
    <xsl:variable name="id">
        <xsl:apply-templates select="." mode="unique-id"/>
    </xsl:variable>
    <xsl:variable name="math" select="$math-repr/pi:math[@id = $id]"/>
    <xsl:variable name="speech" select="$speech-repr/pi:math[@id = $id]"/>
    <!-- <xsl:message>C:<xsl:value-of select="$math/@context"/>:C</xsl:message> -->
    <!-- <xsl:copy-of select="$math-repr[../@id = $id]"/> -->
    <!-- Wrap with a CSS class for MathJax to see before/during processing -->
    <!-- as to whether or not the math is inline or display.               -->
    <span>
        <xsl:attribute name="class">
            <xsl:choose>
                <xsl:when test="$math/@context = 'inline'">
                    <xsl:text>mjpage</xsl:text>
                </xsl:when>
                <xsl:when test="$math/@context = 'displaymath'">
                    <xsl:text>mjpage mjpage__block</xsl:text>
                </xsl:when>
            </xsl:choose>
        </xsl:attribute>
        <!-- Cannot "xref" to inline math, so we only put HTML id attributes   -->
        <!-- onto display math.  This is overkill, we do not examine what is,  -->
        <!-- or is not numbered, to make a finer distinction.  An "xref" to a  -->
        <!-- target without a number is likely to fail in other ways.  An      -->
        <!--"xref" will not be a knowl, but a URL with fragment being this id. -->
        <xsl:if test="$math/@context = 'displaymath'">
            <xsl:apply-templates select="." mode="html-id-attribute"/>
        </xsl:if>
        <!-- Finally, drop a "svg" element, "math" element, or ASCII speech -->
        <xsl:choose>
            <xsl:when test="$math.format = 'svg'">
                <xsl:apply-templates select="$math/div[@class = 'svg']/svg:svg" mode="svg-edit">
                    <xsl:with-param name="speech" select="$speech"/>
                    <xsl:with-param name="base-id" select="$id"/>
                </xsl:apply-templates>
            </xsl:when>
            <xsl:when test="$math.format = 'mml'">
                <xsl:apply-templates select="$math/div[@class = 'mathml']/math:math" mode="mml-edit"/>
            </xsl:when>
            <!-- Kindle does best with MathML format -->
            <xsl:when test="$b-kindle">
                <xsl:apply-templates select="$math/div[@class = 'mathml']/math:math" mode="mml-edit"/>
            </xsl:when>
            <!-- 2020-07-17: reprs needed a new "span.speech" wrapper -->
            <xsl:when test="$math.format = 'speech'">
                <xsl:value-of select="$math/div[@class = 'speech']"/>
            </xsl:when>
        </xsl:choose>
    </span>
</xsl:template>

<!-- Simple text representations of structural elements for -->
<!-- head/title, which is really restrictive.               -->
<xsl:template match="*" mode="type-name-number">
    <xsl:apply-templates select="." mode="type-name" />
    <xsl:text> </xsl:text>
    <xsl:apply-templates select="." mode="number" />
</xsl:template>

<!-- Identity template as a mode coursing through SVGs  -->
<!-- We are stream editing to satisfy the EPUB standard -->
<!-- Mostly killing attrributes                         -->
<!-- MathJax mints an HTML id from an equation's \tag for its own -->
<!-- \eqref linking, which PreTeXt never uses; a tag used twice    -->
<!-- (symbols as tags invite this) would duplicate the id, so     -->
<!-- they are dropped, from SVG and MathML alike                  -->
<xsl:template match="@id[starts-with(., 'mjx-eqn')]" mode="svg-edit"/>

<!-- MathML travels nearly as-is: an identity, less the ids -->
<xsl:template match="@id[starts-with(., 'mjx-eqn')]" mode="mml-edit"/>

<xsl:template match="node()|@*" mode="mml-edit">
    <xsl:copy>
        <xsl:apply-templates select="node()|@*" mode="mml-edit"/>
    </xsl:copy>
</xsl:template>

<xsl:template match="node()|@*" mode="svg-edit">
    <xsl:copy>
        <xsl:apply-templates select="node()|@*" mode="svg-edit"/>
    </xsl:copy>
</xsl:template>

<!-- SVG elements to augment -->
<!-- We enrich the main "svg" element with a speech string.      -->
<!--   1.  Since this is the "entry template" for this mode,     -->
<!--       this is the only place we accept the "speech" param.  -->
<!--   2.  MathJax seems to use SVGs inside of SVGs for placing  -->
<!--       numbers/tags of numbered equations, so we only enrich -->
<!--       "top-level" SVG - that is the point of the filter.    -->
<!--   3.  The id of the math element will be used as the base   -->
<!--       of a (unique) id necessary to point to the speech.    -->
<!--   4.  The speech is the accessible name of the image, the   -->
<!--       text alternative of WCAG 2.2 Success Criterion 1.1.1  -->
<!--       (https://www.w3.org/TR/WCAG22/).                      -->
<!--       A screen reader always speaks a name, but may skip a  -->
<!--       description, so the speech goes in the "title", which -->
<!--       supplies the name (SVG Accessibility API Mappings,    -->
<!--       https://www.w3.org/TR/svg-aam-1.0/, section 7.1);     -->
<!--       @aria-labelledby points to it as well, for reading    -->
<!--       systems that look only for ARIA.                      -->
<!--   5.  An expression with no speech, such as one whose only  -->
<!--       content is an empty "eval", draws nothing and has no  -->
<!--       name, so it is hidden from assistive technology.      -->
<xsl:template match="svg:svg[not(ancestor::svg:svg)]" mode="svg-edit">
    <xsl:param name="speech"/>
    <xsl:param name="base-id"/>

    <!-- manufacture an id value for consistency, uniqueness -->
    <xsl:variable name="title-id">
        <xsl:value-of select="$base-id"/>
        <xsl:text>-title</xsl:text>
    </xsl:variable>

    <xsl:copy>
        <!-- attributes first -->
        <xsl:apply-templates select="@*" mode="svg-edit"/>
        <xsl:choose>
            <xsl:when test="normalize-space($speech) = ''">
                <xsl:attribute name="aria-hidden">
                    <xsl:text>true</xsl:text>
                </xsl:attribute>
            </xsl:when>
            <xsl:otherwise>
                <xsl:attribute name="role">
                    <xsl:text>img</xsl:text>
                </xsl:attribute>
                <xsl:attribute name="aria-labelledby">
                    <xsl:value-of select="$title-id"/>
                </xsl:attribute>
                <!-- now the name, as the first child -->
                <xsl:element name="title" namespace="http://www.w3.org/2000/svg">
                    <xsl:attribute name="id">
                        <xsl:value-of select="$title-id"/>
                    </xsl:attribute>
                    <xsl:value-of select="$speech"/>
                </xsl:element>
            </xsl:otherwise>
        </xsl:choose>
        <!-- and all the rest of the nodes -->
        <xsl:apply-templates select="node()" mode="svg-edit"/>
    </xsl:copy>
</xsl:template>

<!-- SVG attributes to remove -->
<!-- There can be attributes of SVG images produced by MathJax     -->
<!-- which cause validation errors when used within an EPUB.       -->
<!-- 2021-09-02: these seem to have gone away in a transition from -->
<!-- EPUB 3.0.0 to EPUB 3.2, as reported by  epubcheck v4.2.2.  We -->
<!-- will remove @focusable just as an example, in case there are  -->
<!-- future changes.                                               -->
<xsl:template match="svg:svg/@focusable" mode="svg-edit"/>

<!-- MathJax 4.1.3 draws an equation that has a number in an SVG   -->
<!-- of width "100%", and moves the "viewBox" of that SVG into     -->
<!-- "data-mjx-viewBox", for the magnifier of the MathJax explorer -->
<!-- to read.  An EPUB runs no MathJax script.  The name of a      -->
<!-- custom data attribute may not contain a capital letter (HTML  -->
<!-- Living Standard, section 3.2.6.6,                             -->
<!-- https://html.spec.whatwg.org/multipage/dom.html).  A page of  -->
<!-- an EPUB is XML, which keeps the capital, and EPUBCheck 5.3.0  -->
<!-- reports the capital as an error (HTM_061).                    -->
<xsl:template match="svg:svg/@data-mjx-viewBox" mode="svg-edit"/>

<!-- We don't want any permalinks in epub -->
<xsl:template match="*" mode="permalink"/>

</xsl:stylesheet>
