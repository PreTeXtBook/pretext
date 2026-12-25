<?xml version='1.0'?>

<!--********************************************************************
Copyright (C) 2014-2026  Robert A. Beezer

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

<!-- This stylesheet locates video/@youtube elements and -->
<!-- prepares a Python dictionary necessary to extract a -->
<!-- thumbnail for each video from the YouTube servers   -->

<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"
    xmlns:xml="http://www.w3.org/XML/1998/namespace"
    xmlns:exsl="http://exslt.org/common"
    xmlns:str="http://exslt.org/strings"
    extension-element-prefixes="exsl"
>

<!-- Get internal ID's for filenames, etc -->
<!-- Standard conversion groundwork       -->
<xsl:import href="./publisher-variables.xsl"/>
<xsl:import href="./pretext-assembly.xsl"/>
<xsl:import href="./pretext-common.xsl"/>
<xsl:import href="./pretext-html.xsl"/>

<!-- Get a "subtree" xml:id value   -->
<!-- Then walk the XML source tree  -->
<!-- applying specializations below -->
<xsl:import href="./extract-identity.xsl" />

<xsl:output method="text" encoding="UTF-8"/>

<!-- Avoid Catch-22: default assembly/pre-processor providews output     -->
<!-- for a conversion to a static format, but that format will *replace* -->
<!-- "video" by a static version (a "sidebyside") and it will not be     -->
<!-- available for extraction.                                           -->
<xsl:variable name="exercise-style" select="'dynamic'"/>

<!-- A second Catch-22, of the same shape.  A publisher may hold GeoGebra   -->
<!-- applets behind a play button, but then this pass would photograph the  -->
<!-- button rather than the applet, and the resulting image is what stands  -->
<!-- in for the applet in static output.  Worse, that image is exactly what -->
<!-- would be wanted to fill the empty preview a play button leaves for an  -->
<!-- applet GeoGebra does not host.  So the election is overridden here.    -->
<xsl:variable name="b-geogebra-play-button" select="false()"/>

<!-- In "normal" circumstances, this variable is   -->
<!-- set to "false()", but when employing this     -->
<!-- specialized stylesheet, we override to "true" -->
<xsl:variable name="b-extracting-interactive" select="true()"/>

<!-- @preview indicates custom image is present    -->
<!-- Stylesheet output is text, with "unique-id"   -->
<!-- of each interactive, one per line, to be      -->
<!-- captured in a text file to guide snapshotting -->
<!-- Make the iframe and standalone page for each  -->
<!-- interactive, these are two of the three steps -->
<!-- in the non-modal template for "interactive"   -->
<!-- in pretext-html.xsl.  Results are HTML files  -->
<!-- (despite this stylesheet having text output). -->
<xsl:template match="interactive[not(@preview)]" mode="extraction">
    <xsl:apply-templates select="." mode="unique-id" />
    <xsl:text>&#xa;</xsl:text>
    <!-- (2) Identical content, but now isolated on a reader-friendly page -->
    <!-- The standalone page has its own masthead h1, so headings inside   -->
    <!-- start fresh at h2.  Mirrors the standalone-page invocation in     -->
    <!-- the "interactive" template of pretext-html.xsl.                   -->
    <xsl:apply-templates select="." mode="standalone-page" >
        <xsl:with-param name="content">
            <xsl:apply-templates select="." mode="interactive-core">
                <xsl:with-param name="is-standalone" select="true()"/>
                <xsl:with-param name="heading-level" select="2"/>
            </xsl:apply-templates>
        </xsl:with-param>
    </xsl:apply-templates>
    <!-- (3) A simple page that can be used in an iframe construction -->
    <xsl:apply-templates select="." mode="create-iframe-page" />
</xsl:template>

</xsl:stylesheet>
