<!--********************************************************************
Copyright (C) 2016-2026  Robert A. Beezer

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

Contributing to PreTeXt
=======================

Thanks for your interest in making [PreTeXt](https://pretextbook.org) better.  Contributions from users are an important part of its development.  The advice here is meant to make a contribution easier for you, and easier for the maintainers.

The PreTeXt Guide says more about much of this:

* [Welcome to the PreTeXt Community](https://pretextbook.org/doc/guide/html/welcome.html) describes where to get help, how to report a problem, and ways to contribute, some of which do not involve any code.
* [Git](https://pretextbook.org/doc/guide/html/git-developer.html) describes how to create a pull request, and how to write good commits.


Begin with a Discussion
-----------------------

New features, bugs, and any change that is not obvious begin with a discussion in the Google Groups.  Once there is consensus about what needs to be done, an issue is created.

* [pretext-dev](https://groups.google.com/g/pretext-dev) is for discussions about development, so is likely the right group for a contribution.  You need to be a member of this group.  When you request a membership, include text that makes it clear what you want to address in PreTeXt.  Vague, generic requests will be ignored.
* [pretext-support](https://groups.google.com/g/pretext-support) is for questions about using PreTeXt.  Please do not use issues for support questions.

A pull request is welcome without a discussion when something is clearly in error and the change is readily apparent, such as the correction of a typo.


Reporting an Error
------------------

If you have output that you think might be incorrect, please follow this procedure.  The Guide has more advice in [Feature Requests and Reporting Problems](https://pretextbook.org/doc/guide/html/github-issues.html).

* Check that your source conforms to the schema, as described in [Validation](https://pretextbook.org/doc/guide/html/schema-validation.html).
* Add a small example of your problem to the minimal example, `examples/minimal/source/main.ptx`, and test there.
* Search [pretext-support](https://groups.google.com/g/pretext-support), [pretext-dev](https://groups.google.com/g/pretext-dev), and the [GitHub issues](https://github.com/PreTeXtBook/pretext/issues) to see if the problem is known.  If so, please add any new information there.
* Post on one of the Google Groups, and include all of the source of your adjusted minimal example, along with a copy of the problematic output.
* If your problem involves HTML output, host a live example and provide a URL in your post.  A live example is much easier for us to understand than a screenshot.
* If you have discovered a new problem, you can help when asked by creating an issue on GitHub.  You may copy from the discussion in the Google Group, and please link to the discussion.


Contributions Made with AI
--------------------------

Contributions made with AI are fine, they just need to be identified.  Any pull request formulated by AI should state clearly, in its description, which model was used.


Pull Requests
-------------

A pull request on GitHub is the easiest way to contribute, and is really the only practical way for us to review, test, and incorporate your work.  The Guide has step-by-step instructions in [Creating Pull Requests](https://pretextbook.org/doc/guide/html/git-create-pr.html), and advice in [Forming Logical Commits](https://pretextbook.org/doc/guide/html/git-formation.html).  If you are new to Git, then [Git for Authors](https://pretextbook.org/gfa/html/) has general principles and techniques that work equally well for software.  Conventions for the code, the examples, and the documentation are in [AGENTS.md](AGENTS.md), for people and AI agents alike.

* **Always** begin a new branch for a contribution, and keep topically distinct contributions on different branches.  Small and compact is better than large and diverse.
* Pull frequently from `master`, the main line of development, and then **rebase** your topic branch onto the tip of `master`.  Here `upstream` is the official repository, while `origin` is your fork.
  ```
  git switch master
  git pull upstream master
  git switch topic
  git rebase master
  ```
* In particular, **do not merge** `master` into your topic branch.  That makes our job harder when we add your work to the official repository.
* Once your branch is in good shape, update `master` one last time and rebase onto the tip of `master`.  Then make a pull request with your topic branch.  It is better to wait until you are completely finished with a task.
* While your work is being reviewed, do not add any new commits to your branch, and do not rebase again, unless you are asked for changes.  If you need to build on your work, then say so in the discussion of the pull request, and we can plan how to accommodate that.
* We may combine your commits, or distribute your changes into more logical commits.  We will edit your commit messages, deleting anything beyond a single line, so do not spend time on more than that.
* We will preserve your authorship, and record the number of the pull request on your commits, or on the merge commit.
* Once your work is part of the official repository, you can pull `master` and delete your topic branch.

Thanks for your help, and for adapting to the idiosyncrasies of our project!
