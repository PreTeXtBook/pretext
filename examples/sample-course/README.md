<!--********************************************************************
Copyright (C) 2026  Robert A. Beezer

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

# Sample Course

A small `course`, the type of document for what an instructor prepares for the students of one course.  It has

- front matter, with a title page;
- a `syllabus`, divided by `section`, with a numbered table;
- a `schedule` of five `meeting`, each saying what to do `before`, `during`, and `after`;
- a `module` divided into a section of notes, a `worksheet`, a `handout`, a `homework`, a `quiz`, and a section holding two versions of an `exam`;
- a `module` that is not divided, ending with reading questions and exercises;
- a `module` of only a `handout` and an `exam`;
- back matter, with an appendix, the hints for one `homework`, and an index.

A `course` is experimental: its elements are in the development schema only, and the conversions to HTML, to EPUB, and to LaTeX are the ones that support it.

## Publication files

An `exercise` of a `homework`, a `quiz`, or an `exam` shows the parts that the publication file allows for an `exercise` of a `worksheet`.

| File | Reader | Parts of each exercise |
| --- | --- | --- |
| `publication.xml` | a student | statement and hints |
| `publication-instructor.xml` | an instructor | statement, hints, answers, and solutions |

## Building

From the root of the repository, for HTML and for LaTeX:

    python3 pretext/pretext -c doc -f html -p examples/sample-course/publication.xml -d /tmp/sample-course-html examples/sample-course/sample-course.xml
    python3 pretext/pretext -c doc -f latex -p examples/sample-course/publication-instructor.xml -d /tmp/sample-course-latex examples/sample-course/sample-course.xml
