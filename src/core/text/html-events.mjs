// Portions of this file reproduce rule tables from, and adapt the tree-building
// logic of, htmlparser2's Parser (lib/Parser.ts): the implied-close and void
// element tables, the foreign-content (SVG/MathML) handling and the open and
// close tag rules. The notice below is htmlparser2's license.
//
// Copyright 2010, 2011, Chris Winberry <chris@winberry.net>. All rights reserved.
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to
// deal in the Software without restriction, including without limitation the
// rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
// sell copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
// FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
// IN THE SOFTWARE.

import { Tokenizer } from "htmlparser2";

// A linear-cost replacement for htmlparser2's Parser, built on its Tokenizer.
// The tokenizer owns attribute, self-closing, CDATA, raw-text, comment and
// entity rules. The tree rules below are a port of Parser's (implied closes,
// void elements, SVG/MathML foreign content) with one change: the open-element
// stack is a push/pop array plus a name -> positions index, so a close tag
// finds its element in O(1) instead of scanning the whole stack. Output
// events match Parser's exactly; tests/intake-html-scan.test.mjs checks that.

const formTags = new Set([
  "input",
  "option",
  "optgroup",
  "select",
  "button",
  "datalist",
  "textarea",
]);
const pTag = new Set(["p"]);
const headingTags = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p"]);
const tableSectionTags = new Set(["thead", "tbody"]);
const ddtTags = new Set(["dd", "dt"]);
const rtpTags = new Set(["rt", "rp"]);

const openImpliesClose = new Map([
  ["tr", new Set(["tr", "th", "td"])],
  ["th", new Set(["th"])],
  ["td", new Set(["thead", "th", "td"])],
  ["body", new Set(["head", "link", "script"])],
  ["a", new Set(["a"])],
  ["li", new Set(["li"])],
  ["p", pTag],
  ["h1", headingTags],
  ["h2", headingTags],
  ["h3", headingTags],
  ["h4", headingTags],
  ["h5", headingTags],
  ["h6", headingTags],
  ["select", formTags],
  ["input", formTags],
  ["output", formTags],
  ["button", formTags],
  ["datalist", formTags],
  ["textarea", formTags],
  ["option", new Set(["option"])],
  ["optgroup", new Set(["optgroup", "option"])],
  ["dd", ddtTags],
  ["dt", ddtTags],
  ["address", pTag],
  ["article", pTag],
  ["aside", pTag],
  ["blockquote", pTag],
  ["details", pTag],
  ["div", pTag],
  ["dl", pTag],
  ["fieldset", pTag],
  ["figcaption", pTag],
  ["figure", pTag],
  ["footer", pTag],
  ["form", pTag],
  ["header", pTag],
  ["hr", pTag],
  ["main", pTag],
  ["nav", pTag],
  ["ol", pTag],
  ["pre", pTag],
  ["section", pTag],
  ["table", pTag],
  ["ul", pTag],
  ["rt", rtpTags],
  ["rp", rtpTags],
  ["tbody", tableSectionTags],
  ["tfoot", tableSectionTags],
]);

