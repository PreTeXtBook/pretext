(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../../js/knowl.js
  var require_knowl = __commonJS({
    "../../js/knowl.js"(exports, module) {
      window.addEventListener("load", (event2) => {
        addKnowls(document);
      });
      function addKnowls(target) {
        const xrefs = target.querySelectorAll("[data-knowl]");
        for (const xref of xrefs) {
          LinkKnowl.initializeXrefKnowl(xref);
        }
        const bornHiddens = target.querySelectorAll(".born-hidden-knowl");
        for (const bhk of bornHiddens) {
          const summary = bhk.querySelector(":scope > summary");
          const contents = bhk.querySelector(":scope > summary + *");
          if (!summary || !contents) {
            continue;
          }
          new SlideRevealer(summary, contents, bhk);
        }
      }
      var SlideRevealer = class _SlideRevealer {
        static STATE = Object.freeze({
          INACTIVE: 0,
          CLOSING: 1,
          EXPANDING: 2
        });
        // triggerElement is the element clicked to open/close
        // contentElement is the element that will hide/reveal
        // animatedElement is the element that will grow/shrink as contentElement is modified
        //    may be the same as contentElement or a parent of it
        constructor(triggerElement, contentElement, animatedElement) {
          this.triggerElement = triggerElement;
          this.contentElement = contentElement;
          this.animatedElement = animatedElement;
          this.animation = null;
          this.animationState = _SlideRevealer.STATE.INACTIVE;
          this.animatedElementInlineStyle = null;
          this.triggerElement.addEventListener("click", (e) => this.onClick(e));
        }
        isBusy() {
          return this.animationState !== _SlideRevealer.STATE.INACTIVE || this.animatedElementInlineStyle !== null;
        }
        storeAnimatedElementInlineStyle() {
          if (this.animatedElementInlineStyle !== null) return;
          this.animatedElementInlineStyle = {
            overflow: this.animatedElement.style.overflow,
            height: this.animatedElement.style.height,
            paddingTop: this.animatedElement.style.paddingTop,
            paddingBottom: this.animatedElement.style.paddingBottom
          };
        }
        restoreAnimatedElementInlineStyle() {
          if (this.animatedElementInlineStyle === null) return;
          this.animatedElement.style.overflow = this.animatedElementInlineStyle.overflow;
          this.animatedElement.style.height = this.animatedElementInlineStyle.height;
          this.animatedElement.style.paddingTop = this.animatedElementInlineStyle.paddingTop;
          this.animatedElement.style.paddingBottom = this.animatedElementInlineStyle.paddingBottom;
          this.animatedElementInlineStyle = null;
        }
        onClick(e) {
          if (e) e.preventDefault();
          if (this.isBusy()) return;
          this.storeAnimatedElementInlineStyle();
          this.animatedElement.style.overflow = "hidden";
          if (this.animationState === _SlideRevealer.STATE.CLOSING || !this.animatedElement.hasAttribute("open")) {
            this.animatedElement.setAttribute("open", "");
            this.triggerElement.setAttribute("open", "");
            this.contentElement.style.display = "";
            this.contentElement.style.visibility = "hidden";
            let closedHeight = 0;
            if (this.animatedElement.contains(this.triggerElement))
              closedHeight = this.triggerElement.offsetHeight;
            const naturalStyle = window.getComputedStyle(this.animatedElement);
            const naturalPaddingTop = naturalStyle.paddingTop;
            const naturalPaddingBottom = naturalStyle.paddingBottom;
            this.animatedElement.style.height = `${closedHeight}px`;
            this.animatedElement.style.paddingTop = "0px";
            this.animatedElement.style.paddingBottom = "0px";
            const expandingMeasurements = {
              fullHeight: this.contentElement === this.animatedElement ? this.contentElement.scrollHeight : closedHeight + this.contentElement.offsetHeight,
              paddingTop: naturalPaddingTop,
              paddingBottom: naturalPaddingBottom
            };
            this.contentElement.style.visibility = "";
            this.toggle(true, expandingMeasurements);
          } else if (this.animationState === _SlideRevealer.STATE.EXPANDING || this.animatedElement.hasAttribute("open")) {
            this.toggle(false);
          }
        }
        toggle(expanding, expandingMeasurements = null) {
          let closedHeight = 0;
          if (this.animatedElement.contains(this.triggerElement))
            closedHeight = this.triggerElement.offsetHeight;
          const computedStyle = window.getComputedStyle(this.animatedElement);
          const fullHeight = expandingMeasurements?.fullHeight ?? closedHeight + this.contentElement.offsetHeight;
          const startHeight = `${expanding ? closedHeight : this.animatedElement.offsetHeight}px`;
          const endHeight = `${expanding ? fullHeight : closedHeight}px`;
          const currentPaddingTop = computedStyle.paddingTop;
          const currentPaddingBottom = computedStyle.paddingBottom;
          const endPaddingTop = expandingMeasurements?.paddingTop ?? currentPaddingTop;
          const endPaddingBottom = expandingMeasurements?.paddingBottom ?? currentPaddingBottom;
          const startPadTop = expanding ? "0px" : currentPaddingTop;
          const endPadTop = expanding ? endPaddingTop : "0px";
          const startPadBottom = expanding ? "0px" : currentPaddingBottom;
          const endPadBottom = expanding ? endPaddingBottom : "0px";
          if (this.animation) {
            this.animation.cancel();
          }
          const animDuration = Math.max(Math.min(Math.abs(closedHeight - fullHeight) / 400 * 1e3, 750), 250);
          this.animationState = expanding ? _SlideRevealer.STATE.EXPANDING : _SlideRevealer.STATE.CLOSING;
          this.animation = this.animatedElement.animate({
            height: [startHeight, endHeight],
            paddingTop: [startPadTop, endPadTop],
            paddingBottom: [startPadBottom, endPadBottom]
          }, {
            duration: animDuration,
            easing: "ease-out"
          });
          this.animation.onfinish = () => {
            this.onAnimationFinish(expanding);
          };
          this.animation.oncancel = () => {
            this.animationState = _SlideRevealer.STATE.INACTIVE;
            this.restoreAnimatedElementInlineStyle();
          };
        }
        onAnimationFinish(isOpen) {
          this.animation = null;
          this.animationState = _SlideRevealer.STATE.INACTIVE;
          if (!isOpen) {
            this.animatedElement.removeAttribute("open");
            this.triggerElement.removeAttribute("open");
          }
          this.restoreAnimatedElementInlineStyle();
          if (!isOpen)
            this.contentElement.style.display = "none";
          this.contentElement.style.visibility = "";
          if (isOpen) {
            let hasCallback = this.contentElement.querySelectorAll("[data-knowl-callback]");
            hasCallback.forEach((el2) => {
              window[el2.getAttribute("data-knowl-callback")](el2, open);
            });
          }
        }
      };
      var LinkKnowl = class _LinkKnowl {
        // Used to uniquely identify XrefKnowls
        static xrefCount = 0;
        // Factory to create an XrefKnowl from a knowl link
        // Will avoid duplicate initialization
        // This should be used by outside code to create XrefKnowls
        static initializeXrefKnowl(knowlLinkElement) {
          if (knowlLinkElement.getAttribute("data-knowl-uid") === null) {
            return new _LinkKnowl(knowlLinkElement);
          }
        }
        // "Private" constructor - should only be called by initializeXrefKnowl
        constructor(knowlLinkElement) {
          this.linkElement = knowlLinkElement;
          this.outputElement = null;
          this.slideHandler = null;
          this.uid = _LinkKnowl.xrefCount++;
          knowlLinkElement.setAttribute("data-knowl-uid", this.uid);
          knowlLinkElement.setAttribute("role", "button");
          knowlLinkElement.setAttribute("data-base-title", knowlLinkElement.getAttribute("title") || this.linkElement.textContent);
          knowlLinkElement.classList.add("knowl__link");
          this.updateLabels(false);
          knowlLinkElement.addEventListener("click", this.handleLinkClick.bind(this));
        }
        // Set aria-label and title based on visibility of knowl
        updateLabels(isVisible) {
          const verb = isVisible ? this.linkElement.getAttribute("data-close-label") || "Close" : this.linkElement.getAttribute("data-reveal-label") || "Reveal";
          const targetDescript = this.linkElement.getAttribute("data-base-title");
          const helpText = verb + " " + targetDescript;
          this.linkElement.setAttribute("aria-label", helpText);
          this.linkElement.setAttribute("title", helpText);
        }
        // Toggle the state of the knowl link and output elements
        // Assumes output is already created
        toggle() {
          this.linkElement.classList.toggle("active");
          const isActive = this.linkElement.classList.contains("active");
          this.updateLabels(isActive);
          if (isActive) {
            const h = this.outputElement.getBoundingClientRect().height;
            if (h > window.innerHeight) {
              this.outputElement.scrollIntoView(true);
            } else {
              if (this.outputElement.getBoundingClientRect().bottom > window.innerHeight)
                this.outputElement.scrollIntoView(false);
            }
          }
        }
        // Returns element the knowl output should be inserted after
        findOutputLocation() {
          const invalidParents = "table, mjx-container, div.tabular-box, .runestone > .parsons";
          let el2 = this.linkElement.parentElement;
          let problemAncestor = el2.closest(invalidParents);
          while (problemAncestor && problemAncestor !== el2) {
            el2 = problemAncestor;
            problemAncestor = el2.closest(invalidParents);
          }
          return el2;
        }
        // Create the knowl output element
        createOutputElement() {
          const outputId = "knowl-uid-" + this.uid;
          const outputContentsId = "knowl-output-" + this.uid;
          const linkTarget = this.linkElement.getAttribute("data-knowl");
          const placeholderText = `<div class='knowl__content' style='display:none;' id='${outputId}' aria-live='polite' id='${outputContentsId}'>Loading '${linkTarget}'</div>`;
          const temp = document.createElement("template");
          temp.innerHTML = placeholderText;
          this.outputElement = temp.content.children[0];
          const insertLoc = this.findOutputLocation(this.linkElement);
          insertLoc.after(this.outputElement);
        }
        // Get content for knowl as dom element. Returns promise that resolves to knowl content
        async getContent() {
          const contentURL = this.linkElement.getAttribute("data-knowl");
          const knowlContent = await fetch(contentURL).then((response) => response.text()).then((data) => {
            let knowlDoc = new DOMParser().parseFromString(data, "text/html");
            let tempContainer2 = knowlDoc.body;
            let scripts = knowlDoc.querySelectorAll("head script");
            tempContainer2.append(...scripts);
            return tempContainer2;
          }).catch((error) => {
            const destination = this.linkElement.getAttribute("href");
            const text = this.linkElement.textContent;
            const err_message = `<div class='knowl-output__error'><div class='para'>Error fetching content. (<em>${error}</em>)</div><div class='para'><a href='${destination}'>Navigate to ${text}</a> instead.</div><div class='para'>If you are viewing this book from your local filesystem, this is expected behavior. To view the book with all features, you must serve the book from a web server. See the <a href="https://pretextbook.org/doc/guide/html/author-faq.html#how-do-i-view-my-book-locally">PreTeXt FAQ</a> for more information.</div></div>`;
            return err_message;
          });
          return knowlContent;
        }
        // Handle a click on the knowl link
        handleLinkClick(event) {
          event.preventDefault();
          if (this.slideHandler?.isBusy()) {
            return;
          }
          if (this.outputElement !== null) {
            this.toggle();
          } else {
            this.createOutputElement();
            this.slideHandler = new SlideRevealer(this.linkElement, this.outputElement, this.outputElement);
            this.linkElement.addEventListener("click", this.slideHandler);
            let loadingTimeout = setTimeout(() => {
              loadingTimeout = null;
              this.slideHandler.onClick();
              this.toggle();
            }, 500);
            const content = this.getContent();
            content.then((tempContainer) => {
              if (loadingTimeout !== null) {
                clearTimeout(loadingTimeout);
              }
              setTimeout(() => {
                this.slideHandler.onClick();
                this.toggle();
              }, 100);
              const runestoneElements = tempContainer.querySelectorAll(".ptx-runestone-container");
              [...runestoneElements].forEach((e) => {
                const rsId = e.querySelector("[data-component]")?.id;
                const onPage = document.getElementById(rsId);
                if (onPage) {
                  e.innerHTML = `<div class="para">The interactive that belongs here is already on the page and cannot appear multiple times. <a href="#${rsId}">Scroll to interactive.</a>`;
                } else {
                  window.runestoneComponents.renderOneComponent(e);
                }
              });
              const children = [...tempContainer.children];
              this.outputElement.innerHTML = "";
              this.outputElement.append(...children);
              addKnowls(this.outputElement);
              MathJax.typesetPromise([this.outputElement]);
              Prism.highlightAllUnder(this.outputElement);
              [...this.outputElement.getElementsByTagName("script")].forEach((s) => {
                if (s.getAttribute("type") === null || s.getAttribute("type") === "text/javascript") {
                  eval(s.innerHTML);
                }
              });
            }).catch((data) => {
              console.log("Error fetching knowl content: " + data);
            });
          }
        }
      };
    }
  });

  // ../../js/src/pretext-dialog.js
  var PTXDialog2 = class _PTXDialog {
    static hasNativeCommandInvokers() {
      return "commandForElement" in HTMLButtonElement.prototype;
    }
    // dialogElement: should be a <dialog> element
    // openButton: is an optional element that triggers the dialog to open and will receive focus again when the dialog closes
    //             if provided, will automatically have an event listener added to open the dialog on click
    // options can include:
    // - kind: whether the dialog is "modal" (the default), "light-close" or "non-modal"
    //   - "modal" traps focus and must be dismissed with the close button or escape
    //   - "light-close" are model, but close if the user clicks outside the dialog
    //   - "non-modal" do not trap focus and can be interacted with while open
    // - closeButton: button element that should close the dialog when clicked
    //                If not provided for a modal dialog, one will be added.
    constructor(dialogElement, openButton = null, options = {}) {
      this.dialog = dialogElement;
      this.controlElement = openButton;
      this.kind = options.kind || "modal";
      this.isModal = this.kind === "modal" || this.kind === "light-close";
      if (!this.dialog) {
        console.log("PTXDialog: No dialog element provided.");
        return;
      }
      this.dialog.setAttribute("aria-modal", this.isModal ? "true" : "false");
      if (_PTXDialog.hasNativeCommandInvokers()) {
        if (this.isModal) {
          this.dialog.closedBy = this.kind !== "light-close" ? "closerequest" : "any";
        } else {
          this.dialog.closedBy = "none";
        }
      }
      if (this.controlElement) {
        this.controlElement.setAttribute("aria-expanded", "false");
        this.controlElement.setAttribute("aria-controls", this.dialog.id);
        if (_PTXDialog.hasNativeCommandInvokers()) {
          this.controlElement.commandFor = this.dialog.id;
        }
        if (this.isModal) {
          this.controlElement.addEventListener("click", () => this.open());
        } else {
          this.controlElement.addEventListener("click", () => this.toggle());
        }
      }
      this.closeButton = options.closeButton;
      if (!this.closeButton && this.isModal) {
        const topBar = document.createElement("div");
        topBar.classList.add("ptx-dialog-topbar");
        this.dialog.prepend(topBar);
        this.closeButton = document.createElement("button");
        this.closeButton.classList.add("button", "ptx-dialog-close-button");
        this.closeButton.setAttribute("aria-label", "Close dialog");
        this.closeButton.innerHTML = `<span class="material-symbols-outlined">close</span>`;
        topBar.appendChild(this.closeButton);
      }
      if (this.closeButton) {
        this.closeButton.addEventListener("click", () => this.close());
      }
      if (!this.isModal) {
        const topBar = document.createElement("div");
        topBar.classList.add("ptx-dialog-topbar");
        this.topBar = topBar;
        this.dialog.prepend(topBar);
      }
      if (_PTXDialog.hasNativeCommandInvokers()) {
        this.open = () => {
          if (this.isModal) {
            this.dialog.showModal();
          } else {
            this.dialog.show();
          }
          if (this.controlElement) {
            this.setExpanded(true);
          }
        };
        this.close = () => {
          this.dialog.close();
          if (this.controlElement) {
            this.controlElement.focus();
            this.setExpanded(false);
          }
        };
        this.toggle = () => {
          if (this.dialog.open) {
            this.close();
          } else {
            this.open();
          }
        };
      } else {
        this.open = () => this.openDialogFallback();
        this.close = () => this.closeDialogFallback();
        this.toggle = () => this.toggleDialogFallback();
      }
      if (this.kind === "light-close") {
        this.dialog.addEventListener("click", (event2) => {
          if (event2.target === this.dialog) {
            const rect = this.dialog.getBoundingClientRect();
            const isInDialog = rect.top <= event2.clientY && event2.clientY <= rect.top + rect.height && rect.left <= event2.clientX && event2.clientX <= rect.left + rect.width;
            if (!isInDialog) {
              this.close();
            }
          }
        });
      }
      if (this.isModal) {
        this.dialog.addEventListener("keydown", (event2) => {
          if (event2.key === "Escape") {
            this.close();
          }
        });
      }
      if (!this.isModal) {
        const topBar = this.dialog.querySelector(".ptx-dialog-topbar");
        let isDragging = false;
        let offsetX = 0;
        let offsetY = 0;
        topBar.addEventListener("pointerover", (e) => {
          topBar.style.cursor = "move";
        });
        topBar.addEventListener("pointerdown", (e) => {
          isDragging = true;
          const dialogRect = this.dialog.getBoundingClientRect();
          offsetX = e.clientX - dialogRect.left;
          offsetY = e.clientY - dialogRect.top;
          topBar.setPointerCapture(e.pointerId);
        });
        topBar.addEventListener("pointermove", (e) => {
          if (!isDragging) return;
          const newX = e.clientX - offsetX;
          const newY = e.clientY - offsetY;
          this.dialog.style.left = `${newX}px`;
          this.dialog.style.top = `${newY}px`;
          this.dialog.style.bottom = "auto";
          this.dialog.style.right = "auto";
        });
        topBar.addEventListener("pointerup", (e) => {
          isDragging = false;
          topBar.releasePointerCapture(e.pointerId);
        });
        window.addEventListener("resize", (event2) => {
          this.dialog.style.left = "";
          this.dialog.style.right = "";
          if (this.dialog.getBoundingClientRect().top > window.innerHeight) {
            this.dialog.style.top = "20px";
          }
        });
      }
    }
    setExpanded(expanded) {
      if (this.controlElement) {
        this.controlElement.setAttribute("aria-expanded", expanded ? "true" : "false");
        if (expanded) {
          this.controlElement.classList.add("open");
        } else {
          this.controlElement.classList.remove("open");
        }
      }
    }
    openDialogFallback() {
      if (this.dialog && typeof this.dialog.showModal === "function" && !this.dialog.open) {
        if (this.isModal) {
          this.dialog.showModal();
        } else {
          this.dialog.show();
        }
        this.setExpanded(true);
      }
    }
    closeDialogFallback() {
      if (this.dialog && typeof this.dialog.close === "function" && this.dialog.open) {
        this.dialog.close();
        this.setExpanded(false);
      }
      if (this.controlElement) {
        this.controlElement.focus();
      }
    }
    toggleDialogFallback() {
      if (!this.dialog) {
        return;
      }
      if (this.dialog.open) {
        this.closeDialogFallback();
      } else {
        this.openDialogFallback();
      }
    }
  };
  window.PTXDialog = PTXDialog2;

  // ../../js/src/image-dialog.js
  window.addEventListener("load", () => {
    requestAnimationFrame(initializeImageDialogs);
  });
  var initializedImageDialogs = /* @__PURE__ */ new WeakSet();
  var imageDialogNumber = 0;
  function initializeImageDialogs() {
    const magnifiableImageSelector = [
      ".image-box > img",
      ".image-box > pre.mermaid",
      ".image-box > .ChemAccess-element",
      // Prefigure interactive diagram
      ".image-box > .asymptote-box",
      ".sbspanel > img",
      "figure > img",
      "figure > div > img"
    ].join(", ");
    document.querySelectorAll(magnifiableImageSelector).forEach((image) => {
      if (initializedImageDialogs.has(image)) {
        return;
      }
      const imageBox = image.closest(".image-box");
      const figure = imageBox?.parentElement?.matches("figure") ? imageBox.parentElement : null;
      const isMermaid = image.matches("pre.mermaid");
      const isDiagcess = image.matches(".ChemAccess-element");
      const asymptoteIframe = image.querySelector?.("iframe.asymptote");
      const asymptoteSVG = asymptoteIframe?.contentDocument?.querySelector("svg");
      const asymptoteCanvas = asymptoteIframe?.contentDocument?.querySelector("canvas");
      if (image.matches(".asymptote-box") && !asymptoteSVG && !asymptoteCanvas) {
        if (asymptoteIframe?.contentDocument?.readyState !== "complete") {
          asymptoteIframe?.addEventListener("load", initializeImageDialogs, { once: true });
        }
        return;
      }
      const isAsymptote2D = !!asymptoteSVG;
      const isAsymptote3D = !!asymptoteCanvas;
      const isAsymptote = isAsymptote2D || isAsymptote3D;
      initializedImageDialogs.add(image);
      const dialog = document.createElement("dialog");
      dialog.id = `ptx-image-dialog-${++imageDialogNumber}`;
      dialog.classList.add("ptx-image-dialog");
      dialog.setAttribute("aria-label", "Expanded image");
      const dialogContentContainer = document.createElement("div");
      dialogContentContainer.classList.add("ptx-image-dialog-content");
      dialog.append(dialogContentContainer);
      document.body.append(dialog);
      let dialogImage = null;
      let dialogFigure = null;
      let dialogContentRoot = null;
      const initializeDialogDiagcess = (diagrams) => {
        if (!diagrams.length || !window.diagcess?.Base) {
          return;
        }
        const observer = new MutationObserver(() => {
          if (diagrams.some((diagram) => diagram.querySelector("svg"))) {
            observer.disconnect();
            requestAnimationFrame(fitDialogToFigure);
          }
        });
        diagrams.forEach((diagram) => {
          observer.observe(diagram, { childList: true, subtree: true });
        });
        window.diagcess.Base.init();
      };
      const refreshDialogContent = () => {
        let dialogContent = (figure || (isDiagcess ? imageBox : image)).cloneNode(true);
        if (dialogContent.matches("img, .ChemAccess-element")) {
          const dialogImageBox = document.createElement("div");
          dialogImageBox.classList.add("image-box");
          dialogImageBox.append(dialogContent);
          dialogContent = dialogImageBox;
        }
        dialogContent.removeAttribute("id");
        dialogContent.querySelectorAll("[id]").forEach((element) => {
          if (!element.closest("svg")) {
            element.removeAttribute("id");
          }
        });
        dialogContent.querySelectorAll(".ptx-image-expand-button").forEach((button) => button.remove());
        const clonedMermaids = [
          ...dialogContent.matches("pre.mermaid") ? [dialogContent] : [],
          ...dialogContent.querySelectorAll("pre.mermaid")
        ];
        clonedMermaids.forEach((mermaid) => {
          mermaid.classList.replace("mermaid", "ptx-mermaid-dialog");
        });
        if (isAsymptote2D) {
          const clonedAsymptoteBox = dialogContent.matches(".asymptote-box") ? dialogContent : dialogContent.querySelector(".asymptote-box");
          const dialogAsymptoteSVG = asymptoteSVG.cloneNode(true);
          dialogAsymptoteSVG.classList.add("ptx-asymptote-dialog");
          clonedAsymptoteBox.replaceChildren(dialogAsymptoteSVG);
          clonedAsymptoteBox.style.removeProperty("padding-top");
        }
        const clonedDiagcess = [
          ...dialogContent.matches(".ChemAccess-element") ? [dialogContent] : [],
          ...dialogContent.querySelectorAll(".ChemAccess-element")
        ].map((diagram) => {
          const placeholder = document.createElement("div");
          placeholder.classList.add("ChemAccess-element");
          [...diagram.attributes].forEach((attribute) => {
            if (attribute.name.startsWith("data-") || attribute.name === "aria-label") {
              placeholder.setAttribute(attribute.name, attribute.value);
            }
          });
          diagram.replaceWith(placeholder);
          return placeholder;
        });
        dialogContentContainer.replaceChildren(dialogContent);
        dialogContentRoot = dialogContent;
        dialogImage = dialogContent.matches("img, pre.ptx-mermaid-dialog, .ChemAccess-element, svg.ptx-asymptote-dialog, iframe.asymptote") ? dialogContent : dialogContent.querySelector("img, pre.ptx-mermaid-dialog, .ChemAccess-element, svg.ptx-asymptote-dialog, iframe.asymptote");
        dialogFigure = dialogContent.matches("figure") ? dialogContent : null;
        if (dialogImage instanceof HTMLImageElement || dialogImage instanceof HTMLIFrameElement) {
          dialogImage.addEventListener("load", fitDialogToFigure);
        }
        initializeDialogDiagcess(clonedDiagcess);
      };
      const fitDialogToFigure = () => {
        const displayedImage = isDiagcess ? dialogContentContainer.querySelector(".ChemAccess-element svg") : dialogImage;
        if (!dialog.open || !displayedImage) {
          return;
        }
        const maxWidth = window.innerWidth * 0.9;
        const maxHeight = window.innerHeight * 0.9;
        const dialogStyle = getComputedStyle(dialog);
        const horizontalPadding = parseFloat(dialogStyle.paddingLeft) + parseFloat(dialogStyle.paddingRight);
        const verticalPadding = parseFloat(dialogStyle.paddingTop) + parseFloat(dialogStyle.paddingBottom);
        const maxContentWidth = Math.max(0, maxWidth - horizontalPadding);
        const maxContentHeight = Math.max(0, maxHeight - verticalPadding);
        const renderedSVG = displayedImage instanceof SVGSVGElement ? displayedImage : displayedImage.querySelector?.("svg");
        const viewBox = renderedSVG?.viewBox?.baseVal;
        const intrinsicAspectRatio = viewBox?.width && viewBox?.height ? viewBox.width / viewBox.height : isAsymptote3D && asymptoteCanvas.width && asymptoteCanvas.height ? asymptoteCanvas.width / asymptoteCanvas.height : displayedImage instanceof HTMLImageElement && displayedImage.naturalWidth && displayedImage.naturalHeight ? displayedImage.naturalWidth / displayedImage.naturalHeight : null;
        let imageWidth = Math.min(maxContentWidth, maxContentHeight * (intrinsicAspectRatio || 1));
        for (let attempt = 0; attempt < 2; attempt += 1) {
          dialog.style.width = `${imageWidth + horizontalPadding}px`;
          displayedImage.style.setProperty("width", `${imageWidth}px`, "important");
          displayedImage.style.setProperty("max-height", `${maxContentHeight}px`, "important");
          const imageRect = displayedImage.getBoundingClientRect();
          if (!imageRect.width || !imageRect.height) {
            return;
          }
          const contentRect = (dialogFigure || dialogContentRoot || displayedImage).getBoundingClientRect();
          const nonImageHeight = Math.max(0, contentRect.height - imageRect.height);
          const availableImageHeight = Math.max(0, maxContentHeight - nonImageHeight);
          const aspectRatio = intrinsicAspectRatio || imageRect.width / imageRect.height;
          imageWidth = Math.min(imageWidth, availableImageHeight * aspectRatio);
        }
        dialog.style.width = `${imageWidth + horizontalPadding}px`;
        displayedImage.style.setProperty("width", `${imageWidth}px`, "important");
      };
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.classList.add("ptx-image-expand-button");
      const description = image.getAttribute("alt")?.trim() || (isMermaid ? "Mermaid diagram" : isDiagcess ? "interactive diagram" : isAsymptote ? asymptoteIframe.title?.trim() || "Asymptote diagram" : "");
      const contentType = isMermaid || isDiagcess || isAsymptote ? "diagram" : "image";
      trigger.setAttribute("aria-label", description ? `Expand ${contentType}: ${description}` : `Expand ${contentType}`);
      trigger.setAttribute("title", trigger.getAttribute("aria-label"));
      trigger.innerHTML = '<span class="material-symbols-outlined">open_in_full</span>';
      const triggerContainer = imageBox || image.parentElement;
      triggerContainer.classList.add("ptx-image-dialog-trigger-container");
      image.after(trigger);
      image.setAttribute("tabindex", "0");
      image.setAttribute("role", "button");
      image.setAttribute("aria-label", trigger.getAttribute("aria-label"));
      if (isDiagcess) {
        image.addEventListener("click", (clickEvent) => {
          clickEvent.preventDefault();
          clickEvent.stopImmediatePropagation();
          trigger.click();
        }, true);
        image.addEventListener("keydown", (keyEvent) => {
          keyEvent.stopImmediatePropagation();
          if (keyEvent.key === "Enter" || keyEvent.key === " ") {
            keyEvent.preventDefault();
            trigger.click();
          }
        }, true);
      } else if (isAsymptote) {
        asymptoteIframe.tabIndex = -1;
        asymptoteSVG?.setAttribute("aria-hidden", "true");
        if (isAsymptote3D) {
          let pointerStart = null;
          const clickMovementThreshold = 5;
          asymptoteIframe.contentDocument.addEventListener("pointerdown", (pointerEvent) => {
            if (pointerEvent.button === 0) {
              pointerStart = { x: pointerEvent.clientX, y: pointerEvent.clientY };
            }
          });
          asymptoteIframe.contentDocument.addEventListener("pointerup", (pointerEvent) => {
            if (pointerEvent.button === 0 && pointerStart) {
              const distance = Math.hypot(
                pointerEvent.clientX - pointerStart.x,
                pointerEvent.clientY - pointerStart.y
              );
              if (distance <= clickMovementThreshold) {
                trigger.click();
              }
            }
            pointerStart = null;
          });
          asymptoteIframe.contentDocument.addEventListener("pointercancel", () => {
            pointerStart = null;
          });
        } else {
          asymptoteIframe.contentDocument.addEventListener("click", (clickEvent) => {
            clickEvent.preventDefault();
            trigger.click();
          });
        }
        image.addEventListener("click", () => trigger.click());
        image.addEventListener("keydown", (keyEvent) => {
          if (keyEvent.key === "Enter" || keyEvent.key === " ") {
            keyEvent.preventDefault();
            trigger.click();
          }
        });
      } else {
        image.addEventListener("click", () => trigger.click());
        image.addEventListener("keydown", (keyEvent) => {
          if (keyEvent.key === "Enter" || keyEvent.key === " ") {
            keyEvent.preventDefault();
            image.click();
          }
        });
      }
      trigger.addEventListener("click", () => {
        refreshDialogContent();
        requestAnimationFrame(fitDialogToFigure);
      });
      window.addEventListener("resize", fitDialogToFigure);
      new window.PTXDialog(dialog, trigger, { kind: "light-close" });
    });
  }

  // ../../js/src/pretext-dropdown.js
  var PTXDropdown2 = class {
    // dropdownElement: menu element to show and hide
    // openButton: element that toggles the dropdown and receives focus on close
    constructor(dropdownElement, openButton = null, options = {}) {
      this.dropdown = dropdownElement;
      this.controlElement = openButton;
      this.closeOnSelect = options.closeOnSelect !== false;
      if (!this.dropdown) {
        console.warn("PTXDropdown: No dropdown element provided.");
        return;
      }
      this.dropdown.hidden = true;
      if (this.controlElement) {
        this.controlElement.setAttribute("aria-expanded", "false");
        this.controlElement.setAttribute("aria-controls", this.dropdown.id);
        this.controlElement.addEventListener("click", (event2) => {
          event2.preventDefault();
          this.toggle();
        });
        this.controlElement.addEventListener("keydown", (event2) => {
          if (event2.key === "ArrowDown" || event2.key === "Enter" || event2.key === " ") {
            event2.preventDefault();
            this.open({ focusMenu: true });
          }
        });
        this.controlElement.addEventListener("keydown", (event2) => {
          if (event2.key === "Escape" && this.isOpen()) {
            event2.preventDefault();
            this.close();
          }
        });
      }
      this.dropdown.addEventListener("keydown", (event2) => this.handleKeydown(event2));
      this.dropdown.addEventListener("click", (event2) => {
        if (this.closeOnSelect && event2.target.closest('[role="menuitem"], a, button')) {
          this.close({ restoreFocus: false });
        }
      });
      document.addEventListener("click", (event2) => {
        if (!this.isOpen()) return;
        if (this.dropdown.contains(event2.target) || this.controlElement?.contains(event2.target)) {
          return;
        }
        this.close({ restoreFocus: false });
      });
    }
    isOpen() {
      return !this.dropdown.hidden;
    }
    setExpanded(expanded) {
      this.dropdown.hidden = !expanded;
      this.dropdown.classList.toggle("open", expanded);
      if (this.controlElement) {
        this.controlElement.setAttribute("aria-expanded", expanded ? "true" : "false");
        this.controlElement.classList.toggle("open", expanded);
      }
    }
    open(options = {}) {
      this.dropdown.querySelectorAll("a").forEach((link) => {
        link.setAttribute("tabindex", "-1");
      });
      this.setExpanded(true);
      if (options.focusMenu) {
        this.focusFirstItem();
      }
    }
    close(options = {}) {
      this.setExpanded(false);
      if (options.restoreFocus !== false && this.controlElement) {
        this.controlElement.focus();
      }
    }
    toggle() {
      if (this.isOpen()) {
        this.close();
      } else {
        this.open();
      }
    }
    menuItems() {
      return Array.from(this.dropdown.querySelectorAll('[role="menuitem"], a, button')).filter((item) => !item.hasAttribute("disabled") && item.getAttribute("aria-disabled") !== "true");
    }
    focusFirstItem() {
      this.menuItems()[0]?.focus();
    }
    focusLastItem() {
      const items = this.menuItems();
      items[items.length - 1]?.focus();
    }
    focusNextItem(currentItem, direction) {
      const items = this.menuItems();
      if (!items.length) return;
      const currentIndex = items.indexOf(currentItem);
      const nextIndex = currentIndex === -1 ? 0 : (currentIndex + direction + items.length) % items.length;
      items[nextIndex].focus();
    }
    handleKeydown(event2) {
      switch (event2.key) {
        case "Escape":
          event2.preventDefault();
          this.close();
          break;
        case "ArrowDown":
          event2.preventDefault();
          this.focusNextItem(document.activeElement, 1);
          break;
        case "ArrowUp":
          event2.preventDefault();
          this.focusNextItem(document.activeElement, -1);
          break;
        case "Home":
          event2.preventDefault();
          this.focusFirstItem();
          break;
        case "End":
          event2.preventDefault();
          this.focusLastItem();
          break;
        case "Tab":
          this.close({ restoreFocus: false });
          break;
      }
    }
  };
  window.PTXDropdown = PTXDropdown2;

  // ../../js/src/readability-options.js
  function getSavedTheme() {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      return savedTheme;
    }
    return "system";
  }
  function setSavedTheme(theme) {
    if (theme === "system") {
      localStorage.removeItem("theme");
    } else {
      localStorage.setItem("theme", theme);
    }
  }
  function applyThemeChoice(theme) {
    if (theme === "system") {
      setDarkMode(isDarkMode());
    } else {
      setDarkMode(theme === "dark");
    }
  }
  function isDarkMode() {
    if (document.documentElement.dataset.darkmode === "disabled")
      return false;
    const currentTheme = localStorage.getItem("theme");
    if (currentTheme === "dark")
      return true;
    else if (currentTheme === "light")
      return false;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function setDarkMode(isDark) {
    if (document.documentElement.dataset.darkmode === "disabled")
      return;
    const parentHtml = document.documentElement;
    const iframes = document.querySelectorAll("iframe[data-dark-mode-enabled]");
    if (isDark) {
      parentHtml.classList.add("dark-mode");
    } else {
      parentHtml.classList.remove("dark-mode");
    }
    for (const iframe of iframes) {
      try {
        const iframeHtml = iframe.contentWindow.document.documentElement;
        if (isDark) {
          iframeHtml.classList.add("dark-mode");
        } else {
          iframeHtml.classList.remove("dark-mode");
        }
      } catch (err) {
        console.warn("Dark mode sync to iframe failed:", err);
      }
    }
  }
  function getSavedLineHeight() {
    const savedLineHeight = localStorage.getItem("lineHeight");
    if (isValidLineHeight(savedLineHeight)) {
      return savedLineHeight;
    }
    return null;
  }
  function isValidLineHeight(value) {
    return value !== null && !isNaN(value) && Number(value) > 0 && Number(value) < 5;
  }
  function formatLineHeight(value) {
    return Number(value).toFixed(2);
  }
  function applyLineHeight(lineHeight) {
    if (isValidLineHeight(lineHeight)) {
      document.documentElement.style.setProperty("--ptx-content-line-height", lineHeight);
    }
  }
  function updateLineHeightOutput(output, lineHeight) {
    if (output) {
      output.value = formatLineHeight(lineHeight);
    }
  }
  function getSavedFontSize() {
    const savedFontSize = localStorage.getItem("fontSize");
    if (isValidFontSize(savedFontSize)) {
      return savedFontSize;
    }
    return null;
  }
  function isValidFontSize(value) {
    return value !== null && !isNaN(value) && Number(value) > 0 && Number(value) < 5;
  }
  function formatFontSize(value) {
    return `${Math.round(Number(value) * 100)}%`;
  }
  function applyFontSize(fontSize) {
    if (isValidFontSize(fontSize)) {
      document.documentElement.style.setProperty("--ptx-content-font-size", formatFontSize(fontSize));
    }
  }
  function updateFontSizeOutput(output, fontSize) {
    if (output) {
      output.value = formatFontSize(fontSize);
    }
  }
  function getSavedAccessiblePermalinks() {
    return localStorage.getItem("accessiblePermalinks") === "true";
  }
  function setSavedAccessiblePermalinks(accessiblePermalinks) {
    if (accessiblePermalinks) {
      localStorage.setItem("accessiblePermalinks", "true");
    } else {
      localStorage.removeItem("accessiblePermalinks");
    }
  }
  function setAutopermalinksAccessible(accessible) {
    const autopermalinks = document.querySelectorAll(".autopermalink");
    autopermalinks.forEach((permalink) => {
      const link = permalink.querySelector("a");
      if (!link) {
        return;
      }
      if (accessible) {
        permalink.removeAttribute("aria-hidden");
        link.setAttribute("tabindex", "0");
      } else {
        permalink.setAttribute("aria-hidden", "true");
        link.setAttribute("tabindex", "-1");
      }
    });
  }
  function resetReadabilityOptions(options) {
    localStorage.removeItem("theme");
    localStorage.removeItem("lineHeight");
    localStorage.removeItem("fontSize");
    localStorage.removeItem("accessiblePermalinks");
    const systemThemeInput = document.getElementById("ptx-readability-theme-system");
    if (systemThemeInput) {
      systemThemeInput.checked = true;
    }
    applyThemeChoice("system");
    if (options.lineHeightInput) {
      options.lineHeightInput.value = options.defaultLineHeight;
      updateLineHeightOutput(options.lineHeightOutput, options.defaultLineHeight);
      document.documentElement.style.removeProperty("--ptx-content-line-height");
    }
    if (options.fontSizeInput) {
      options.fontSizeInput.value = options.defaultFontSize;
      updateFontSizeOutput(options.fontSizeOutput, options.defaultFontSize);
      applyFontSize(options.defaultFontSize);
    }
    if (options.accessiblePermalinksInput) {
      options.accessiblePermalinksInput.checked = false;
      setAutopermalinksAccessible(false);
    }
  }
  window.addEventListener("DOMContentLoaded", function() {
    const readabilityButton = document.getElementById("ptx-readability-options-button");
    const readabilityPopupElement = document.getElementById("ptx-readability-options-popup");
    if (!readabilityButton || !readabilityPopupElement || !window.PTXDialog) {
      return;
    }
    const closeButton = document.getElementById("ptx-readability-options-close-button");
    new window.PTXDialog(
      readabilityPopupElement,
      readabilityButton,
      {
        closeButton
      }
    );
    const themeInputs = readabilityPopupElement.querySelectorAll('input[name="ptx-readability-theme"]');
    const savedTheme = getSavedTheme();
    for (const input of themeInputs) {
      input.checked = input.value === savedTheme;
      input.addEventListener("change", function() {
        if (!this.checked) {
          return;
        }
        setSavedTheme(this.value);
        applyThemeChoice(this.value);
      });
    }
    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function() {
        if (getSavedTheme() === "system") {
          applyThemeChoice("system");
        }
      });
    }
    setDarkMode(isDarkMode());
    const lineHeightInput = document.getElementById("ptx-readability-line-height");
    const lineHeightOutput = document.getElementById("ptx-readability-line-height-value");
    const defaultLineHeight = lineHeightInput ? lineHeightInput.defaultValue : null;
    const savedLineHeight = getSavedLineHeight();
    if (lineHeightInput) {
      if (savedLineHeight) {
        lineHeightInput.value = savedLineHeight;
        applyLineHeight(savedLineHeight);
      }
      updateLineHeightOutput(lineHeightOutput, lineHeightInput.value);
      lineHeightInput.addEventListener("input", function() {
        updateLineHeightOutput(lineHeightOutput, this.value);
        if (!isValidLineHeight(this.value)) {
          return;
        }
        localStorage.setItem("lineHeight", this.value);
        applyLineHeight(this.value);
      });
    }
    const fontSizeInput = document.getElementById("ptx-readability-font-size");
    const fontSizeOutput = document.getElementById("ptx-readability-font-size-value");
    const defaultFontSize = fontSizeInput ? fontSizeInput.defaultValue : null;
    const savedFontSize = getSavedFontSize();
    if (fontSizeInput) {
      if (savedFontSize) {
        fontSizeInput.value = savedFontSize;
        applyFontSize(savedFontSize);
      }
      updateFontSizeOutput(fontSizeOutput, fontSizeInput.value);
      fontSizeInput.addEventListener("input", function() {
        updateFontSizeOutput(fontSizeOutput, this.value);
        if (!isValidFontSize(this.value)) {
          return;
        }
        localStorage.setItem("fontSize", this.value);
        applyFontSize(this.value);
      });
    }
    const accessiblePermalinksInput = document.getElementById("ptx-readability-accessible-permalinks");
    if (accessiblePermalinksInput) {
      accessiblePermalinksInput.checked = getSavedAccessiblePermalinks();
      accessiblePermalinksInput.addEventListener("change", function() {
        setSavedAccessiblePermalinks(this.checked);
        setAutopermalinksAccessible(this.checked);
      });
    }
    setAutopermalinksAccessible(getSavedAccessiblePermalinks());
    const resetButton = document.getElementById("ptx-readability-reset-button");
    if (resetButton) {
      resetButton.addEventListener("click", function() {
        resetReadabilityOptions({
          fontSizeInput,
          fontSizeOutput,
          defaultFontSize,
          accessiblePermalinksInput,
          defaultLineHeight,
          lineHeightInput,
          lineHeightOutput
        });
      });
    }
  });
  setDarkMode(isDarkMode());
  applyLineHeight(getSavedLineHeight());
  applyFontSize(getSavedFontSize());
  window.isDarkMode = isDarkMode;
  window.setDarkMode = setDarkMode;

  // ../../js/pretext.js
  function getOffsetTop(e) {
    if (!e) return 0;
    return getOffsetTop(e.offsetParent) + e.offsetTop;
  }
  function scrollTocToActive() {
    let fileNameWHash = window.location.href.split("/").pop();
    let fileName = fileNameWHash.split("#")[0];
    let tocEntry = document.querySelector('#ptx-toc a[href="' + fileName + '"]');
    if (!tocEntry) {
      return;
    }
    let tocEntryTop = 0;
    if (fileNameWHash.includes("#")) {
      let tocEntryWHash = document.querySelector(
        '#ptx-toc a[href="' + fileNameWHash + '"]'
      );
      if (tocEntryWHash) {
        tocEntry.closest("li").querySelectorAll("li").forEach((li) => {
          li.classList.remove("active");
        });
        tocEntryWHash.closest("li").classList.add("active");
        tocEntryTop = getOffsetTop(tocEntryWHash);
      }
    }
    if (!tocEntryTop) {
      tocEntryTop = getOffsetTop(tocEntry);
    }
    tocEntry.closest("li").classList.add("active");
    let toc = document.querySelector("#ptx-toc");
    let tocTop = getOffsetTop(toc);
    toc.scrollTop = tocEntryTop - tocTop - 0.4 * self.innerHeight;
  }
  function toggletoc() {
    let ptxSidebar = document.getElementById("ptx-sidebar");
    let sideBarIsHidden = ptxSidebar.classList.contains("hidden") || !ptxSidebar.classList.contains("visible") && ptxSidebar.offsetParent === null;
    if (sideBarIsHidden) {
      ptxSidebar.classList.add("visible");
      ptxSidebar.classList.remove("hidden");
    } else {
      ptxSidebar.classList.remove("visible");
      ptxSidebar.classList.add("hidden");
    }
    sideBarIsHidden = !sideBarIsHidden;
    let ptxTocButton = document.getElementById("ptx-toc-toggle");
    ptxTocButton.setAttribute("aria-expanded", !sideBarIsHidden);
    if (!sideBarIsHidden) {
      scrollTocToActive();
      document.querySelector("#ptx-toc").focus();
    } else {
      ptxTocButton.focus();
    }
  }
  function samePageLink(a) {
    if (!(a instanceof HTMLAnchorElement)) return false;
    try {
      const linkUrl = new URL(a.href, document.baseURI);
      const currentUrl = new URL(window.location.href);
      const sameDocument = linkUrl.origin === currentUrl.origin && linkUrl.pathname === currentUrl.pathname && linkUrl.search === currentUrl.search;
      return sameDocument && !!linkUrl.hash;
    } catch (e) {
      return false;
    }
  }
  window.addEventListener("DOMContentLoaded", function(event2) {
    let tocButton = document.getElementById("ptx-toc-toggle");
    if (!tocButton) {
      return;
    }
    tocButton.addEventListener("click", (e) => {
      toggletoc();
      e.stopPropagation();
    });
    let ptxSidebar = document.getElementById("ptx-sidebar");
    let sideBarIsHidden = ptxSidebar.classList.contains("hidden") || !ptxSidebar.classList.contains("visible") && ptxSidebar.offsetParent === null;
    tocButton.setAttribute("aria-expanded", !sideBarIsHidden);
    const autoCollapseToc = getComputedStyle(document.documentElement).getPropertyValue("--auto-collapse-toc") == "yes";
    if (autoCollapseToc) {
      window.addEventListener("click", function(event3) {
        if (ptxSidebar.classList.contains("visible")) {
          if (!event3.composedPath().includes(ptxSidebar)) {
            toggletoc();
          }
        }
      });
      ptxSidebar.addEventListener("click", function(event3) {
        if (samePageLink(event3.target.closest("a"))) {
          toggletoc();
        }
      });
      window.addEventListener("pageshow", (e) => {
        if (e.persisted) {
          ptxSidebar.classList.remove("visible");
          ptxSidebar.classList.add("hidden");
          tocButton.setAttribute("aria-expanded", "false");
        }
      });
    }
    window.addEventListener("keydown", function(event3) {
      if (event3.key === "Escape" && ptxSidebar.classList.contains("visible") && (getComputedStyle(ptxSidebar).position === "fixed" || autoCollapseToc)) {
        toggletoc();
      }
    });
  });
  function toggleTOCItem(expander, event2 = null) {
    let listItem = expander.closest(".toc-item");
    listItem.classList.toggle("expanded");
    let expanded = listItem.classList.contains("expanded");
    let groupName = listItem.querySelector(".toc-title-box").innerText;
    if (expanded) {
      expander.title = "Close " + groupName;
      expander.setAttribute("aria-expanded", "true");
    } else {
      expander.title = "Expand " + groupName;
      expander.setAttribute("aria-expanded", "false");
    }
    expander.setAttribute("aria-label", expander.title);
    for (const childUL of listItem.querySelectorAll(":scope > ul.toc-item-list")) {
      for (const childItem of childUL.querySelectorAll(":scope > li.toc-item")) {
        if (expanded) {
          childItem.classList.add("visible");
          childItem.classList.remove("hidden");
        } else {
          childItem.classList.remove("visible");
          childItem.classList.add("hidden");
        }
      }
    }
    if (expanded && expander === document.activeElement && event2 && event2 instanceof KeyboardEvent) {
      const firstChildItem = listItem.querySelector(":scope > ul.toc-item-list > li.toc-item");
      if (firstChildItem) {
        const firstChildLink = firstChildItem.querySelector("a");
        if (firstChildLink) {
          firstChildLink.focus();
        }
      }
    }
  }
  function getTOCItemDepth(item) {
    let depth = 0;
    let curParent = item.closest(".toc-item-list");
    while (curParent !== null) {
      depth++;
      curParent = curParent.parentElement.closest(".toc-item-list");
    }
    return depth;
  }
  window.addEventListener("DOMContentLoaded", function(event2) {
    if (document.querySelector(".ptx-toc.focused") === null)
      return;
    let maxDepth = 1e3;
    for (let className of document.querySelector(".ptx-toc").classList)
      if (className.length > 5 && className.slice(0, 5) === "depth")
        maxDepth = Number(className.slice(5));
    let preexpandedLevels = 1;
    let tocDataSet = document.querySelector(".ptx-toc").dataset;
    if (typeof tocDataSet.preexpandedLevels !== "undefined")
      preexpandedLevels = Number(tocDataSet.preexpandedLevels);
    let tocItems = document.querySelectorAll(".ptx-toc ul.structural > .toc-item");
    for (const tocItem of tocItems) {
      let hasChildren = tocItem.querySelector("ul.structural") !== null;
      let depth = getTOCItemDepth(tocItem);
      if (hasChildren && depth < maxDepth) {
        let expander = document.createElement("button");
        expander.type = "button";
        expander.classList.add("toc-expander");
        expander.classList.add("toc-chevron-surround");
        expander.title = "toc-expander";
        expander.innerHTML = '<span class="icon material-symbols-outlined" aria-hidden="true"></span>';
        const subList = tocItem.querySelector(".toc-item-list");
        expander.controlledGroup = subList.id;
        expander.setAttribute("aria-controls", subList.id);
        expander.setAttribute("aria-expanded", "false");
        tocItem.querySelector(".toc-title-box").append(expander);
        expander.addEventListener("click", (e) => {
          toggleTOCItem(expander, e);
        });
        let isActive = tocItem.classList.contains("contains-active") || tocItem.classList.contains("active");
        let preExpanded = isActive || depth < preexpandedLevels;
        if (preExpanded) {
          toggleTOCItem(expander);
        } else {
          let groupName = tocItem.querySelector(".toc-title-box").innerText;
          expander.title = "Expand " + groupName;
          expander.setAttribute("aria-label", expander.title);
        }
      }
    }
    if (window.location.hash) {
      let hash = window.location.hash;
      let hashLink = document.querySelector(`.ptx-toc a[href$="${hash}"]`);
      if (hashLink) {
        let parentTocItem = hashLink.closest(".toc-item");
        while (parentTocItem && !parentTocItem.classList.contains("contains-active")) {
          parentTocItem.classList.add("contains-active");
          let expander = parentTocItem.querySelector(".toc-expander");
          if (expander) {
            if (!parentTocItem.classList.contains("expanded")) {
              toggleTOCItem(expander);
            }
          }
          parentTocItem = parentTocItem.parentElement.closest(".toc-item");
        }
      }
    }
  });
  window.addEventListener("DOMContentLoaded", function(event2) {
    scrollTocToActive();
  });
  window.onhashchange = scrollTocToActive;

  // ../../js/pretext_add_on.js
  window.i18next = window.i18next || {
    t(key, params = {}) {
      for (const param in params) {
        key = key.replace(`{{${param}}}`, params[param]);
      }
      return key;
    }
  };
  async function copyPermalink(linkNode) {
    if (!navigator.clipboard) {
      console.log("Error: Clipboard API not available");
      return;
    }
    console.log("copying permalink for", linkNode);
    var elem = linkNode.parentElement;
    if (!linkNode) {
      console.log("Error: Something went wrong finding permalink URL");
      return;
    }
    const this_permalink_url = linkNode.href;
    const this_permalink_description = elem.getAttribute("data-description");
    var link = '<a href="' + this_permalink_url + '">' + this_permalink_description + "</a>";
    var msg_link = '<a class="internal" href="' + this_permalink_url + '">' + this_permalink_description + "</a>";
    var text_fallback = this_permalink_description + " \r\n" + this_permalink_url;
    var copy_success = true;
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([link], { type: "text/html" }),
          "text/plain": new Blob([text_fallback], { type: "text/plain" })
        })
      ]);
    } catch (err) {
      console.log("Permalink-to-clipboard using ClipboardItem failed, falling back to clipboard.writeText", err);
      copy_success = false;
    }
    if (!copy_success) {
      try {
        await navigator.clipboard.writeText(text_fallback);
      } catch (err) {
        console.log("Permalink-to-clipboard using clipboard.writeText failed", err);
        console.error("Failed to copy link to clipboard!");
        return;
      }
    }
    console.log(`copied '${this_permalink_url}' to clipboard`);
    let copied_msg = document.createElement("p");
    copied_msg.setAttribute("role", "alert");
    copied_msg.className = "permalink-alert";
    copied_msg.innerHTML = "Link to " + msg_link + " copied to clipboard";
    elem.parentElement.insertBefore(copied_msg, elem);
    await new Promise((resolve, reject) => setTimeout(resolve, 1500));
    copied_msg.remove();
  }
  window.addEventListener("DOMContentLoaded", function() {
    const permalinks = document.querySelectorAll(".autopermalink > a");
    permalinks.forEach((link) => {
      link.addEventListener("click", function(event2) {
        event2.preventDefault();
        copyPermalink(link);
      });
    });
  });
  function process_workspace() {
    console.log("processing workspace");
    MathJax.typesetPromise();
  }
  window.addEventListener("load", function(event2) {
    const calcDialogElement = document.getElementById("ptx-calculator-container");
    const calcButtonElement = document.getElementById("ptx-calculator-toggle");
    if (!calcDialogElement || !calcButtonElement) {
      return;
    }
    const calcDialog = new PTXDialog(calcDialogElement, calcButtonElement, { "kind": "non-modal" });
    const focusCalcInput = function() {
      const inputField = document.querySelector("#ptx-geogebra-calculator input.gwt-SuggestBox.TextField");
      if (inputField) {
        inputField.focus();
      }
    };
    function initGeogebra() {
      const fixedParams = {
        showToolBar: true,
        showAlgebraInput: true,
        perspective: "G/A",
        algebraInputPosition: "bottom",
        appletOnLoad: focusCalcInput,
        scaleContainerClass: "ptx-calculator-container",
        allowUpscale: false,
        autoHeight: false
      };
      const generatedParams = typeof ggbParams === "object" && ggbParams ? ggbParams : {};
      const params = { ...generatedParams, ...fixedParams };
      let applet2 = new GGBApplet(params, true);
      applet2.inject("ptx-geogebra-calculator");
      return applet2;
    }
    let applet;
    calcButtonElement.addEventListener("click", function() {
      if (calcDialog.dialog.open) {
        let initialized = calcDialogElement.dataset.initialized || false;
        if (!initialized) {
          applet = initGeogebra();
          calcDialogElement.dataset.initialized = true;
        } else {
          focusCalcInput();
        }
      }
    });
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        if (entry.target === calcDialogElement && applet && applet.getAppletObject()) {
          const width = entry.contentRect.width;
          const height = entry.contentRect.height;
          const topBarHeight = calcDialogElement.querySelector(".ptx-dialog-topbar").clientHeight || 0;
          applet.getAppletObject().setSize(width, height - topBarHeight);
          applet.getAppletObject().recalculateEnvironments();
        }
      }
    });
    resizeObserver.observe(calcDialogElement);
  });
  window.addEventListener(
    "load",
    function(event2) {
      document.onkeyup = function(event3) {
        var e = !event3 ? window.event : event3;
        switch (e.keyCode) {
          case 13:
            just_hit_escape = false;
            if (document.activeElement.classList.contains("workspace")) {
              process_workspace();
            }
          case 27:
            var parent_sage_cell = document.activeElement.closest(".sagecell_editor");
            if (parent_sage_cell && !just_hit_escape) {
              console.log("staying in the sage cell", parent_sage_cell, document.activeElement);
              just_hit_escape = true;
              setTimeout(function() {
                just_hit_escape = false;
              }, 1e3);
            } else if (knowl_focus_stack.length > 0) {
              most_recently_opened = knowl_focus_stack.pop();
              knowl_focus_stack_uid.pop();
              most_recently_opened.focus();
              console.log("moved back one knowl");
            } else {
              console.log("no open knowls being tracked");
              break;
            }
            break;
        }
      };
    },
    false
  );
  window.addEventListener("load", function(event2) {
    if (window.location.hash.length) {
      let id = window.location.hash.substring(1);
      var the_anchor = document.getElementById(id);
      console.log("id", id, "the_anchor", the_anchor);
      if (the_anchor.tagName == "ARTICLE") {
        var contained_knowl = the_anchor.querySelector("a[data-knowl]");
        if (contained_knowl && contained_knowl.parentElement == the_anchor) {
          console.log("found a knowl", contained_knowl);
          contained_knowl.click();
        }
      } else if (the_anchor.hasAttribute("data-knowl")) {
        the_anchor.click();
      } else {
        var this_hidden_content = the_anchor.closest(".hidden-content");
        if (this_hidden_content) {
          console.log("linked to a hidden knowl with this_hidden_content", this_hidden_content);
          var the_refid = this_hidden_content.id;
          var this_knowl = document.querySelector('[data-refid="' + the_refid + '"]');
          this_knowl.click();
        }
      }
    }
  });
  document.addEventListener("click", (ev) => {
    const codeBox = ev.target.closest(".clipboardable");
    if (!navigator.clipboard || !codeBox) return;
    const button = ev.target.closest(".code-copy");
    const pre = codeBox.querySelector("pre").cloneNode(true);
    pre.querySelectorAll(".unselectable").forEach((el2) => el2.remove());
    const preContent = pre.textContent;
    navigator.clipboard.writeText(preContent);
    button.classList.toggle("copied");
    setTimeout(() => button.classList.toggle("copied"), 1e3);
  });
  document.addEventListener("DOMContentLoaded", () => {
    const elements = document.querySelectorAll(".clipboardable");
    for (el of elements) {
      const div = document.createElement("div");
      div.classList.add("clipboardable");
      el.classList.remove("clipboardable");
      el.replaceWith(div);
      div.insertAdjacentElement("afterbegin", el);
      div.insertAdjacentHTML("beforeend", `
    <button class="code-copy" title="Copy code" role="button" aria-label="Copy code" >
        <span class="copyicon material-symbols-outlined">content_copy</span>
        <span class="checkmark material-symbols-outlined">check</span>
    </button>
            `.trim());
    }
  });
  window.addEventListener("DOMContentLoaded", () => {
    const userDropdownButton = document.getElementById("ptx-user-dropdown-button");
    const userDropdownContent = document.getElementById("ptx-user-dropdown-content");
    if (userDropdownButton && userDropdownContent) {
      new PTXDropdown(userDropdownContent, userDropdownButton);
    }
  });

  // ../../js/src/pretext-printouts.js
  function getPrintout() {
    return document.querySelector(".printout");
  }
  function printoutScale() {
    const printout = getPrintout();
    if (!printout || !printout.offsetWidth) {
      return 1;
    }
    return printout.getBoundingClientRect().width / printout.offsetWidth || 1;
  }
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
  var PRINTOUT_GUTTER = 36;
  function fitPrintoutToWindow() {
    const printout = getPrintout();
    if (!printout || !printout.offsetWidth) {
      return;
    }
    const root = document.documentElement;
    const available = root.getBoundingClientRect().width - 2 * PRINTOUT_GUTTER;
    const scale = Math.max(0.1, Math.min(1, available / printout.offsetWidth));
    const properties = {
      "--ptx-printout-scale": String(scale),
      "--ptx-printout-slack": `${(scale - 1) * printout.offsetHeight}px`
    };
    for (const [name, value] of Object.entries(properties)) {
      if (root.style.getPropertyValue(name) !== value) {
        root.style.setProperty(name, value);
      }
    }
  }
  function watchPrintoutFit() {
    fitPrintoutToWindow();
    window.addEventListener("resize", fitPrintoutToWindow);
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(fitPrintoutToWindow).observe(getPrintout());
    }
  }
  function flattenParagraphsSections(printout) {
    const paragraphsSections = printout.querySelectorAll("section.paragraphs");
    paragraphsSections.forEach((section) => {
      const parent = section.parentNode;
      const heading = section.querySelector(":scope > .heading");
      if (heading) {
        heading.classList.add("paragraphs-heading");
      }
      while (section.firstChild) {
        parent.insertBefore(section.firstChild, section);
      }
      parent.removeChild(section);
    });
  }
  function waitForImages(container, timeoutMs = 5e3) {
    const images = container.querySelectorAll("img");
    const promises = [];
    for (const img of images) {
      if (!img.complete) {
        promises.push(new Promise((resolve) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
        }));
      }
    }
    if (promises.length === 0) return Promise.resolve();
    return Promise.race([
      Promise.all(promises),
      new Promise((resolve) => setTimeout(resolve, timeoutMs))
    ]);
  }
  async function withIframesDetached(fn) {
    const printout = getPrintout();
    const parked = [];
    if (printout) {
      printout.querySelectorAll("iframe").forEach((iframe) => {
        const rect = layoutRect(iframe);
        const placeholder = document.createElement("div");
        placeholder.className = "iframe-placeholder";
        placeholder.style.width = rect.width + "px";
        placeholder.style.height = rect.height + "px";
        placeholder.style.display = getComputedStyle(iframe).display;
        iframe.parentNode.insertBefore(placeholder, iframe);
        iframe.remove();
        parked.push({ iframe, placeholder });
      });
    }
    try {
      return await fn();
    } finally {
      parked.forEach(({ iframe, placeholder }) => {
        placeholder.parentNode.insertBefore(iframe, placeholder);
        placeholder.remove();
      });
    }
  }
  function isWorkspaceRow(elem) {
    return elem.classList.contains("workspace") || elem.classList.contains("workspace-container");
  }
  function isVisibleWorkspaceRow(elem) {
    return isWorkspaceRow(elem) && !elem.classList.contains("hidden");
  }
  function openingWorkspaceIndex(rows, k) {
    const suppressing = anySolutionShown();
    for (let i = k; i < rows.length; i++) {
      const row = rows[i];
      const hidden = row.classList.contains("hidden");
      if (isWorkspaceRow(row)) {
        if (hidden && suppressing) continue;
        return i;
      }
      if (!hidden) return -1;
    }
    return -1;
  }
  function workspaceDivsIn(elem) {
    if (elem.classList.contains("workspace")) {
      return [elem];
    }
    return [...elem.querySelectorAll(".workspace")];
  }
  function flattenTasksIn(container) {
    for (const child of [...container.children]) {
      if (child.classList.contains("sidebyside")) {
        continue;
      }
      const tasks = [...child.querySelectorAll(".task, .conclusion")].filter((el2) => !el2.closest(".sidebyside"));
      if (tasks.length === 0) continue;
      for (const task of tasks) {
        const parent = task.parentElement;
        const grandparent = parent.parentElement;
        if (grandparent && grandparent.classList.contains("task")) {
          task.classList.add("subsubtask");
        } else if (parent.classList.contains("task")) {
          task.classList.add("subtask");
        }
      }
      for (let i = tasks.length - 1; i >= 0; i--) {
        container.insertBefore(tasks[i], child.nextSibling);
      }
    }
  }
  function flattenIntroductionsIn(container) {
    for (const child of [...container.children]) {
      if (child.classList.contains("sidebyside")) {
        continue;
      }
      const isTopLevelIntroduction = child.classList.contains("introduction");
      const introductions = isTopLevelIntroduction ? [child] : [...child.querySelectorAll(".introduction")].filter((intro) => !intro.closest(".sidebyside"));
      let insertionAnchor = child;
      introductions.forEach((intro) => {
        const introParent = intro.parentNode;
        const introChildren = [...intro.children];
        if (introChildren.length === 0) {
          intro.remove();
          return;
        }
        introParent.insertBefore(introChildren[0], intro);
        const anchor = intro === child ? introChildren[0] : insertionAnchor;
        for (let i = introChildren.length - 1; i >= 1; i--) {
          container.insertBefore(introChildren[i], anchor.nextSibling);
        }
        intro.remove();
        insertionAnchor = introChildren[introChildren.length - 1];
      });
    }
  }
  var DEPTH_CLASSES = ["subtask", "subsubtask", "subsubsubtask"];
  function depthClassForRowOut(owner) {
    if (owner.classList.contains("subsubtask")) return "subsubsubtask";
    if (owner.classList.contains("subtask")) return "subsubtask";
    if (owner.classList.contains("task")) return "subtask";
    return null;
  }
  function moveDepthClass(from, to) {
    for (const cls of DEPTH_CLASSES) {
      if (from.classList.contains(cls)) {
        from.classList.remove(cls);
        to.classList.add(cls);
      }
    }
  }
  var blockGroupSeq = 0;
  function flattenSolutionsIn(container) {
    for (const child of [...container.children]) {
      if (child.classList.contains("sidebyside") || child.classList.contains("solutions")) {
        continue;
      }
      const solutionsBlocks = [...child.querySelectorAll(".solutions")].filter((solutions) => !solutions.closest(".sidebyside"));
      let insertionAnchor = child;
      solutionsBlocks.forEach((solutions) => {
        const owner = solutions.parentElement;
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
        const workspace = owner.querySelector(":scope > .workspace");
        if (workspace) {
          container.insertBefore(workspace, insertionAnchor.nextSibling);
          if (depthClass) {
            workspace.classList.add(depthClass);
          }
          insertionAnchor = workspace;
        }
        const questionRow = owner === child ? child : null;
        const anchors = [questionRow, ...solChildren].filter((el2) => el2 && el2.parentElement === container);
        if (anchors.length === 0) return;
        for (const el2 of [...anchors, workspace]) {
          if (el2 && el2.parentElement === container) {
            el2.dataset.blockGroup = group;
          }
        }
      });
    }
  }
  function setInitialWorkspaceHeights() {
    const workspaces = document.querySelectorAll(".workspace");
    workspaces.forEach((ws) => {
      ws.style.height = ws.getAttribute("data-space") || "0px";
      ws.setAttribute("contenteditable", "true");
    });
  }
  function adjustPrintoutPages(margins) {
    console.log("*** Adjusting printout pages.");
    const printout = getPrintout();
    if (!printout) {
      console.warn("No printout found, exiting adjustPrintoutPages.");
      return;
    }
    const pages = printout.querySelectorAll(".onepage");
    if (pages.length === 0) {
      console.warn("No pages found in printout, exiting adjustPrintoutPages.");
      return;
    }
    const firstPage = pages[0];
    const lastPage = pages[pages.length - 1];
    const pageFirstChild = firstPage.firstChild;
    let currentChild = printout.firstChild;
    while (currentChild && currentChild !== firstPage) {
      const nextChild2 = currentChild.nextSibling;
      firstPage.insertBefore(currentChild, pageFirstChild);
      currentChild = nextChild2;
    }
    let nextChild = lastPage.nextSibling;
    while (nextChild) {
      const tempChild = nextChild;
      nextChild = nextChild.nextSibling;
      lastPage.appendChild(tempChild);
    }
    const contentHeight = 1056 - (margins.top + margins.bottom);
    pages.forEach((page) => {
      flattenTasksIn(page);
      flattenIntroductionsIn(page);
      flattenSolutionsIn(page);
      flattenOversizedListsIn(page, contentHeight);
      flattenOversizedBlocksIn(page, contentHeight);
    });
    console.log("Moved all content before the first page and after the last page into the respective pages, and split nested tasks, introductions, solutions, and oversized lists and blocks for independent repagination.");
    planPageGroups(margins);
  }
  function hasPageGroups() {
    const printout = getPrintout();
    return !!(printout && printout.querySelector(":scope > .onepage[data-pages]"));
  }
  function planPageGroups(margins) {
    const printout = getPrintout();
    if (!printout) return;
    const contentHeight = conservativePageBox(margins).contentHeight;
    const authoredPages = [...printout.querySelectorAll(":scope > .onepage[data-pages]")];
    authoredPages.forEach((page) => {
      const requested = page.dataset.pages;
      const pageCount = requested === "multiple" ? void 0 : parseInt(requested, 10);
      if (requested !== "multiple" && !(pageCount > 1)) {
        return;
      }
      [...page.children].filter(isPageFurnitureEl).forEach((el2) => el2.remove());
      const { blockList, footnoteChrome } = measureRows(printout, [...page.children], margins);
      const pageBreaks = findPageBreaks(blockList, contentHeight, {
        allowSqueeze: anySolutionShown(),
        footnoteChrome,
        pageCount
      });
      const groupPages = buildPages(blockList, pageBreaks);
      if (groupPages.length === 0) {
        return;
      }
      groupPages.forEach((groupPage, i) => {
        if (i === 0) {
          if (page.id) groupPage.id = page.id;
          groupPage.dataset.pages = requested;
        } else {
          groupPage.classList.add("page-continuation");
        }
      });
      page.replaceWith(...groupPages);
      console.log("Laid out an authored page on", groupPages.length, "sheets; requested:", requested);
    });
  }
  function foldPageGroups(margins) {
    const printout = getPrintout();
    if (!printout) return;
    collapseSpilloverPages(margins);
    const pages = [...printout.querySelectorAll(":scope > .onepage")];
    for (let i = pages.length - 1; i >= 1; i--) {
      const page = pages[i];
      if (!page.classList.contains("page-continuation")) continue;
      const contentChildren = [...page.children].filter((c) => !isPageFurnitureEl(c));
      appendPageContent(pages[i - 1], contentChildren);
      page.remove();
    }
  }
  function replanPageGroups(margins) {
    foldPageGroups(margins);
    planPageGroups(margins);
    getPrintout().querySelectorAll(":scope > .onepage").forEach((page) => {
      [...page.children].filter(isPageFurnitureEl).forEach((el2) => el2.remove());
    });
    addHeadersAndFootersToPrintout();
  }
  function conservativePageBox(margins) {
    return {
      paperWidth: 794,
      // A4 is narrower than Letter's 816
      contentHeight: 1056 - (margins.top + margins.bottom)
      // in pixels
    };
  }
  function measureRows(printout, rows, margins) {
    const { paperWidth: conservativePaperWidth, contentHeight: conservativeContentHeight } = conservativePageBox(margins);
    printout.style.width = conservativePaperWidth + "px";
    setInitialWorkspaceHeights(printout);
    const measuringPage = document.createElement("section");
    measuringPage.classList.add("onepage");
    measuringPage.style.width = conservativePaperWidth + "px";
    measuringPage.style.height = "auto";
    printout.appendChild(measuringPage);
    rows.forEach((row) => measuringPage.appendChild(row));
    const listsSplit = flattenOversizedListsIn(measuringPage, conservativeContentHeight);
    const blocksSplit = flattenOversizedBlocksIn(measuringPage, conservativeContentHeight);
    if (listsSplit || blocksSplit) {
      rows = [...measuringPage.children];
    }
    const footnoteMetrics = measureFootnotes(rows, measuringPage);
    let blockList = [];
    for (const row of rows) {
      let blockHeight = getElementTotalHeight(row);
      if (row.offsetHeight === 0 && !row.classList.contains("hidden")) {
        console.log("Skipping row with zero height:", row);
        continue;
      }
      let totalWorkspaceHeight = 0;
      let squeezableHeight = 0;
      if (workspaceDivsIn(row).length > 0) {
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
        // never split out of anything.
        group: row.dataset.blockGroup,
        // A row that *is* a hoisted workspace, as opposed to one that
        // merely contains a workspace nested inside it.  Such a row is
        // pure blank writing space, so it must never be what a page
        // opens with -- see findPageBreaks().  Suppressed writing space
        // does not count; see isVisibleWorkspaceRow().
        isWorkspace: isVisibleWorkspaceRow(row),
        // A currently-hidden hint/answer/solution (see above), which shows
        // nothing, so a page cannot be said to open with it -- see
        // findPageBreaks().
        hidden: row.classList.contains("hidden"),
        // How much room this row's own footnotes will take at the foot of
        // whichever page it lands on.  Charged to the row rather than to
        // the page because that is what makes the cost move with the row:
        // the DP in findPageBreaks() then accumulates it over exactly the
        // rows a candidate page holds, with no circularity to resolve.
        footnoteHeight: footnoteMetrics.heights.get(row) || 0
      });
    }
    measuringPage.remove();
    printout.style.width = "";
    return { blockList, footnoteChrome: footnoteMetrics.chrome };
  }
  function buildPages(blockList, pageBreaks) {
    const pages = [];
    for (let i = 0; i < pageBreaks.length; i++) {
      const pageDiv = document.createElement("section");
      pageDiv.classList.add("onepage");
      const start = pageBreaks[i - 1] || 0;
      const end = pageBreaks[i];
      for (let j = start; j < end; j++) {
        pageDiv.appendChild(blockList[j].elem);
      }
      pages.push(pageDiv);
    }
    return pages;
  }
  function createPrintoutPages(margins) {
    console.log("*** Creating printout pages with margins:", margins);
    const printout = getPrintout();
    if (!printout) {
      console.warn("No printout found, exiting createPrintoutPages.");
      return;
    }
    flattenTasksIn(printout);
    flattenIntroductionsIn(printout);
    flattenSolutionsIn(printout);
    const { blockList, footnoteChrome } = measureRows(printout, [...printout.children], margins);
    const pageBreaks = findPageBreaks(blockList, conservativePageBox(margins).contentHeight, {
      allowSqueeze: anySolutionShown(),
      footnoteChrome
    });
    const pages = buildPages(blockList, pageBreaks);
    pages.forEach((pageDiv, i) => {
      if (i === 0) {
        pageDiv.classList.add("firstpage");
      }
      if (i === pages.length - 1) {
        pageDiv.classList.add("lastpage");
      }
      printout.appendChild(pageDiv);
    });
    for (const child of [...printout.children]) {
      if (!child.classList.contains("onepage")) {
        console.log("Removing old child not in a page:", child);
        printout.removeChild(child);
      }
    }
  }
  function getPageContentBottom(page) {
    const pRect = layoutRect(page);
    const paddingBottom = parseFloat(getComputedStyle(page).paddingBottom) || 0;
    return pRect.bottom - paddingBottom;
  }
  function pageOverflows() {
    const pages = document.querySelectorAll(".onepage");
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
  function hideWidowedWorkspaces() {
    const printout = getPrintout();
    if (!printout) return;
    const stranding = anySolutionShown();
    printout.querySelectorAll(".workspace, .workspace-container").forEach((ws) => ws.classList.remove("hidden"));
    printout.querySelectorAll(":scope > .onepage").forEach((page) => {
      const rows = [...page.children].filter((c) => !isPageFurnitureEl(c));
      const questionGroupsOnPage = new Set(
        rows.filter((r) => !isWorkspaceRow(r)).map((r) => r.dataset.blockGroup).filter(Boolean)
      );
      for (const row of rows) {
        if (!isWorkspaceRow(row) || !row.dataset.blockGroup) continue;
        if (stranding && !questionGroupsOnPage.has(row.dataset.blockGroup)) {
          console.log("Hiding workspace stranded from its question:", row);
          row.classList.add("hidden");
        }
      }
    });
  }
  function adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute = false }) {
    const squeezed = adjustWorkspaceToFitPage({ paperSize, margins });
    const squeezedTooFar = squeezed && holdsAuthoredWorkspace();
    if (pageOverflows() || squeezedTooFar) {
      if (fullRecompute) {
        resetPrintoutPagination(margins);
      } else {
        if (squeezedTooFar) {
          setInitialWorkspaceHeights();
        }
        addSpilloverPages(margins);
      }
      adjustWorkspaceToFitPage({ paperSize, margins });
    }
    hideWidowedWorkspaces();
  }
  function unwrapOnepages() {
    const printout = getPrintout();
    if (!printout) return;
    const pages = [...printout.querySelectorAll(":scope > .onepage")];
    pages.forEach((page) => {
      [...page.children].filter(isPageFurnitureEl).forEach((el2) => el2.remove());
      while (page.firstChild) {
        printout.insertBefore(page.firstChild, page);
      }
      printout.removeChild(page);
    });
  }
  function resetPrintoutPagination(margins) {
    unwrapOnepages();
    createPrintoutPages(margins);
    addHeadersAndFootersToPrintout();
  }
  function isPageTailEl(el2) {
    return el2.classList.contains("footnotes") || el2.classList.contains("first-page-footer") || el2.classList.contains("running-footer");
  }
  function isPageFurnitureEl(el2) {
    return el2.classList.contains("first-page-header") || el2.classList.contains("running-header") || isPageTailEl(el2);
  }
  function isLegalSplit(contentChildren, index) {
    const row = contentChildren[index];
    const prev = contentChildren[index - 1];
    const opensWithWorkspace = openingWorkspaceIndex(contentChildren, index) !== -1;
    const splitsGroup = !!(row.dataset.blockGroup && row.dataset.blockGroup === prev.dataset.blockGroup);
    return !opensWithWorkspace && !splitsGroup;
  }
  function addSpilloverPages(margins) {
    const printout = getPrintout();
    if (!printout) return;
    printout.querySelectorAll(":scope > .onepage > .footnotes").forEach((block) => {
      block.style.marginTop = "";
    });
    let pages = [...printout.querySelectorAll(":scope > .onepage")];
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const contentChildren = [...page.children].filter((c) => !isPageFurnitureEl(c));
      const footnotes = [...page.children].find((c) => c.classList.contains("footnotes"));
      const contentBottom = getPageContentBottom(page) - (footnotes ? getElementTotalHeight(footnotes) : 0);
      let overflowStartIndex = -1;
      for (let j = 0; j < contentChildren.length; j++) {
        const r = layoutRect(contentChildren[j]);
        if (r.bottom > contentBottom + 1) {
          overflowStartIndex = j;
          break;
        }
      }
      if (overflowStartIndex === -1) continue;
      if (overflowStartIndex === 0) {
        if (contentChildren.length <= 1) continue;
        overflowStartIndex = 1;
        let opening = openingWorkspaceIndex(contentChildren, overflowStartIndex);
        while (opening !== -1) {
          overflowStartIndex = opening + 1;
          opening = openingWorkspaceIndex(contentChildren, overflowStartIndex);
        }
        if (overflowStartIndex >= contentChildren.length) continue;
      } else {
        let candidate = overflowStartIndex;
        while (candidate > 0 && !isLegalSplit(contentChildren, candidate)) {
          candidate--;
        }
        if (candidate > 0) {
          overflowStartIndex = candidate;
        } else {
          candidate = overflowStartIndex + 1;
          while (candidate < contentChildren.length && !isLegalSplit(contentChildren, candidate)) {
            candidate++;
          }
          if (candidate >= contentChildren.length) {
            continue;
          }
          overflowStartIndex = candidate;
        }
      }
      const overflowElems = contentChildren.slice(overflowStartIndex);
      const newPage = document.createElement("section");
      newPage.classList.add("onepage", "spillover");
      if (page.classList.contains("lastpage")) {
        page.classList.remove("lastpage");
        newPage.classList.add("lastpage");
      }
      overflowElems.forEach((el2) => newPage.appendChild(el2));
      page.parentNode.insertBefore(newPage, page.nextSibling);
      [...page.children].filter(isPageFurnitureEl).forEach((hf) => hf.remove());
      pages.splice(i + 1, 0, newPage);
    }
    printout.querySelectorAll(":scope > .onepage").forEach((p) => {
      [...p.children].filter(isPageFurnitureEl).forEach((hf) => hf.remove());
    });
    addHeadersAndFootersToPrintout();
  }
  function appendPageContent(page, children2) {
    const tail = [...page.children].find(isPageTailEl);
    children2.forEach((c) => page.insertBefore(c, tail || null));
  }
  function collapseSpilloverPages(margins) {
    const printout = getPrintout();
    if (!printout) return;
    const pages = [...printout.querySelectorAll(":scope > .onepage")];
    for (let i = pages.length - 1; i >= 1; i--) {
      const page = pages[i];
      if (!page.classList.contains("spillover")) continue;
      const prevPage = pages[i - 1];
      const contentChildren = [...page.children].filter((c) => !isPageFurnitureEl(c));
      appendPageContent(prevPage, contentChildren);
      if (page.classList.contains("lastpage")) {
        prevPage.classList.add("lastpage");
      }
      page.remove();
    }
    printout.querySelectorAll(":scope > .onepage").forEach((p) => {
      [...p.children].filter(isPageFurnitureEl).forEach((hf) => hf.remove());
    });
    addHeadersAndFootersToPrintout();
  }
  function isListChunkStart(elem, list) {
    return list.tagName === "DL" ? elem.tagName === "DT" : elem.tagName === "LI";
  }
  function isListEl(elem) {
    return elem.tagName === "OL" || elem.tagName === "UL" || elem.tagName === "DL";
  }
  function splittableListsIn(row) {
    const candidates = isListEl(row) ? [row] : [...row.querySelectorAll("ol, ul, dl")];
    return candidates.filter(
      (list) => !list.closest(".sidebyside") && !(list !== row && list.parentElement.closest("ol, ul, dl")) && ![...list.classList].some((cls) => /^cols\d+$/.test(cls))
    );
  }
  function hoistListOut(container, child, list) {
    const isRowItself = list === child;
    const depthClass = isRowItself ? null : depthClassForRowOut(child);
    const tail = [];
    for (let node = list; node !== child; node = node.parentElement) {
      for (let sib = node.nextElementSibling; sib; sib = sib.nextElementSibling) {
        tail.push(sib);
      }
    }
    const pieces = [];
    let piece = null;
    let itemNumber = parseInt(list.getAttribute("start"), 10) || 1;
    for (const item of [...list.children]) {
      if (isListChunkStart(item, list) || piece === null) {
        piece = document.createElement(list.tagName);
        piece.className = list.className;
        piece.classList.add("split-list");
        if (list.tagName === "OL") {
          piece.setAttribute("start", String(itemNumber));
        }
        itemNumber++;
        pieces.push(piece);
      }
      piece.appendChild(item);
    }
    if (pieces.length === 0) return;
    list.parentNode.insertBefore(pieces[0], list);
    list.remove();
    if (!isRowItself) {
      child.classList.add("split-block");
    }
    let anchor = isRowItself ? pieces[0] : child;
    for (const row of [...pieces.slice(1), ...tail]) {
      container.insertBefore(row, anchor.nextSibling);
      if (depthClass) {
        row.classList.add(depthClass);
      }
      anchor = row;
    }
  }
  function flattenOversizedListsIn(container, pageHeight) {
    let split = false;
    for (const child of [...container.children]) {
      if (getElementTotalHeight(child) <= pageHeight) continue;
      const lists = splittableListsIn(child);
      if (lists.length === 0) continue;
      for (let i = lists.length - 1; i >= 0; i--) {
        hoistListOut(container, child, lists[i]);
      }
      split = true;
    }
    return split;
  }
  var SPLITTABLE_BLOCK_SELECTOR = "article, .born-hidden-knowl, .born-hidden-knowl > div, .solution-like, .knowl__content, .para.logical, ol, ul, dl";
  function isSplittableBlock(element) {
    return element.matches(SPLITTABLE_BLOCK_SELECTOR) && !element.closest(".sidebyside") && ![...element.classList].some((className) => /^cols\d+$/.test(className)) && ![...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== "");
  }
  function getUnsqueezableHeight(element) {
    return getElementTotalHeight(element) - getElemSqueezableHeight(element);
  }
  function measureAsShown(row, measure) {
    const solutionTypes = ".hint, .answer, .solution";
    const hidden = row.matches(solutionTypes) ? [row, ...row.querySelectorAll(solutionTypes)].filter((element) => element.classList.contains("hidden")) : [];
    hidden.forEach((element) => element.classList.remove("hidden"));
    try {
      return measure();
    } finally {
      hidden.forEach((element) => element.classList.add("hidden"));
    }
  }
  function blockUnitsIn(element, pageHeight) {
    const units = [];
    for (const child of element.children) {
      if (getUnsqueezableHeight(child) > pageHeight && isSplittableBlock(child)) {
        units.push(...blockUnitsIn(child, pageHeight));
      } else {
        units.push(child);
      }
    }
    return units;
  }
  function isHeading(element) {
    return /^H[1-6]$/.test(element.tagName) || element.classList.contains("heading");
  }
  function blockPiecesFrom(units) {
    const pieces = [];
    let leading = [];
    for (const unit of units) {
      const invisible = unit.offsetHeight === 0;
      if (isHeading(unit) || invisible && (pieces.length === 0 || leading.length > 0)) {
        leading.push(unit);
      } else if ((invisible || isWorkspaceRow(unit) || unit.tagName === "DD") && pieces.length > 0 && leading.length === 0) {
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
  function partialCopyOf(element) {
    const copy = element.cloneNode(false);
    copy.removeAttribute("id");
    delete copy.dataset.blockGroup;
    return copy;
  }
  function hoistBlockPiecesOut(container, row, pieces) {
    row.classList.add("split-block");
    const itemNumbers = /* @__PURE__ */ new Map();
    const orderedLists = [...row.querySelectorAll("ol")];
    if (row.tagName === "OL") {
      orderedLists.push(row);
    }
    for (const list of orderedLists) {
      let itemNumber = parseInt(list.getAttribute("start"), 10) || 1;
      for (const item of list.children) {
        if (item.tagName === "LI") {
          itemNumbers.set(item, itemNumber++);
        }
      }
    }
    const authoredMargins = /* @__PURE__ */ new Map();
    for (const unit of pieces.flat()) {
      const style = getComputedStyle(unit);
      authoredMargins.set(unit, { top: style.marginTop, bottom: style.marginBottom });
    }
    const emptied = /* @__PURE__ */ new Set();
    const lastPartOf = /* @__PURE__ */ new Map();
    const firstCopyOf = /* @__PURE__ */ new Map();
    const continuationOf = (element) => {
      const previousPart = lastPartOf.get(element) || element;
      const copy = partialCopyOf(previousPart);
      previousPart.style.marginBottom = "0";
      previousPart.style.paddingBottom = "0";
      copy.style.marginTop = "0";
      copy.style.paddingTop = "0";
      lastPartOf.set(element, copy);
      if (!firstCopyOf.has(element)) {
        firstCopyOf.set(element, copy);
      }
      return copy;
    };
    let anchor = row;
    for (const piece of pieces.slice(1)) {
      const copies = /* @__PURE__ */ new Map();
      const continuation = continuationOf(row);
      continuation.classList.add("split-continuation");
      copies.set(row, continuation);
      const copyOf = (element) => {
        if (!copies.has(element)) {
          const copy = continuationOf(element);
          copyOf(element.parentElement).appendChild(copy);
          copies.set(element, copy);
        }
        return copies.get(element);
      };
      for (const unit of piece) {
        const parent = unit.parentElement;
        copyOf(parent).appendChild(unit);
        emptied.add(parent);
      }
      for (const copy of copies.values()) {
        const firstItem = copy.firstElementChild;
        if (copy.tagName === "OL" && firstItem && itemNumbers.has(firstItem)) {
          copy.setAttribute("start", String(itemNumbers.get(firstItem)));
        }
      }
      container.insertBefore(continuation, anchor.nextSibling);
      anchor = continuation;
    }
    for (const element of emptied) {
      let node = element;
      while (node && node !== row && node.parentElement && node.children.length === 0 && node.textContent.trim() === "") {
        const parent = node.parentElement;
        node.remove();
        if (firstCopyOf.has(node)) {
          firstCopyOf.get(node).style.marginTop = node.style.marginTop;
          firstCopyOf.get(node).style.paddingTop = node.style.paddingTop;
        }
        node = parent;
      }
    }
    for (const [unit, authored] of authoredMargins) {
      const style = getComputedStyle(unit);
      if (style.marginTop !== authored.top) {
        unit.style.marginTop = authored.top;
      }
      if (style.marginBottom !== authored.bottom) {
        unit.style.marginBottom = authored.bottom;
      }
    }
  }
  function flattenOversizedBlocksIn(container, pageHeight) {
    let split = false;
    for (const child of [...container.children]) {
      if (!isSplittableBlock(child)) continue;
      const pieces = measureAsShown(child, () => {
        if (getUnsqueezableHeight(child) <= pageHeight) return [];
        return blockPiecesFrom(blockUnitsIn(child, pageHeight));
      });
      if (pieces.length < 2) continue;
      hoistBlockPiecesOut(container, child, pieces);
      split = true;
    }
    return split;
  }
  function footnoteDetailsIn(root) {
    return [...root.querySelectorAll("details.ptx-footnote")].filter((fn) => !fn.closest(".hidden"));
  }
  function footnoteMark(details) {
    const sup = details.querySelector(".ptx-footnote__number sup");
    return sup ? sup.textContent.trim() : "";
  }
  function buildFootnoteItem(details) {
    const item = document.createElement("div");
    item.classList.add("footnote-item");
    const number = document.createElement("sup");
    number.classList.add("footnote-item__number");
    number.textContent = footnoteMark(details);
    item.appendChild(number);
    const contents = details.querySelector(".ptx-footnote__contents");
    if (contents) {
      const clone = contents.cloneNode(true);
      clone.removeAttribute("id");
      clone.querySelectorAll("[id]").forEach((el2) => el2.removeAttribute("id"));
      clone.classList.remove("ptx-footnote__contents");
      clone.classList.add("footnote-item__contents");
      item.appendChild(clone);
    }
    return item;
  }
  function buildFootnotesBlock(detailsList) {
    const block = document.createElement("div");
    block.classList.add("footnotes");
    detailsList.forEach((details) => block.appendChild(buildFootnoteItem(details)));
    return block;
  }
  function rebuildFootnotes() {
    const printout = getPrintout();
    if (!printout) return;
    printout.querySelectorAll(":scope > .onepage > .footnotes").forEach((block) => block.remove());
    printout.querySelectorAll(":scope > .onepage").forEach((page) => {
      const notes = footnoteDetailsIn(page);
      if (notes.length === 0) return;
      appendPageContent(page, [buildFootnotesBlock(notes)]);
    });
  }
  function measureFootnotes(rows, measuringPage) {
    const heights = /* @__PURE__ */ new Map();
    const owners = [];
    for (const row of rows) {
      for (const details of footnoteDetailsIn(row)) {
        owners.push({ details, row });
      }
    }
    if (owners.length === 0) return { heights, chrome: 0 };
    const probe = buildFootnotesBlock(owners.map((o) => o.details));
    measuringPage.appendChild(probe);
    let itemTotal = 0;
    [...probe.children].forEach((item, i) => {
      const height = getElementTotalHeight(item);
      itemTotal += height;
      const row = owners[i].row;
      heights.set(row, (heights.get(row) || 0) + height);
    });
    const chrome = Math.max(0, getElementTotalHeight(probe) - itemTotal);
    probe.remove();
    return { heights, chrome };
  }
  function markBlankHeaderFooterBox(box) {
    box.classList.toggle("blank", box.textContent.trim() === "" && !box.querySelector("img"));
  }
  function addHeadersAndFootersToPrintout() {
    const printout = getPrintout();
    if (!printout) {
      console.warn("No printout found, exiting addHeadersAndFootersToPrintout.");
      return;
    }
    rebuildFootnotes();
    const pages = printout.querySelectorAll(".onepage");
    pages.forEach((page, index) => {
      const isFirstPage = index === 0;
      const headerClass = isFirstPage ? "first-page-header" : "running-header";
      const footerClass = isFirstPage ? "first-page-footer" : "running-footer";
      const headerDiv = document.createElement("div");
      headerDiv.classList.add(headerClass);
      if (localStorage.getItem(`print-${headerClass}`) !== "true") {
        headerDiv.classList.add("hidden");
      }
      headerDiv.innerHTML = `<div class="header-left" contenteditable="true"></div><div class="header-center" contenteditable="true"></div><div class="header-right" contenteditable="true"></div>`;
      page.insertBefore(headerDiv, page.firstChild);
      const footerDiv = document.createElement("div");
      footerDiv.classList.add(footerClass);
      if (localStorage.getItem(`print-${footerClass}`) !== "true") {
        footerDiv.classList.add("hidden");
      }
      footerDiv.innerHTML = `<div class="footer-left" contenteditable="true"></div><div class="footer-center" contenteditable="true"></div><div class="footer-right" contenteditable="true"></div>`;
      page.appendChild(footerDiv);
    });
    const headerFooterKeys = ["header-first-left", "header-first-center", "header-first-right", "footer-first-left", "footer-first-center", "footer-first-right", "header-running-left", "header-running-center", "header-running-right", "footer-running-left", "footer-running-center", "footer-running-right"];
    const headerFooterContent = {};
    headerFooterKeys.forEach((key) => {
      headerFooterContent[key] = localStorage.getItem(key) || printout.getAttribute(`data-${key}`) || "";
    });
    document.querySelector(".first-page-header").querySelector(".header-left").innerHTML = headerFooterContent["header-first-left"];
    document.querySelector(".first-page-header").querySelector(".header-center").innerHTML = headerFooterContent["header-first-center"];
    document.querySelector(".first-page-header").querySelector(".header-right").innerHTML = headerFooterContent["header-first-right"];
    document.querySelector(".first-page-footer").querySelector(".footer-left").innerHTML = headerFooterContent["footer-first-left"];
    document.querySelector(".first-page-footer").querySelector(".footer-center").innerHTML = headerFooterContent["footer-first-center"];
    document.querySelector(".first-page-footer").querySelector(".footer-right").innerHTML = headerFooterContent["footer-first-right"];
    document.querySelectorAll(".running-header").forEach((headerDiv) => {
      headerDiv.querySelector(".header-left").innerHTML = headerFooterContent["header-running-left"];
      headerDiv.querySelector(".header-center").innerHTML = headerFooterContent["header-running-center"];
      headerDiv.querySelector(".header-right").innerHTML = headerFooterContent["header-running-right"];
    });
    document.querySelectorAll(".running-footer").forEach((footerDiv) => {
      footerDiv.querySelector(".footer-left").innerHTML = headerFooterContent["footer-running-left"];
      footerDiv.querySelector(".footer-center").innerHTML = headerFooterContent["footer-running-center"];
      footerDiv.querySelector(".footer-right").innerHTML = headerFooterContent["footer-running-right"];
    });
    headerFooterKeys.forEach((key) => {
      const selectorMap = {
        "header-first-left": ".first-page-header .header-left",
        "header-first-center": ".first-page-header .header-center",
        "header-first-right": ".first-page-header .header-right",
        "footer-first-left": ".first-page-footer .footer-left",
        "footer-first-center": ".first-page-footer .footer-center",
        "footer-first-right": ".first-page-footer .footer-right",
        "header-running-left": ".running-header .header-left",
        "header-running-center": ".running-header .header-center",
        "header-running-right": ".running-header .header-right",
        "footer-running-left": ".running-footer .footer-left",
        "footer-running-center": ".running-footer .footer-center",
        "footer-running-right": ".running-footer .footer-right"
      };
      const elements = document.querySelectorAll(selectorMap[key]);
      elements.forEach((elem) => {
        markBlankHeaderFooterBox(elem);
        elem.addEventListener("input", () => {
          localStorage.setItem(key, elem.innerHTML);
          markBlankHeaderFooterBox(elem);
        });
      });
    });
  }
  function workspaceChangeFor(room) {
    return room - 1;
  }
  function adjustWorkspaceToFitPage({ paperSize, margins }) {
    console.log("*** Adjusting workspace to fit page size:", paperSize, "with margins:", margins);
    const highlightWorkspaceCheckbox = document.getElementById("highlight-workspace-checkbox");
    const wasHighlighted = highlightWorkspaceCheckbox && highlightWorkspaceCheckbox.checked;
    if (wasHighlighted) {
      toggleWorkspaceHighlight(false);
    }
    let paperWidth, paperHeight;
    if (paperSize === "a4" || document.body.classList.contains("a4")) {
      console.log("Setting page size to A4");
      paperWidth = 794;
      paperHeight = 1122.5;
    } else {
      console.log("Setting page size to Letter");
      paperWidth = 816;
      paperHeight = 1056;
    }
    const paperContentHeight = paperHeight - (margins.top + margins.bottom);
    setInitialWorkspaceHeights();
    document.querySelectorAll(".onepage > .footnotes").forEach((block) => {
      block.style.marginTop = "";
    });
    let squeezed = false;
    const pages = document.querySelectorAll(".onepage");
    pages.forEach((page) => {
      console.log("Adjusting workspace height for page:", page);
      page.style.width = paperWidth + "px";
      const rows = page.children;
      let totalContentHeight = 0;
      let totalWorkspaceHeight = 0;
      for (const row of rows) {
        totalContentHeight += getElementTotalHeight(row);
        totalWorkspaceHeight += getElemWorkspaceHeight(row);
      }
      if (totalWorkspaceHeight === 0) {
        const footnotes = [...page.children].find((c) => c.classList.contains("footnotes"));
        if (footnotes) {
          const gap = getPageContentBottom(page) - layoutRect(footnotes).bottom - 1;
          if (gap > 0) {
            const baseMargin = parseFloat(getComputedStyle(footnotes).marginTop) || 0;
            footnotes.style.marginTop = baseMargin + gap + "px";
          }
        }
        console.log("No workspaces on this page, skipping workspace adjustment.");
        page.style.width = "";
        return;
      }
      const room = paperContentHeight - totalContentHeight;
      if (room < -1) {
        squeezed = true;
      }
      const extraHeight = workspaceChangeFor(room);
      console.log("Extra height to distribute across workspaces:", extraHeight, "px.");
      let scalableHeight = totalWorkspaceHeight;
      if (extraHeight < 0) {
        scalableHeight = 0;
        for (const row of rows) {
          scalableHeight += getElemSqueezableHeight(row);
        }
      }
      const workspaceAdjustmentFactor = scalableHeight > 0 ? Math.max(0, (scalableHeight + extraHeight) / scalableHeight) : 1;
      console.log("Workspace adjustment factor for page:", workspaceAdjustmentFactor);
      const pageWorkspaces = page.querySelectorAll(".workspace");
      pageWorkspaces.forEach((ws) => {
        const originalHeight = layoutRect(ws).height;
        const newHeight = originalHeight * workspaceAdjustmentFactor;
        ws.style.height = newHeight + "px";
      });
      page.style.width = "";
    });
    console.log("Set page sizes to content area of paper size.");
    if (wasHighlighted) {
      toggleWorkspaceHighlight(true);
    }
    return squeezed;
  }
  function getElementTotalHeight(elem) {
    if (elem.getClientRects().length === 0) {
      return 0;
    }
    const style = getComputedStyle(elem);
    const marginTop = parseFloat(style.marginTop);
    const marginBottom = parseFloat(style.marginBottom);
    const height = layoutRect(elem).height;
    return height + marginTop + marginBottom;
  }
  function getElemWorkspaceHeight(elem) {
    if (elem.classList.contains("sidebyside")) {
      const sbspanels = elem.querySelectorAll(".sbspanel");
      let max = 0;
      sbspanels.forEach((panel) => {
        const workspaces2 = panel.querySelectorAll(".workspace");
        let totalHeight2 = 0;
        workspaces2.forEach((workspace) => {
          const workspaceHeight = layoutRect(workspace).height;
          if (workspaceHeight) {
            totalHeight2 += workspaceHeight;
          }
        });
        if (totalHeight2 > max) {
          max = totalHeight2;
        }
      });
      return max;
    }
    let columns = 1;
    if (elem.classList.contains("exercisegroup")) {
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
    workspaces.forEach((ws) => {
      const workspaceHeight = layoutRect(ws).height;
      if (workspaceHeight) {
        totalHeight += workspaceHeight;
      }
    });
    return totalHeight / columns;
  }
  function getElemSqueezableHeight(elem) {
    if (!elem.classList.contains("sidebyside") && !elem.classList.contains("exercisegroup")) {
      return getElemWorkspaceHeight(elem);
    }
    const workspaces = [...elem.querySelectorAll(".workspace")];
    if (workspaces.length === 0) return 0;
    const heights = workspaces.map((ws) => ws.style.height);
    const full = layoutRect(elem).height;
    workspaces.forEach((ws) => {
      ws.style.height = "1px";
    });
    const emptied = layoutRect(elem).height;
    workspaces.forEach((ws, k) => {
      ws.style.height = heights[k];
    });
    return Math.max(0, full - emptied);
  }
  var GROUP_BREAK_PENALTY_PAGES = 1;
  var SQUEEZE_COST_SCALE = 0.25;
  var DEAD_SPACE_EXPONENT = 0.75;
  function anySolutionShown() {
    const printout = getPrintout();
    if (!printout) return false;
    return [...printout.querySelectorAll(".hint, .answer, .solution")].some((el2) => !el2.closest(".hidden"));
  }
  function deadSpaceCost(slack, pageHeight, isLastPage) {
    if (isLastPage) return 0;
    return pageHeight ** 2 * (slack / pageHeight) ** DEAD_SPACE_EXPONENT;
  }
  function pageCost({ pageHeight, naturalHeight, workspaceHeight, squeezableHeight, splitsGroup, allowSqueeze, squeezeIsForced, isLastPage }) {
    const groupPenalty = splitsGroup ? GROUP_BREAK_PENALTY_PAGES * pageHeight ** 2 : 0;
    if (naturalHeight <= pageHeight) {
      const slack = pageHeight - naturalHeight;
      if (workspaceHeight > 0) {
        return slack ** 2 + groupPenalty;
      }
      return deadSpaceCost(slack, pageHeight, isLastPage) + groupPenalty;
    }
    if (!allowSqueeze && !squeezeIsForced) {
      return Infinity;
    }
    const squeeze = naturalHeight - pageHeight;
    if (squeeze > squeezableHeight) {
      return Infinity;
    }
    return SQUEEZE_COST_SCALE * squeeze ** 2 + groupPenalty;
  }
  function findPageBreaks(rows, pageHeight, { allowSqueeze = false, footnoteChrome = 0, pageCount } = {}) {
    console.log("*** Finding page breaks for", rows.length, "rows with page height:", pageHeight);
    const options = { allowSqueeze, footnoteChrome };
    if (!pageCount) {
      return planPages(rows, pageHeight, options).pageBreaks;
    }
    if (pageCount <= rows.length) {
      const exact = planPages(rows, pageHeight, { ...options, pageCount });
      if (exact.feasible) {
        return exact.pageBreaks;
      }
    }
    return fixedPageCountFallback(rows, pageHeight, pageCount, options);
  }
  function fixedPageCountFallback(rows, pageHeight, pageCount, options) {
    const squeezed = { ...options, allowSqueeze: true };
    let plan = { feasible: false };
    for (let count = Math.min(pageCount, rows.length); !plan.feasible && count >= 1; count--) {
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
  function planPages(rows, pageHeight, { allowSqueeze = false, footnoteChrome = 0, pageCount } = {}) {
    let pageBreaks = [];
    const opensWithWorkspace = Array(rows.length + 1).fill(false);
    for (let k = rows.length - 1; k >= 0; k--) {
      opensWithWorkspace[k] = rows[k].hidden ? opensWithWorkspace[k + 1] : rows[k].isWorkspace;
    }
    const opensWithNothing = Array(rows.length + 1).fill(false);
    for (let k = rows.length - 1; k >= 0; k--) {
      opensWithNothing[k] = rows[k].hidden && (k === rows.length - 1 || opensWithNothing[k + 1]);
    }
    const illegalStart = (k) => opensWithWorkspace[k] || opensWithNothing[k];
    const nextLegalStart = (i) => {
      let k = i + 1;
      while (k < rows.length && illegalStart(k)) k++;
      return k;
    };
    const fillLayer = (minCost2, nextPageBreak2, restCost) => {
      for (let i = rows.length - 1; i >= 0; i--) {
        let cumulativeHeight = 0;
        let cumulativeWorkspaceHeight = 0;
        let cumulativeSqueezableHeight = 0;
        let cumulativeFootnoteHeight = 0;
        let tallestRow = 0;
        for (let j = i; j < rows.length; j++) {
          cumulativeHeight += rows[j].height;
          cumulativeWorkspaceHeight += rows[j].workspaceHeight;
          cumulativeSqueezableHeight += rows[j].squeezableHeight;
          cumulativeFootnoteHeight += rows[j].footnoteHeight || 0;
          const footnotesHeight = cumulativeFootnoteHeight > 0 ? cumulativeFootnoteHeight + footnoteChrome : 0;
          const rowWithNotes = rows[j].footnoteHeight ? rows[j].height + rows[j].footnoteHeight + footnoteChrome : rows[j].height;
          tallestRow = Math.max(tallestRow, rowWithNotes);
          const next = rows[j + 1];
          const thisPage = pageCost({
            pageHeight,
            naturalHeight: cumulativeHeight + footnotesHeight,
            workspaceHeight: cumulativeWorkspaceHeight,
            squeezableHeight: cumulativeSqueezableHeight,
            splitsGroup: !!(next && rows[j].group && rows[j].group === next.group),
            allowSqueeze,
            squeezeIsForced: tallestRow > pageHeight,
            isLastPage: j === rows.length - 1
          });
          if (thisPage === Infinity) {
            if (j === i) {
              console.log("Row", i, "exceeds page height by itself, setting as its own page.");
              nextPageBreak2[i] = nextLegalStart(i);
              minCost2[i] = pageCount ? restCost[nextPageBreak2[i]] : 0;
            }
            break;
          }
          if (illegalStart(j + 1)) continue;
          const cost = thisPage + restCost[j + 1];
          if (cost < minCost2[i]) {
            minCost2[i] = cost;
            nextPageBreak2[i] = j + 1;
          }
        }
        if (nextPageBreak2[i] === -1) {
          const end = nextLegalStart(i);
          nextPageBreak2[i] = end;
          minCost2[i] = restCost[end];
        }
      }
    };
    if (pageCount) {
      const noPages = Array(rows.length + 1).fill(Infinity);
      noPages[rows.length] = 0;
      const costs = [noPages];
      const breaks = [null];
      for (let p = 1; p <= pageCount; p++) {
        costs.push(Array(rows.length + 1).fill(Infinity));
        breaks.push(Array(rows.length).fill(-1));
        fillLayer(costs[p], breaks[p], costs[p - 1]);
      }
      if (rows.length === 0 || costs[pageCount][0] === Infinity) {
        return { pageBreaks, feasible: false };
      }
      let nextPage2 = 0;
      for (let p = pageCount; p >= 1; p--) {
        nextPage2 = breaks[p][nextPage2];
        pageBreaks.push(nextPage2);
      }
      return { pageBreaks, feasible: true };
    }
    let minCost = Array(rows.length + 1).fill(Infinity);
    minCost[rows.length] = 0;
    let nextPageBreak = Array(rows.length).fill(-1);
    fillLayer(minCost, nextPageBreak, minCost);
    let nextPage = 0;
    while (nextPage < rows.length) {
      pageBreaks.push(nextPageBreak[nextPage]);
      nextPage = nextPageBreak[nextPage];
    }
    return { pageBreaks, feasible: true };
  }
  function setPageGeometryCSS({ paperSize, margins }) {
    console.log("*** Setting page geometry CSS for paper size:", paperSize, "with margins:", margins);
    const existingStyle = document.getElementById("page-geometry-css");
    if (existingStyle) {
      existingStyle.remove();
    }
    let wsWidth = paperSize === "letter" ? "816px" : "794px";
    let wsHeight = paperSize === "letter" ? "1056px" : "1123px";
    const style = document.createElement("style");
    style.id = "page-geometry-css";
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
      document.body.classList.add("highlight-workspace");
      if (!document.querySelector(".workspace-container")) {
        console.log("adding original workspace divs");
        document.querySelectorAll(".workspace").forEach((workspace) => {
          const container = document.createElement("div");
          container.classList.add("workspace-container");
          container.style.position = "relative";
          const original = document.createElement("div");
          original.classList.add("original-workspace");
          const originalHeight = workspace.getAttribute("data-space") || "0px";
          original.setAttribute("title", "Author-specified workspace height (" + originalHeight + ")");
          original.style.height = originalHeight;
          original.style.position = "absolute";
          original.style.top = "0";
          original.style.left = "0";
          container.appendChild(original);
          if (workspace.dataset.blockGroup) {
            container.dataset.blockGroup = workspace.dataset.blockGroup;
          }
          moveDepthClass(workspace, container);
          workspace.parentNode.insertBefore(container, workspace);
          container.appendChild(workspace);
          if (original.offsetHeight > workspace.offsetHeight) {
            original.classList.add("warning");
          }
        });
      }
    } else {
      document.body.classList.remove("highlight-workspace");
      document.querySelectorAll(".workspace-container").forEach((container) => {
        const workspace = container.querySelector(".workspace");
        moveDepthClass(container, workspace);
        container.parentNode.insertBefore(workspace, container);
        container.remove();
      });
    }
  }
  function getPaperSize() {
    let paperSize = localStorage.getItem("papersize");
    if (paperSize) {
      return paperSize;
    } else {
      try {
        fetch("https://ipapi.co/json/").then((response) => response.json()).then((data) => {
          let continent = data && data.continent_code ? data.continent_code : "";
          paperSize = continent === "NA" || continent === "SA" ? "letter" : "a4";
          const radio = document.querySelector(`input[name="papersize"][value="${paperSize}"]`);
          if (radio) {
            radio.checked = true;
            localStorage.setItem("papersize", paperSize);
          }
          document.body.classList.remove("a4", "letter");
          document.body.classList.add(paperSize);
          console.log("Setting papersize to", paperSize);
        }).catch((err) => {
          throw err;
        });
      } catch (e) {
        const radio = document.querySelector(`input[name="papersize"][value="letter"]`);
        if (radio) radio.checked = true;
      }
    }
    return paperSize || "letter";
  }
  function flattenKnowledPrintout(details) {
    const content2 = details.querySelector(":scope > .knowl__content");
    if (!content2) {
      console.warn("Born-hidden printout has no knowl content; previewing as-is:", details);
      return details;
    }
    const heading = details.querySelector(":scope > summary > .heading");
    if (heading) {
      content2.insertBefore(heading, content2.firstChild);
    }
    content2.classList.remove("knowl__content");
    content2.id = details.id;
    details.replaceWith(content2);
    return content2;
  }
  document.addEventListener("click", (ev) => {
    const link = ev.target.closest("a.print-link");
    if (!link || !link.closest("summary")) return;
    ev.preventDefault();
    ev.stopPropagation();
    window.location.assign(link.href);
  });
  async function loadPrintout(printableSectionID) {
    const themeStylesheetLink = document.querySelector('link[rel="stylesheet"][href*="theme"]');
    const themeStylesheetHref = themeStylesheetLink ? themeStylesheetLink.getAttribute("href") : null;
    if (themeStylesheetHref) {
      const printStylesheetHref = themeStylesheetHref.replace(/theme.*\.css/, "print-worksheet.css");
      const printStylesheetLink = document.createElement("link");
      printStylesheetLink.setAttribute("rel", "stylesheet");
      printStylesheetLink.setAttribute("type", "text/css");
      const stylesheetSettled = new Promise((resolve) => {
        printStylesheetLink.addEventListener("load", resolve, { once: true });
        printStylesheetLink.addEventListener("error", resolve, { once: true });
      });
      printStylesheetLink.setAttribute("href", printStylesheetHref);
      themeStylesheetLink.after(printStylesheetLink);
      await stylesheetSettled;
      themeStylesheetLink.remove();
    }
    let printableSection = document.getElementById(printableSectionID);
    if (!printableSection) {
      console.error("No printable element found with ID:", printableSectionID);
      return;
    }
    if (printableSection.tagName === "DETAILS") {
      printableSection = flattenKnowledPrintout(printableSection);
    }
    printableSection.classList.add("printout");
    const ptxContent = document.querySelector(".ptx-content");
    const existingSections = ptxContent.querySelectorAll(":scope > section");
    existingSections.forEach((sec) => ptxContent.removeChild(sec));
    ptxContent.appendChild(printableSection);
  }
  function solutionTypeHiddenByDefault(solutionType) {
    return solutionType === "answer" || solutionType === "solution";
  }
  function solutionTypeHidden(solutionType) {
    const stored = localStorage.getItem(`hide-${solutionType}`);
    if (stored !== null) {
      return stored === "true";
    }
    return solutionTypeHiddenByDefault(solutionType);
  }
  async function rewriteSolutions() {
    var born_hidden_knowls = document.querySelectorAll(".printout details:not(.ptx-footnote)");
    born_hidden_knowls.forEach(function(detail) {
      const summary = detail.querySelector("summary");
      const content2 = detail.innerHTML.replace(summary.outerHTML, "");
      const div = document.createElement("div");
      div.classList = detail.classList;
      for (const solutionType of ["hint", "answer", "solution"]) {
        if (div.classList.contains(solutionType)) {
          div.classList.add("hidden");
          break;
        }
      }
      if (summary) {
        const title = document.createElement("h5");
        title.innerHTML = summary.innerHTML;
        div.appendChild(title);
      }
      const body = document.createElement("div");
      body.innerHTML = content2;
      div.appendChild(body);
      detail.parentNode.replaceChild(div, detail);
    });
    if (typeof MathJax !== "undefined" && MathJax.typesetPromise) {
      await MathJax.typesetPromise();
    }
  }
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
      return parseFloat(value) || 0;
    }
  }
  function pageLayoutSignature() {
    return [...document.querySelectorAll(".onepage")].map((page) => Math.round(layoutRect(page).height)).join(",");
  }
  async function pollUntilSettled(settle, { timeoutMs = 2e3, intervalMs = 100, stableTicks = 3 } = {}) {
    const deadline = Date.now() + timeoutMs;
    let lastSignature = null;
    let stableCount = 0;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, intervalMs));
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
  async function applySolutionVisibility(solutionType, hidden, { paperSize, margins }) {
    document.querySelectorAll(`div.${solutionType}`).forEach((elem) => {
      if (hidden) {
        elem.classList.add("hidden");
      } else {
        elem.classList.remove("hidden");
      }
    });
    await withIframesDetached(async () => {
      if (hidden) {
        collapseSpilloverPages(margins);
        adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: false });
        await pollUntilSettled(() => {
          collapseSpilloverPages(margins);
          adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: false });
        });
      } else {
        if (printTextChanged()) {
          collapseSpilloverPages(margins);
        }
        adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: false });
        await pollUntilSettled(() => {
          if (pageOverflows()) {
            addSpilloverPages(margins);
            adjustWorkspaceToFitPage({ paperSize, margins });
          }
        });
      }
    });
  }
  var PRINT_TEXT_OPTIONS = [
    { name: "fontSize", selectId: "ptx-print-font-size", storageKey: "print-font-size" },
    { name: "lineSpacing", selectId: "ptx-print-line-spacing", storageKey: "print-line-spacing" },
    { name: "letterSpacing", selectId: "ptx-print-letter-spacing", storageKey: "print-letter-spacing" },
    { name: "font", selectId: "ptx-print-font", storageKey: "print-font" }
  ];
  function readPrintTextChoices() {
    const choices = {};
    for (const option of PRINT_TEXT_OPTIONS) {
      const select = document.getElementById(option.selectId);
      choices[option.name] = select ? select.value : "";
    }
    return choices;
  }
  function setPrintTextChoices(printout, { fontSize, lineSpacing, letterSpacing, font }) {
    if (fontSize) {
      printout.style.setProperty("--ptx-print-font-size", `${fontSize}pt`);
    } else {
      printout.style.removeProperty("--ptx-print-font-size");
    }
    if (lineSpacing) {
      printout.style.setProperty("--ptx-print-line-height", lineSpacing);
    } else {
      printout.style.removeProperty("--ptx-print-line-height");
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
  function appliedPrintTextChoices(printout) {
    return {
      fontSize: printout.style.getPropertyValue("--ptx-print-font-size").replace(/pt$/, ""),
      lineSpacing: printout.style.getPropertyValue("--ptx-print-line-height"),
      letterSpacing: printout.dataset.printLetterSpacing || "",
      font: printout.dataset.printFont || ""
    };
  }
  function printTextChanged() {
    const printout = getPrintout();
    if (!printout) return false;
    return Object.values(appliedPrintTextChoices(printout)).some((choice) => choice !== "");
  }
  function holdsAuthoredWorkspace() {
    return printTextChanged() && !anySolutionShown();
  }
  async function printFontsLoaded(printout) {
    if (!document.fonts) return;
    const style = getComputedStyle(printout);
    try {
      await Promise.all(["normal", "bold", "italic"].map((variant) => document.fonts.load(`${variant} ${style.fontSize} ${style.fontFamily}`)));
    } catch (err) {
      console.warn("Could not load the printout's font; measuring with what is available:", err);
    }
    await document.fonts.ready;
  }
  async function applyPrintTextChoices(choices, { paperSize, margins }) {
    const printout = getPrintout();
    if (!printout) return;
    const applied = appliedPrintTextChoices(printout);
    if (PRINT_TEXT_OPTIONS.every((option) => choices[option.name] === applied[option.name])) return;
    setPrintTextChoices(printout, choices);
    await printFontsLoaded(printout);
    await withIframesDetached(async () => {
      collapseSpilloverPages(margins);
      adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: false });
      await pollUntilSettled(() => {
        collapseSpilloverPages(margins);
        adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: false });
      });
    });
  }
  window.addEventListener("DOMContentLoaded", async function(event2) {
    const urlParams = new URLSearchParams(window.location.search);
    let pendingSettle = Promise.resolve();
    if (urlParams.has("printpreview")) {
      const printableSectionID = urlParams.get("printpreview");
      await loadPrintout(printableSectionID);
      const printout = getPrintout();
      if (!printout) {
        console.warn("Nothing to preview for printpreview=" + printableSectionID + "; leaving the page as it is.");
        return;
      }
      watchPrintoutFit();
      const hasAuthoredPages = document.querySelectorAll(".onepage").length > 0;
      const marginList = (printout.getAttribute("data-margins") || "").split(" ");
      const margins = {
        top: toPixels(marginList[0] || "0.75in"),
        // Default to 0.75in if not specified
        right: toPixels(marginList[1] || "0.75in"),
        bottom: toPixels(marginList[2] || "0.75in"),
        left: toPixels(marginList[3] || "0.75in")
      };
      const printOptionsButton = document.getElementById("ptx-print-options-button");
      const printOptionsPopup = document.getElementById("ptx-print-options-popup");
      if (printOptionsButton && printOptionsPopup && window.PTXDialog) {
        new window.PTXDialog(printOptionsPopup, printOptionsButton, {
          closeButton: document.getElementById("ptx-print-options-close-button")
        });
      }
      await rewriteSolutions();
      let paperSize = getPaperSize();
      if (paperSize) {
        const radio = document.querySelector(`input[name="papersize"][value="${paperSize}"]`);
        if (radio) {
          radio.checked = true;
        }
        document.body.classList.remove("a4", "letter");
        document.body.classList.add(paperSize);
        setPageGeometryCSS({ paperSize, margins });
      } else {
        console.warn("Bug: paperSize should always have a value here.");
      }
      const papersizeRadios = document.querySelectorAll('input[name="papersize"]');
      papersizeRadios.forEach((radio) => {
        radio.addEventListener("change", function() {
          if (this.checked) {
            paperSize = this.value;
            document.body.classList.remove("a4", "letter");
            document.body.classList.add(this.value);
            localStorage.setItem("papersize", this.value);
            setPageGeometryCSS({ paperSize: this.value, margins });
            adjustWorkspaceToFitPage({ paperSize: this.value, margins });
          }
        });
      });
      for (const solutionType of ["hint", "answer", "solution"]) {
        const checkbox = document.getElementById(`hide-${solutionType}-checkbox`);
        if (!checkbox) continue;
        if (!printout.querySelector(`.${solutionType}`)) {
          const row = checkbox.closest(".hide-option");
          if (row) row.classList.add("hidden");
          continue;
        }
        const storageKey = `hide-${solutionType}`;
        checkbox.checked = solutionTypeHidden(solutionType);
        if (localStorage.getItem(storageKey) === null) {
          localStorage.setItem(storageKey, checkbox.checked ? "true" : "false");
        }
        checkbox.addEventListener("change", async function() {
          await pendingSettle;
          localStorage.setItem(storageKey, this.checked);
          pendingSettle = applySolutionVisibility(solutionType, this.checked, { paperSize, margins });
        });
      }
      const hideSolutionsOptions = document.querySelector(".hide-solutions-options");
      if (hideSolutionsOptions && !hideSolutionsOptions.querySelector(".hide-option:not(.hidden)")) {
        hideSolutionsOptions.classList.add("hidden");
      }
      for (const option of PRINT_TEXT_OPTIONS) {
        const select = document.getElementById(option.selectId);
        if (!select) continue;
        select.value = localStorage.getItem(option.storageKey) || "";
        if (select.selectedIndex === -1) {
          select.value = "";
        }
      }
      const printoutSection = getPrintout();
      if (printoutSection) {
        flattenParagraphsSections(printoutSection);
      }
      if (printoutSection) {
        await waitForImages(printoutSection);
      }
      if (typeof MathJax !== "undefined" && MathJax.typesetPromise) {
        await MathJax.typesetPromise([getPrintout()]);
      }
      if (hasAuthoredPages) {
        adjustPrintoutPages(margins);
        if (hasPageGroups()) {
          pendingSettle = (async () => {
            await new Promise((r) => setTimeout(r, 300));
            replanPageGroups(margins);
            adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: false });
          })();
        }
      } else {
        createPrintoutPages(margins);
        pendingSettle = (async () => {
          await new Promise((r) => setTimeout(r, 300));
          unwrapOnepages();
          createPrintoutPages(margins);
          addHeadersAndFootersToPrintout();
          adjustWorkspaceToFitPage({ paperSize, margins });
        })();
      }
      addHeadersAndFootersToPrintout();
      for (const hf of ["first-page-header", "running-header", "first-page-footer", "running-footer"]) {
        const checkbox = document.getElementById(`print-${hf}-checkbox`);
        if (checkbox) {
          checkbox.checked = localStorage.getItem(`print-${hf}`) === "true";
          document.querySelectorAll(`.${hf}`).forEach((elem) => {
            if (checkbox.checked) {
              elem.classList.remove("hidden");
            } else {
              elem.classList.add("hidden");
            }
          });
          checkbox.addEventListener("change", function() {
            localStorage.setItem(`print-${hf}`, this.checked);
            document.querySelectorAll(`.${hf}`).forEach((elem) => {
              if (checkbox.checked) {
                elem.classList.remove("hidden");
              } else {
                elem.classList.add("hidden");
              }
            });
            adjustWorkspaceToFitPage({ paperSize, margins });
          });
        }
      }
      adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: !hasAuthoredPages });
      pendingSettle = pendingSettle.then(() => pollUntilSettled(() => {
        if (hasAuthoredPages) {
          collapseSpilloverPages(margins);
          adjustWorkspaceOrRepaginate({ paperSize, margins, fullRecompute: false });
        } else if (pageOverflows()) {
          resetPrintoutPagination(margins);
          adjustWorkspaceToFitPage({ paperSize, margins });
        }
      }));
      pendingSettle = pendingSettle.then(async () => {
        for (const solutionType of ["hint", "answer", "solution"]) {
          if (printout.querySelector(`.${solutionType}`) && !solutionTypeHidden(solutionType)) {
            await applySolutionVisibility(solutionType, false, { paperSize, margins });
          }
        }
      });
      const applyTextChoices = () => {
        const choices = readPrintTextChoices();
        for (const option of PRINT_TEXT_OPTIONS) {
          if (choices[option.name]) {
            localStorage.setItem(option.storageKey, choices[option.name]);
          } else {
            localStorage.removeItem(option.storageKey);
          }
        }
        return applyPrintTextChoices(choices, { paperSize, margins });
      };
      pendingSettle = pendingSettle.then(applyTextChoices);
      for (const option of PRINT_TEXT_OPTIONS) {
        const select = document.getElementById(option.selectId);
        if (!select) continue;
        select.addEventListener("change", () => {
          pendingSettle = pendingSettle.then(applyTextChoices);
        });
      }
      const highlightWorkspaceCheckbox = document.getElementById("highlight-workspace-checkbox");
      if (highlightWorkspaceCheckbox) {
        if (workspaceDivsIn(printout).length === 0) {
          const row = highlightWorkspaceCheckbox.closest(".highlight-workspace-option");
          if (row) row.classList.add("hidden");
        } else {
          highlightWorkspaceCheckbox.checked = localStorage.getItem("highlightWorkspace") === "true";
          highlightWorkspaceCheckbox.addEventListener("change", function() {
            localStorage.setItem("highlightWorkspace", this.checked);
            toggleWorkspaceHighlight(this.checked);
          });
          toggleWorkspaceHighlight(highlightWorkspaceCheckbox.checked);
        }
      }
      const resetButton = document.getElementById("ptx-print-options-reset-button");
      if (resetButton) {
        resetButton.addEventListener("click", () => {
          pendingSettle = pendingSettle.then(async () => {
            const offByDefault = ["first-page-header", "running-header", "first-page-footer", "running-footer"].map((hf) => document.getElementById(`print-${hf}-checkbox`)).concat(highlightWorkspaceCheckbox);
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
                await applySolutionVisibility(solutionType, hidden, { paperSize, margins });
              }
            }
          });
        });
      }
      console.log("finished adjusting workspace");
    }
  });

  // ../../js/src/pretext-embed.js
  window.addEventListener("DOMContentLoaded", function(event2) {
    const shareButton = document.getElementById("ptx-embed-button");
    const sharePopupElement = document.getElementById("ptx-embed-popup");
    if (!shareButton || !sharePopupElement) {
      return;
    }
    const closeBtn = document.getElementById("ptx-embed-close-button");
    const sharePopup = new PTXDialog(
      sharePopupElement,
      shareButton,
      {
        kind: "light-close",
        closeButton: closeBtn
      }
    );
    const embedCode = "<iframe src='" + window.location.href + "?embed' width='100%' height='1000px' frameborder='0'></iframe>";
    const embedTextbox = document.getElementById("ptx-embed-code-textbox");
    if (embedTextbox) {
      embedTextbox.value = embedCode;
    }
    const copyButton = document.getElementById("ptx-embed-copy-button");
    if (copyButton) {
      if (navigator.clipboard) {
        copyButton.addEventListener("click", function() {
          const embedTextbox2 = document.getElementById("ptx-embed-code-textbox");
          if (embedTextbox2) {
            if (navigator.clipboard) {
              navigator.clipboard.writeText(embedCode).then(() => {
                console.log("Embed code copied to clipboard!");
                copyButton.querySelector(".icon").innerText = "library_add_check";
                setTimeout(function() {
                  copyButton.querySelector(".icon").innerText = "content_copy";
                  sharePopup.close();
                  shareButton.focus();
                }, 450);
              }).catch((err) => {
                console.error("Failed to copy embed code: ", err);
              });
            } else {
              console.warn("Clipboard API not supported, falling back to manual copy.");
            }
          }
        });
      } else {
        copyButton.style.display = "none";
      }
    }
  });
  function applyEmbedTheme(embedValue) {
    const instructorTheme = embedValue === "dark" ? "dark" : "light";
    applyThemeChoice(instructorTheme);
  }
  window.addEventListener("DOMContentLoaded", function(event2) {
    const urlParams = new URLSearchParams(window.location.search);
    if (!urlParams.has("embed")) {
      return;
    }
    document.body.classList.add("ptx-embedded");
    const elemsToHide = [
      "ptx-masthead",
      "ptx-page-footer",
      "ptx-sidebar",
      "ptx-content-footer"
    ];
    for (let id of elemsToHide) {
      const elem = document.getElementById(id);
      if (elem) {
        elem.classList.add("hidden");
      }
    }
    applyEmbedTheme(urlParams.get("embed"));
  });

  // ../../js/src/pretext-code-cells.js
  function findCodeMirror(container) {
    const wrapper = container.querySelector(".CodeMirror");
    return wrapper ? wrapper.CodeMirror : null;
  }
  function collectCodeCells() {
    const cells = {};
    document.querySelectorAll(".ptx-sagecell").forEach((el2) => {
      const cm = findCodeMirror(el2);
      if (cm) {
        cells[el2.id] = cm.getValue();
      }
    });
    return cells;
  }
  function exportCodeCells(statusElement) {
    const cells = collectCodeCells();
    const count = Object.keys(cells).length;
    if (count === 0) {
      statusElement.textContent = "No code cells found on this page.";
      return;
    }
    const blob = new Blob([JSON.stringify(cells, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const filename = window.location.pathname.split("/").pop().split(".").shift() || "pretext";
    link.href = url;
    link.download = filename + "-code-cells.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    statusElement.textContent = "Exported " + count + " code cell" + (count === 1 ? "" : "s") + ".";
  }
  function importCodeCells(file, statusElement) {
    const reader = new FileReader();
    reader.onload = () => {
      let cells;
      try {
        cells = JSON.parse(reader.result);
      } catch (err) {
        statusElement.textContent = "Could not read that file: not valid JSON.";
        return;
      }
      let updated = 0;
      let missing = 0;
      for (const [id, code] of Object.entries(cells)) {
        const container = document.getElementById(id);
        const cm = container ? findCodeMirror(container) : null;
        if (cm) {
          cm.setValue(code);
          updated += 1;
        } else {
          missing += 1;
        }
      }
      if (updated === 0) {
        statusElement.textContent = "No matching code cells found on this page.";
      } else if (missing === 0) {
        statusElement.textContent = "Updated " + updated + " code cell" + (updated === 1 ? "" : "s") + ".";
      } else {
        statusElement.textContent = "Updated " + updated + " code cell" + (updated === 1 ? "" : "s") + "; " + missing + " not found on this page.";
      }
    };
    reader.onerror = () => {
      statusElement.textContent = "Could not read that file.";
    };
    reader.readAsText(file);
  }
  window.addEventListener("DOMContentLoaded", function() {
    const codeButton = document.getElementById("ptx-code-cells-button");
    const codePopup = document.getElementById("ptx-code-cells-popup");
    if (!codeButton || !codePopup) {
      return;
    }
    new PTXDialog(codePopup, codeButton, {
      kind: "light-close",
      closeButton: document.getElementById("ptx-code-cells-close-button")
    });
    const statusElement = document.getElementById("ptx-code-cells-status");
    const importInput = document.getElementById("ptx-code-cells-import-input");
    const exportButton = document.getElementById("ptx-code-cells-export-button");
    if (exportButton) {
      exportButton.addEventListener("click", () => exportCodeCells(statusElement));
    }
    const importButton = document.getElementById("ptx-code-cells-import-button");
    if (importButton && importInput) {
      importButton.addEventListener("click", () => importInput.click());
      importInput.addEventListener("change", () => {
        const file = importInput.files[0];
        if (file) {
          importCodeCells(file, statusElement);
        }
        importInput.value = "";
      });
    }
  });

  // ../../js/src/pretext-core.js
  var import_knowl = __toESM(require_knowl());
})();
//# sourceMappingURL=pretext-core.js.map