const voidElements = new Set([
  "area",
  "base",
  "basefont",
  "br",
  "col",
  "command",
  "embed",
  "frame",
  "hr",
  "img",
  "input",
  "isindex",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const foreignContextElements = new Set(["math", "svg"]);

// Compared against SVG-adjusted tag names, so "foreignObject" not "foreignobject".
const htmlIntegrationElements = new Set([
  "mi",
  "mo",
  "mn",
  "ms",
  "mtext",
  "annotation-xml",
  "foreignObject",
  "desc",
  "title",
]);

const svgTagNameAdjustments = new Map([
  ["altglyph", "altGlyph"],
  ["altglyphdef", "altGlyphDef"],
  ["altglyphitem", "altGlyphItem"],
  ["animatecolor", "animateColor"],
  ["animatemotion", "animateMotion"],
  ["animatetransform", "animateTransform"],
  ["clippath", "clipPath"],
  ["feblend", "feBlend"],
  ["fecolormatrix", "feColorMatrix"],
  ["fecomponenttransfer", "feComponentTransfer"],
  ["fecomposite", "feComposite"],
  ["feconvolvematrix", "feConvolveMatrix"],
  ["fediffuselighting", "feDiffuseLighting"],
  ["fedisplacementmap", "feDisplacementMap"],
  ["fedistantlight", "feDistantLight"],
  ["fedropshadow", "feDropShadow"],
  ["feflood", "feFlood"],
  ["fefunca", "feFuncA"],
  ["fefuncb", "feFuncB"],
  ["fefuncg", "feFuncG"],
  ["fefuncr", "feFuncR"],
  ["fegaussianblur", "feGaussianBlur"],
  ["feimage", "feImage"],
  ["femerge", "feMerge"],
  ["femergenode", "feMergeNode"],
  ["femorphology", "feMorphology"],
  ["feoffset", "feOffset"],
  ["fepointlight", "fePointLight"],
  ["fespecularlighting", "feSpecularLighting"],
  ["fespotlight", "feSpotLight"],
  ["fetile", "feTile"],
  ["feturbulence", "feTurbulence"],
  ["foreignobject", "foreignObject"],
  ["glyphref", "glyphRef"],
  ["lineargradient", "linearGradient"],
  ["radialgradient", "radialGradient"],
  ["textpath", "textPath"],
]);

const NONE = 0;
const SVG = 1;
const MATHML = 2;

class EventParser {
  constructor(input, handler, probe) {
    this.input = input;
    this.handler = handler;
    this.probe = probe;
    this.stack = [];
    // name -> stack positions of that name, deepest last.
    this.positions = new Map();
    // Top of the array is the current foreign context.
    this.foreign = [NONE];
    this.tagname = "";
    this.attribname = "";
    this.attribvalue = "";
    // Only the type attribute is kept: the first one on a tag wins, as in Parser.
    this.open = false;
    this.type = undefined;
    this.typeSet = false;
    this.tokenizer = new Tokenizer({ decodeEntities: true }, this);
  }

  run() {
    if (this.input) this.tokenizer.write(this.input);
    this.tokenizer.end();
  }

  step() {
    if (this.probe) this.probe.steps += 1;
  }

  isInForeignContext() {
    return this.foreign[this.foreign.length - 1] !== NONE;
  }

  has(name) {
    const list = this.positions.get(name);
    return list !== undefined && list.length > 0;
  }

  push(name) {
    this.stack.push(name);
    const list = this.positions.get(name);
    if (list) list.push(this.stack.length - 1);
    else this.positions.set(name, [this.stack.length - 1]);
  }

  popElement() {
    this.step();
    const element = this.stack.pop();
    this.positions.get(element).pop();
    if (foreignContextElements.has(element) || htmlIntegrationElements.has(element)) {
      this.foreign.pop();
    }
    this.handler.onclosetag(element);
  }

  readTagName(start, end) {
    const name = this.input.slice(start, end).toLowerCase();
    if (this.foreign[this.foreign.length - 1] === SVG) {
      return svgTagNameAdjustments.get(name) ?? name;
    }
    if (this.foreign.length > 1) {
      const adjusted = svgTagNameAdjustments.get(name);
      if (adjusted !== undefined && this.has(adjusted)) return adjusted;
    }
    if (!this.isInForeignContext()) return name === "image" ? "img" : name;
    return name;
  }

  emitOpenTag(name) {
    this.tagname = name;
    // A second <form> inside an open one is ignored.
    if (name === "form" && this.has("form")) {
      this.tagname = "";
      return;
    }
    const impliesClose = openImpliesClose.get(name);
    if (impliesClose) {
      while (this.stack.length > 0 && impliesClose.has(this.stack[this.stack.length - 1])) {
        this.popElement();
      }
    }
    if (!voidElements.has(name)) {
      this.push(name);
      if (name === "svg") this.foreign.push(SVG);
      else if (name === "math") this.foreign.push(MATHML);
      else if (htmlIntegrationElements.has(name)) this.foreign.push(NONE);
    }
    this.open = true;
    this.type = undefined;
    this.typeSet = false;
  }

  endOpenTag() {
    if (this.open) {
      this.handler.onopentag(this.tagname, this.type);
      this.open = false;
    }
    if (voidElements.has(this.tagname)) this.handler.onclosetag(this.tagname);
    this.tagname = "";
  }

  closeCurrentTag() {
    const name = this.tagname;
    this.endOpenTag();
    if (this.stack[this.stack.length - 1] === name) this.popElement();
  }

  // Tokenizer callbacks.

  ontext(start, end) {
    this.step();
    this.handler.ontext(this.input.slice(start, end));
  }

  ontextentity(codepoint) {
    this.step();
    this.handler.ontext(String.fromCodePoint(codepoint));
  }

  onopentagname(start, end) {
    this.step();
    this.emitOpenTag(this.readTagName(start, end));
  }

  onopentagend() {
    this.endOpenTag();
  }

  onclosetag(start, end) {
    this.step();
    const name = this.readTagName(start, end);
    if (!voidElements.has(name)) {
      const list = this.positions.get(name);
      if (list !== undefined && list.length > 0) {
        const pos = this.stack.length - 1 - list[list.length - 1];
        for (let index = 0; index < pos; index += 1) this.popElement();
        this.popElement();
      } else if (name === "p") {
        // Implicit open before close.
        this.emitOpenTag("p");
        this.closeCurrentTag();
      }
    } else if (name === "br") {
      this.handler.onopentag("br", undefined);
      this.handler.onclosetag("br");
    }
  }

  onselfclosingtag() {
    // Self-closing only counts inside SVG/MathML.
    if (this.isInForeignContext()) this.closeCurrentTag();
    else this.endOpenTag();
  }

  onattribname(start, end) {
    this.attribname = this.input.slice(start, end).toLowerCase();
  }

  onattribdata(start, end) {
    if (this.attribname === "type") this.attribvalue += this.input.slice(start, end);
  }

  onattribentity(codepoint) {
    if (this.attribname === "type") this.attribvalue += String.fromCodePoint(codepoint);
  }

  onattribend() {
    if (this.open && this.attribname === "type" && !this.typeSet) {
      this.type = this.attribvalue;
      this.typeSet = true;
    }
    this.attribvalue = "";
  }

  oncdata(start, end, offset) {
    // CDATA is text only inside SVG/MathML; in HTML it is a comment.
    if (this.isInForeignContext()) {
      this.step();
      this.handler.ontext(this.input.slice(start, end - offset));
    }
  }

  oncomment() {}

  ondeclaration() {}

  onprocessinginstruction() {}

  onend() {
    for (let index = this.stack.length - 1; index >= 0; index -= 1) {
      this.step();
      this.handler.onclosetag(this.stack[index]);
    }
  }
}

// Streams `{ onopentag(name, type), ontext(text), onclosetag(name) }` events
// for `html` in Parser's order. `type` is the tag's first type attribute, or
// undefined. `probe` is an optional { steps } counter that tests use to bound
// the work.
export function parseHtmlEvents(html, handler, probe = null) {
  new EventParser(String(html || ""), handler, probe).run();
}
