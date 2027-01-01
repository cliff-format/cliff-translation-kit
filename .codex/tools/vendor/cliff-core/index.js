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

// ../../node_modules/.pnpm/moo@0.5.3/node_modules/moo/moo.js
var require_moo = __commonJS({
  "../../node_modules/.pnpm/moo@0.5.3/node_modules/moo/moo.js"(exports, module) {
    "use strict";
    (function(root, factory) {
      if (typeof define === "function" && define.amd) {
        define([], factory);
      } else if (typeof module === "object" && module.exports) {
        module.exports = factory();
      } else {
        root.moo = factory();
      }
    })(exports, function() {
      "use strict";
      var hasOwnProperty = Object.prototype.hasOwnProperty;
      var toString = Object.prototype.toString;
      var hasSticky = typeof new RegExp().sticky === "boolean";
      function isRegExp(o) {
        return o && toString.call(o) === "[object RegExp]";
      }
      function isObject(o) {
        return o && typeof o === "object" && !isRegExp(o) && !Array.isArray(o);
      }
      function reEscape(s) {
        return s.replace(/[-\/\\^$*+?.()|[\]{}]/g, function(x) {
          if (x === "-") return "\\x2d";
          return "\\" + x;
        });
      }
      function reGroups(s) {
        var re = new RegExp("|" + s);
        return re.exec("").length - 1;
      }
      function reCapture(s) {
        return "(" + s + ")";
      }
      function reUnion(regexps) {
        if (!regexps.length) return "(?!)";
        var source = regexps.map(function(s) {
          return "(?:" + s + ")";
        }).join("|");
        return "(?:" + source + ")";
      }
      function regexpOrLiteral(obj) {
        if (typeof obj === "string") {
          return "(?:" + reEscape(obj) + ")";
        } else if (isRegExp(obj)) {
          if (obj.ignoreCase) throw new Error("RegExp /i flag not allowed");
          if (obj.global) throw new Error("RegExp /g flag is implied");
          if (obj.sticky) throw new Error("RegExp /y flag is implied");
          if (obj.multiline) throw new Error("RegExp /m flag is implied");
          return obj.source;
        } else {
          throw new Error("Not a pattern: " + obj);
        }
      }
      function pad(s, length) {
        if (s.length > length) {
          return s;
        }
        return Array(length - s.length + 1).join(" ") + s;
      }
      function lastNLines(string2, numLines) {
        var position = string2.length;
        var lineBreaks = 0;
        while (true) {
          var idx = string2.lastIndexOf("\n", position - 1);
          if (idx === -1) {
            break;
          } else {
            lineBreaks++;
          }
          position = idx;
          if (lineBreaks === numLines) {
            break;
          }
          if (position === 0) {
            break;
          }
        }
        var startPosition = lineBreaks < numLines ? 0 : position + 1;
        return string2.substring(startPosition).split("\n");
      }
      function objectToRules(object) {
        var keys = Object.getOwnPropertyNames(object);
        var result = [];
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          var thing = object[key];
          var rules = [].concat(thing);
          if (key === "include") {
            for (var j = 0; j < rules.length; j++) {
              result.push({ include: rules[j] });
            }
            continue;
          }
          var match = [];
          rules.forEach(function(rule) {
            if (isObject(rule)) {
              if (match.length) result.push(ruleOptions(key, match));
              result.push(ruleOptions(key, rule));
              match = [];
            } else {
              match.push(rule);
            }
          });
          if (match.length) result.push(ruleOptions(key, match));
        }
        return result;
      }
      function arrayToRules(array) {
        var result = [];
        for (var i = 0; i < array.length; i++) {
          var obj = array[i];
          if (obj.include) {
            var include = [].concat(obj.include);
            for (var j = 0; j < include.length; j++) {
              result.push({ include: include[j] });
            }
            continue;
          }
          if (!obj.type) {
            throw new Error("Rule has no type: " + JSON.stringify(obj));
          }
          result.push(ruleOptions(obj.type, obj));
        }
        return result;
      }
      function ruleOptions(type, obj) {
        if (!isObject(obj)) {
          obj = { match: obj };
        }
        if (obj.include) {
          throw new Error("Matching rules cannot also include states");
        }
        var options = {
          defaultType: type,
          lineBreaks: !!obj.error || !!obj.fallback,
          pop: false,
          next: null,
          push: null,
          error: false,
          fallback: false,
          value: null,
          type: null,
          shouldThrow: false
        };
        for (var key in obj) {
          if (hasOwnProperty.call(obj, key)) {
            options[key] = obj[key];
          }
        }
        if (typeof options.type === "string" && type !== options.type) {
          throw new Error("Type transform cannot be a string (type '" + options.type + "' for token '" + type + "')");
        }
        var match = options.match;
        options.match = Array.isArray(match) ? match : match ? [match] : [];
        options.match.sort(function(a, b) {
          return isRegExp(a) && isRegExp(b) ? 0 : isRegExp(b) ? -1 : isRegExp(a) ? 1 : b.length - a.length;
        });
        return options;
      }
      function toRules(spec) {
        return Array.isArray(spec) ? arrayToRules(spec) : objectToRules(spec);
      }
      var defaultErrorRule = ruleOptions("error", { lineBreaks: true, shouldThrow: true });
      function compileRules(rules, hasStates) {
        var errorRule = null;
        var fast = /* @__PURE__ */ Object.create(null);
        var fastAllowed = true;
        var unicodeFlag = null;
        var groups = [];
        var parts = [];
        for (var i = 0; i < rules.length; i++) {
          if (rules[i].fallback) {
            fastAllowed = false;
          }
        }
        for (var i = 0; i < rules.length; i++) {
          var options = rules[i];
          if (options.include) {
            throw new Error("Inheritance is not allowed in stateless lexers");
          }
          if (options.error || options.fallback) {
            if (errorRule) {
              if (!options.fallback === !errorRule.fallback) {
                throw new Error("Multiple " + (options.fallback ? "fallback" : "error") + " rules not allowed (for token '" + options.defaultType + "')");
              } else {
                throw new Error("fallback and error are mutually exclusive (for token '" + options.defaultType + "')");
              }
            }
            errorRule = options;
          }
          var match = options.match.slice();
          if (fastAllowed) {
            while (match.length && typeof match[0] === "string" && match[0].length === 1) {
              var word = match.shift();
              fast[word.charCodeAt(0)] = options;
            }
          }
          if (options.pop || options.push || options.next) {
            if (!hasStates) {
              throw new Error("State-switching options are not allowed in stateless lexers (for token '" + options.defaultType + "')");
            }
            if (options.fallback) {
              throw new Error("State-switching options are not allowed on fallback tokens (for token '" + options.defaultType + "')");
            }
          }
          if (match.length === 0) {
            continue;
          }
          fastAllowed = false;
          groups.push(options);
          for (var j = 0; j < match.length; j++) {
            var obj = match[j];
            if (!isRegExp(obj)) {
              continue;
            }
            if (unicodeFlag === null) {
              unicodeFlag = obj.unicode;
            } else if (unicodeFlag !== obj.unicode && options.fallback === false) {
              throw new Error("If one rule is /u then all must be");
            }
          }
          var pat = reUnion(match.map(regexpOrLiteral));
          var regexp = new RegExp(pat);
          if (regexp.test("")) {
            throw new Error("RegExp matches empty string: " + regexp);
          }
          var groupCount = reGroups(pat);
          if (groupCount > 0) {
            throw new Error("RegExp has capture groups: " + regexp + "\nUse (?: \u2026 ) instead");
          }
          if (!options.lineBreaks && regexp.test("\n")) {
            throw new Error("Rule should declare lineBreaks: " + regexp);
          }
          parts.push(reCapture(pat));
        }
        var fallbackRule = errorRule && errorRule.fallback;
        var flags = hasSticky && !fallbackRule ? "ym" : "gm";
        var suffix = hasSticky || fallbackRule ? "" : "|";
        if (unicodeFlag === true) flags += "u";
        var combined = new RegExp(reUnion(parts) + suffix, flags);
        return { regexp: combined, groups, fast, error: errorRule || defaultErrorRule };
      }
      function compile(rules) {
        var result = compileRules(toRules(rules));
        return new Lexer({ start: result }, "start");
      }
      function checkStateGroup(g, name, map) {
        var state = g && (g.push || g.next);
        if (state && !map[state]) {
          throw new Error("Missing state '" + state + "' (in token '" + g.defaultType + "' of state '" + name + "')");
        }
        if (g && g.pop && +g.pop !== 1) {
          throw new Error("pop must be 1 (in token '" + g.defaultType + "' of state '" + name + "')");
        }
      }
      function compileStates(states2, start) {
        var all = states2.$all ? toRules(states2.$all) : [];
        delete states2.$all;
        var keys = Object.getOwnPropertyNames(states2);
        if (!start) start = keys[0];
        var ruleMap = /* @__PURE__ */ Object.create(null);
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          ruleMap[key] = toRules(states2[key]).concat(all);
        }
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          var rules = ruleMap[key];
          var included = /* @__PURE__ */ Object.create(null);
          for (var j = 0; j < rules.length; j++) {
            var rule = rules[j];
            if (!rule.include) continue;
            var splice = [j, 1];
            if (rule.include !== key && !included[rule.include]) {
              included[rule.include] = true;
              var newRules = ruleMap[rule.include];
              if (!newRules) {
                throw new Error("Cannot include nonexistent state '" + rule.include + "' (in state '" + key + "')");
              }
              for (var k = 0; k < newRules.length; k++) {
                var newRule = newRules[k];
                if (rules.indexOf(newRule) !== -1) continue;
                splice.push(newRule);
              }
            }
            rules.splice.apply(rules, splice);
            j--;
          }
        }
        var map = /* @__PURE__ */ Object.create(null);
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          map[key] = compileRules(ruleMap[key], true);
        }
        for (var i = 0; i < keys.length; i++) {
          var name = keys[i];
          var state = map[name];
          var groups = state.groups;
          for (var j = 0; j < groups.length; j++) {
            checkStateGroup(groups[j], name, map);
          }
          var fastKeys = Object.getOwnPropertyNames(state.fast);
          for (var j = 0; j < fastKeys.length; j++) {
            checkStateGroup(state.fast[fastKeys[j]], name, map);
          }
        }
        return new Lexer(map, start);
      }
      function keywordTransform(map) {
        var isMap = typeof Map !== "undefined";
        var reverseMap = isMap ? /* @__PURE__ */ new Map() : /* @__PURE__ */ Object.create(null);
        var types = Object.getOwnPropertyNames(map);
        for (var i = 0; i < types.length; i++) {
          var tokenType = types[i];
          var item = map[tokenType];
          var keywordList = Array.isArray(item) ? item : [item];
          keywordList.forEach(function(keyword) {
            if (typeof keyword !== "string") {
              throw new Error("keyword must be string (in keyword '" + tokenType + "')");
            }
            if (isMap) {
              reverseMap.set(keyword, tokenType);
            } else {
              reverseMap[keyword] = tokenType;
            }
          });
        }
        return function(k) {
          return isMap ? reverseMap.get(k) : reverseMap[k];
        };
      }
      var Lexer = function(states2, state) {
        this.startState = state;
        this.states = states2;
        this.buffer = "";
        this.stack = [];
        this.reset();
      };
      Lexer.prototype.reset = function(data, info) {
        this.buffer = data || "";
        this.index = 0;
        this.line = info ? info.line : 1;
        this.col = info ? info.col : 1;
        this.queuedToken = info ? info.queuedToken : null;
        this.queuedText = info ? info.queuedText : "";
        this.queuedThrow = info ? info.queuedThrow : null;
        this.setState(info ? info.state : this.startState);
        this.stack = info && info.stack ? info.stack.slice() : [];
        return this;
      };
      Lexer.prototype.save = function() {
        return {
          line: this.line,
          col: this.col,
          state: this.state,
          stack: this.stack.slice(),
          queuedToken: this.queuedToken,
          queuedText: this.queuedText,
          queuedThrow: this.queuedThrow
        };
      };
      Lexer.prototype.setState = function(state) {
        if (!state || this.state === state) return;
        this.state = state;
        var info = this.states[state];
        this.groups = info.groups;
        this.error = info.error;
        this.re = info.regexp;
        this.fast = info.fast;
      };
      Lexer.prototype.popState = function() {
        this.setState(this.stack.pop());
      };
      Lexer.prototype.pushState = function(state) {
        this.stack.push(this.state);
        this.setState(state);
      };
      var eat = hasSticky ? function(re, buffer) {
        return re.exec(buffer);
      } : function(re, buffer) {
        var match = re.exec(buffer);
        if (match[0].length === 0) {
          return null;
        }
        return match;
      };
      Lexer.prototype._getGroup = function(match) {
        var groupCount = this.groups.length;
        for (var i = 0; i < groupCount; i++) {
          if (match[i + 1] !== void 0) {
            return this.groups[i];
          }
        }
        throw new Error("Cannot find token type for matched text");
      };
      function tokenToString() {
        return this.value;
      }
      Lexer.prototype.next = function() {
        var index = this.index;
        if (this.queuedGroup) {
          var token = this._token(this.queuedGroup, this.queuedText, index);
          this.queuedGroup = null;
          this.queuedText = "";
          return token;
        }
        var buffer = this.buffer;
        if (index === buffer.length) {
          return;
        }
        var group = this.fast[buffer.charCodeAt(index)];
        if (group) {
          return this._token(group, buffer.charAt(index), index);
        }
        var re = this.re;
        re.lastIndex = index;
        var match = eat(re, buffer);
        var error = this.error;
        if (match == null) {
          return this._token(error, buffer.slice(index, buffer.length), index);
        }
        var group = this._getGroup(match);
        var text = match[0];
        if (error.fallback && match.index !== index) {
          this.queuedGroup = group;
          this.queuedText = text;
          return this._token(error, buffer.slice(index, match.index), index);
        }
        return this._token(group, text, index);
      };
      Lexer.prototype._token = function(group, text, offset2) {
        var lineBreaks = 0;
        if (group.lineBreaks) {
          var matchNL = /\n/g;
          var nl = 1;
          if (text === "\n") {
            lineBreaks = 1;
          } else {
            while (matchNL.exec(text)) {
              lineBreaks++;
              nl = matchNL.lastIndex;
            }
          }
        }
        var token = {
          type: typeof group.type === "function" && group.type(text) || group.defaultType,
          value: typeof group.value === "function" ? group.value(text) : text,
          text,
          toString: tokenToString,
          offset: offset2,
          lineBreaks,
          line: this.line,
          col: this.col
        };
        var size = text.length;
        this.index += size;
        this.line += lineBreaks;
        if (lineBreaks !== 0) {
          this.col = size - nl + 1;
        } else {
          this.col += size;
        }
        if (group.shouldThrow) {
          var err = new Error(this.formatError(token, "invalid syntax"));
          throw err;
        }
        if (group.pop) this.popState();
        else if (group.push) this.pushState(group.push);
        else if (group.next) this.setState(group.next);
        return token;
      };
      if (typeof Symbol !== "undefined" && Symbol.iterator) {
        var LexerIterator = function(lexer2) {
          this.lexer = lexer2;
        };
        LexerIterator.prototype.next = function() {
          var token = this.lexer.next();
          return { value: token, done: !token };
        };
        LexerIterator.prototype[Symbol.iterator] = function() {
          return this;
        };
        Lexer.prototype[Symbol.iterator] = function() {
          return new LexerIterator(this);
        };
      }
      Lexer.prototype.formatError = function(token, message) {
        if (token == null) {
          var text = this.buffer.slice(this.index);
          var token = {
            text,
            offset: this.index,
            lineBreaks: text.indexOf("\n") === -1 ? 0 : 1,
            line: this.line,
            col: this.col
          };
        }
        var numLinesAround = 2;
        var firstDisplayedLine = Math.max(token.line - numLinesAround, 1);
        var lastDisplayedLine = token.line + numLinesAround;
        var lastLineDigits = String(lastDisplayedLine).length;
        var displayedLines = lastNLines(
          this.buffer,
          this.line - token.line + numLinesAround + 1
        ).slice(0, 5);
        var errorLines = [];
        errorLines.push(message + " at line " + token.line + " col " + token.col + ":");
        errorLines.push("");
        for (var i = 0; i < displayedLines.length; i++) {
          var line = displayedLines[i];
          var lineNo = firstDisplayedLine + i;
          errorLines.push(pad(String(lineNo), lastLineDigits) + "  " + line);
          if (lineNo === token.line) {
            errorLines.push(pad("", lastLineDigits + token.col + 1) + "^");
          }
        }
        return errorLines.join("\n");
      };
      Lexer.prototype.clone = function() {
        return new Lexer(this.states, this.state);
      };
      Lexer.prototype.has = function(tokenType) {
        return true;
      };
      return {
        compile,
        states: compileStates,
        error: Object.freeze({ error: true }),
        fallback: Object.freeze({ fallback: true }),
        keywords: keywordTransform
      };
    });
  }
});

// src/model.ts
var ADVISORY_CATEGORIES = ["warning", "extension", "correction", "style"];
function isAdvisory(issue2) {
  return ADVISORY_CATEGORIES.includes(issue2.category);
}
function hasErrors(issues) {
  return issues.some((issue2) => !isAdvisory(issue2));
}
function createExtensions() {
  return /* @__PURE__ */ Object.create(null);
}
function createHeader() {
  return {
    namespace: "",
    clan: "",
    sourceLanguage: "",
    targetLanguage: "",
    variant: "standard",
    dependency: [],
    extensions: createExtensions()
  };
}
function createDocument(specVersion = "1.2") {
  return {
    specVersion,
    header: createHeader(),
    groups: [],
    corrections: []
  };
}

// src/errors.ts
var CliffError = class extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "CliffError";
  }
};
var CliffParseError = class extends CliffError {
  line;
  category;
  text;
  constructor(message, options = {}) {
    super(message);
    this.name = "CliffParseError";
    this.line = options.line ?? 0;
    this.category = options.category ?? "syntax";
    this.text = options.text ?? "";
  }
};
var CliffValidationError = class extends CliffParseError {
  issues;
  corrections;
  constructor(issues, corrections = []) {
    const first = issues.find(
      (issue2) => !ADVISORY_CATEGORIES.includes(issue2.category)
    ) ?? issues[0];
    super(first?.message ?? "CLIFF validation failed", {
      line: first?.line ?? 0,
      category: first?.category ?? "semantic",
      text: first?.text ?? ""
    });
    this.name = "CliffValidationError";
    this.issues = issues;
    this.corrections = corrections;
  }
};
var UnsupportedSpecVersion = class extends CliffParseError {
  declared;
  supported;
  constructor(message, options) {
    super(message, { ...options, category: "semantic" });
    this.name = "UnsupportedSpecVersion";
    this.declared = options.declared;
    this.supported = options.supported;
  }
};
var CliffLimitError = class extends CliffParseError {
  limit;
  observed;
  constructor(message, options) {
    super(message, { ...options, category: "semantic" });
    this.name = "CliffLimitError";
    this.limit = options.limit;
    this.observed = options.observed;
  }
};
var CliffModelError = class extends CliffError {
  constructor(message, options) {
    super(message, options);
    this.name = "CliffModelError";
  }
};

// src/identifiers.ts
var NAME_RE = /^[A-Za-z0-9_-]+$/;
var TAG_NAME_RE = /^[a-z][a-z0-9-]*$/;
var LANG_RE = /^[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8})*$/;
var NAME_CHAR_CLASS = "[A-Za-z0-9_-]";
var STYLE_KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var STYLE_PASCAL = /^[A-Z][A-Za-z0-9]*$/;
var POSITIONAL = /^[0-9]+[^A-Za-z]*/;
var WHITESPACE_RE = /\s+/gu;
var ILLEGAL_RE = /[^A-Za-z0-9_-]/g;
var HYPHEN_RUN_RE = /-{2,}/g;
var FALLBACK_NAMES = {
  entry: "entry",
  group: "group",
  namespace: "ns",
  clan: "clan"
};
function isName(text) {
  return text.length > 0 && NAME_RE.test(text);
}
function isTag(text) {
  return TAG_NAME_RE.test(text);
}
function isStyleIdentifier(text) {
  return text.length > 0 && (STYLE_KEBAB.test(text) || STYLE_PASCAL.test(text));
}
function hasStyleObligation(text) {
  return !POSITIONAL.test(text);
}
function normalizeIdentifier(text, kind = "entry") {
  if (isName(text)) return text;
  let normalized = text.normalize("NFKC").trim();
  normalized = normalized.replace(WHITESPACE_RE, "-");
  normalized = normalized.replace(ILLEGAL_RE, "-");
  normalized = normalized.replace(HYPHEN_RUN_RE, "-");
  normalized = normalized.replace(/^-+|-+$/g, "");
  return normalized || FALLBACK_NAMES[kind] || "entry";
}
function uniqueIdentifier(candidate, used, separator = "-") {
  if (!used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  let counter = 2;
  while (used.has(candidate + separator + counter)) counter++;
  const resolved = candidate + separator + counter;
  used.add(resolved);
  return resolved;
}
function stripLineTerminator(line) {
  let end = line.length;
  while (end > 0 && (line[end - 1] === " " || line[end - 1] === "	")) end--;
  if (end === 0 || line[end - 1] !== "," && line[end - 1] !== ";") {
    return { body: line.slice(0, end), terminators: "", extra: 0 };
  }
  const terminators = [];
  let index = end - 1;
  while (index >= 0 && (line[index] === "," || line[index] === ";")) {
    terminators.push(line[index]);
    index--;
    while (index >= 0 && (line[index] === " " || line[index] === "	")) index--;
  }
  terminators.reverse();
  return {
    body: line.slice(0, index + 1),
    terminators: terminators.join(""),
    extra: Math.max(terminators.length - 1, 0)
  };
}
function isWellFormedString(text) {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 55296 && code <= 56319) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 56320 && next <= 57343)) return false;
      i++;
    } else if (code >= 56320 && code <= 57343) {
      return false;
    }
  }
  return true;
}

// src/layout.ts
var LANGUAGE_DIR_RE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;
function normalizeSeparators(path) {
  return path.replace(/\\/g, "/");
}
function baseName(path) {
  const normalized = normalizeSeparators(path).replace(/\/+$/, "");
  const index = normalized.lastIndexOf("/");
  return index === -1 ? normalized : normalized.slice(index + 1);
}
function parentName(path) {
  const normalized = normalizeSeparators(path).replace(/\/+$/, "");
  const index = normalized.lastIndexOf("/");
  if (index <= 0) return "";
  return baseName(normalized.slice(0, index));
}
function stemOf(name) {
  if (name.endsWith(".cliff")) return name.slice(0, -6);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}
function layoutFindings(path, clan, targetLanguage) {
  if (path === void 0 || path.length === 0 || clan.length === 0 || targetLanguage.length === 0) {
    return [];
  }
  const name = baseName(path);
  const parent = parentName(path);
  const stem = stemOf(name);
  const target = targetLanguage.toLowerCase();
  const findings = [];
  if (LANGUAGE_DIR_RE.test(parent)) {
    if (parent.toLowerCase() !== target) {
      findings.push({
        message: `folder layout mismatch: directory '${parent}' does not match target-language '${targetLanguage}'`,
        text: path
      });
    }
    if (stem !== clan) {
      findings.push({
        message: `folder layout mismatch: file name '${stem}' does not match clan '${clan}'`,
        text: path
      });
    }
  }
  const dot = stem.indexOf(".");
  if (dot > 0) {
    const flatClan = stem.slice(0, dot);
    const flatLanguage = stem.slice(dot + 1);
    if (LANGUAGE_DIR_RE.test(flatLanguage)) {
      if (flatClan !== clan || flatLanguage.toLowerCase() !== target) {
        findings.push({
          message: `flat layout mismatch: '${stem}.cliff' does not match header clan '${clan}' and target-language '${targetLanguage}'`,
          text: path
        });
      }
    }
  }
  return findings;
}

// src/limits.ts
var DEFAULT_LIMITS = {
  maxBytes: 16 * 1024 * 1024,
  maxLines: 1e6,
  maxLineLength: 1048576,
  maxStringLength: 1048576,
  maxGroupSegments: 64,
  maxListItems: 1e4,
  maxEntries: 1e6
};
function resolveLimits(limits = {}) {
  const resolved = { ...DEFAULT_LIMITS };
  for (const key of Object.keys(DEFAULT_LIMITS)) {
    const value = limits[key];
    if (value === void 0) continue;
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new RangeError(`limit '${key}' must be a positive safe integer`);
    }
    resolved[key] = value;
  }
  return resolved;
}
function limitError(limit, observed, message, line = 0, text = "") {
  return new CliffLimitError(message, { limit, observed, line, text });
}

// ../../node_modules/.pnpm/@messageformat+parser@5.2.0/node_modules/@messageformat/parser/esm/lexer.js
var import_moo = __toESM(require_moo(), 1);
var states = {
  body: {
    doubleapos: { match: "''", value: () => "'" },
    quoted: {
      lineBreaks: true,
      match: /'[{}#](?:[^']|'')*'(?!')/u,
      value: (src) => src.slice(1, -1).replace(/''/g, "'")
    },
    argument: {
      lineBreaks: true,
      match: /\{\s*[^\p{Pat_Syn}\p{Pat_WS}]+\s*/u,
      push: "arg",
      value: (src) => src.substring(1).trim()
    },
    octothorpe: "#",
    end: { match: "}", pop: 1 },
    content: { lineBreaks: true, match: /[^][^{}#']*/u }
  },
  arg: {
    select: {
      lineBreaks: true,
      match: /,\s*(?:plural|select|selectordinal)\s*,\s*/u,
      next: "select",
      value: (src) => src.split(",")[1].trim()
    },
    "func-args": {
      lineBreaks: true,
      match: /,\s*[^\p{Pat_Syn}\p{Pat_WS}]+\s*,/u,
      next: "body",
      value: (src) => src.split(",")[1].trim()
    },
    "func-simple": {
      lineBreaks: true,
      match: /,\s*[^\p{Pat_Syn}\p{Pat_WS}]+\s*/u,
      value: (src) => src.substring(1).trim()
    },
    end: { match: "}", pop: 1 }
  },
  select: {
    offset: {
      lineBreaks: true,
      match: /\s*offset\s*:\s*\d+\s*/u,
      value: (src) => src.split(":")[1].trim()
    },
    case: {
      lineBreaks: true,
      match: /\s*(?:=\d+|[^\p{Pat_Syn}\p{Pat_WS}]+)\s*\{/u,
      push: "body",
      value: (src) => src.substring(0, src.indexOf("{")).trim()
    },
    end: { match: /\s*\}/u, pop: 1 }
  }
};
var lexer = import_moo.default.states(states);

// ../../node_modules/.pnpm/@messageformat+parser@5.2.0/node_modules/@messageformat/parser/esm/parser.js
var getContext = (lt) => ({
  offset: lt.offset,
  line: lt.line,
  col: lt.col,
  text: lt.text,
  lineBreaks: lt.lineBreaks
});
var isSelectType = (type) => type === "plural" || type === "select" || type === "selectordinal";
function strictArgStyleParam(lt, param) {
  let value = "";
  let text = "";
  for (const p of param) {
    const pText = p.ctx.text;
    text += pText;
    switch (p.type) {
      case "content":
        value += p.value;
        break;
      case "argument":
      case "function":
      case "octothorpe":
        value += pText;
        break;
      default:
        throw new ParseError(lt, `Unsupported part in strict mode function arg style: ${pText}`);
    }
  }
  const c = {
    type: "content",
    value: value.trim(),
    ctx: Object.assign({}, param[0].ctx, { text })
  };
  return [c];
}
var strictArgTypes = [
  "number",
  "date",
  "time",
  "spellout",
  "ordinal",
  "duration"
];
var defaultPluralKeys = ["zero", "one", "two", "few", "many", "other"];
var ParseError = class extends Error {
  /** @internal */
  constructor(lt, msg) {
    super(lexer.formatError(lt, msg));
  }
};
var Parser = class {
  lexer;
  strict;
  cardinalKeys;
  ordinalKeys;
  strictPluralKeys;
  constructor(src, opt) {
    this.lexer = lexer.reset(src);
    this.cardinalKeys = opt?.cardinal ?? defaultPluralKeys;
    this.ordinalKeys = opt?.ordinal ?? defaultPluralKeys;
    this.strict = opt?.strict ?? false;
    this.strictPluralKeys = opt?.strictPluralKeys ?? true;
  }
  parse() {
    return this.parseBody(false, true);
  }
  checkSelectKey(lt, type, key) {
    if (key[0] === "=") {
      if (type === "select") {
        throw new ParseError(lt, `The case ${key} is not valid with select`);
      }
    } else if (type !== "select") {
      const keys = type === "plural" ? this.cardinalKeys : this.ordinalKeys;
      if (this.strictPluralKeys && keys.length > 0 && !keys.includes(key)) {
        const msg = `The ${type} case ${key} is not valid in this locale`;
        throw new ParseError(lt, msg);
      }
    }
  }
  parseSelect({ value: arg }, inPlural, ctx, type) {
    const sel = { type, arg, cases: [], ctx };
    if (type === "plural" || type === "selectordinal")
      inPlural = true;
    else if (this.strict)
      inPlural = false;
    for (const lt of this.lexer) {
      switch (lt.type) {
        case "offset":
          if (type === "select") {
            throw new ParseError(lt, "Unexpected plural offset for select");
          }
          if (sel.cases.length > 0) {
            throw new ParseError(lt, "Plural offset must be set before cases");
          }
          sel.pluralOffset = Number(lt.value);
          ctx.text += lt.text;
          ctx.lineBreaks += lt.lineBreaks;
          break;
        case "case": {
          this.checkSelectKey(lt, type, lt.value);
          sel.cases.push({
            key: lt.value,
            tokens: this.parseBody(inPlural),
            ctx: getContext(lt)
          });
          break;
        }
        case "end":
          return sel;
        /* istanbul ignore next: never happens */
        default:
          throw new ParseError(lt, `Unexpected lexer token: ${lt.type}`);
      }
    }
    throw new ParseError(null, "Unexpected message end");
  }
  parseArgToken(lt, inPlural) {
    const ctx = getContext(lt);
    const argType = this.lexer.next();
    if (!argType)
      throw new ParseError(null, "Unexpected message end");
    ctx.text += argType.text;
    ctx.lineBreaks += argType.lineBreaks;
    if (this.strict && (argType.type === "func-simple" || argType.type === "func-args") && !strictArgTypes.includes(argType.value)) {
      const msg = `Invalid strict mode function arg type: ${argType.value}`;
      throw new ParseError(lt, msg);
    }
    switch (argType.type) {
      case "end":
        return { type: "argument", arg: lt.value, ctx };
      case "func-simple": {
        const end = this.lexer.next();
        if (!end)
          throw new ParseError(null, "Unexpected message end");
        if (end.type !== "end") {
          throw new ParseError(end, `Unexpected lexer token: ${end.type}`);
        }
        ctx.text += end.text;
        if (isSelectType(argType.value.toLowerCase())) {
          throw new ParseError(argType, `Invalid type identifier: ${argType.value}`);
        }
        return {
          type: "function",
          arg: lt.value,
          key: argType.value,
          ctx
        };
      }
      case "func-args": {
        if (isSelectType(argType.value.toLowerCase())) {
          const msg = `Invalid type identifier: ${argType.value}`;
          throw new ParseError(argType, msg);
        }
        let param = this.parseBody(this.strict ? false : inPlural);
        if (this.strict && param.length > 0) {
          param = strictArgStyleParam(lt, param);
        }
        return {
          type: "function",
          arg: lt.value,
          key: argType.value,
          param,
          ctx
        };
      }
      case "select":
        if (isSelectType(argType.value)) {
          return this.parseSelect(lt, inPlural, ctx, argType.value);
        } else {
          throw new ParseError(argType, `Unexpected select type ${argType.value}`);
        }
      /* istanbul ignore next: never happens */
      default:
        throw new ParseError(argType, `Unexpected lexer token: ${argType.type}`);
    }
  }
  parseBody(inPlural, atRoot) {
    const tokens = [];
    let content = null;
    for (const lt of this.lexer) {
      if (lt.type === "argument") {
        if (content)
          content = null;
        tokens.push(this.parseArgToken(lt, inPlural));
      } else if (lt.type === "octothorpe" && inPlural) {
        if (content)
          content = null;
        tokens.push({ type: "octothorpe", ctx: getContext(lt) });
      } else if (lt.type === "end" && !atRoot) {
        return tokens;
      } else {
        let value = lt.value;
        if (!inPlural && lt.type === "quoted" && value[0] === "#") {
          if (value.includes("{")) {
            const errMsg = `Unsupported escape pattern: ${value}`;
            throw new ParseError(lt, errMsg);
          }
          value = lt.text;
        }
        if (content) {
          content.value += value;
          content.ctx.text += lt.text;
          content.ctx.lineBreaks += lt.lineBreaks;
        } else {
          content = { type: "content", value, ctx: getContext(lt) };
          tokens.push(content);
        }
      }
    }
    if (atRoot)
      return tokens;
    throw new ParseError(null, "Unexpected message end");
  }
};
function parse(src, options = {}) {
  const parser = new Parser(src, options);
  return parser.parse();
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/cst/names.js
var bidiChars = /^[\u061c\u200e\u200f\u2066-\u2069]+/;
var nameChars = /^[-.+0-9A-Z_a-z\u{a1}-\u{61b}\u{61d}-\u{167f}\u{1681}-\u{1fff}\u{200b}-\u{200d}\u{2010}-\u{2027}\u{2030}-\u{205e}\u{2060}-\u{2065}\u{206a}-\u{2fff}\u{3001}-\u{d7ff}\u{e000}-\u{fdcf}\u{fdf0}-\u{fffd}\u{10000}-\u{1fffd}\u{20000}-\u{2fffd}\u{30000}-\u{3fffd}\u{40000}-\u{4fffd}\u{50000}-\u{5fffd}\u{60000}-\u{6fffd}\u{70000}-\u{7fffd}\u{80000}-\u{8fffd}\u{90000}-\u{9fffd}\u{a0000}-\u{afffd}\u{b0000}-\u{bfffd}\u{c0000}-\u{cfffd}\u{d0000}-\u{dfffd}\u{e0000}-\u{efffd}\u{f0000}-\u{ffffd}\u{100000}-\u{10fffd}]+/u;
var notNameStart = /^[-.0-9]/;
function parseNameValue(source, start) {
  let pos = start;
  const startBidi = source.slice(pos).match(bidiChars);
  if (startBidi)
    pos += startBidi[0].length;
  const match = source.slice(pos).match(nameChars);
  if (!match)
    return null;
  const name = match[0];
  if (notNameStart.test(name))
    return null;
  pos += name.length;
  const endBidi = source.slice(pos).match(bidiChars);
  if (endBidi)
    pos += endBidi[0].length;
  return { value: name.normalize(), end: pos };
}
var parseUnquotedLiteralValue = (source, start) => source.slice(start).match(nameChars)?.[0] ?? "";

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/data-model/from-cst.js
var cstKey = /* @__PURE__ */ Symbol.for("CST");
function messageFromCST(msg) {
  for (const error of msg.errors)
    throw error;
  const declarations2 = msg.declarations ? msg.declarations.map(asDeclaration) : [];
  if (msg.type === "select") {
    return {
      type: "select",
      declarations: declarations2,
      selectors: msg.selectors.map((sel) => asValue(sel)),
      variants: msg.variants.map((variant2) => ({
        keys: variant2.keys.map((key) => key.type === "*" ? { type: "*", [cstKey]: key } : asValue(key)),
        value: asPattern(variant2.value),
        [cstKey]: variant2
      })),
      [cstKey]: msg
    };
  } else {
    return {
      type: "message",
      declarations: declarations2,
      pattern: asPattern(msg.pattern),
      [cstKey]: msg
    };
  }
}
function asDeclaration(decl) {
  switch (decl.type) {
    case "input": {
      const value = asExpression(decl.value, false);
      if (value.arg?.type !== "variable") {
        const { start, end } = decl.value;
        throw new MessageSyntaxError("parse-error", start, end);
      }
      return {
        type: "input",
        name: value.arg.name,
        value,
        [cstKey]: decl
      };
    }
    case "local":
      return {
        type: "local",
        name: asValue(decl.target).name,
        value: asExpression(decl.value, false),
        [cstKey]: decl
      };
    default:
      throw new MessageSyntaxError("parse-error", decl.start, decl.end);
  }
}
var asPattern = (pattern) => pattern.body.map((el) => el.type === "text" ? el.value : asExpression(el, true));
function asExpression(exp, allowMarkup) {
  if (exp.type === "expression") {
    if (allowMarkup && exp.markup) {
      const cm = exp.markup;
      const name = asName(cm.name);
      const kind = cm.open.value === "/" ? "close" : cm.close ? "standalone" : "open";
      const markup = { type: "markup", kind, name };
      if (cm.options.length)
        markup.options = asOptions(cm.options);
      if (exp.attributes.length) {
        markup.attributes = asAttributes(exp.attributes);
      }
      markup[cstKey] = exp;
      return markup;
    }
    const arg = exp.arg ? asValue(exp.arg) : void 0;
    let functionRef;
    const ca = exp.functionRef;
    if (ca) {
      if (ca.type === "function") {
        functionRef = { type: "function", name: asName(ca.name) };
        if (ca.options.length)
          functionRef.options = asOptions(ca.options);
      } else {
        throw new MessageSyntaxError("parse-error", exp.start, exp.end);
      }
    }
    let expression = arg ? { type: "expression", arg } : void 0;
    if (functionRef) {
      functionRef[cstKey] = ca;
      if (expression)
        expression.functionRef = functionRef;
      else
        expression = { type: "expression", functionRef };
    }
    if (expression) {
      if (exp.attributes.length) {
        expression.attributes = asAttributes(exp.attributes);
      }
      expression[cstKey] = exp;
      return expression;
    }
  }
  throw new MessageSyntaxError("parse-error", exp.start, exp.end);
}
function asOptions(options) {
  const map = {};
  for (const opt of options) {
    const name = asName(opt.name);
    if (Object.hasOwn(map, name)) {
      throw new MessageSyntaxError("duplicate-option-name", opt.start, opt.end);
    }
    map[name] = asValue(opt.value);
  }
  return map;
}
function asAttributes(attributes) {
  const map = {};
  for (const attr of attributes) {
    const name = asName(attr.name);
    if (Object.hasOwn(map, name)) {
      throw new MessageSyntaxError("duplicate-attribute", attr.start, attr.end);
    }
    map[name] = attr.value ? asValue(attr.value) : true;
  }
  return map;
}
function asName(id) {
  switch (id.length) {
    case 1:
      return id[0].value;
    case 3:
      return `${id[0].value}:${id[2].value}`;
    default:
      throw new MessageSyntaxError("parse-error", id[0]?.start ?? -1, id.at(-1)?.end ?? -1);
  }
}
function asValue(value) {
  switch (value.type) {
    case "literal":
      return { type: "literal", value: value.value, [cstKey]: value };
    case "variable":
      return { type: "variable", name: value.name, [cstKey]: value };
    default:
      throw new MessageSyntaxError("parse-error", value.start, value.end);
  }
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/errors.js
var MessageError = class extends Error {
  type;
  constructor(type, message) {
    super(message);
    this.type = type;
  }
};
var MessageSyntaxError = class extends MessageError {
  start;
  end;
  /** @private */
  constructor(type, start, end, expected) {
    let message = expected ? `Missing ${expected}` : type;
    if (start >= 0)
      message += ` at ${start}`;
    super(type, message);
    this.start = start;
    this.end = end ?? start + 1;
  }
};
var MessageDataModelError = class extends MessageSyntaxError {
  /** @private */
  constructor(type, node) {
    const { start, end } = node[cstKey] ?? { start: -1, end: -1 };
    super(type, start, end);
  }
};
var MessageFunctionError = class extends MessageError {
  source;
  cause;
  constructor(type, message) {
    super(type, message);
    this.source = "\uFFFD";
  }
};

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/data-model/parse.js
var bidiChars2 = new Set("\u061C\u200E\u200F\u2066\u2067\u2068\u2069");
var whitespaceChars = new Set("	\n\r \u3000");

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/data-model/visit.js
function visit(msg, visitors) {
  const { node, pattern } = visitors;
  const { functionRef = node, attributes = null, declaration = node, expression = node, key = node, markup = node, options = null, value = node, variant: variant2 = node } = visitors;
  const handleOptions = (options_, context) => {
    if (options_) {
      const end = options?.(options_, context);
      if (value) {
        for (const value_ of Object.values(options_)) {
          value(value_, context, "option");
        }
      }
      end?.();
    }
  };
  const handleAttributes = (attributes_, context) => {
    if (attributes_) {
      const end = attributes?.(attributes_, context);
      if (value) {
        for (const value_ of Object.values(attributes_)) {
          if (value_ !== true)
            value(value_, context, "attribute");
        }
      }
      end?.();
    }
  };
  const handleElement = (exp, context) => {
    if (typeof exp === "object") {
      let end;
      switch (exp.type) {
        case "expression": {
          end = expression?.(exp, context);
          if (exp.arg)
            value?.(exp.arg, context, "arg");
          if (exp.functionRef) {
            const endA = functionRef?.(exp.functionRef, context, exp.arg);
            handleOptions(exp.functionRef.options, context);
            endA?.();
          }
          handleAttributes(exp.attributes, context);
          break;
        }
        case "markup": {
          end = markup?.(exp, context);
          handleOptions(exp.options, context);
          handleAttributes(exp.attributes, context);
          break;
        }
      }
      end?.();
    }
  };
  const handlePattern = (pat) => {
    const end = pattern?.(pat);
    for (const el of pat)
      handleElement(el, "placeholder");
    end?.();
  };
  for (const decl of msg.declarations) {
    const end = declaration?.(decl);
    if (decl.value)
      handleElement(decl.value, "declaration");
    end?.();
  }
  if (msg.type === "message") {
    handlePattern(msg.pattern);
  } else {
    if (value)
      for (const sel of msg.selectors)
        value(sel, "selector", "arg");
    for (const vari of msg.variants) {
      const end = variant2?.(vari);
      if (key)
        vari.keys.forEach(key);
      handlePattern(vari.value);
      end?.();
    }
  }
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/data-model/validate.js
function validate(msg, onError = (type, node) => {
  throw new MessageDataModelError(type, node);
}) {
  let selectorCount = 0;
  let missingFallback = null;
  const annotated = /* @__PURE__ */ new Set();
  const declared = /* @__PURE__ */ new Set();
  const functions = /* @__PURE__ */ new Set();
  const localVars = /* @__PURE__ */ new Set();
  const variables = /* @__PURE__ */ new Set();
  const variants = /* @__PURE__ */ new Set();
  let setArgAsDeclared = true;
  visit(msg, {
    declaration(decl) {
      if (!decl.name)
        return void 0;
      if (decl.value.functionRef || decl.type === "local" && decl.value.arg?.type === "variable" && annotated.has(decl.value.arg.name)) {
        annotated.add(decl.name);
      }
      if (decl.type === "local")
        localVars.add(decl.name);
      setArgAsDeclared = decl.type === "local";
      return () => {
        if (declared.has(decl.name))
          onError("duplicate-declaration", decl);
        else
          declared.add(decl.name);
      };
    },
    expression({ functionRef }) {
      if (functionRef)
        functions.add(functionRef.name);
    },
    value(value, context, position) {
      if (value.type !== "variable")
        return;
      variables.add(value.name);
      switch (context) {
        case "declaration":
          if (position !== "arg" || setArgAsDeclared) {
            declared.add(value.name);
          }
          break;
        case "selector":
          selectorCount += 1;
          missingFallback = value;
          if (!annotated.has(value.name)) {
            onError("missing-selector-annotation", value);
          }
      }
    },
    variant(variant2) {
      const { keys } = variant2;
      if (keys.length !== selectorCount)
        onError("key-mismatch", variant2);
      const strKeys = JSON.stringify(keys.map((key) => key.type === "literal" ? key.value : 0));
      if (variants.has(strKeys))
        onError("duplicate-variant", variant2);
      else
        variants.add(strKeys);
      missingFallback &&= keys.every((key) => key.type === "*") ? null : variant2;
    }
  });
  if (missingFallback)
    onError("missing-fallback", missingFallback);
  for (const lv of localVars)
    variables.delete(lv);
  return { functions, variables };
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/dir-utils.js
var RTL = "Adlm,Arab,Hebr,Mand,Nkoo,Rohg,Syrc,Thaa";
function getLocaleDir(locale) {
  if (locale) {
    try {
      if (typeof locale === "string")
        locale = new Intl.Locale(locale);
      const info = locale.getTextInfo?.() ?? locale.textInfo;
      if (info?.direction)
        return info.direction;
      const script2 = locale.maximize().script;
      if (script2)
        return RTL.includes(script2) ? "rtl" : "ltr";
    } catch {
    }
  }
  return "auto";
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/utils.js
function asBoolean(value) {
  if (value && typeof value === "object")
    value = value.valueOf();
  if (typeof value === "boolean")
    return value;
  if (value && typeof value === "object")
    value = String(value);
  if (value === "true")
    return true;
  if (value === "false")
    return false;
  throw new RangeError("Not a boolean");
}
function asPositiveInteger(value) {
  if (value && typeof value === "object")
    value = value.valueOf();
  if (value && typeof value === "object")
    value = String(value);
  if (typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value)) {
    value = Number(value);
  }
  if (typeof value === "number" && value >= 0 && Number.isInteger(value)) {
    return value;
  }
  throw new RangeError("Not a positive integer");
}
function asString(value) {
  if (value && typeof value === "object")
    value = value.valueOf();
  if (typeof value === "string")
    return value;
  if (value && typeof value === "object")
    return String(value);
  throw new RangeError("Not a string");
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/number.js
function readNumericOperand(value) {
  let options = void 0;
  if (typeof value === "object") {
    const valueOf = value?.valueOf;
    if (typeof valueOf === "function") {
      options = value.options;
      value = valueOf.call(value);
    }
  }
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
    }
  }
  if (typeof value !== "bigint" && typeof value !== "number") {
    throw new MessageFunctionError("bad-operand", "Input is not numeric");
  }
  return { value, options };
}
function getMessageNumber(ctx, value, options, canSelect) {
  let { dir, locales } = ctx;
  if (options.useGrouping === "never")
    options.useGrouping = false;
  if (canSelect && "select" in options && !ctx.literalOptionKeys.has("select")) {
    ctx.onError("bad-option", "The option select may only be set by a literal value");
    canSelect = false;
  }
  let locale;
  let nf;
  let cat;
  let str;
  return {
    type: "number",
    get dir() {
      if (dir == null) {
        locale ??= Intl.NumberFormat.supportedLocalesOf(locales, options)[0];
        dir = getLocaleDir(locale);
      }
      return dir;
    },
    get options() {
      return { ...options };
    },
    selectKey: canSelect ? (keys) => {
      let numVal = value;
      if (options.style === "percent") {
        if (typeof numVal === "bigint")
          numVal *= 100n;
        else
          numVal *= 100;
      }
      const str2 = String(numVal);
      if (keys.has(str2))
        return str2;
      if (options.select === "exact")
        return null;
      const pluralOpt = options.select ? { ...options, select: void 0, type: options.select } : options;
      cat ??= new Intl.PluralRules(locales, pluralOpt).select(Number(numVal));
      return keys.has(cat) ? cat : null;
    } : void 0,
    toParts() {
      nf ??= new Intl.NumberFormat(locales, options);
      const parts = nf.formatToParts(value);
      locale ??= nf.resolvedOptions().locale;
      dir ??= getLocaleDir(locale);
      return dir === "ltr" || dir === "rtl" ? [{ type: "number", dir, locale, parts }] : [{ type: "number", locale, parts }];
    },
    toString() {
      nf ??= new Intl.NumberFormat(locales, options);
      str ??= nf.format(value);
      return str;
    },
    valueOf: () => value
  };
}
function number(ctx, exprOpt, operand) {
  const input = readNumericOperand(operand);
  const value = input.value;
  const options = Object.assign({}, input.options, {
    localeMatcher: ctx.localeMatcher,
    style: "decimal"
  });
  for (const [name, optval] of Object.entries(exprOpt)) {
    if (optval === void 0)
      continue;
    try {
      switch (name) {
        case "minimumIntegerDigits":
        case "minimumFractionDigits":
        case "maximumFractionDigits":
        case "minimumSignificantDigits":
        case "maximumSignificantDigits":
        case "roundingIncrement":
          options[name] = asPositiveInteger(optval);
          break;
        case "roundingMode":
        case "roundingPriority":
        case "select":
        // Called 'type' in Intl.PluralRules
        case "signDisplay":
        case "trailingZeroDisplay":
        case "useGrouping":
          options[name] = asString(optval);
      }
    } catch {
      ctx.onError("bad-option", `Value ${optval} is not valid for :number option ${name}`);
    }
  }
  return getMessageNumber(ctx, value, options, true);
}
function integer(ctx, exprOpt, operand) {
  const input = readNumericOperand(operand);
  const value = Number.isFinite(input.value) ? Math.round(input.value) : input.value;
  const options = Object.assign({}, input.options, {
    //localeMatcher: ctx.localeMatcher,
    maximumFractionDigits: 0,
    minimumFractionDigits: void 0,
    minimumSignificantDigits: void 0,
    style: "decimal"
  });
  for (const [name, optval] of Object.entries(exprOpt)) {
    if (optval === void 0)
      continue;
    try {
      switch (name) {
        case "minimumIntegerDigits":
        case "maximumSignificantDigits":
          options[name] = asPositiveInteger(optval);
          break;
        case "select":
        // Called 'type' in Intl.PluralRules
        case "signDisplay":
        case "useGrouping":
          options[name] = asString(optval);
      }
    } catch {
      ctx.onError("bad-option", `Value ${optval} is not valid for :integer option ${name}`);
    }
  }
  return getMessageNumber(ctx, value, options, true);
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/currency.js
function currency(ctx, exprOpt, operand) {
  const input = readNumericOperand(operand);
  const options = Object.assign({}, input.options, {
    localeMatcher: ctx.localeMatcher,
    style: "currency"
  });
  for (const [name, optval] of Object.entries(exprOpt)) {
    if (optval === void 0)
      continue;
    try {
      switch (name) {
        case "currency":
        case "currencySign":
        case "roundingMode":
        case "roundingPriority":
        case "trailingZeroDisplay":
        case "useGrouping":
          options[name] = asString(optval);
          break;
        case "minimumIntegerDigits":
        case "minimumSignificantDigits":
        case "maximumSignificantDigits":
        case "roundingIncrement":
          options[name] = asPositiveInteger(optval);
          break;
        case "currencyDisplay": {
          const strval = asString(optval);
          if (strval === "never") {
            ctx.onError("unsupported-operation", 'Currency display "never" is not yet supported');
          } else {
            options[name] = strval;
          }
          break;
        }
        case "fractionDigits": {
          const strval = asString(optval);
          if (strval === "auto") {
            options.minimumFractionDigits = void 0;
            options.maximumFractionDigits = void 0;
          } else {
            const numval = asPositiveInteger(strval);
            options.minimumFractionDigits = numval;
            options.maximumFractionDigits = numval;
          }
          break;
        }
      }
    } catch {
      ctx.onError("bad-option", `Value ${optval} is not valid for :currency option ${name}`);
    }
  }
  if (!options.currency) {
    throw new MessageFunctionError("bad-operand", "A currency code is required for :currency");
  }
  return getMessageNumber(ctx, input.value, options, false);
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/datetime.js
var dateFieldsValues = /* @__PURE__ */ new Set([
  "weekday",
  "day-weekday",
  "month-day",
  "month-day-weekday",
  "year-month-day",
  "year-month-day-weekday"
]);
var dateLengthValues = /* @__PURE__ */ new Set(["long", "medium", "short"]);
var timePrecisionValues = /* @__PURE__ */ new Set(["hour", "minute", "second"]);
var timeZoneStyleValues = /* @__PURE__ */ new Set(["long", "short"]);
var datetime = (ctx, options, operand) => dateTimeImplementation("datetime", ctx, options, operand);
var date = (ctx, options, operand) => dateTimeImplementation("date", ctx, options, operand);
var time = (ctx, options, operand) => dateTimeImplementation("time", ctx, options, operand);
function dateTimeImplementation(functionName, ctx, exprOpt, operand) {
  const options = {
    localeMatcher: ctx.localeMatcher
  };
  let value = operand;
  if (typeof value === "object" && value !== null) {
    const opt = value.options;
    if (opt) {
      options.calendar = opt.calendar;
      if (functionName !== "date")
        options.hour12 = opt.hour12;
      options.timeZone = opt.timeZone;
    }
    if (typeof value.valueOf === "function")
      value = value.valueOf();
  }
  switch (typeof value) {
    case "number":
    case "string":
      value = new Date(value);
  }
  if (!(value instanceof Date) || isNaN(value.getTime())) {
    throw new MessageFunctionError("bad-operand", "Input is not a valid date");
  }
  if (exprOpt.calendar !== void 0) {
    try {
      options.calendar = asString(exprOpt.calendar);
    } catch {
      ctx.onError("bad-option", `Invalid :${functionName} calendar option value`);
    }
  }
  if (exprOpt.hour12 !== void 0 && functionName !== "date") {
    try {
      options.hour12 = asBoolean(exprOpt.hour12);
    } catch {
      ctx.onError("bad-option", `Invalid :${functionName} hour12 option value`);
    }
  }
  if (exprOpt.timeZone !== void 0) {
    let tz;
    try {
      tz = asString(exprOpt.timeZone);
    } catch {
      ctx.onError("bad-option", `Invalid :${functionName} timeZone option value`);
    }
    if (tz === "input") {
      if (options.timeZone === void 0) {
        ctx.onError("bad-operand", `Missing input timeZone value for :${functionName}`);
      }
    } else if (tz !== void 0) {
      if (options.timeZone !== void 0 && tz !== options.timeZone) {
        throw new MessageFunctionError("bad-option", "Time zone conversion is not supported");
      }
      options.timeZone = tz;
    }
  }
  if (functionName !== "time") {
    const dfName = functionName === "date" ? "fields" : "dateFields";
    const dlName = functionName === "date" ? "length" : "dateLength";
    const dateFieldsValue = readStringOption(ctx, exprOpt, dfName, dateFieldsValues) ?? "year-month-day";
    const dateLength = readStringOption(ctx, exprOpt, dlName, dateLengthValues);
    const dateFields = new Set(dateFieldsValue.split("-"));
    if (dateFields.has("year"))
      options.year = "numeric";
    if (dateFields.has("month")) {
      options.month = dateLength === "long" ? "long" : dateLength === "short" ? "numeric" : "short";
    }
    if (dateFields.has("day"))
      options.day = "numeric";
    if (dateFields.has("weekday")) {
      options.weekday = dateLength === "long" ? "long" : "short";
    }
  }
  if (functionName !== "date") {
    const tpName = functionName === "time" ? "precision" : "timePrecision";
    switch (readStringOption(ctx, exprOpt, tpName, timePrecisionValues)) {
      case "hour":
        options.hour = "numeric";
        break;
      case "second":
        options.hour = "numeric";
        options.minute = "numeric";
        options.second = "numeric";
        break;
      default:
        options.hour = "numeric";
        options.minute = "numeric";
    }
    options.timeZoneName = readStringOption(ctx, exprOpt, "timeZoneStyle", timeZoneStyleValues);
  }
  const dtf = new Intl.DateTimeFormat(ctx.locales, options);
  let dir = ctx.dir;
  let locale;
  let str;
  return {
    type: "datetime",
    get dir() {
      if (dir == null) {
        locale ??= dtf.resolvedOptions().locale;
        dir = getLocaleDir(locale);
      }
      return dir;
    },
    get options() {
      return { ...options };
    },
    toParts() {
      const parts = dtf.formatToParts(value);
      locale ??= dtf.resolvedOptions().locale;
      dir ??= getLocaleDir(locale);
      return dir === "ltr" || dir === "rtl" ? [{ type: "datetime", dir, locale, parts }] : [{ type: "datetime", locale, parts }];
    },
    toString() {
      str ??= dtf.format(value);
      return str;
    },
    valueOf: () => value
  };
}
function readStringOption(ctx, options, name, allowed) {
  const value = options[name];
  if (value !== void 0) {
    try {
      const str = asString(value);
      if (allowed && !allowed.has(str))
        throw Error();
      return str;
    } catch {
      ctx.onError("bad-option", `Invalid value for ${name} option`);
    }
  }
  return void 0;
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/offset.js
function offset(ctx, exprOpt, operand) {
  let { value, options } = readNumericOperand(operand);
  let add;
  try {
    add = "add" in exprOpt ? asPositiveInteger(exprOpt.add) : -1;
  } catch {
    throw new MessageFunctionError("bad-option", `Value ${exprOpt.add} is not valid for :offset option add`);
  }
  let sub;
  try {
    sub = "subtract" in exprOpt ? asPositiveInteger(exprOpt.subtract) : -1;
  } catch {
    throw new MessageFunctionError("bad-option", `Value ${exprOpt.subtract} is not valid for :offset option subtract`);
  }
  if (add < 0 === sub < 0) {
    const msg = 'Exactly one of "add" or "subtract" is required as an :offset option';
    throw new MessageFunctionError("bad-option", msg);
  }
  const delta = add < 0 ? -sub : add;
  if (typeof value === "number")
    value += delta;
  else
    value += BigInt(delta);
  return number(ctx, {}, { valueOf: () => value, options });
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/percent.js
function percent(ctx, exprOpt, operand) {
  const input = readNumericOperand(operand);
  const options = Object.assign({}, input.options, {
    localeMatcher: ctx.localeMatcher,
    style: "percent"
  });
  for (const [name, optval] of Object.entries(exprOpt)) {
    if (optval === void 0)
      continue;
    try {
      switch (name) {
        case "roundingMode":
        case "roundingPriority":
        case "signDisplay":
        case "trailingZeroDisplay":
        case "useGrouping":
          options[name] = asString(optval);
          break;
        case "minimumFractionDigits":
        case "maximumFractionDigits":
        case "minimumSignificantDigits":
        case "maximumSignificantDigits":
          options[name] = asPositiveInteger(optval);
          break;
      }
    } catch {
      ctx.onError("bad-option", `Value ${optval} is not valid for :percent option ${name}`);
    }
  }
  return getMessageNumber(ctx, input.value, options, true);
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/string.js
function string(ctx, _options, operand) {
  const str = operand === void 0 ? "" : String(operand);
  const selStr = str.normalize();
  return {
    type: "string",
    dir: ctx.dir ?? "auto",
    selectKey: (keys) => keys.has(selStr) ? selStr : null,
    toParts() {
      const { dir } = ctx;
      const locale = ctx.locales[0];
      return dir === "ltr" || dir === "rtl" ? [{ type: "string", dir, locale, value: str }] : [{ type: "string", locale, value: str }];
    },
    toString: () => str,
    valueOf: () => str
  };
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/unit.js
function unit(ctx, exprOpt, operand) {
  const input = readNumericOperand(operand);
  const options = Object.assign({}, input.options, {
    localeMatcher: ctx.localeMatcher,
    style: "unit"
  });
  for (const [name, optval] of Object.entries(exprOpt)) {
    if (optval === void 0)
      continue;
    try {
      switch (name) {
        case "signDisplay":
        case "roundingMode":
        case "roundingPriority":
        case "trailingZeroDisplay":
        case "unit":
        case "unitDisplay":
        case "useGrouping":
          options[name] = asString(optval);
          break;
        case "minimumIntegerDigits":
        case "minimumFractionDigits":
        case "maximumFractionDigits":
        case "minimumSignificantDigits":
        case "maximumSignificantDigits":
        case "roundingIncrement":
          options[name] = asPositiveInteger(optval);
          break;
      }
    } catch (error) {
      if (error instanceof MessageError) {
        ctx.onError(error);
      } else {
        ctx.onError("bad-option", `Value ${optval} is not valid for :currency option ${name}`);
      }
    }
  }
  if (!options.unit) {
    throw new MessageFunctionError("bad-operand", "A unit identifier is required for :unit");
  }
  return getMessageNumber(ctx, input.value, options, false);
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/functions/index.js
var DefaultFunctions = {
  /**
   * Supports formatting as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-currency-function | :currency function}.
   *
   * The `operand` must be a number, BigInt, or string representing a JSON number,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   *
   * The `currency` option must be provided by either the operand's `options` or the `exprOpt` expression options.
   */
  currency,
  /**
   * Supports formatting and selection as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-integer-function | :integer function}.
   *
   * The `operand` must be a number, BigInt, or string representing a JSON number,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   */
  integer,
  /**
   * Supports formatting and selection as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-number-function | :number function}.
   *
   * The `operand` must be a number, BigInt, or string representing a JSON number,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   */
  number,
  /**
   * Supports formatting and selection as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-offset-function | :offset function}.
   *
   * The `operand` must be a number, BigInt, or string representing a JSON number,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   */
  offset,
  /**
   * Supports formatting as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-percent-function | :percent function}.
   *
   * The `operand` must be a number, BigInt, or string representing a JSON number,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   */
  percent,
  /**
   * Supports formatting and selection as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-string-function | :string function}.
   *
   * The `operand` must be a stringifiable value.
   * An `undefined` value is resolved as an empty string.
   */
  string
};
DefaultFunctions = Object.freeze(Object.assign(/* @__PURE__ */ Object.create(null), DefaultFunctions));
var DraftFunctions = {
  /**
   * Supports formatting as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-date-function | :date function}.
   *
   * The `operand` must be a Date, number, or string representing a date,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   */
  date,
  /**
   * Supports formatting as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-datetime-function | :datetime function}.
   *
   * The `operand` must be a Date, number, or string representing a date,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   */
  datetime,
  /**
   * Supports formatting as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-time-function | :time function}.
   *
   * The `operand` must be a Date, number, or string representing a date,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   */
  time,
  /**
   * Supports formatting as defined in LDML 48.2 for the
   * {@link https://www.unicode.org/reports/tr35/tr35-78/tr35-messageFormat.html#the-unit-function | :unit function}.
   *
   * The `operand` must be a number, BigInt, or string representing a JSON number,
   * or an object wrapping such a value, with a `valueOf()` accessor and an optional `options` object.
   *
   * The `unit` option must be provided by either the operand's `options` or the `exprOpt` expression options.
   */
  unit
};
DraftFunctions = Object.freeze(Object.assign(/* @__PURE__ */ Object.create(null), DraftFunctions));

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/cst/util.js
var bidiChars3 = new Set("\u061C\u200E\u200F\u2066\u2067\u2068\u2069");
var whitespaceChars2 = new Set("	\n\r \u3000");
function whitespaces(src, start) {
  let hasWS = false;
  let pos = start;
  let ch = src[pos];
  while (bidiChars3.has(ch))
    ch = src[++pos];
  while (whitespaceChars2.has(ch)) {
    hasWS = true;
    ch = src[++pos];
  }
  while (bidiChars3.has(ch) || whitespaceChars2.has(ch))
    ch = src[++pos];
  return { hasWS, end: pos };
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/cst/values.js
function parseText(ctx, start) {
  let value = "";
  let pos = start;
  let i = start;
  loop: for (; i < ctx.source.length; ++i) {
    switch (ctx.source[i]) {
      case "\\": {
        const esc = parseEscape(ctx, i);
        if (esc) {
          value += ctx.source.substring(pos, i) + esc.value;
          i += esc.length;
          pos = i + 1;
        }
        break;
      }
      case "{":
      case "}":
        break loop;
      case "\n":
        if (ctx.resource) {
          const nl = i;
          let next = ctx.source[i + 1];
          while (next === " " || next === "	") {
            i += 1;
            next = ctx.source[i + 1];
          }
          if (i > nl) {
            value += ctx.source.substring(pos, nl + 1);
            pos = i + 1;
          }
        }
        break;
    }
  }
  value += ctx.source.substring(pos, i);
  return { type: "text", start, end: i, value };
}
function parseLiteral(ctx, start, required) {
  if (ctx.source[start] === "|")
    return parseQuotedLiteral(ctx, start);
  const value = parseUnquotedLiteralValue(ctx.source, start);
  if (!value) {
    if (required)
      ctx.onError("empty-token", start, start);
    else
      return void 0;
  }
  const end = start + value.length;
  return { type: "literal", quoted: false, start, end, value };
}
function parseQuotedLiteral(ctx, start) {
  let value = "";
  let pos = start + 1;
  const open = { start, end: pos, value: "|" };
  for (let i = pos; i < ctx.source.length; ++i) {
    switch (ctx.source[i]) {
      case "\\": {
        const esc = parseEscape(ctx, i);
        if (esc) {
          value += ctx.source.substring(pos, i) + esc.value;
          i += esc.length;
          pos = i + 1;
        }
        break;
      }
      case "|":
        value += ctx.source.substring(pos, i);
        return {
          type: "literal",
          quoted: true,
          start,
          end: i + 1,
          open,
          value,
          close: { start: i, end: i + 1, value: "|" }
        };
      case "\n":
        if (ctx.resource) {
          const nl = i;
          let next = ctx.source[i + 1];
          while (next === " " || next === "	") {
            i += 1;
            next = ctx.source[i + 1];
          }
          if (i > nl) {
            value += ctx.source.substring(pos, nl + 1);
            pos = i + 1;
          }
        }
        break;
    }
  }
  value += ctx.source.substring(pos);
  ctx.onError("missing-syntax", ctx.source.length, "|");
  return {
    type: "literal",
    quoted: true,
    start,
    end: ctx.source.length,
    open,
    value,
    close: void 0
  };
}
function parseVariable(ctx, start) {
  const pos = start + 1;
  const open = { start, end: pos, value: "$" };
  const name = parseNameValue(ctx.source, pos);
  if (!name) {
    ctx.onError("empty-token", pos, pos + 1);
    return { type: "variable", start, end: pos, open, name: "" };
  }
  return { type: "variable", start, end: name.end, open, name: name.value };
}
function parseEscape(ctx, start) {
  const raw = ctx.source[start + 1];
  if ("\\{|}".includes(raw))
    return { value: raw, length: 1 };
  if (ctx.resource) {
    let hexLen = 0;
    switch (raw) {
      case "	":
      case " ":
        return { value: raw, length: 1 };
      case "n":
        return { value: "\n", length: 1 };
      case "r":
        return { value: "\r", length: 1 };
      case "t":
        return { value: "	", length: 1 };
      case "u":
        hexLen = 4;
        break;
      case "U":
        hexLen = 6;
        break;
      case "x":
        hexLen = 2;
        break;
    }
    if (hexLen > 0) {
      const h0 = start + 2;
      const raw2 = ctx.source.substring(h0, h0 + hexLen);
      if (raw2.length === hexLen && /^[0-9A-Fa-f]+$/.test(raw2)) {
        return {
          value: String.fromCharCode(parseInt(raw2, 16)),
          length: 1 + hexLen
        };
      }
    }
  }
  ctx.onError("bad-escape", start, start + 2);
  return null;
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/cst/expression.js
function parseExpression(ctx, start) {
  const { source } = ctx;
  let pos = start + 1;
  pos = whitespaces(source, pos).end;
  const arg = source[pos] === "$" ? parseVariable(ctx, pos) : parseLiteral(ctx, pos, false);
  if (arg) {
    pos = arg.end;
    const ws2 = whitespaces(source, pos);
    if (!ws2.hasWS && source[pos] !== "}") {
      ctx.onError("missing-syntax", pos, " ");
    }
    pos = ws2.end;
  }
  let functionRef;
  let markup;
  let junkError;
  switch (source[pos]) {
    case ":":
      functionRef = parseFunctionRefOrMarkup(ctx, pos, "function");
      pos = functionRef.end;
      break;
    case "#":
    case "/":
      if (arg)
        ctx.onError("extra-content", arg.start, arg.end);
      markup = parseFunctionRefOrMarkup(ctx, pos, "markup");
      pos = markup.end;
      break;
    case "@":
    case "}":
      if (!arg)
        ctx.onError("empty-token", start, pos);
      break;
    default:
      if (!arg) {
        const end2 = pos + 1;
        functionRef = { type: "junk", start: pos, end: end2, source: source[pos] };
        junkError = new MessageSyntaxError("parse-error", start, end2);
        ctx.errors.push(junkError);
      }
  }
  const attributes = [];
  let reqWS = Boolean(functionRef || markup);
  let ws = whitespaces(source, pos);
  while (source[ws.end] === "@") {
    if (reqWS && !ws.hasWS)
      ctx.onError("missing-syntax", pos, " ");
    pos = ws.end;
    const attr = parseAttribute(ctx, pos);
    attributes.push(attr);
    pos = attr.end;
    reqWS = true;
    ws = whitespaces(source, pos);
  }
  pos = ws.end;
  const open = { start, end: start + 1, value: "{" };
  let close;
  if (pos >= source.length) {
    ctx.onError("missing-syntax", pos, "}");
  } else {
    if (source[pos] !== "}") {
      const errStart = pos;
      while (pos < source.length && source[pos] !== "}")
        pos += 1;
      if (functionRef?.type === "junk") {
        functionRef.end = pos;
        functionRef.source = source.substring(functionRef.start, pos);
        if (junkError)
          junkError.end = pos;
      } else {
        ctx.onError("extra-content", errStart, pos);
      }
    }
    if (source[pos] === "}") {
      close = { start: pos, end: pos + 1, value: "}" };
      pos += 1;
    }
  }
  const braces = close ? [open, close] : [open];
  const end = pos;
  return markup ? { type: "expression", start, end, braces, markup, attributes } : {
    type: "expression",
    start,
    end,
    braces,
    arg,
    functionRef,
    attributes
  };
}
function parseFunctionRefOrMarkup(ctx, start, type) {
  const { source } = ctx;
  const id = parseIdentifier(ctx, start + 1);
  let pos = id.end;
  const options = [];
  let close;
  while (pos < source.length) {
    let ws = whitespaces(source, pos);
    const next = source[ws.end];
    if (next === "@" || next === "}")
      break;
    if (next === "/" && source[start] === "#") {
      pos = ws.end + 1;
      close = { start: pos - 1, end: pos, value: "/" };
      ws = whitespaces(source, pos);
      if (ws.hasWS)
        ctx.onError("extra-content", pos, ws.end);
      break;
    }
    if (!ws.hasWS)
      ctx.onError("missing-syntax", pos, " ");
    pos = ws.end;
    const opt = parseOption(ctx, pos);
    if (opt.end === pos)
      break;
    options.push(opt);
    pos = opt.end;
  }
  if (type === "function") {
    const open = { start, end: start + 1, value: ":" };
    return { type, start, end: pos, open, name: id.parts, options };
  } else {
    const open = { start, end: start + 1, value: source[start] };
    return { type, start, end: pos, open, name: id.parts, options, close };
  }
}
function parseOption(ctx, start) {
  const id = parseIdentifier(ctx, start);
  let pos = whitespaces(ctx.source, id.end).end;
  let equals;
  if (ctx.source[pos] === "=") {
    equals = { start: pos, end: pos + 1, value: "=" };
    pos += 1;
  } else {
    ctx.onError("missing-syntax", pos, "=");
  }
  pos = whitespaces(ctx.source, pos).end;
  const value = ctx.source[pos] === "$" ? parseVariable(ctx, pos) : parseLiteral(ctx, pos, true);
  return { start, end: value.end, name: id.parts, equals, value };
}
function parseIdentifier(ctx, start) {
  const { source } = ctx;
  const name0 = parseNameValue(source, start);
  if (!name0) {
    ctx.onError("empty-token", start, start + 1);
    return { parts: [{ start, end: start, value: "" }], end: start };
  }
  let pos = name0.end;
  const id0 = { start, end: pos, value: name0.value };
  if (source[pos] !== ":")
    return { parts: [id0], end: pos };
  const sep = { start: pos, end: pos + 1, value: ":" };
  pos += 1;
  const name1 = parseNameValue(source, pos);
  if (name1) {
    const id1 = { start: pos, end: name1.end, value: name1.value };
    return { parts: [id0, sep, id1], end: name1.end };
  } else {
    ctx.onError("empty-token", pos, pos + 1);
    return { parts: [id0, sep], end: pos };
  }
}
function parseAttribute(ctx, start) {
  const { source } = ctx;
  const id = parseIdentifier(ctx, start + 1);
  let pos = id.end;
  const ws = whitespaces(source, pos);
  let equals;
  let value;
  if (source[ws.end] === "=") {
    pos = ws.end + 1;
    equals = { start: pos - 1, end: pos, value: "=" };
    pos = whitespaces(source, pos).end;
    value = parseLiteral(ctx, pos, true);
    pos = value.end;
  }
  return {
    start,
    end: pos,
    open: { start, end: start + 1, value: "@" },
    name: id.parts,
    equals,
    value
  };
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/cst/declarations.js
function parseDeclarations(ctx, start) {
  const { source } = ctx;
  let pos = start;
  const declarations2 = [];
  loop: while (source[pos] === ".") {
    const keyword = source.substr(pos, 6);
    let decl;
    switch (keyword) {
      case ".match":
        break loop;
      case ".input":
        decl = parseInputDeclaration(ctx, pos);
        break;
      case ".local":
        decl = parseLocalDeclaration(ctx, pos);
        break;
      default:
        decl = parseDeclarationJunk(ctx, pos);
    }
    declarations2.push(decl);
    pos = whitespaces(source, decl.end).end;
  }
  return { declarations: declarations2, end: pos };
}
function parseInputDeclaration(ctx, start) {
  let pos = start + 6;
  const keyword = { start, end: pos, value: ".input" };
  pos = whitespaces(ctx.source, pos).end;
  const value = parseDeclarationValue(ctx, pos);
  if (value.type === "expression") {
    if (value.markup || value.arg?.type !== "variable") {
      ctx.onError("bad-input-expression", value.start, value.end);
    }
  }
  return { type: "input", start, end: value.end, keyword, value };
}
function parseLocalDeclaration(ctx, start) {
  const { source } = ctx;
  let pos = start + 6;
  const keyword = { start, end: pos, value: ".local" };
  const ws = whitespaces(source, pos);
  pos = ws.end;
  if (!ws.hasWS)
    ctx.onError("missing-syntax", pos, " ");
  let target;
  if (source[pos] === "$") {
    target = parseVariable(ctx, pos);
    pos = target.end;
  } else {
    const junkStart = pos;
    const junkEndOffset = source.substring(pos).search(/[\t\n\r ={}]/);
    pos = junkEndOffset === -1 ? source.length : pos + junkEndOffset;
    target = {
      type: "junk",
      start: junkStart,
      end: pos,
      source: source.substring(junkStart, pos)
    };
    ctx.onError("missing-syntax", junkStart, "$");
  }
  pos = whitespaces(source, pos).end;
  let equals;
  if (source[pos] === "=") {
    equals = { start: pos, end: pos + 1, value: "=" };
    pos += 1;
  } else {
    ctx.onError("missing-syntax", pos, "=");
  }
  pos = whitespaces(source, pos).end;
  const value = parseDeclarationValue(ctx, pos);
  return {
    type: "local",
    start,
    end: value.end,
    keyword,
    target,
    equals,
    value
  };
}
function parseDeclarationValue(ctx, start) {
  return ctx.source[start] === "{" ? parseExpression(ctx, start) : parseDeclarationJunk(ctx, start);
}
function parseDeclarationJunk(ctx, start) {
  const { source } = ctx;
  const junkEndOffset = source.substring(start + 1).search(/\.[a-z]|{{/);
  let end;
  if (junkEndOffset === -1) {
    end = source.length;
  } else {
    end = start + 1 + junkEndOffset;
    while (/\s/.test(source[end - 1]))
      end -= 1;
  }
  ctx.onError("missing-syntax", start, "{");
  return { type: "junk", start, end, source: source.substring(start, end) };
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/cst/parse-cst.js
var ParseContext = class {
  errors = [];
  resource;
  source;
  constructor(source, opt) {
    this.resource = opt?.resource ?? false;
    this.source = source;
  }
  onError(type, start, end) {
    let err;
    if (type === "missing-syntax") {
      const exp = String(end);
      err = new MessageSyntaxError(type, start, start + exp.length, exp);
    } else {
      err = new MessageSyntaxError(type, start, Number(end));
    }
    this.errors.push(err);
  }
};
function parseCST(source, opt) {
  const ctx = new ParseContext(source, opt);
  const pos = whitespaces(source, 0).end;
  if (source.startsWith(".", pos)) {
    const { declarations: declarations2, end } = parseDeclarations(ctx, pos);
    return source.startsWith(".match", end) ? parseSelectMessage(ctx, end, declarations2) : parsePatternMessage(ctx, end, declarations2, true);
  } else {
    return source.startsWith("{{", pos) ? parsePatternMessage(ctx, pos, [], true) : parsePatternMessage(ctx, 0, [], false);
  }
}
function parsePatternMessage(ctx, start, declarations2, complex) {
  const pattern = parsePattern(ctx, start, complex);
  const pos = whitespaces(ctx.source, pattern.end).end;
  if (pos < ctx.source.length) {
    ctx.onError("extra-content", pos, ctx.source.length);
  }
  return complex ? { type: "complex", declarations: declarations2, pattern, errors: ctx.errors } : { type: "simple", pattern, errors: ctx.errors };
}
function parseSelectMessage(ctx, start, declarations2) {
  let pos = start + 6;
  const match = { start, end: pos, value: ".match" };
  let ws = whitespaces(ctx.source, pos);
  if (!ws.hasWS)
    ctx.onError("missing-syntax", pos, "' '");
  pos = ws.end;
  const selectors = [];
  while (ctx.source[pos] === "$") {
    const sel = parseVariable(ctx, pos);
    selectors.push(sel);
    pos = sel.end;
    ws = whitespaces(ctx.source, pos);
    if (!ws.hasWS)
      ctx.onError("missing-syntax", pos, "' '");
    pos = ws.end;
  }
  if (selectors.length === 0)
    ctx.onError("empty-token", pos, pos + 1);
  const variants = [];
  while (pos < ctx.source.length) {
    const variant2 = parseVariant(ctx, pos);
    if (variant2.end > pos) {
      variants.push(variant2);
      pos = variant2.end;
    } else {
      pos += 1;
    }
    pos = whitespaces(ctx.source, pos).end;
  }
  if (pos < ctx.source.length) {
    ctx.onError("extra-content", pos, ctx.source.length);
  }
  return {
    type: "select",
    declarations: declarations2,
    match,
    selectors,
    variants,
    errors: ctx.errors
  };
}
function parseVariant(ctx, start) {
  let pos = start;
  const keys = [];
  while (pos < ctx.source.length) {
    const ws = whitespaces(ctx.source, pos);
    pos = ws.end;
    const ch = ctx.source[pos];
    if (ch === "{")
      break;
    if (pos > start && !ws.hasWS)
      ctx.onError("missing-syntax", pos, "' '");
    let key;
    if (ch === "*") {
      key = { type: "*", start: pos, end: pos + 1 };
    } else {
      key = parseLiteral(ctx, pos, true);
      key.value = key.value.normalize();
    }
    if (key.end === pos)
      break;
    keys.push(key);
    pos = key.end;
  }
  const value = parsePattern(ctx, pos, true);
  return { start, end: value.end, keys, value };
}
function parsePattern(ctx, start, quoted) {
  let pos = start;
  if (quoted) {
    if (ctx.source.startsWith("{{", pos)) {
      pos += 2;
    } else {
      ctx.onError("missing-syntax", start, "{{");
      return { start, end: start, body: [] };
    }
  }
  const body = [];
  loop: while (pos < ctx.source.length) {
    switch (ctx.source[pos]) {
      case "{": {
        const ph = parseExpression(ctx, pos);
        body.push(ph);
        pos = ph.end;
        break;
      }
      case "}":
        break loop;
      default: {
        const tx = parseText(ctx, pos);
        body.push(tx);
        pos = tx.end;
      }
    }
  }
  if (quoted) {
    const q0 = { start, end: start + 2, value: "{{" };
    let braces;
    if (ctx.source.startsWith("}}", pos)) {
      braces = [q0, { start: pos, end: pos + 2, value: "}}" }];
      pos += 2;
    } else {
      braces = [q0];
      ctx.onError("missing-syntax", pos, "}}");
    }
    return { braces, start, end: pos, body };
  }
  return { start, end: pos, body };
}

// ../../node_modules/.pnpm/messageformat@4.1.0/node_modules/messageformat/lib/cst/stringify-cst.js
function stringifyCST(cst) {
  let str = "";
  if (cst.declarations) {
    for (const decl of cst.declarations) {
      switch (decl.type) {
        case "input": {
          const kw = decl.keyword.value;
          const val = stringifyExpression(decl.value);
          str += `${kw} ${val}
`;
          break;
        }
        case "local": {
          const kw = decl.keyword.value;
          const tgt = stringifyValue(decl.target);
          const eq = decl.equals?.value ?? "=";
          const val = stringifyExpression(decl.value);
          str += `${kw} ${tgt} ${eq} ${val}
`;
          break;
        }
        case "junk":
          str += decl.source + "\n";
          break;
      }
    }
  }
  if (cst.type === "select") {
    str += cst.match.value;
    for (const sel of cst.selectors)
      str += " " + stringifyValue(sel);
    for (const { keys, value } of cst.variants) {
      str += "\n";
      for (const key of keys)
        str += stringifyValue(key) + " ";
      str += stringifyPattern(value, true);
    }
  } else {
    str += stringifyPattern(cst.pattern, cst.type !== "simple" || !!cst.declarations);
  }
  return str;
}
function stringifyPattern({ body, braces }, braced) {
  let str = braced ? braces?.[0]?.value ?? "{{" : "";
  for (const el of body) {
    str += el.type === "text" ? el.value.replace(/[\\{}]/g, "\\$&") : stringifyExpression(el);
  }
  if (braced)
    str += braces?.[1]?.value ?? "}}";
  return str;
}
function stringifyExpression(exp) {
  if (exp?.type !== "expression")
    return exp?.source ?? "";
  const { braces, arg, functionRef, markup, attributes } = exp;
  let str = braces[0]?.value ?? "{";
  if (markup) {
    str += markup.open.value + stringifyIdentifier(markup.name);
    if (markup.type === "markup") {
      for (const opt of markup.options)
        str += stringifyOption(opt);
      if (markup.close)
        str += " " + markup.close.value;
    }
  } else {
    if (arg) {
      str += stringifyValue(arg);
      if (functionRef)
        str += " ";
    }
    switch (functionRef?.type) {
      case "function":
        str += functionRef.open.value + stringifyIdentifier(functionRef.name);
        for (const opt of functionRef.options)
          str += stringifyOption(opt);
        break;
      case "junk":
        str += functionRef.source;
        break;
    }
  }
  for (const { name, equals, value } of attributes) {
    str += " @" + stringifyIdentifier(name);
    if (value)
      str += (equals?.value ?? "=") + stringifyValue(value);
  }
  return str + (braces[1]?.value ?? "}");
}
var stringifyOption = ({ name, equals, value }) => " " + stringifyIdentifier(name) + (equals?.value ?? "=") + stringifyValue(value);
var stringifyIdentifier = (id) => id.map((part) => part.value).join("");
function stringifyValue(value) {
  switch (value.type) {
    case "variable":
      return value.open.value + value.name;
    case "literal":
      if (!value.quoted)
        return value.value;
      return (value.open?.value ?? "|") + value.value.replace(/[\\|]/g, "\\$&") + (value.close?.value ?? "|");
    case "*":
      return "*";
  }
  return value.source ?? "";
}

// src/messages.ts
function prepareMf2(text) {
  const tree = parseCST(text);
  if (tree.errors.length) throw tree.errors[0];
  function fold(expr) {
    const attrs = /* @__PURE__ */ new Map();
    for (const attr of expr.attributes) attrs.set(attr.name.map((t) => t.value).join(""), attr);
    expr.attributes = [...attrs.values()];
  }
  for (const d of tree.declarations ?? [])
    if (d.type !== "junk" && d.value.type === "expression") fold(d.value);
  for (const pattern of tree.type === "select" ? tree.variants.map((v) => v.value) : [tree.pattern])
    for (const part of pattern.body) if (part.type === "expression") fold(part);
  const message = messageFromCST(tree);
  validate(message);
  return stringifyCST(tree);
}
var simple = /* @__PURE__ */ new Set(["number", "date", "time", "spellout", "ordinal", "duration", "choice"]);
function checkTokens(tokens) {
  for (const token of tokens) {
    if ("cases" in token) {
      if (!token.cases.some((c) => c.key === "other")) throw new SyntaxError("missing other");
      for (const c of token.cases) checkTokens(c.tokens);
    } else if (token.type === "function") {
      if (!simple.has(token.key.toLowerCase())) throw new TypeError("unknown type");
      if (token.key.toLowerCase() === "choice") {
        const options = token.param?.map((part) => part.type === "content" ? part.value : "{}").join("");
        if (!options || options.split("|").some(
          (part) => !/^\s*[+-]?(?:∞|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)\s*[#<≤]/.test(
            part
          )
        ))
          throw new SyntaxError("invalid choice branch");
        if (token.param) checkTokens(token.param);
      }
    }
  }
}
function messageError(format, text) {
  try {
    if (format === "mf1") {
      const unquoted = text.replace(/''|'(?=[{}#|])(?:''|[^'])*(?:'|$)/g, "");
      let depth = 0;
      for (const c of unquoted) {
        if (c === "{") depth++;
        if (c === "}" && depth > 0) depth--;
      }
      if (depth) return "message.syntax";
      checkTokens(parse(text, { strictPluralKeys: false }));
    }
    if (format === "mf2") prepareMf2(text);
  } catch (error) {
    if (error instanceof RangeError) return "incomplete";
    return error instanceof TypeError || error instanceof Error && (error.constructor.name === "MessageDataModelError" || "type" in error && error.type === "duplicate-option-name") ? "message.model" : "message.syntax";
  }
  return void 0;
}

// src/input.ts
var encoder = new TextEncoder();
var decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function normalizeInput(input, limits) {
  let text;
  if (typeof input === "string") {
    if (input.length > limits.maxBytes) {
      throw limitError(
        "maxBytes",
        input.length,
        `document is larger than the limit of ${limits.maxBytes} bytes`
      );
    }
    const bytes = encoder.encode(input).byteLength;
    if (bytes > limits.maxBytes) {
      throw limitError(
        "maxBytes",
        bytes,
        `document is ${bytes} bytes, which exceeds the limit of ${limits.maxBytes} bytes`
      );
    }
    if (!isWellFormedString(input)) {
      throw new CliffParseError("input contains an unpaired surrogate");
    }
    text = input;
  } else {
    if (input.byteLength > limits.maxBytes) {
      throw limitError(
        "maxBytes",
        input.byteLength,
        `document is ${input.byteLength} bytes, which exceeds the limit of ${limits.maxBytes} bytes`
      );
    }
    try {
      text = decoder.decode(input);
    } catch {
      throw new CliffParseError("document is not valid UTF-8");
    }
  }
  if (text.startsWith("\uFEFF")) text = text.slice(1);
  if (text.includes("\r")) {
    text = text.replace(/\r\n/g, "\n");
    if (text.includes("\r")) {
      throw new CliffParseError("bare CR is not a valid line ending");
    }
  }
  const lines = text.split("\n");
  if (lines.length > limits.maxLines) {
    throw limitError(
      "maxLines",
      lines.length,
      `document has ${lines.length} lines, which exceeds the limit of ${limits.maxLines}`
    );
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length > limits.maxLineLength) {
      throw limitError(
        "maxLineLength",
        line.length,
        `line is ${line.length} characters long, which exceeds the limit of ${limits.maxLineLength}`,
        i + 1,
        line.slice(0, 120)
      );
    }
  }
  return { text, lines };
}
function assertStringLength(value, line, limit) {
  if (value.length > limit) {
    throw new CliffLimitError(
      `string is ${value.length} characters long, which exceeds the limit of ${limit}`,
      { limit: "maxStringLength", observed: value.length, line }
    );
  }
}

// src/generated/registry.ts
var extlang = new Set(
  "ar-aao ar-abh ar-abv ar-acm ar-acq ar-acw ar-acx ar-acy ar-adf ar-aeb ar-aec ar-afb ar-ajp ar-apc ar-apd ar-arb ar-arq ar-ars ar-ary ar-arz ar-auz ar-avl ar-ayh ar-ayl ar-ayn ar-ayp ar-bbz ar-pga ar-shu ar-ssh kok-gom kok-knn lv-ltg lv-lvs ms-bjn ms-btj ms-bve ms-bvu ms-coa ms-dup ms-hji ms-jak ms-jax ms-kvb ms-kvr ms-kxd ms-lce ms-lcf ms-liw ms-max ms-meo ms-mfa ms-mfb ms-min ms-mqg ms-msi ms-mui ms-orn ms-ors ms-pel ms-pse ms-tmw ms-urk ms-vkk ms-vkt ms-xmm ms-zlm ms-zmi ms-zsm sgn-ads sgn-aed sgn-aen sgn-afg sgn-ajs sgn-ase sgn-asf sgn-asp sgn-asq sgn-asw sgn-bfi sgn-bfk sgn-bog sgn-bqn sgn-bqy sgn-bvl sgn-bzs sgn-cds sgn-csc sgn-csd sgn-cse sgn-csf sgn-csg sgn-csl sgn-csn sgn-csq sgn-csr sgn-csx sgn-doq sgn-dse sgn-dsl sgn-dsz sgn-dyl sgn-ecs sgn-ehs sgn-esl sgn-esn sgn-eso sgn-eth sgn-fcs sgn-fjs sgn-fse sgn-fsl sgn-fss sgn-gds sgn-gse sgn-gsg sgn-gsm sgn-gss sgn-gus sgn-hab sgn-haf sgn-hds sgn-hks sgn-hos sgn-hps sgn-hsh sgn-hsl sgn-icl sgn-iks sgn-ils sgn-inl sgn-ins sgn-ise sgn-isg sgn-isr sgn-jcs sgn-jhs sgn-jks sgn-jls sgn-jos sgn-jsl sgn-jus sgn-kgi sgn-kvk sgn-lbs sgn-lgs sgn-lls sgn-lsb sgn-lsc sgn-lsg sgn-lsl sgn-lsn sgn-lso sgn-lsp sgn-lst sgn-lsv sgn-lsw sgn-lsy sgn-lws sgn-mdl sgn-mfs sgn-mre sgn-msd sgn-msr sgn-mzc sgn-mzg sgn-mzy sgn-nbs sgn-ncs sgn-nsi sgn-nsl sgn-nsp sgn-nsr sgn-nzs sgn-okl sgn-pgz sgn-pks sgn-prl sgn-prz sgn-psc sgn-psd sgn-psg sgn-psl sgn-pso sgn-psp sgn-psr sgn-pys sgn-rib sgn-rms sgn-rnb sgn-rsi sgn-rsl sgn-rsm sgn-rsn sgn-sdl sgn-sfb sgn-sfs sgn-sgg sgn-sgx sgn-slf sgn-sls sgn-sqk sgn-sqs sgn-sqx sgn-ssp sgn-ssr sgn-svk sgn-swl sgn-syy sgn-szs sgn-tse sgn-tsm sgn-tsq sgn-tss sgn-tsy sgn-tza sgn-ugn sgn-ugy sgn-ukl sgn-uks sgn-vgt sgn-vsi sgn-vsl sgn-vsv sgn-wbs sgn-xki sgn-xml sgn-xms sgn-yds sgn-ygs sgn-yhs sgn-ysl sgn-ysm sgn-zhk sgn-zib sgn-zsl sw-swc sw-swh uz-uzn uz-uzs zh-cdo zh-cjy zh-cmn zh-cnp zh-cpx zh-csp zh-czh zh-czo zh-gan zh-hak zh-hnm zh-hsn zh-luh zh-lzh zh-mnp zh-nan zh-sjc zh-wuu zh-yue".split(
    " "
  )
);
var grandfathered = new Set(
  "art-lojban cel-gaulish en-gb-oed i-ami i-bnn i-default i-enochian i-hak i-klingon i-lux i-mingo i-navajo i-pwn i-tao i-tay i-tsu no-bok no-nyn sgn-be-fr sgn-be-nl sgn-ch-de zh-guoyu zh-hakka zh-min zh-min-nan zh-xiang".split(
    " "
  )
);
var language = new Set(
  "aa aaa aab aac aad aae aaf aag aah aai aak aal aam aan aao aap aaq aas aat aau aav aaw aax aaz ab aba abb abc abd abe abf abg abh abi abj abl abm abn abo abp abq abr abs abt abu abv abw abx aby abz aca acb acd ace acf ach aci ack acl acm acn acp acq acr acs act acu acv acw acx acy acz ada adb add ade adf adg adh adi adj adl adn ado adp adq adr ads adt adu adw adx ady adz ae aea aeb aec aed aee aek ael aem aen aeq aer aes aeu aew aey aez af afa afb afd afe afg afh afi afk afn afo afp afs aft afu afz aga agb agc agd age agf agg agh agi agj agk agl agm agn ago agp agq agr ags agt agu agv agw agx agy agz aha ahb ahg ahh ahi ahk ahl ahm ahn aho ahp ahr ahs aht aia aib aic aid aie aif aig aih aii aij aik ail aim ain aio aip aiq air ais ait aiw aix aiy aja ajg aji ajn ajp ajs ajt aju ajw ajz ak akb akc akd ake akf akg akh aki akj akk akl akm ako akp akq akr aks akt aku akv akw akx aky akz ala alc ald ale alf alg alh ali alj alk all alm aln alo alp alq alr als alt alu alv alw alx aly alz am ama amb amc ame amf amg ami amj amk aml amm amn amo amp amq amr ams amt amu amv amw amx amy amz an ana anb anc and ane anf ang anh ani anj ank anl anm ann ano anp anq anr ans ant anu anv anw anx any anz aoa aob aoc aod aoe aof aog aoh aoi aoj aok aol aom aon aor aos aot aou aox aoz apa apb apc apd ape apf apg aph api apj apk apl apm apn apo app apq apr aps apt apu apv apw apx apy apz aqa aqc aqd aqg aqk aql aqm aqn aqp aqr aqt aqz ar arb arc ard are arh ari arj ark arl arn aro arp arq arr ars art aru arv arw arx ary arz as asa asb asc asd ase asf asg ash asi asj ask asl asn aso asp asq asr ass ast asu asv asw asx asy asz ata atb atc atd ate atg ath ati atj atk atl atm atn ato atp atq atr ats att atu atv atw atx aty atz aua aub auc aud aue auf aug auh aui auj auk aul aum aun auo aup auq aur aus aut auu auw aux auy auz av avb avd avi avk avl avm avn avo avs avt avu avv awa awb awc awd awe awg awh awi awk awm awn awo awr aws awt awu awv aww awx awy axb axe axg axk axl axm axx ay aya ayb ayc ayd aye ayg ayh ayi ayk ayl ayn ayo ayp ayq ayr ays ayt ayu ayx ayy ayz az aza azb azc azd azg azj azm azn azo azt azz ba baa bab bac bad bae baf bag bah bai baj bal ban bao bap bar bas bat bau bav baw bax bay baz bba bbb bbc bbd bbe bbf bbg bbh bbi bbj bbk bbl bbm bbn bbo bbp bbq bbr bbs bbt bbu bbv bbw bbx bby bbz bca bcb bcc bcd bce bcf bcg bch bci bcj bck bcl bcm bcn bco bcp bcq bcr bcs bct bcu bcv bcw bcy bcz bda bdb bdc bdd bde bdf bdg bdh bdi bdj bdk bdl bdm bdn bdo bdp bdq bdr bds bdt bdu bdv bdw bdx bdy bdz be bea beb bec bed bee bef beg beh bei bej bek bem beo bep beq ber bes bet beu bev bew bex bey bez bfa bfb bfc bfd bfe bff bfg bfh bfi bfj bfk bfl bfm bfn bfo bfp bfq bfr bfs bft bfu bfw bfx bfy bfz bg bga bgb bgc bgd bge bgf bgg bgi bgj bgk bgl bgm bgn bgo bgp bgq bgr bgs bgt bgu bgv bgw bgx bgy bgz bh bha bhb bhc bhd bhe bhf bhg bhh bhi bhj bhk bhl bhm bhn bho bhp bhq bhr bhs bht bhu bhv bhw bhx bhy bhz bi bia bib bic bid bie bif big bih bij bik bil bim bin bio bip biq bir bit biu biv biw bix biy biz bja bjb bjc bjd bje bjf bjg bjh bji bjj bjk bjl bjm bjn bjo bjp bjq bjr bjs bjt bju bjv bjw bjx bjy bjz bka bkb bkc bkd bkf bkg bkh bki bkj bkk bkl bkm bkn bko bkp bkq bkr bks bkt bku bkv bkw bkx bky bkz bla blb blc bld ble blf blg blh bli blj blk bll blm bln blo blp blq blr bls blt blv blw blx bly blz bm bma bmb bmc bmd bme bmf bmg bmh bmi bmj bmk bml bmm bmn bmo bmp bmq bmr bms bmt bmu bmv bmw bmx bmy bmz bn bna bnb bnc bnd bne bnf bng bni bnj bnk bnl bnm bnn bno bnp bnq bnr bns bnt bnu bnv bnw bnx bny bnz bo boa bob boe bof bog boh boi boj bok bol bom bon boo bop boq bor bot bou bov bow box boy boz bpa bpb bpc bpd bpe bpg bph bpi bpj bpk bpl bpm bpn bpo bpp bpq bpr bps bpt bpu bpv bpw bpx bpy bpz bqa bqb bqc bqd bqf bqg bqh bqi bqj bqk bql bqm bqn bqo bqp bqq bqr bqs bqt bqu bqv bqw bqx bqy bqz br bra brb brc brd brf brg brh bri brj brk brl brm brn bro brp brq brr brs brt bru brv brw brx bry brz bs bsa bsb bsc bse bsf bsg bsh bsi bsj bsk bsl bsm bsn bso bsp bsq bsr bss bst bsu bsv bsw bsx bsy bta btb btc btd bte btf btg bth bti btj btk btl btm btn bto btp btq btr bts btt btu btv btw btx bty btz bua bub buc bud bue buf bug buh bui buj buk bum bun buo bup buq bus but buu buv buw bux buy buz bva bvb bvc bvd bve bvf bvg bvh bvi bvj bvk bvl bvm bvn bvo bvp bvq bvr bvt bvu bvv bvw bvx bvy bvz bwa bwb bwc bwd bwe bwf bwg bwh bwi bwj bwk bwl bwm bwn bwo bwp bwq bwr bws bwt bwu bww bwx bwy bwz bxa bxb bxc bxd bxe bxf bxg bxh bxi bxj bxk bxl bxm bxn bxo bxp bxq bxr bxs bxu bxv bxw bxx bxz bya byb byc byd bye byf byg byh byi byj byk byl bym byn byo byp byq byr bys byt byv byw byx byy byz bza bzb bzc bzd bze bzf bzg bzh bzi bzj bzk bzl bzm bzn bzo bzp bzq bzr bzs bzt bzu bzv bzw bzx bzy bzz ca caa cab cac cad cae caf cag cah cai caj cak cal cam can cao cap caq car cas cau cav caw cax cay caz cba cbb cbc cbd cbe cbg cbh cbi cbj cbk cbl cbn cbo cbq cbr cbs cbt cbu cbv cbw cby cca ccc ccd cce ccg cch ccj ccl ccm ccn cco ccp ccq ccr ccs cda cdc cdd cde cdf cdg cdh cdi cdj cdm cdn cdo cdr cds cdy cdz ce cea ceb ceg cek cel cen cet cey cfa cfd cfg cfm cga cgc cgg cgk ch chb chc chd chf chg chh chj chk chl chm chn cho chp chq chr cht chw chx chy chz cia cib cic cid cie cih cik cim cin cip cir ciw ciy cja cje cjh cji cjk cjm cjn cjo cjp cjr cjs cjv cjy cka ckb ckh ckl ckm ckn cko ckq ckr cks ckt cku ckv ckx cky ckz cla clc cld cle clh cli clj clk cll clm clo cls clt clu clw cly cma cmc cme cmg cmi cmk cml cmm cmn cmo cmr cms cmt cna cnb cnc cng cnh cni cnk cnl cno cnp cnq cnr cns cnt cnu cnw cnx co coa cob coc cod coe cof cog coh coj cok col com con coo cop coq cot cou cov cow cox coy coz cpa cpb cpc cpe cpf cpg cpi cpn cpo cpp cps cpu cpx cpy cqd cqu cr cra crb crc crd crf crg crh cri crj crk crl crm crn cro crp crq crr crs crt crv crw crx cry crz cs csa csb csc csd cse csf csg csh csi csj csk csl csm csn cso csp csq csr css cst csu csv csw csx csy csz cta ctc ctd cte ctg cth ctl ctm ctn cto ctp cts ctt ctu cty ctz cu cua cub cuc cug cuh cui cuj cuk cul cum cuo cup cuq cur cus cut cuu cuv cuw cux cuy cv cvg cvn cwa cwb cwd cwe cwg cwt cxh cy cya cyb cyo czh czk czn czo czt da daa dac dad dae daf dag dah dai daj dak dal dam dao dap daq dar das dau dav daw dax day daz dba dbb dbd dbe dbf dbg dbi dbj dbl dbm dbn dbo dbp dbq dbr dbt dbu dbv dbw dby dcc dcr dda ddd dde ddg ddi ddj ddn ddo ddr dds ddw de dec ded dee def deg deh dei dek del dem den dep deq der des dev dez dga dgb dgc dgd dge dgg dgh dgi dgk dgl dgn dgo dgr dgs dgt dgu dgw dgx dgz dha dhd dhg dhi dhl dhm dhn dho dhr dhs dhu dhv dhw dhx dia dib dic did dif dig dih dii dij dik dil dim din dio dip diq dir dis dit diu diw dix diy diz dja djb djc djd dje djf dji djj djk djl djm djn djo djr dju djw dka dkg dkk dkl dkr dks dkx dlg dlk dlm dln dma dmb dmc dmd dme dmf dmg dmk dml dmm dmn dmo dmr dms dmu dmv dmw dmx dmy dna dnd dne dng dni dnj dnk dnn dno dnr dnt dnu dnv dnw dny doa dob doc doe dof doh doi dok dol don doo dop doq dor dos dot dov dow dox doy doz dpp dra drb drc drd dre drg drh dri drl drn dro drq drr drs drt dru drw dry dsb dse dsh dsi dsk dsl dsn dso dsq dsz dta dtb dtd dth dti dtk dtm dtn dto dtp dtr dts dtt dtu dty dua dub duc dud due duf dug duh dui duj duk dul dum dun duo dup duq dur dus duu duv duw dux duy duz dv dva dwa dwk dwl dwr dws dwu dww dwy dwz dya dyb dyd dyg dyi dyl dym dyn dyo dyr dyu dyy dz dza dzd dze dzg dzl dzn eaa ebc ebg ebk ebo ebr ebu ecr ecs ecy ee eee efa efe efi ega egl egm ego egx egy ehs ehu eip eit eiv eja eka ekc eke ekg eki ekk ekl ekm eko ekp ekr eky el ele elh eli elk elm elo elp elu elx ema emb eme emg emi emk emm emn emo emp emq ems emu emw emx emy emz en ena enb enc end enf enh enl enm enn eno enq enr enu env enw enx eo eot epi era erg erh eri erk ero err ers ert erw es ese esg esh esi esk esl esm esn eso esq ess esu esx esy et etb etc eth etn eto etr ets ett etu etx etz eu eud euq eve evh evn ewo ext eya eyo eza eze fa faa fab fad faf fag fah fai faj fak fal fam fan fap far fat fau fax fay faz fbl fcs fer ff ffi ffm fgr fi fia fie fif fil fip fir fit fiu fiw fj fjs fkk fkv fla flh fli fll fln flr fly fmp fmu fnb fng fni fo fod foi fom fon for fos fox fpe fqs fr frc frd frk frm fro frp frq frr frs frt fse fsl fss fub fuc fud fue fuf fuh fui fuj fum fun fuq fur fut fuu fuv fuy fvr fwa fwe fy ga gaa gab gac gad gae gaf gag gah gai gaj gak gal gam gan gao gap gaq gar gas gat gau gav gaw gax gay gaz gba gbb gbc gbd gbe gbf gbg gbh gbi gbj gbk gbl gbm gbn gbo gbp gbq gbr gbs gbu gbv gbw gbx gby gbz gcc gcd gce gcf gcl gcn gcr gct gd gda gdb gdc gdd gde gdf gdg gdh gdi gdj gdk gdl gdm gdn gdo gdq gdr gds gdt gdu gdx gea geb gec ged gef geg geh gei gej gek gel gem geq ges gev gew gex gey gez gfk gft gfx gga ggb ggd gge ggg ggk ggl ggn ggo ggr ggt ggu ggw gha ghc ghe ghh ghk ghl ghn gho ghr ghs ght gia gib gic gid gie gig gih gii gil gim gin gio gip giq gir gis git giu giw gix giy giz gji gjk gjm gjn gjr gju gka gkd gke gkn gko gkp gku gl glb glc gld glh gli glj glk gll glo glr glu glw gly gma gmb gmd gme gmg gmh gml gmm gmn gmq gmr gmu gmv gmw gmx gmy gmz gn gna gnb gnc gnd gne gng gnh gni gnj gnk gnl gnm gnn gno gnq gnr gnt gnu gnw gnz goa gob goc god goe gof gog goh goi goj gok gol gom gon goo gop goq gor gos got gou gov gow gox goy goz gpa gpe gpn gqa gqi gqn gqr gqu gra grb grc grd grg grh gri grj grk grm gro grq grr grs grt gru grv grw grx gry grz gse gsg gsl gsm gsn gso gsp gss gsw gta gti gtu gu gua gub guc gud gue guf gug guh gui guk gul gum gun guo gup guq gur gus gut guu guv guw gux guz gv gva gvc gve gvf gvj gvl gvm gvn gvo gvp gvr gvs gvy gwa gwb gwc gwd gwe gwf gwg gwi gwj gwm gwn gwr gwt gwu gww gwx gxx gya gyb gyd gye gyf gyg gyi gyl gym gyn gyo gyr gyy gyz gza gzi gzn ha haa hab hac had hae haf hag hah hai haj hak hal ham han hao hap haq har has hav haw hax hay haz hba hbb hbn hbo hbu hca hch hdn hds hdy he hea hed heg heh hei hem hgm hgw hhi hhr hhy hi hia hib hid hif hig hih hii hij hik hil him hio hir hit hiw hix hji hka hke hkh hkk hkn hks hla hlb hld hle hlt hlu hma hmb hmc hmd hme hmf hmg hmh hmi hmj hmk hml hmm hmn hmp hmq hmr hms hmt hmu hmv hmw hmx hmy hmz hna hnd hne hng hnh hni hnj hnm hnn hno hns hnu ho hoa hob hoc hod hoe hoh hoi hoj hok hol hom hoo hop hor hos hot hov how hoy hoz hpo hps hr hra hrc hre hrk hrm hro hrp hrr hrt hru hrw hrx hrz hsb hsh hsl hsn hss ht hti hto hts htu htx hu hub huc hud hue huf hug huh hui huj huk hul hum huo hup huq hur hus hut huu huv huw hux huy huz hvc hve hvk hvn hvv hwa hwc hwo hy hya hyw hyx hz ia iai ian iap iar iba ibb ibd ibe ibg ibh ibi ibl ibm ibn ibr ibu iby ica ich icl icr id ida idb idc idd ide idi idr ids idt idu ie ifa ifb ife iff ifk ifm ifu ify ig igb ige igg igl igm ign igo igs igw ihb ihi ihp ihw ii iin iir ijc ije ijj ijn ijo ijs ik ike ikh iki ikk ikl iko ikp ikr iks ikt ikv ikw ikx ikz ila ilb ilg ili ilk ill ilm ilo ilp ils ilu ilv ilw ima ime imi iml imn imo imr ims imt imy in inb inc ine ing inh inj inl inm inn ino inp ins int inz io ior iou iow ipi ipo iqu iqw ira ire irh iri irk irn iro irr iru irx iry is isa isc isd ise isg ish isi isk ism isn iso isr ist isu isv it itb itc itd ite iti itk itl itm ito itr its itt itv itw itx ity itz iu ium ivb ivv iw iwk iwm iwo iws ixc ixl iya iyo iyx izh izi izm izr izz ja jaa jab jac jad jae jaf jah jaj jak jal jam jan jao jaq jar jas jat jau jax jay jaz jbe jbi jbj jbk jbm jbn jbo jbr jbt jbu jbw jcs jct jda jdg jdt jeb jee jeg jeh jei jek jel jen jer jet jeu jgb jge jgk jgo jhi jhs ji jia jib jic jid jie jig jih jii jil jim jio jiq jit jiu jiv jiy jje jjr jka jkm jko jkp jkr jks jku jle jls jma jmb jmc jmd jmi jml jmn jmr jms jmw jmx jna jnd jng jni jnj jnl jns job jod jog jor jos jow jpa jpr jpx jqr jra jrb jrr jrt jru jsl jua jub juc jud juh jui juk jul jum jun juo jup jur jus jut juu juw juy jv jvd jvn jw jwi jya jye jyy ka kaa kab kac kad kae kaf kag kah kai kaj kak kam kao kap kaq kar kav kaw kax kay kba kbb kbc kbd kbe kbf kbg kbh kbi kbj kbk kbl kbm kbn kbo kbp kbq kbr kbs kbt kbu kbv kbw kbx kby kbz kca kcb kcc kcd kce kcf kcg kch kci kcj kck kcl kcm kcn kco kcp kcq kcr kcs kct kcu kcv kcw kcx kcy kcz kda kdc kdd kde kdf kdg kdh kdi kdj kdk kdl kdm kdn kdo kdp kdq kdr kdt kdu kdv kdw kdx kdy kdz kea keb kec ked kee kef keg keh kei kej kek kel kem ken keo kep keq ker kes ket keu kev kew kex key kez kfa kfb kfc kfd kfe kff kfg kfh kfi kfj kfk kfl kfm kfn kfo kfp kfq kfr kfs kft kfu kfv kfw kfx kfy kfz kg kga kgb kgc kgd kge kgf kgg kgh kgi kgj kgk kgl kgm kgn kgo kgp kgq kgr kgs kgt kgu kgv kgw kgx kgy kha khb khc khd khe khf khg khh khi khj khk khl khn kho khp khq khr khs kht khu khv khw khx khy khz ki kia kib kic kid kie kif kig kih kii kij kil kim kio kip kiq kis kit kiu kiv kiw kix kiy kiz kj kja kjb kjc kjd kje kjf kjg kjh kji kjj kjk kjl kjm kjn kjo kjp kjq kjr kjs kjt kju kjv kjx kjy kjz kk kka kkb kkc kkd kke kkf kkg kkh kki kkj kkk kkl kkm kkn kko kkp kkq kkr kks kkt kku kkv kkw kkx kky kkz kl kla klb klc kld kle klf klg klh kli klj klk kll klm kln klo klp klq klr kls klt klu klv klw klx kly klz km kma kmb kmc kmd kme kmf kmg kmh kmi kmj kmk kml kmm kmn kmo kmp kmq kmr kms kmt kmu kmv kmw kmx kmy kmz kn kna knb knc knd kne knf kng kni knj knk knl knm knn kno knp knq knr kns knt knu knv knw knx kny knz ko koa koc kod koe kof kog koh koi koj kok kol koo kop koq kos kot kou kov kow kox koy koz kpa kpb kpc kpd kpe kpf kpg kph kpi kpj kpk kpl kpm kpn kpo kpp kpq kpr kps kpt kpu kpv kpw kpx kpy kpz kqa kqb kqc kqd kqe kqf kqg kqh kqi kqj kqk kql kqm kqn kqo kqp kqq kqr kqs kqt kqu kqv kqw kqx kqy kqz kr kra krb krc krd kre krf krh kri krj krk krl krm krn kro krp krr krs krt kru krv krw krx kry krz ks ksa ksb ksc ksd kse ksf ksg ksh ksi ksj ksk ksl ksm ksn kso ksp ksq ksr kss kst ksu ksv ksw ksx ksy ksz kta ktb ktc ktd kte ktf ktg kth kti ktj ktk ktl ktm ktn kto ktp ktq ktr kts ktt ktu ktv ktw ktx kty ktz ku kub kuc kud kue kuf kug kuh kui kuj kuk kul kum kun kuo kup kuq kus kut kuu kuv kuw kux kuy kuz kv kva kvb kvc kvd kve kvf kvg kvh kvi kvj kvk kvl kvm kvn kvo kvp kvq kvr kvs kvt kvu kvv kvw kvx kvy kvz kw kwa kwb kwc kwd kwe kwf kwg kwh kwi kwj kwk kwl kwm kwn kwo kwp kwq kwr kws kwt kwu kwv kww kwx kwy kwz kxa kxb kxc kxd kxe kxf kxh kxi kxj kxk kxl kxm kxn kxo kxp kxq kxr kxs kxt kxu kxv kxw kxx kxy kxz ky kya kyb kyc kyd kye kyf kyg kyh kyi kyj kyk kyl kym kyn kyo kyp kyq kyr kys kyt kyu kyv kyw kyx kyy kyz kza kzb kzc kzd kze kzf kzg kzh kzi kzj kzk kzl kzm kzn kzo kzp kzq kzr kzs kzt kzu kzv kzw kzx kzy kzz la laa lab lac lad lae laf lag lah lai laj lak lal lam lan lap laq lar las lau law lax lay laz lb lba lbb lbc lbe lbf lbg lbi lbj lbk lbl lbm lbn lbo lbq lbr lbs lbt lbu lbv lbw lbx lby lbz lcc lcd lce lcf lch lcl lcm lcp lcq lcs lda ldb ldd ldg ldh ldi ldj ldk ldl ldm ldn ldo ldp ldq lea leb lec led lee lef leg leh lei lej lek lel lem len leo lep leq ler les let leu lev lew lex ley lez lfa lfb lfn lg lga lgb lgg lgh lgi lgk lgl lgm lgn lgo lgq lgr lgs lgt lgu lgz lha lhh lhi lhl lhm lhn lhp lhs lht lhu li lia lib lic lid lie lif lig lih lii lij lik lil lio lip liq lir lis liu liv liw lix liy liz lja lje lji ljl ljp ljw ljx lka lkb lkc lkd lke lkh lki lkj lkl lkm lkn lko lkr lks lkt lku lky lla llb llc lld lle llf llg llh lli llj llk lll llm lln llo llp llq lls llu llx lma lmb lmc lmd lme lmf lmg lmh lmi lmj lmk lml lmm lmn lmo lmp lmq lmr lmu lmv lmw lmx lmy lmz ln lna lnb lnd lng lnh lni lnj lnl lnm lnn lno lns lnu lnw lnz lo loa lob loc loe lof log loh loi loj lok lol lom lon loo lop loq lor los lot lou lov low lox loy loz lpa lpe lpn lpo lpx lqr lra lrc lre lrg lri lrk lrl lrm lrn lro lrr lrt lrv lrz lsa lsb lsc lsd lse lsg lsh lsi lsl lsm lsn lso lsp lsr lss lst lsv lsw lsy lt ltc ltg lth lti ltn lto lts ltu lu lua luc lud lue luf luh lui luj luk lul lum lun luo lup luq lur lus lut luu luv luw luy luz lv lva lvi lvk lvl lvs lvu lwa lwe lwg lwh lwl lwm lwo lws lwt lwu lww lxm lya lyg lyn lzh lzl lzn lzz maa mab mad mae maf mag mai maj mak mam man map maq mas mat mau mav maw max maz mba mbb mbc mbd mbe mbf mbh mbi mbj mbk mbl mbm mbn mbo mbp mbq mbr mbs mbt mbu mbv mbw mbx mby mbz mca mcb mcc mcd mce mcf mcg mch mci mcj mck mcl mcm mcn mco mcp mcq mcr mcs mct mcu mcv mcw mcx mcy mcz mda mdb mdc mdd mde mdf mdg mdh mdi mdj mdk mdl mdm mdn mdp mdq mdr mds mdt mdu mdv mdw mdx mdy mdz mea meb mec med mee mef meg meh mei mej mek mel mem men meo mep meq mer mes met meu mev mew mey mez mfa mfb mfc mfd mfe mff mfg mfh mfi mfj mfk mfl mfm mfn mfo mfp mfq mfr mfs mft mfu mfv mfw mfx mfy mfz mg mga mgb mgc mgd mge mgf mgg mgh mgi mgj mgk mgl mgm mgn mgo mgp mgq mgr mgs mgt mgu mgv mgw mgx mgy mgz mh mha mhb mhc mhd mhe mhf mhg mhh mhi mhj mhk mhl mhm mhn mho mhp mhq mhr mhs mht mhu mhw mhx mhy mhz mi mia mib mic mid mie mif mig mih mii mij mik mil mim min mio mip miq mir mis mit miu miw mix miy miz mja mjb mjc mjd mje mjg mjh mji mjj mjk mjl mjm mjn mjo mjp mjq mjr mjs mjt mju mjv mjw mjx mjy mjz mk mka mkb mkc mke mkf mkg mkh mki mkj mkk mkl mkm mkn mko mkp mkq mkr mks mkt mku mkv mkw mkx mky mkz ml mla mlb mlc mld mle mlf mlh mli mlj mlk mll mlm mln mlo mlp mlq mlr mls mlu mlv mlw mlx mlz mma mmb mmc mmd mme mmf mmg mmh mmi mmj mmk mml mmm mmn mmo mmp mmq mmr mmt mmu mmv mmw mmx mmy mmz mn mna mnb mnc mnd mne mnf mng mnh mni mnj mnk mnl mnm mnn mno mnp mnq mnr mns mnt mnu mnv mnw mnx mny mnz mo moa moc mod moe mof mog moh moi moj mok mom moo mop moq mor mos mot mou mov mow mox moy moz mpa mpb mpc mpd mpe mpg mph mpi mpj mpk mpl mpm mpn mpo mpp mpq mpr mps mpt mpu mpv mpw mpx mpy mpz mqa mqb mqc mqe mqf mqg mqh mqi mqj mqk mql mqm mqn mqo mqp mqq mqr mqs mqt mqu mqv mqw mqx mqy mqz mr mra mrb mrc mrd mre mrf mrg mrh mrj mrk mrl mrm mrn mro mrp mrq mrr mrs mrt mru mrv mrw mrx mry mrz ms msb msc msd mse msf msg msh msi msj msk msl msm msn mso msp msq msr mss mst msu msv msw msx msy msz mt mta mtb mtc mtd mte mtf mtg mth mti mtj mtk mtl mtm mtn mto mtp mtq mtr mts mtt mtu mtv mtw mtx mty mua mub muc mud mue mug muh mui muj muk mul mum mun muo mup muq mur mus mut muu muv mux muy muz mva mvb mvd mve mvf mvg mvh mvi mvk mvl mvm mvn mvo mvp mvq mvr mvs mvt mvu mvv mvw mvx mvy mvz mwa mwb mwc mwd mwe mwf mwg mwh mwi mwj mwk mwl mwm mwn mwo mwp mwq mwr mws mwt mwu mwv mww mwx mwy mwz mxa mxb mxc mxd mxe mxf mxg mxh mxi mxj mxk mxl mxm mxn mxo mxp mxq mxr mxs mxt mxu mxv mxw mxx mxy mxz my myb myc myd mye myf myg myh myi myj myk myl mym myn myo myp myq myr mys myt myu myv myw myx myy myz mza mzb mzc mzd mze mzg mzh mzi mzj mzk mzl mzm mzn mzo mzp mzq mzr mzs mzt mzu mzv mzw mzx mzy mzz na naa nab nac nad nae naf nag nah nai naj nak nal nam nan nao nap naq nar nas nat naw nax nay naz nb nba nbb nbc nbd nbe nbf nbg nbh nbi nbj nbk nbm nbn nbo nbp nbq nbr nbs nbt nbu nbv nbw nbx nby nca ncb ncc ncd nce ncf ncg nch nci ncj nck ncl ncm ncn nco ncp ncq ncr ncs nct ncu ncx ncz nd nda ndb ndc ndd ndf ndg ndh ndi ndj ndk ndl ndm ndn ndp ndq ndr nds ndt ndu ndv ndw ndx ndy ndz ne nea neb nec ned nee nef neg neh nei nej nek nem nen neo neq ner nes net neu nev new nex ney nez nfa nfd nfl nfr nfu ng nga ngb ngc ngd nge ngf ngg ngh ngi ngj ngk ngl ngm ngn ngo ngp ngq ngr ngs ngt ngu ngv ngw ngx ngy ngz nha nhb nhc nhd nhe nhf nhg nhh nhi nhk nhm nhn nho nhp nhq nhr nht nhu nhv nhw nhx nhy nhz nia nib nic nid nie nif nig nih nii nij nik nil nim nin nio niq nir nis nit niu niv niw nix niy niz nja njb njd njh nji njj njl njm njn njo njr njs njt nju njx njy njz nka nkb nkc nkd nke nkf nkg nkh nki nkj nkk nkm nkn nko nkp nkq nkr nks nkt nku nkv nkw nkx nkz nl nla nlc nle nlg nli nlj nlk nll nlm nln nlo nlq nlr nlu nlv nlw nlx nly nlz nma nmb nmc nmd nme nmf nmg nmh nmi nmj nmk nml nmm nmn nmo nmp nmq nmr nms nmt nmu nmv nmw nmx nmy nmz nn nna nnb nnc nnd nne nnf nng nnh nni nnj nnk nnl nnm nnn nnp nnq nnr nns nnt nnu nnv nnw nnx nny nnz no noa noc nod noe nof nog noh noi noj nok nol nom non noo nop noq nos not nou nov now noy noz npa npb npg nph npi npl npn npo nps npu npx npy nqg nqk nql nqm nqn nqo nqq nqt nqy nr nra nrb nrc nre nrf nrg nri nrk nrl nrm nrn nrp nrr nrt nru nrx nrz nsa nsb nsc nsd nse nsf nsg nsh nsi nsk nsl nsm nsn nso nsp nsq nsr nss nst nsu nsv nsw nsx nsy nsz ntd nte ntg nti ntj ntk ntm nto ntp ntr nts ntu ntw ntx nty ntz nua nub nuc nud nue nuf nug nuh nui nuj nuk nul num nun nuo nup nuq nur nus nut nuu nuv nuw nux nuy nuz nv nvh nvm nvo nwa nwb nwc nwe nwg nwi nwm nwo nwr nww nwx nwy nxa nxd nxe nxg nxi nxk nxl nxm nxn nxo nxq nxr nxu nxx ny nyb nyc nyd nye nyf nyg nyh nyi nyj nyk nyl nym nyn nyo nyp nyq nyr nys nyt nyu nyv nyw nyx nyy nza nzb nzd nzi nzk nzm nzr nzs nzu nzy nzz oaa oac oak oar oav obi obk obl obm obo obr obt obu oc oca och ocm oco ocu oda odk odt odu ofo ofs ofu ogb ogc oge ogg ogo ogu oht ohu oia oie oin oj ojb ojc ojg ojp ojs ojv ojw oka okb okc okd oke okg okh oki okj okk okl okm okn oko okr oks oku okv okx okz ola olb old ole olk olm olo olr olt olu om oma omb omc ome omg omi omk oml omn omo omp omq omr omt omu omv omw omx omy ona onb one ong oni onj onk onn ono onp onr ons ont onu onw onx ood oog oon oor oos opa opk opm opo opt opy or ora orc ore org orh orn oro orr ors ort oru orv orw orx ory orz os osa osc osd osi osn oso osp ost osu osx ota otb otd ote oti otk otl otm otn oto otq otr ots ott otu otw otx oty otz oua oub oue oui oum oun ovd owi owl oyb oyd oym oyy ozm pa paa pab pac pad pae paf pag pah pai pak pal pam pao pap paq par pas pat pau pav paw pax pay paz pbb pbc pbe pbf pbg pbh pbi pbl pbm pbn pbo pbp pbr pbs pbt pbu pbv pby pbz pca pcb pcc pcd pce pcf pcg pch pci pcj pck pcl pcm pcn pcp pcr pcw pda pdc pdi pdn pdo pdt pdu pea peb ped pee pef peg peh pei pej pek pel pem peo pep peq pes pev pex pey pez pfa pfe pfl pga pgd pgg pgi pgk pgl pgn pgs pgu pgy pgz pha phd phg phh phi phj phk phl phm phn pho phq phr pht phu phv phw pi pia pib pic pid pie pif pig pih pii pij pil pim pin pio pip pir pis pit piu piv piw pix piy piz pjt pka pkb pkc pkg pkh pkn pko pkp pkr pks pkt pku pl pla plb plc pld ple plf plg plh plj plk pll pln plo plp plq plr pls plt plu plv plw ply plz pma pmb pmc pmd pme pmf pmh pmi pmj pmk pml pmm pmn pmo pmq pmr pms pmt pmu pmw pmx pmy pmz pna pnb pnc pnd pne png pnh pni pnj pnk pnl pnm pnn pno pnp pnq pnr pns pnt pnu pnv pnw pnx pny pnz poc pod poe pof pog poh poi pok pom pon poo pop poq pos pot pov pow pox poy poz ppa ppe ppi ppk ppl ppm ppn ppo ppp ppq ppr pps ppt ppu pqa pqe pqm pqw pra prb prc prd pre prf prg prh pri prk prl prm prn pro prp prq prr prs prt pru prw prx pry prz ps psa psc psd pse psg psh psi psl psm psn pso psp psq psr pss pst psu psw psy pt pta pth pti ptn pto ptp ptq ptr ptt ptu ptv ptw pty pua pub puc pud pue puf pug pui puj puk pum puo pup puq pur put puu puw pux puy puz pwa pwb pwg pwi pwm pwn pwo pwr pww pxm pye pym pyn pys pyu pyx pyy pze pzh pzn qaa qab qac qad qae qaf qag qah qai qaj qak qal qam qan qao qap qaq qar qas qat qau qav qaw qax qay qaz qba qbb qbc qbd qbe qbf qbg qbh qbi qbj qbk qbl qbm qbn qbo qbp qbq qbr qbs qbt qbu qbv qbw qbx qby qbz qca qcb qcc qcd qce qcf qcg qch qci qcj qck qcl qcm qcn qco qcp qcq qcr qcs qct qcu qcv qcw qcx qcy qcz qda qdb qdc qdd qde qdf qdg qdh qdi qdj qdk qdl qdm qdn qdo qdp qdq qdr qds qdt qdu qdv qdw qdx qdy qdz qea qeb qec qed qee qef qeg qeh qei qej qek qel qem qen qeo qep qeq qer qes qet qeu qev qew qex qey qez qfa qfb qfc qfd qfe qff qfg qfh qfi qfj qfk qfl qfm qfn qfo qfp qfq qfr qfs qft qfu qfv qfw qfx qfy qfz qga qgb qgc qgd qge qgf qgg qgh qgi qgj qgk qgl qgm qgn qgo qgp qgq qgr qgs qgt qgu qgv qgw qgx qgy qgz qha qhb qhc qhd qhe qhf qhg qhh qhi qhj qhk qhl qhm qhn qho qhp qhq qhr qhs qht qhu qhv qhw qhx qhy qhz qia qib qic qid qie qif qig qih qii qij qik qil qim qin qio qip qiq qir qis qit qiu qiv qiw qix qiy qiz qja qjb qjc qjd qje qjf qjg qjh qji qjj qjk qjl qjm qjn qjo qjp qjq qjr qjs qjt qju qjv qjw qjx qjy qjz qka qkb qkc qkd qke qkf qkg qkh qki qkj qkk qkl qkm qkn qko qkp qkq qkr qks qkt qku qkv qkw qkx qky qkz qla qlb qlc qld qle qlf qlg qlh qli qlj qlk qll qlm qln qlo qlp qlq qlr qls qlt qlu qlv qlw qlx qly qlz qma qmb qmc qmd qme qmf qmg qmh qmi qmj qmk qml qmm qmn qmo qmp qmq qmr qms qmt qmu qmv qmw qmx qmy qmz qna qnb qnc qnd qne qnf qng qnh qni qnj qnk qnl qnm qnn qno qnp qnq qnr qns qnt qnu qnv qnw qnx qny qnz qoa qob qoc qod qoe qof qog qoh qoi qoj qok qol qom qon qoo qop qoq qor qos qot qou qov qow qox qoy qoz qpa qpb qpc qpd qpe qpf qpg qph qpi qpj qpk qpl qpm qpn qpo qpp qpq qpr qps qpt qpu qpv qpw qpx qpy qpz qqa qqb qqc qqd qqe qqf qqg qqh qqi qqj qqk qql qqm qqn qqo qqp qqq qqr qqs qqt qqu qqv qqw qqx qqy qqz qra qrb qrc qrd qre qrf qrg qrh qri qrj qrk qrl qrm qrn qro qrp qrq qrr qrs qrt qru qrv qrw qrx qry qrz qsa qsb qsc qsd qse qsf qsg qsh qsi qsj qsk qsl qsm qsn qso qsp qsq qsr qss qst qsu qsv qsw qsx qsy qsz qta qtb qtc qtd qte qtf qtg qth qti qtj qtk qtl qtm qtn qto qtp qtq qtr qts qtt qtu qtv qtw qtx qty qtz qu qua qub quc qud quf qug quh qui quk qul qum qun qup quq qur qus quv quw qux quy quz qva qvc qve qvh qvi qvj qvl qvm qvn qvo qvp qvs qvw qvy qvz qwa qwc qwe qwh qwm qws qwt qxa qxc qxh qxl qxn qxo qxp qxq qxr qxs qxt qxu qxw qya qyp raa rab rac rad raf rag rah rai raj rak ral ram ran rao rap raq rar ras rat rau rav raw rax ray raz rbb rbk rbl rbp rcf rdb rea reb ree reg rei rej rel rem ren rer res ret rey rga rge rgk rgn rgr rgs rgu rhg rhp ria rib rie rif ril rim rin rir rit riu rjg rji rjs rka rkb rkh rki rkm rkt rkw rm rma rmb rmc rmd rme rmf rmg rmh rmi rmk rml rmm rmn rmo rmp rmq rmr rms rmt rmu rmv rmw rmx rmy rmz rn rna rnb rnd rng rnl rnn rnp rnr rnw ro roa rob roc rod roe rof rog rol rom roo rop ror rou row rpn rpt rri rrm rro rrt rsb rsi rsk rsl rsm rsn rsw rtc rth rtm rts rtw ru rub ruc rue ruf rug ruh rui ruk ruo rup ruq rut ruu ruy ruz rw rwa rwk rwl rwm rwo rwr rxd rxw ryn rys ryu rzh sa saa sab sac sad sae saf sah sai saj sak sal sam sao sap saq sar sas sat sau sav saw sax say saz sba sbb sbc sbd sbe sbf sbg sbh sbi sbj sbk sbl sbm sbn sbo sbp sbq sbr sbs sbt sbu sbv sbw sbx sby sbz sc sca scb sce scf scg sch sci sck scl scn sco scp scq scs sct scu scv scw scx scz sd sda sdb sdc sde sdf sdg sdh sdj sdk sdl sdm sdn sdo sdp sdq sdr sds sdt sdu sdv sdx sdz se sea seb sec sed see sef seg seh sei sej sek sel sem sen seo sep seq ser ses set seu sev sew sey sez sfb sfe sfm sfs sfw sg sga sgb sgc sgd sge sgg sgh sgi sgj sgk sgl sgm sgn sgo sgp sgr sgs sgt sgu sgw sgx sgy sgz sh sha shb shc shd she shg shh shi shj shk shl shm shn sho shp shq shr shs sht shu shv shw shx shy shz si sia sib sid sie sif sig sih sii sij sik sil sim sio sip siq sir sis sit siu siv siw six siy siz sja sjb sjc sjd sje sjg sjk sjl sjm sjn sjo sjp sjr sjs sjt sju sjw sk ska skb skc skd ske skf skg skh ski skj skk skm skn sko skp skq skr sks skt sku skv skw skx sky skz sl sla slc sld sle slf slg slh sli slj sll slm sln slp slq slr sls slt slu slw slx sly slz sm sma smb smc smd smf smg smh smi smj smk sml smm smn smp smq smr sms smt smu smv smw smx smy smz sn snb snc sne snf sng snh sni snj snk snl snm snn sno snp snq snr sns snu snv snw snx sny snz so soa sob soc sod soe sog soh soi soj sok sol son soo sop soq sor sos sou sov sow sox soy soz spb spc spd spe spg spi spk spl spm spn spo spp spq spr sps spt spu spv spx spy sq sqa sqh sqj sqk sqm sqn sqo sqq sqr sqs sqt squ sqx sr sra srb src sre srf srg srh sri srk srl srm srn sro srq srr srs srt sru srv srw srx sry srz ss ssa ssb ssc ssd sse ssf ssg ssh ssi ssj ssk ssl ssm ssn sso ssp ssq ssr sss sst ssu ssv ssx ssy ssz st sta stb std ste stf stg sth sti stj stk stl stm stn sto stp stq str sts stt stu stv stw sty su sua sub suc sue sug sui suj suk sul sum suo suq sur sus sut suv suw sux suy suz sv sva svb svc sve svk svm svr svs svx sw swb swc swf swg swh swi swj swk swl swm swn swo swp swq swr sws swt swu swv sww swx swy sxb sxc sxe sxg sxk sxl sxm sxn sxo sxr sxs sxu sxw sya syb syc syd syi syk syl sym syn syo syr sys syw syx syy sza szb szc szd sze szg szl szn szp szs szv szw szy ta taa tab tac tad tae taf tag tai taj tak tal tan tao tap taq tar tas tau tav taw tax tay taz tba tbb tbc tbd tbe tbf tbg tbh tbi tbj tbk tbl tbm tbn tbo tbp tbq tbr tbs tbt tbu tbv tbw tbx tby tbz tca tcb tcc tcd tce tcf tcg tch tci tck tcl tcm tcn tco tcp tcq tcs tct tcu tcw tcx tcy tcz tda tdb tdc tdd tde tdf tdg tdh tdi tdj tdk tdl tdm tdn tdo tdq tdr tds tdt tdu tdv tdx tdy te tea teb tec ted tee tef teg teh tei tek tem ten teo tep teq ter tes tet teu tev tew tex tey tez tfi tfn tfo tfr tft tg tga tgb tgc tgd tge tgf tgg tgh tgi tgj tgn tgo tgp tgq tgr tgs tgt tgu tgv tgw tgx tgy tgz th thc thd the thf thh thi thk thl thm thn thp thq thr ths tht thu thv thw thx thy thz ti tia tic tid tie tif tig tih tii tij tik til tim tin tio tip tiq tis tit tiu tiv tiw tix tiy tiz tja tjg tji tjj tjl tjm tjn tjo tjp tjs tju tjw tk tka tkb tkd tke tkf tkg tkk tkl tkm tkn tkp tkq tkr tks tkt tku tkv tkw tkx tkz tl tla tlb tlc tld tlf tlg tlh tli tlj tlk tll tlm tln tlo tlp tlq tlr tls tlt tlu tlv tlw tlx tly tma tmb tmc tmd tme tmf tmg tmh tmi tmj tmk tml tmm tmn tmo tmp tmq tmr tms tmt tmu tmv tmw tmy tmz tn tna tnb tnc tnd tne tnf tng tnh tni tnk tnl tnm tnn tno tnp tnq tnr tns tnt tnu tnv tnw tnx tny tnz to tob toc tod toe tof tog toh toi toj tok tol tom too top toq tor tos tou tov tow tox toy toz tpa tpc tpe tpf tpg tpi tpj tpk tpl tpm tpn tpo tpp tpq tpr tpt tpu tpv tpw tpx tpy tpz tqb tql tqm tqn tqo tqp tqq tqr tqt tqu tqw tr tra trb trc trd tre trf trg trh tri trj trk trl trm trn tro trp trq trr trs trt tru trv trw trx try trz ts tsa tsb tsc tsd tse tsf tsg tsh tsi tsj tsk tsl tsm tsp tsq tsr tss tst tsu tsv tsw tsx tsy tsz tt tta ttb ttc ttd tte ttf ttg tth tti ttj ttk ttl ttm ttn tto ttp ttq ttr tts ttt ttu ttv ttw tty ttz tua tub tuc tud tue tuf tug tuh tui tuj tul tum tun tuo tup tuq tus tut tuu tuv tuw tux tuy tuz tva tvd tve tvg tvi tvk tvl tvm tvn tvo tvs tvt tvu tvw tvx tvy tw twa twb twc twd twe twf twg twh twl twm twn two twp twq twr twt twu tww twx twy txa txb txc txe txg txh txi txj txm txn txo txq txr txs txt txu txx txy ty tya tye tyh tyi tyj tyl tyn typ tyr tys tyt tyu tyv tyx tyy tyz tza tzh tzj tzl tzm tzn tzo tzx uam uan uar uba ubi ubl ubr ubu uby uda ude udg udi udj udl udm udu ues ufi ug uga ugb uge ugh ugn ugo ugy uha uhn uis uiv uji uk uka ukg ukh uki ukk ukl ukp ukq uks uku ukv ukw uky ula ulb ulc ule ulf uli ulk ull ulm uln ulu ulw uly uma umb umc umd umg umi umm umn umo ump umr ums umu una und une ung uni unk unm unn unp unr unu unx unz uok uon upi upv ur ura urb urc ure urf urg urh uri urj urk url urm urn uro urp urr urt uru urv urw urx ury urz usa ush usi usk usp uss usu uta ute uth utp utr utu uum uun uur uuu uve uvh uvl uwa uya uz uzn uzs vaa vae vaf vag vah vai vaj val vam van vao vap var vas vau vav vay vbb vbk ve vec ved vel vem veo vep ver vgr vgt vi vic vid vif vig vil vin vis vit viv vjk vka vki vkj vkk vkl vkm vkn vko vkp vkt vku vkz vlp vls vma vmb vmc vmd vme vmf vmg vmh vmi vmj vmk vml vmm vmp vmq vmr vms vmu vmv vmw vmx vmy vmz vnk vnm vnp vo vor vot vra vro vrs vrt vsi vsl vsn vsv vto vum vun vut vwa wa waa wab wac wad wae waf wag wah wai waj wak wal wam wan wao wap waq war was wat wau wav waw wax way waz wba wbb wbe wbf wbh wbi wbj wbk wbl wbm wbp wbq wbr wbs wbt wbv wbw wca wci wdd wdg wdj wdk wdt wdu wdy wea wec wed weg weh wei wem wen weo wep wer wes wet weu wew wfg wga wgb wgg wgi wgo wgu wgw wgy wha whg whk whu wib wic wie wif wig wih wii wij wik wil wim win wir wit wiu wiv wiw wiy wja wji wka wkb wkd wkl wkr wku wkw wky wla wlc wle wlg wlh wli wlk wll wlm wlo wlr wls wlu wlv wlw wlx wly wma wmb wmc wmd wme wmg wmh wmi wmm wmn wmo wms wmt wmw wmx wnb wnc wnd wne wng wni wnk wnm wnn wno wnp wnu wnw wny wo woa wob woc wod woe wof wog woi wok wom won woo wor wos wow woy wpc wra wrb wrd wrg wrh wri wrk wrl wrm wrn wro wrp wrr wrs wru wrv wrw wrx wry wrz wsa wsg wsi wsk wsr wss wsu wsv wtb wtf wth wti wtk wtm wtw wua wub wud wuh wul wum wun wur wut wuu wuv wux wuy wwa wwb wwo wwr www wxa wxw wya wyb wyi wym wyn wyr wyy xaa xab xac xad xae xag xai xaj xak xal xam xan xao xap xaq xar xas xat xau xav xaw xay xba xbb xbc xbd xbe xbg xbi xbj xbm xbn xbo xbp xbr xbw xbx xby xcb xcc xce xcg xch xcl xcm xcn xco xcr xct xcu xcv xcw xcy xda xdc xdk xdm xdo xdq xdy xeb xed xeg xel xem xep xer xes xet xeu xfa xga xgb xgd xgf xgg xgi xgl xgm xgn xgr xgu xgw xh xha xhc xhd xhe xhm xhr xht xhu xhv xia xib xii xil xin xip xir xis xiv xiw xiy xjb xjt xka xkb xkc xkd xke xkf xkg xkh xki xkj xkk xkl xkn xko xkp xkq xkr xks xkt xku xkv xkw xkx xky xkz xla xlb xlc xld xle xlg xli xln xlo xlp xls xlu xly xma xmb xmc xmd xme xmf xmg xmh xmj xmk xml xmm xmn xmo xmp xmq xmr xms xmt xmu xmv xmw xmx xmy xmz xna xnb xnd xng xnh xni xnj xnk xnm xnn xno xnq xnr xns xnt xnu xny xnz xoc xod xog xoi xok xom xon xoo xop xor xow xpa xpb xpc xpd xpe xpf xpg xph xpi xpj xpk xpl xpm xpn xpo xpp xpq xpr xps xpt xpu xpv xpw xpx xpy xpz xqa xqt xra xrb xrd xre xrg xri xrm xrn xrq xrr xrt xru xrw xsa xsb xsc xsd xse xsh xsi xsj xsl xsm xsn xso xsp xsq xsr xss xsu xsv xsy xta xtb xtc xtd xte xtg xth xti xtj xtl xtm xtn xto xtp xtq xtr xts xtt xtu xtv xtw xty xtz xua xub xud xug xuj xul xum xun xuo xup xur xut xuu xve xvi xvn xvo xvs xwa xwc xwd xwe xwg xwj xwk xwl xwo xwr xwt xww xxb xxk xxm xxr xxt xya xyb xyj xyk xyl xyt xyy xzh xzm xzp yaa yab yac yad yae yaf yag yah yai yaj yak yal yam yan yao yap yaq yar yas yat yau yav yaw yax yay yaz yba ybb ybd ybe ybh ybi ybj ybk ybl ybm ybn ybo ybx yby ych ycl ycn ycp ycr yda ydd yde ydg ydk yds yea yec yee yei yej yel yen yer yes yet yeu yev yey yga ygi ygl ygm ygp ygr ygs ygu ygw yha yhd yhl yhs yi yia yif yig yih yii yij yik yil yim yin yip yiq yir yis yit yiu yiv yix yiy yiz yka ykg ykh yki ykk ykl ykm ykn yko ykr ykt yku yky yla ylb yle ylg yli yll ylm yln ylo ylr ylu yly yma ymb ymc ymd yme ymg ymh ymi ymk yml ymm ymn ymo ymp ymq ymr yms ymt ymx ymz yna ynb ynd yne yng ynh ynk ynl ynn yno ynq yns ynu yo yob yog yoi yok yol yom yon yos yot yox yoy ypa ypb ypg yph ypk ypm ypn ypo ypp ypz yra yrb yre yri yrk yrl yrm yrn yro yrs yrw yry ysc ysd ysg ysl ysm ysn yso ysp ysr yss ysy yta ytl ytp ytw yty yua yub yuc yud yue yuf yug yui yuj yuk yul yum yun yup yuq yur yut yuu yuw yux yuy yuz yva yvt ywa ywg ywl ywn ywq ywr ywt ywu yww yxa yxg yxl yxm yxu yxy yyr yyu yyz yzg yzk za zaa zab zac zad zae zaf zag zah zai zaj zak zal zam zao zap zaq zar zas zat zau zav zaw zax zay zaz zba zbc zbe zbl zbt zbu zbw zca zcd zch zdj zea zeg zeh zem zen zga zgb zgh zgm zgn zgr zh zhb zhd zhi zhk zhn zhw zhx zia zib zik zil zim zin zir ziw ziz zka zkb zkd zkg zkh zkk zkn zko zkp zkr zkt zku zkv zkz zla zle zlj zlm zln zlq zls zlu zlw zma zmb zmc zmd zme zmf zmg zmh zmi zmj zmk zml zmm zmn zmo zmp zmq zmr zms zmt zmu zmv zmw zmx zmy zmz zna znd zne zng znk zns zoc zoh zom zoo zoq zor zos zpa zpb zpc zpd zpe zpf zpg zph zpi zpj zpk zpl zpm zpn zpo zpp zpq zpr zps zpt zpu zpv zpw zpx zpy zpz zqe zra zrg zrn zro zrp zrs zsa zsk zsl zsm zsr zsu zte ztg ztl ztm ztn ztp ztq zts ztt ztu ztx zty zu zua zuh zum zun zuy zwa zxx zyb zyg zyj zyn zyp zza zzj".split(
    " "
  )
);
var redundant = new Set(
  "az-arab az-cyrl az-latn be-latn bs-cyrl bs-latn de-1901 de-1996 de-at-1901 de-at-1996 de-ch-1901 de-ch-1996 de-de-1901 de-de-1996 en-boont en-scouse es-419 iu-cans iu-latn mn-cyrl mn-mong sgn-br sgn-co sgn-de sgn-dk sgn-es sgn-fr sgn-gb sgn-gr sgn-ie sgn-it sgn-jp sgn-mx sgn-ni sgn-nl sgn-no sgn-pt sgn-se sgn-us sgn-za sl-nedis sl-rozaj sr-cyrl sr-latn tg-arab tg-cyrl uz-cyrl uz-latn yi-latn zh-cmn zh-cmn-hans zh-cmn-hant zh-gan zh-hans zh-hans-cn zh-hans-hk zh-hans-mo zh-hans-sg zh-hans-tw zh-hant zh-hant-cn zh-hant-hk zh-hant-mo zh-hant-sg zh-hant-tw zh-wuu zh-yue".split(
    " "
  )
);
var region = new Set(
  "001 002 003 005 009 011 013 014 015 017 018 019 021 029 030 034 035 039 053 054 057 061 142 143 145 150 151 154 155 202 419 aa ac ad ae af ag ai al am an ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bu bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cp cq cr cs cu cv cw cx cy cz dd de dg dj dk dm do dz ea ec ee eg eh er es et eu ez fi fj fk fm fo fr fx ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu ic id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nt nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa qm qn qo qp qq qr qs qt qu qv qw qx qy qz re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st su sv sx sy sz ta tc td tf tg th tj tk tl tm tn to tp tr tt tv tw tz ua ug um un us uy uz va vc ve vg vi vn vu wf ws xa xb xc xd xe xf xg xh xi xj xk xl xm xn xo xp xq xr xs xt xu xv xw xx xy xz yd ye yt yu za zm zr zw zz".split(
    " "
  )
);
var script = new Set(
  "adlm afak aghb ahom arab aran armi armn avst bali bamu bass batk beng berf bhks blis bopo brah brai bugi buhd cakm cans cari cham cher chis chrs cirt copt cpmn cprt cyrl cyrs deva diak dogr dsrt dupl egyd egyh egyp elba elym ethi gara geok geor glag gong gonm goth gran grek gujr gukh guru hanb hang hani hano hans hant hatr hebr hira hluw hmng hmnp hntl hrkt hung inds ital jamo java jpan jurc kali kana kawi khar khmr khoj kitl kits knda kore kpel krai kthi lana laoo latf latg latn leke lepc limb lina linb lisu loma lyci lydi mahj maka mand mani marc maya medf mend merc mero mlym modi mong moon mroo mtei mult mymr nagm nand narb nbat newa nkdb nkgb nkoo nshu ogam olck onao orkh orya osge osma ougr palm pauc pcun pelm perm phag phli phlp phlv phnx piqd plrd prti psin qaaa qaab qaac qaad qaae qaaf qaag qaah qaai qaaj qaak qaal qaam qaan qaao qaap qaaq qaar qaas qaat qaau qaav qaaw qaax qaay qaaz qaba qabb qabc qabd qabe qabf qabg qabh qabi qabj qabk qabl qabm qabn qabo qabp qabq qabr qabs qabt qabu qabv qabw qabx ranj rjng rohg roro runr samr sara sarb saur seal sgnw shaw shrd shui sidd sidt sind sinh sogd sogo sora soyo sund sunu sylo syrc syre syrj syrn tagb takr tale talu taml tang tavt tayo telu teng tfng tglg thaa thai tibt tirh tnsa todr tols toto tutg ugar vaii visp vith wara wcho wole xpeo xsux yezi yiii zanb zinh zmth zsye zsym zxxx zyyy zzzz".split(
    " "
  )
);
var variant = new Set(
  "1606nict 1694acad 1901 1959acad 1994 1995 1996 2026 abl1943 akhmimic akuapem alalc97 aluku anpezo ao1990 aranes arevela arevmda arkaika asante auvern baku1926 balanka barese barla basiceng bauddha bciav bcizbl biscayan biske blasl bohairic bohoric boont bornholm cisaup colb1945 cornu creiss dajnko ekavsk emodeng fascia fayyumic fodom fonipa fonkirsh fonnapa fonupa fonxsamp gallo gascon gherd grclass grital grmistr hanoi hepburn heploc hognorsk hsistemo huett ijekavsk itihasa ivanchov jauer jyutping kkcor kleinsch kociewie kscor laukika leidentr lemosin lengadoc lipaw ltg1929 ltg2007 luna1918 lycopol mdcegyp mdctrans mesokem metelko moderat monoton ndyuka nedis newfound nicard njiva nulik osojs oxendict pahawh2 pahawh3 pahawh4 pamaka peano pehoeji petr1708 pinyin polyton provenc puter radikalt rigik rozaj rumgr sahidic saigon scotland scouse simple slepe solba sotav spanglis stadi surmiran sursilv sutsilv synnejyl taglish tailo tarask tongyong tunumiit uccor ucrcor ulster unifon vaidika valbadia valencia vallader vecdruka viennese vivaraup wadegile xsistemo".split(
    " "
  )
);

// src/vocabulary.ts
var TYPE_TAGS = /* @__PURE__ */ new Set([
  "noun",
  "verb",
  "adjective",
  "adverb",
  "pronoun",
  "numeral",
  "preposition",
  "conjunction",
  "particle",
  "interjection",
  "proper-noun",
  "noun-phrase",
  "verb-phrase",
  "adjective-phrase",
  "adverb-phrase",
  "fixed-phrase",
  "idiom",
  "sentence",
  "description",
  "narration",
  "dialogue",
  "monologue",
  "prompt",
  "label",
  "subtitle",
  "accessibility-cue"
]);
var EMOTION_TAGS = /* @__PURE__ */ new Set([
  "neutral",
  "objective",
  "mechanical",
  "joyful",
  "sad",
  "angry",
  "fearful",
  "surprised",
  "curious",
  "disgusted",
  "anxious",
  "calm",
  "playful",
  "serious",
  "urgent",
  "romantic",
  "hopeful",
  "grateful",
  "formal",
  "informal",
  "polite",
  "rude",
  "nostalgic"
]);
var STATUS_TAGS = /* @__PURE__ */ new Set([
  "initial",
  "translated",
  "reviewed",
  "final"
]);
var VARIANT_TAGS = /* @__PURE__ */ new Set(["standard", "glossary"]);
var GLOSSARY_TYPES = /* @__PURE__ */ new Set([
  "noun",
  "verb",
  "adjective",
  "adverb",
  "pronoun",
  "numeral",
  "preposition",
  "conjunction",
  "particle",
  "interjection",
  "proper-noun",
  "noun-phrase",
  "verb-phrase",
  "adjective-phrase",
  "adverb-phrase",
  "fixed-phrase",
  "idiom"
]);
var SPEECH_TYPES = /* @__PURE__ */ new Set(["dialogue", "monologue", "idiom"]);
var HEADER_KEYS = /* @__PURE__ */ new Set([
  "namespace",
  "clan",
  "source-language",
  "target-language",
  "version",
  "variant",
  "title",
  "info",
  "standard",
  "dependency"
]);
var GROUP_KEYS = /* @__PURE__ */ new Set(["context", "type", "emotion", "max-width"]);
var ENTRY_KEYS = /* @__PURE__ */ new Set([
  "source",
  "target",
  "type",
  "emotion",
  "status",
  "context",
  "max-width",
  "reference",
  "reviewer"
]);
var STRING_KEYS = /* @__PURE__ */ new Set([
  "version",
  "title",
  "info",
  "standard",
  "source",
  "target",
  "context",
  "reviewer"
]);
var LIST_KEYS = /* @__PURE__ */ new Set(["emotion", "dependency", "reference"]);
var NAME_KEYS = /* @__PURE__ */ new Set(["namespace", "clan"]);
var LANG_KEYS = /* @__PURE__ */ new Set(["source-language", "target-language"]);
var INT_KEYS = /* @__PURE__ */ new Set(["max-width"]);
var TAG_KEYS = /* @__PURE__ */ new Set(["variant", "type", "status"]);
var TAG_VOCABULARIES = /* @__PURE__ */ new Map([
  ["variant", VARIANT_TAGS],
  ["type", TYPE_TAGS],
  ["status", STATUS_TAGS]
]);

// src/revision.ts
function resolveEntry(doc, group, entry, index = new Map(doc.groups.map((g) => [g.path, g]))) {
  const modern = doc.specVersion === "1.2";
  let format = modern ? doc.header.format : void 0;
  let type, context, emotion, maxWidth;
  const scopes = [];
  if (modern) {
    for (let dot = group.path.indexOf("."); dot >= 0; dot = group.path.indexOf(".", dot + 1)) {
      const ancestor = index.get(group.path.slice(0, dot));
      if (ancestor) scopes.push(ancestor);
    }
  }
  for (const s of [...scopes, group, entry]) {
    const op = s.operations;
    format = op?.format === "clear" ? void 0 : s.format ?? format;
    type = op?.type === "clear" ? void 0 : s.type ?? type;
    emotion = op?.emotion === "clear" ? void 0 : s.emotion.length ? s.emotion : emotion;
    maxWidth = op?.["max-width"] === "clear" ? void 0 : s.maxWidth ?? maxWidth;
    if (op?.context === "clear") context = void 0;
    else if (s.context !== void 0) {
      if (context === void 0 || op?.context === "replace") context = s.context;
      else
        context = modern ? [context, s.context].filter(Boolean).join(" ") : context + " " + s.context;
    }
  }
  return {
    format: format ?? (modern ? "plain" : void 0),
    type,
    context,
    emotion: emotion ?? [SPEECH_TYPES.has(type ?? "") ? "neutral" : "objective"],
    maxWidth
  };
}
function inspectIdentity(doc, complete = true) {
  const index = /* @__PURE__ */ new Map();
  function collect(code, key, line, text) {
    const id = code + ":" + key;
    let conflict = index.get(id);
    if (!conflict) {
      conflict = { code, key, positions: [] };
      index.set(id, conflict);
    }
    conflict.positions.push({ line, column: text.search(/[^ \t]/) + 1, text });
  }
  const { namespace, clan } = doc.header;
  let occurrences = 0;
  for (const g of doc.groups) {
    collect("group.duplicate", g.path, g.line, g.marker ?? "[" + g.path + "]");
    for (const e of g.entries) {
      occurrences++;
      if (namespace && clan)
        collect(
          "id.duplicate",
          [namespace, clan, g.path, e.id].join("."),
          e.line,
          e.marker ?? "<" + e.id + ">"
        );
    }
  }
  return {
    occurrences,
    coverage: complete && namespace && clan ? "complete" : "incomplete",
    batches: complete ? [[...index.values()].filter((c) => c.positions.length > 1)] : []
  };
}
function declarationIssues(doc) {
  const issues = inspectIdentity(doc).batches.flat().map((conflict) => ({
    line: conflict.positions[0]?.line ?? 0,
    category: conflict.code,
    conflict,
    text: conflict.positions[0]?.text ?? "",
    message: conflict.key + " " + JSON.stringify(conflict.positions)
  }));
  for (const scope of [doc.header, ...doc.groups.flatMap((g) => [g, ...g.entries])]) {
    if (scope.format !== void 0 && !["plain", "mf1", "mf2"].includes(scope.format) || "maxWidth" in scope && scope.maxWidth !== void 0 && scope.maxWidth > 2147483647 || "emotion" in scope && scope.operations?.emotion && scope.operations.emotion !== "clear" && !scope.emotion.length)
      issues.push({
        line: "line" in scope ? scope.line : 0,
        category: "semantic",
        message: "invalid local declaration",
        text: ""
      });
  }
  return issues;
}
function languageTag(value) {
  const tag = value.toLowerCase();
  if (grandfathered.has(tag) || redundant.has(tag)) return true;
  if (!/^[a-z0-9]{1,8}(?:-[a-z0-9]{1,8})*$/.test(tag)) return false;
  const parts = tag.split("-");
  if (parts[0] === "x") return parts.length > 1;
  if (!language.has(parts[0] ?? "")) return false;
  let i = extlang.has(parts.slice(0, 2).join("-")) ? 2 : 1;
  for (const allowed of [script, region]) if (allowed.has(parts[i] ?? "")) i++;
  const used = /* @__PURE__ */ new Set();
  while (i < parts.length && variant.has(parts[i])) {
    const v = parts[i++];
    if (used.has(v)) return false;
    used.add(v);
  }
  while (i < parts.length) {
    const key = parts[i++];
    if (key === "x") return i < parts.length;
    if (key !== "u" && key !== "t" || used.has(key) || (parts[i]?.length ?? 0) < 2) return false;
    used.add(key);
    while ((parts[i]?.length ?? 0) > 1) i++;
  }
  return true;
}

// src/parser.ts
var VERSION_RE = /^[ \t]*CLIFF (1\.0|1\.1)[ \t]*$/;
var UNSUPPORTED_VERSION_RE = /^[ \t]*CLIFF[ \t]+(\S+)[ \t]*$/i;
var TOLERANT_VERSION_RE = /^[ \t]*cliff[ \t]+(1\.(?:0|1)(?:\.\d+)*)[ \t]*$/i;
var SECTION_RE = /^[ \t]*\[([^[\]]*)\][ \t]*$/;
var ENTRY_RE = /^[ \t]*<([^<>]*)>[ \t]*$/;
var LANGUAGE_RE = /^[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8})*$/;
var INTEGER_RE = /^[0-9]+$/;
var ESCAPES = {
  n: "\n",
  r: "\r",
  t: "	",
  "\\": "\\"
};
var SUPPORTED_VERSIONS = ["1.0", "1.1", "1.2"];
var CANONICAL_VERSION = "1.2";
function canonicalId(namespace, clan, groupPath, entryId) {
  return [namespace, clan, groupPath, entryId].filter((part) => part.length > 0).join(".");
}
function trimWsp(text) {
  return text.replace(/^[ \t]+|[ \t]+$/g, "");
}
function isIgnorable(line) {
  const stripped = trimWsp(line);
  return stripped.length === 0 || stripped.startsWith("#");
}
function startsQuote(text) {
  return text.startsWith('"') || text.startsWith("'");
}
function isControlCode(code) {
  return code < 32 || code === 127 || code >= 128 && code <= 159;
}
function parseStringAt(text) {
  const quote2 = text[0];
  if (quote2 !== '"' && quote2 !== "'") {
    throw new CliffParseError("expected a quoted string");
  }
  let value = "";
  let index = 1;
  while (index < text.length) {
    const char = text[index];
    if (char === quote2) {
      return { value, rest: text.slice(index + 1) };
    }
    if (char === "\\") {
      if (index + 1 >= text.length) {
        throw new CliffParseError("trailing backslash in string");
      }
      const next = text[index + 1];
      if (next === quote2) {
        value += next;
      } else if (next === "\\") {
        value += "\\";
      } else if (next === "n" || next === "r" || next === "t") {
        value += ESCAPES[next];
      } else {
        throw new CliffParseError(`unknown escape sequence \\${next}`);
      }
      index += 2;
      continue;
    }
    const code = char.charCodeAt(0);
    if (isControlCode(code)) {
      throw new CliffParseError("raw control character inside string");
    }
    value += char;
    index++;
  }
  throw new CliffParseError("unterminated string");
}
function parseAdjacentStrings(text) {
  let rest = trimWsp(text);
  if (rest.length === 0) throw new CliffParseError("empty value");
  let value = "";
  while (rest.length > 0) {
    if (!startsQuote(rest)) throw new CliffParseError("expected a quoted string");
    const parsed = parseStringAt(rest);
    value += parsed.value;
    rest = parsed.rest.replace(/^[ \t]+/, "");
  }
  return value;
}
function unquoteExactly(text) {
  const rest = trimWsp(text);
  if (!startsQuote(rest)) throw new CliffParseError("expected a quoted string");
  const parsed = parseStringAt(rest);
  if (trimWsp(parsed.rest).length > 0) {
    throw new CliffParseError("unexpected content after the closing quote");
  }
  return parsed.value;
}
function findSeparator(text) {
  let quote2 = null;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote2 !== null) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote2) quote2 = null;
    } else if (char === '"' || char === "'") {
      quote2 = char;
    } else if (char === "=" || char === ":") {
      return i;
    }
  }
  return null;
}
function parseFieldLine(line) {
  const index = findSeparator(line);
  if (index === null) {
    throw new CliffParseError("expected 'key: value' or 'key = value' field");
  }
  const key = trimWsp(line.slice(0, index));
  const value = trimWsp(line.slice(index + 1));
  if (!isName(key)) {
    throw new CliffParseError(
      `invalid field name '${key}' (a name is one or more of A-Z a-z 0-9 _ -)`,
      { category: "id" }
    );
  }
  if (value.length === 0) throw new CliffParseError("empty value");
  return { key, value };
}
function splitTopLevel(text) {
  const parts = [];
  let buffer = "";
  let quote2 = null;
  let escaped = false;
  for (const char of text) {
    if (quote2 !== null) {
      buffer += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote2) quote2 = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote2 = char;
      buffer += char;
    } else if (char === ",") {
      parts.push(buffer);
      buffer = "";
    } else {
      buffer += char;
    }
  }
  if (quote2 !== null) throw new CliffParseError("unterminated string inside list");
  parts.push(buffer);
  return parts;
}
function cleanListParts(body) {
  const parts = splitTopLevel(body).map((part) => trimWsp(part));
  if (parts.length > 0 && parts[parts.length - 1] === "") parts.pop();
  return parts;
}
function isValidGroupPath(path) {
  return path.length > 0 && path.split(".").every((segment) => isName(segment));
}
function beginsWithIdentifier(text) {
  const stripped = trimWsp(text);
  if (stripped.length === 0) return true;
  if (startsQuote(stripped)) return true;
  return isName(stripped[0]);
}
function pathBeginsWithIdentifier(text) {
  const stripped = trimWsp(text);
  if (stripped.length === 0) return true;
  return isName(stripped[0]);
}
function quotedKeySpan(line) {
  const start = line.length - line.replace(/^[ \t]+/, "").length;
  const text = line.slice(start);
  if (!startsQuote(text)) return null;
  const quote2 = text[0];
  let escaped = false;
  for (let i = 1; i < text.length; i++) {
    const char = text[i];
    if (escaped) escaped = false;
    else if (char === "\\") escaped = true;
    else if (char === quote2) {
      const rest = text.slice(i + 1).replace(/^[ \t]+/, "");
      if (rest.startsWith(":") || rest.startsWith("=")) {
        return { start, end: start + i + 1 };
      }
      return null;
    }
  }
  return null;
}
function parseGenericList(text) {
  const trimmed = trimWsp(text);
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) {
    throw new CliffParseError("unclosed list (closing bracket must be on the same line)");
  }
  const body = trimWsp(trimmed.slice(1, -1));
  if (body.length === 0) return [];
  const items = [];
  for (const raw of cleanListParts(body)) {
    const part = trimWsp(raw);
    if (part.length === 0) throw new CliffParseError("empty list item");
    if (part.startsWith("[")) throw new CliffParseError("nested lists are not allowed");
    if (startsQuote(part)) {
      items.push(unquoteExactly(part));
    } else if (INTEGER_RE.test(part) || isName(part) || LANGUAGE_RE.test(part)) {
      items.push(part);
    } else {
      throw new CliffParseError("invalid list item");
    }
  }
  return items;
}
function canonicalExtension(value) {
  const t = parseExtensionValue(value);
  if (startsQuote(t)) return JSON.stringify(parseAdjacentStrings(t));
  if (!t.startsWith("[")) return t;
  const body = trimWsp(t.slice(1, -1));
  return "[" + (body ? cleanListParts(body).map((raw) => {
    const item = trimWsp(raw);
    return startsQuote(item) ? JSON.stringify(unquoteExactly(item)) : item;
  }).join(", ") : "") + "]";
}
function parseExtensionValue(text) {
  const trimmed = trimWsp(text);
  if (trimmed.length === 0) throw new CliffParseError("empty value");
  if (trimmed.startsWith("[")) {
    parseGenericList(trimmed);
  } else if (startsQuote(trimmed)) {
    parseAdjacentStrings(trimmed);
  } else if (!INTEGER_RE.test(trimmed) && !isName(trimmed) && !LANGUAGE_RE.test(trimmed)) {
    throw new CliffParseError("extension value is not a string, list, integer, or name");
  }
  return trimmed;
}
function parseTag(text) {
  const trimmed = trimWsp(text);
  if (trimmed.length === 0) throw new CliffParseError("empty tag");
  if (startsQuote(trimmed)) {
    throw new CliffParseError(
      `tag values are unquoted lowercase words; write ${trimmed.replace(/^['"]|['"]$/g, "")} without quotes`
    );
  }
  if (!isName(trimmed)) {
    throw new CliffParseError(`'${trimmed}' is not a valid tag (lowercase kebab-case required)`);
  }
  return trimmed;
}
function parseLanguage(text) {
  const trimmed = trimWsp(text);
  if (!LANGUAGE_RE.test(trimmed)) {
    throw new CliffParseError(`'${trimmed}' is not a plausible BCP 47 language tag`);
  }
  return trimmed;
}
function parsePositiveInteger(text) {
  const trimmed = trimWsp(text);
  if (!INTEGER_RE.test(trimmed) || Number(trimmed) <= 0) {
    throw new CliffParseError(`'${trimmed}' is not a positive integer`);
  }
  return Number(trimmed);
}
function parseNameValue2(text) {
  const trimmed = trimWsp(text);
  if (!isName(trimmed)) {
    throw new CliffParseError(`'${trimmed}' is not a valid name (one or more of A-Z a-z 0-9 _ -)`, {
      category: "id"
    });
  }
  return trimmed;
}
function parseStrictList(text, key) {
  const trimmed = trimWsp(text);
  if (!trimmed.startsWith("[")) {
    throw new CliffParseError(`${key} must be a single-line list`);
  }
  if (!trimmed.endsWith("]")) {
    throw new CliffParseError("unclosed list (closing bracket must be on the same line)");
  }
  const body = trimWsp(trimmed.slice(1, -1));
  if (body.length === 0) return [];
  const items = [];
  for (const raw of cleanListParts(body)) {
    const part = trimWsp(raw);
    if (part.length === 0) throw new CliffParseError("empty list item");
    if (part.startsWith("[")) throw new CliffParseError("nested lists are not allowed");
    if (key === "dependency" || key === "reference") {
      if (!startsQuote(part)) {
        throw new CliffParseError(`${key} list items must be quoted strings`);
      }
      items.push(unquoteExactly(part));
    } else if (key === "emotion") {
      items.push(parseTag(part));
    } else {
      if (startsQuote(part)) items.push(unquoteExactly(part));
      else if (INTEGER_RE.test(part) || isName(part) || LANGUAGE_RE.test(part)) items.push(part);
      else throw new CliffParseError("invalid list item");
    }
  }
  return items;
}
function parseStrictValue(text, key) {
  const trimmed = trimWsp(text);
  if (STRING_KEYS.has(key)) return parseAdjacentStrings(trimmed);
  if (LIST_KEYS.has(key)) {
    if (!trimmed.startsWith("[")) {
      const hint = key === "emotion" ? "emotion: [neutral]" : key === "dependency" ? 'dependency: ["../terms/terms.zh-CN.cliff"]' : 'reference: ["src/ui.cpp:12"]';
      throw new CliffParseError(
        `${key} is a list-typed field and must be written as a list, even for a single item (for example: ${hint})`
      );
    }
    return parseStrictList(trimmed, key);
  }
  if (TAG_KEYS.has(key)) return parseTag(trimmed);
  if (INT_KEYS.has(key)) return parsePositiveInteger(trimmed);
  if (NAME_KEYS.has(key)) return parseNameValue2(trimmed);
  if (LANG_KEYS.has(key)) return parseLanguage(trimmed);
  if (startsQuote(trimmed)) return unquoteExactly(trimmed);
  if (isName(trimmed)) return trimmed;
  throw new CliffParseError(`'${trimmed}' is not a valid name, string, or integer`);
}
var Parser2 = class {
  doc;
  lines;
  tolerant;
  onIdCollision;
  corrections;
  limits;
  seenVersion = false;
  currentGroup;
  currentEntry;
  lastContainer = null;
  lastKey = null;
  seenHeader = /* @__PURE__ */ new Set();
  seenGroup = /* @__PURE__ */ new Set();
  seenEntry = /* @__PURE__ */ new Set();
  seenPaths = /* @__PURE__ */ new Set();
  seenEntryIds = /* @__PURE__ */ new Set();
  seenCanonical = /* @__PURE__ */ new Set();
  entryCount = 0;
  constructor(lines, options, tolerant) {
    this.doc = createDocument();
    this.doc.corrections = [];
    if (options.path !== void 0) this.doc.path = options.path;
    this.lines = lines;
    this.tolerant = tolerant;
    this.onIdCollision = options.onIdCollision ?? "disambiguate";
    this.corrections = this.doc.corrections;
    this.limits = resolveLimits(options);
  }
  run() {
    for (let index = 0; index < this.lines.length; index++) {
      const raw = this.lines[index];
      const lineNumber = index + 1;
      if (trimWsp(raw).startsWith("#")) {
        this.lastContainer = null;
        this.lastKey = null;
        continue;
      }
      const split = stripLineTerminator(raw);
      if (split.terminators && (this.doc.specVersion === "1.0" || trimWsp(split.body) === "CLIFF 1.0"))
        this.fail("1.0 forbids terminators", lineNumber, raw);
      if (split.extra > 0) {
        this.fail("at most one trailing ',' or ';' is allowed on a line", lineNumber, raw);
      }
      const line = split.body;
      if (isIgnorable(line)) {
        this.lastContainer = null;
        this.lastKey = null;
        continue;
      }
      if (!this.seenVersion) {
        this.parseVersionLine(lineNumber, raw, line);
        this.seenVersion = true;
        continue;
      }
      const section = SECTION_RE.exec(line);
      if (section !== null) {
        const rawPath = section[1];
        const trimmedPath = trimWsp(rawPath);
        if (this.tolerant) {
          if (!pathBeginsWithIdentifier(trimmedPath)) {
            if (this.lastContainer !== null && this.lastKey !== null && LIST_KEYS.has(this.lastKey)) {
            } else {
              this.fail("expected 'key: value' or 'key = value' field", lineNumber, raw);
            }
          } else {
            let groupPath = this.normalizeGroupPath(rawPath, lineNumber);
            if (groupPath !== rawPath) {
              this.correct(
                lineNumber,
                "name-normalized",
                "normalized a group path",
                rawPath,
                groupPath
              );
            }
            if (this.seenPaths.has(groupPath)) {
              const base = groupPath;
              groupPath = uniqueIdentifier(groupPath, this.seenPaths);
              this.correct(
                lineNumber,
                "id-collision",
                `disambiguated a duplicate section path (was already declared as '[${base}]')`,
                base,
                groupPath
              );
            } else {
              this.seenPaths.add(groupPath);
            }
            this.openGroup(groupPath, lineNumber);
            continue;
          }
        }
        if (!isValidGroupPath(rawPath)) {
          if (this.lastContainer !== null && this.lastKey !== null && (LIST_KEYS.has(this.lastKey) || this.doc.specVersion === "1.2" && this.lastKey.startsWith("x-"))) {
          } else {
            this.fail(
              `invalid group path '[${rawPath}]'; segments must be names (one or more of A-Z a-z 0-9 _ -)`,
              lineNumber,
              raw,
              "id"
            );
          }
        } else {
          this.seenPaths.add(rawPath);
          this.openGroup(rawPath, lineNumber);
          continue;
        }
      }
      const entry = ENTRY_RE.exec(line);
      if (entry !== null) {
        const rawContent = entry[1];
        const content = trimWsp(rawContent);
        if (this.tolerant && !beginsWithIdentifier(content)) {
          this.fail("expected 'key: value' or 'key = value' field", lineNumber, raw);
        }
        if (this.currentGroup === void 0) {
          this.fail("entry declared before any [group] section", lineNumber, raw);
        }
        let id = rawContent;
        if (this.tolerant) {
          let unquoted = id;
          if (startsQuote(content)) {
            unquoted = unquoteExactly(content);
            this.correct(
              lineNumber,
              "name-quote",
              "removed the quotes around an entry id",
              content,
              unquoted
            );
          }
          id = normalizeIdentifier(unquoted, "entry");
          if (id !== unquoted) {
            this.correct(lineNumber, "name-normalized", "normalized an entry id", unquoted, id);
          }
        } else if (!isName(id)) {
          this.fail(
            `invalid entry id '${id}'; a name is one or more of A-Z a-z 0-9 _ -`,
            lineNumber,
            raw,
            "id"
          );
        }
        if (this.seenEntryIds.has(id)) {
          if (this.tolerant) {
            if (this.onIdCollision === "error") {
              this.fail(`duplicate entry id '<${id}>'`, lineNumber, raw, "id");
            }
            const base = id;
            id = uniqueIdentifier(id, this.seenEntryIds);
            this.correct(
              lineNumber,
              "id-collision",
              `disambiguated a duplicate entry id '<${base}>'`,
              base,
              id
            );
          }
        } else {
          this.seenEntryIds.add(id);
        }
        if (this.entryCount >= this.limits.maxEntries) {
          throw new CliffLimitError(`document has more than ${this.limits.maxEntries} entries`, {
            limit: "maxEntries",
            observed: this.entryCount + 1,
            line: lineNumber
          });
        }
        this.entryCount++;
        const created = {
          id,
          ...this.doc.specVersion === "1.2" ? { marker: raw } : {},
          line: lineNumber,
          emotion: [],
          reference: [],
          extensions: createExtensions()
        };
        this.currentGroup?.entries.push(created);
        this.currentEntry = created;
        const canonical = canonicalId(
          this.doc.header.namespace,
          this.doc.header.clan,
          this.currentGroup?.path ?? "",
          id
        );
        if (this.seenCanonical.has(canonical)) {
          if (this.tolerant) {
            const base = id;
            id = uniqueIdentifier(id, this.seenEntryIds);
            created.id = id;
            this.correct(
              lineNumber,
              "id-collision",
              `disambiguated a duplicate canonical id '${canonical}'`,
              base,
              id
            );
          }
        }
        this.seenCanonical.add(
          canonicalId(
            this.doc.header.namespace,
            this.doc.header.clan,
            this.currentGroup?.path ?? "",
            created.id
          )
        );
        this.seenEntry = /* @__PURE__ */ new Set();
        this.lastContainer = null;
        this.lastKey = null;
        continue;
      }
      const tolerantQuotedKey = this.tolerant ? quotedKeySpan(line) : null;
      if (tolerantQuotedKey === null && this.lastContainer !== null && this.lastKey !== null) {
        const stripped = trimWsp(line);
        if (this.doc.specVersion === "1.2" && this.lastKey.startsWith("x-") && (startsQuote(stripped) || stripped.startsWith("["))) {
          const previous = this.lastContainer.extensions[this.lastKey];
          const next = this.located(lineNumber, raw, () => canonicalExtension(stripped));
          let combined;
          if (startsQuote(previous) && startsQuote(next))
            combined = previous.slice(0, -1) + next.slice(1);
          else if (previous.startsWith("[") && next.startsWith("["))
            combined = "[" + [previous.slice(1, -1), next.slice(1, -1)].filter(Boolean).join(", ") + "]";
          else
            throw new CliffParseError("incompatible extension continuation", {
              line: lineNumber,
              text: raw
            });
          this.checkExtension(combined, lineNumber);
          this.lastContainer.extensions[this.lastKey] = combined;
          continue;
        }
        if (STRING_KEYS.has(this.lastKey) && startsQuote(stripped)) {
          const fragment = this.located(lineNumber, raw, () => parseAdjacentStrings(stripped));
          assertStringLength(fragment, lineNumber, this.limits.maxStringLength);
          this.appendString(this.lastContainer, this.lastKey, fragment, lineNumber);
          continue;
        }
        if (LIST_KEYS.has(this.lastKey) && stripped.startsWith("[")) {
          const items = this.located(
            lineNumber,
            raw,
            () => this.tolerant ? this.parseTolerantList(stripped, this.lastKey, lineNumber) : parseStrictList(stripped, this.lastKey)
          );
          this.appendList(this.lastContainer, this.lastKey, items, lineNumber);
          continue;
        }
        if (startsQuote(stripped) || stripped.startsWith("[")) {
          this.fail(
            `continuation line does not match the preceding '${this.lastKey}' field`,
            lineNumber,
            raw
          );
        }
      }
      let fieldLine = line;
      if (tolerantQuotedKey !== null) {
        const before = fieldLine.slice(tolerantQuotedKey.start, tolerantQuotedKey.end);
        const bare = fieldLine.slice(tolerantQuotedKey.start + 1, tolerantQuotedKey.end - 1);
        this.correct(lineNumber, "name-quote", "removed the quotes around a key", before, bare);
        fieldLine = fieldLine.slice(0, tolerantQuotedKey.start) + bare + fieldLine.slice(tolerantQuotedKey.end);
      }
      const modern = this.doc.specVersion === "1.2";
      const replacement = modern ? /^[ \t]*([A-Za-z0-9_-]+)[ \t]*::([^\n]*)$/.exec(fieldLine) : null;
      const { key, value } = replacement ? { key: replacement[1], value: trimWsp(replacement[2]) } : this.located(lineNumber, raw, () => parseFieldLine(fieldLine));
      const scope = this.currentGroup === void 0 ? "header" : this.currentEntry !== void 0 ? "entry" : "group";
      const container = scope === "header" ? this.doc.header : scope === "entry" ? this.currentEntry : this.currentGroup;
      const allowed = scope === "header" ? HEADER_KEYS : scope === "entry" ? ENTRY_KEYS : GROUP_KEYS;
      const seen = scope === "header" ? this.seenHeader : scope === "entry" ? this.seenEntry : this.seenGroup;
      if (modern) {
        if (seen.has(key) || replacement && key !== "format" && (scope === "header" || !GROUP_KEYS.has(key)))
          this.fail("duplicate field or forbidden operator", lineNumber, raw);
        container.operations ??= /* @__PURE__ */ Object.create(null);
        container.operations[key] = replacement ? value ? "replace" : "clear" : "assign";
        if (!value || key === "format") {
          if (value) {
            if (value !== "plain" && value !== "mf1" && value !== "mf2")
              throw new CliffParseError("invalid format", { line: lineNumber, text: raw });
            container.format = value;
          }
          seen.add(key);
          this.lastKey = null;
          this.lastContainer = null;
          continue;
        }
      }
      if (!allowed.has(key) && !key.startsWith("x-")) {
        this.fail(
          `unknown ${scope} key '${key}'; known keys: ${[...allowed].sort().join(", ")}`,
          lineNumber,
          raw,
          "semantic"
        );
      }
      if (seen.has(key)) {
        if (!this.tolerant) {
          this.fail(
            `${scope} field '${key}' may appear at most once (CLIFF has no repeatable fields)`,
            lineNumber,
            raw,
            "semantic"
          );
        }
        if (STRING_KEYS.has(key)) {
          const parsed2 = this.located(lineNumber, raw, () => parseAdjacentStrings(value));
          const current = this.getString(container, key, scope) ?? "";
          const combined = current + parsed2;
          assertStringLength(combined, lineNumber, this.limits.maxStringLength);
          this.correct(
            lineNumber,
            "field-repeat",
            `${key}: concatenated a repeated string field (C-style, no inserted character)`,
            current,
            combined
          );
          this.setValue(container, key, scope, combined);
          this.lastContainer = container;
          this.lastKey = key;
          continue;
        }
        if (LIST_KEYS.has(key)) {
          const parsed2 = this.located(
            lineNumber,
            raw,
            () => trimWsp(value).startsWith("[") ? this.parseTolerantList(value, key, lineNumber) : this.parseTolerantListValue(value, key, lineNumber)
          );
          this.correct(
            lineNumber,
            "field-repeat",
            `${key}: appended a repeated field instead of rejecting it`,
            this.getList(container, key, scope).join(","),
            this.getList(container, key, scope).concat(parsed2).join(",")
          );
          this.appendList(container, key, parsed2, lineNumber);
          this.lastContainer = container;
          this.lastKey = key;
          continue;
        }
        this.fail(
          `${scope} field '${key}' may appear at most once and cannot be merged`,
          lineNumber,
          raw,
          "semantic"
        );
      }
      let parsed;
      if (key.startsWith("x-")) {
        parsed = this.located(
          lineNumber,
          raw,
          () => modern ? canonicalExtension(value) : parseExtensionValue(value)
        );
        if (modern) this.checkExtension(parsed, lineNumber);
      } else if (this.tolerant) {
        parsed = this.located(
          lineNumber,
          raw,
          () => this.parseTolerantValue(value, key, lineNumber)
        );
      } else {
        parsed = this.located(lineNumber, raw, () => parseStrictValue(value, key));
      }
      if (typeof parsed === "string") {
        assertStringLength(parsed, lineNumber, this.limits.maxStringLength);
      }
      if (!modern && key === "emotion" && Array.isArray(parsed) && parsed.length === 0) {
        this.fail("emotion list must contain at least one tag", lineNumber, raw, "syntax");
      }
      if (Array.isArray(parsed) && parsed.length > this.limits.maxListItems) {
        throw new CliffLimitError(
          `list '${key}' has ${parsed.length} items, which exceeds the limit of ${this.limits.maxListItems}`,
          { limit: "maxListItems", observed: parsed.length, line: lineNumber }
        );
      }
      this.setValue(container, key, scope, parsed);
      seen.add(key);
      this.lastContainer = container;
      this.lastKey = key;
    }
    if (!this.seenVersion) {
      throw new CliffParseError("empty file");
    }
    if (this.doc.specVersion === "1.0") {
      const names = [
        this.doc.header.namespace,
        this.doc.header.clan,
        ...this.doc.groups.flatMap((g) => [...g.path.split("."), ...g.entries.map((e) => e.id)])
      ];
      if (names.some((name) => name && !/^[a-z][a-z0-9-]*$/.test(name)))
        throw new CliffParseError("invalid CLIFF 1.0 name");
    }
    if (this.doc.specVersion === "1.2") {
      const groups = new Map(this.doc.groups.map((group) => [group.path, group]));
      for (const group of this.doc.groups)
        for (const entry of group.entries) {
          const { context } = resolveEntry(this.doc, group, entry, groups);
          if (context !== void 0)
            assertStringLength(context, entry.line, this.limits.maxStringLength);
        }
    }
    return this.doc;
  }
  openGroup(path, line) {
    const segments = path.split(".");
    if (segments.length > this.limits.maxGroupSegments) {
      throw new CliffLimitError(
        `group path has ${segments.length} segments, which exceeds the limit of ${this.limits.maxGroupSegments}`,
        { limit: "maxGroupSegments", observed: segments.length, line }
      );
    }
    const group = {
      path,
      ...this.doc.specVersion === "1.2" ? { marker: this.lines[line - 1] } : {},
      line,
      emotion: [],
      entries: [],
      extensions: createExtensions()
    };
    this.doc.groups.push(group);
    this.currentGroup = group;
    this.currentEntry = void 0;
    this.seenGroup = /* @__PURE__ */ new Set();
    this.lastContainer = null;
    this.lastKey = null;
  }
  parseVersionLine(line, raw, body) {
    const spelling = trimWsp(body);
    if (spelling === "CLIFF 1.2" || this.tolerant && ["cliff 1.2", "CLIFF 1.2.0"].includes(spelling)) {
      this.doc.specVersion = "1.2";
      if (spelling !== "CLIFF 1.2")
        this.correct(line, "version", "fixed version", spelling, "CLIFF 1.2");
      this.tolerant = false;
      return;
    }
    if (this.tolerant) {
      const tolerant = TOLERANT_VERSION_RE.exec(body);
      if (tolerant !== null) {
        const declared = tolerant[1];
        const minor = declared.split(".").slice(0, 2).join(".");
        if (minor !== "1.0" && minor !== "1.1") {
          throw new UnsupportedSpecVersion(
            `unsupported CLIFF version '${minor}'; this implementation implements 1.0, 1.1, 1.2`,
            { declared: minor, supported: SUPPORTED_VERSIONS, line, text: raw }
          );
        }
        this.doc.specVersion = minor;
        if (trimWsp(body) !== `CLIFF ${minor}`) {
          this.correct(
            line,
            "version",
            "accepted a differently-spelled version line",
            trimWsp(body),
            `CLIFF ${minor}`
          );
        }
        return;
      }
    }
    const match = VERSION_RE.exec(body);
    if (match !== null) {
      this.doc.specVersion = match[1];
      return;
    }
    const unsupported = UNSUPPORTED_VERSION_RE.exec(body);
    if (unsupported !== null) {
      const declared = unsupported[1];
      throw new UnsupportedSpecVersion(
        `unsupported CLIFF version '${declared}'; this implementation implements 1.0, 1.1, 1.2`,
        { declared, supported: SUPPORTED_VERSIONS, line, text: raw }
      );
    }
    throw new CliffParseError(
      "a supported CLIFF version line must be the first non-blank, non-comment line",
      { line, text: raw }
    );
  }
  normalizeGroupPath(path, line) {
    const segments = path.split(".").map((segment) => normalizeIdentifier(trimWsp(segment), "group")).filter((segment) => segment.length > 0);
    if (segments.length === 0) {
      this.fail(`invalid group path '[${path}]'; segments must be names`, line, path, "id");
    }
    return segments.join(".");
  }
  parseTolerantValue(text, key, line) {
    const trimmed = trimWsp(text);
    if (STRING_KEYS.has(key)) return parseAdjacentStrings(trimmed);
    if (LIST_KEYS.has(key)) {
      if (trimmed.startsWith("[")) return this.parseTolerantList(trimmed, key, line);
      return this.parseTolerantListValue(trimmed, key, line);
    }
    if (TAG_KEYS.has(key)) {
      let value = trimmed;
      if (startsQuote(value)) {
        const unquoted = unquoteExactly(value);
        this.correct(
          line,
          "tag-quote",
          `${key}: removed the quotes around a tag value`,
          value,
          unquoted
        );
        value = unquoted;
      }
      return value;
    }
    if (INT_KEYS.has(key)) return parsePositiveInteger(trimmed);
    if (NAME_KEYS.has(key)) {
      if (startsQuote(trimmed)) return unquoteExactly(trimmed);
      if (!isName(trimmed)) {
        const normalized = normalizeIdentifier(trimmed, key === "namespace" ? "namespace" : "clan");
        this.correct(
          line,
          "name-normalized",
          `${key}: normalized an identifier`,
          trimmed,
          normalized
        );
        return normalized;
      }
      return trimmed;
    }
    if (LANG_KEYS.has(key)) return parseLanguage(trimmed);
    if (startsQuote(trimmed)) return unquoteExactly(trimmed);
    if (isName(trimmed)) return trimmed;
    throw new CliffParseError(`'${trimmed}' is not a valid name, string, or integer`);
  }
  parseTolerantListValue(text, key, line) {
    const parts = splitTopLevel(text).map((part) => trimWsp(part)).filter((part) => part.length > 0);
    if (parts.length === 0) throw new CliffParseError(`${key} list is empty`);
    const items = parts.map((part) => this.parseTolerantListItem(part, key, line));
    this.correct(
      line,
      "list-shape",
      `${key}: accepted a bare value as a list`,
      text,
      "[" + items.join(", ") + "]"
    );
    return items;
  }
  parseTolerantList(text, key, line) {
    const trimmed = trimWsp(text);
    if (!trimmed.startsWith("[")) throw new CliffParseError(`${key} must be a single-line list`);
    if (!trimmed.endsWith("]")) {
      throw new CliffParseError("unclosed list (closing bracket must be on the same line)");
    }
    const body = trimWsp(trimmed.slice(1, -1));
    if (body.length === 0) return [];
    return cleanListParts(body).map((part) => {
      const item = trimWsp(part);
      if (item.length === 0) throw new CliffParseError("empty list item");
      if (item.startsWith("[")) throw new CliffParseError("nested lists are not allowed");
      return this.parseTolerantListItem(item, key, line);
    });
  }
  parseTolerantListItem(part, key, line) {
    if (key === "dependency" || key === "reference") {
      if (!startsQuote(part)) {
        throw new CliffParseError(`${key} list items must be quoted strings`);
      }
      return unquoteExactly(part);
    }
    if (key === "emotion") {
      let item = part;
      if (startsQuote(item)) {
        const unquoted = unquoteExactly(item);
        this.correct(
          line,
          "tag-quote",
          "emotion: removed the quotes around a tag value",
          item,
          unquoted
        );
        item = unquoted;
      }
      return item;
    }
    if (startsQuote(part)) return unquoteExactly(part);
    if (INTEGER_RE.test(part) || isName(part) || LANGUAGE_RE.test(part)) return part;
    throw new CliffParseError("invalid list item");
  }
  getFields(container, scope, key) {
    if (scope === "header") {
      const header = container;
      switch (key) {
        case "namespace":
          return header.namespace;
        case "clan":
          return header.clan;
        case "source-language":
          return header.sourceLanguage;
        case "target-language":
          return header.targetLanguage;
        case "version":
          return header.version;
        case "variant":
          return header.variant;
        case "title":
          return header.title;
        case "info":
          return header.info;
        case "standard":
          return header.standard;
        case "dependency":
          return header.dependency;
        default:
          return void 0;
      }
    }
    if (scope === "group") {
      const group = container;
      switch (key) {
        case "context":
          return group.context;
        case "type":
          return group.type;
        case "emotion":
          return group.emotion;
        case "max-width":
          return group.maxWidth;
        default:
          return void 0;
      }
    }
    const entry = container;
    switch (key) {
      case "source":
        return entry.source;
      case "target":
        return entry.target;
      case "type":
        return entry.type;
      case "emotion":
        return entry.emotion;
      case "status":
        return entry.status;
      case "context":
        return entry.context;
      case "max-width":
        return entry.maxWidth;
      case "reference":
        return entry.reference;
      case "reviewer":
        return entry.reviewer;
      default:
        return void 0;
    }
  }
  getString(container, key, scope) {
    const value = this.getFields(container, scope, key);
    return typeof value === "string" ? value : void 0;
  }
  getList(container, key, scope) {
    const value = this.getFields(container, scope, key);
    return Array.isArray(value) ? value : [];
  }
  setValue(container, key, scope, value) {
    if (key.startsWith("x-")) {
      container.extensions[key] = value;
      return;
    }
    if (scope === "header") {
      const header = container;
      switch (key) {
        case "namespace":
          header.namespace = value;
          return;
        case "clan":
          header.clan = value;
          return;
        case "source-language":
          header.sourceLanguage = value;
          return;
        case "target-language":
          header.targetLanguage = value;
          return;
        case "version":
          header.version = value;
          return;
        case "variant":
          header.variant = value;
          return;
        case "title":
          header.title = value;
          return;
        case "info":
          header.info = value;
          return;
        case "standard":
          header.standard = value;
          return;
        case "dependency":
          header.dependency = value;
          return;
        default:
          this.fail(`unknown header key '${key}'`, 0, "", "semantic");
      }
    }
    if (scope === "group") {
      const group = container;
      switch (key) {
        case "context":
          group.context = value;
          return;
        case "type":
          group.type = value;
          return;
        case "emotion":
          group.emotion = value;
          return;
        case "max-width":
          group.maxWidth = value;
          return;
        default:
          this.fail(`unknown group key '${key}'`, 0, "", "semantic");
      }
    }
    const entry = container;
    switch (key) {
      case "source":
        entry.source = value;
        return;
      case "target":
        entry.target = value;
        return;
      case "type":
        entry.type = value;
        return;
      case "emotion":
        entry.emotion = value;
        return;
      case "status":
        entry.status = value;
        return;
      case "context":
        entry.context = value;
        return;
      case "max-width":
        entry.maxWidth = value;
        return;
      case "reference":
        entry.reference = value;
        return;
      case "reviewer":
        entry.reviewer = value;
        return;
      default:
        this.fail(`unknown entry key '${key}'`, 0, "", "semantic");
    }
  }
  appendString(container, key, fragment, line) {
    const current = this.getString(container, key, this.scopeOf(container)) ?? "";
    const combined = current + fragment;
    assertStringLength(combined, line, this.limits.maxStringLength);
    this.setValue(container, key, this.scopeOf(container), combined);
  }
  checkExtension(value, line) {
    assertStringLength(value, line, this.limits.maxStringLength);
    if (value.startsWith("[")) {
      const observed = parseGenericList(value).length;
      if (observed > this.limits.maxListItems)
        throw new CliffLimitError("extension exceeds list limit", {
          limit: "maxListItems",
          observed,
          line
        });
    }
  }
  appendList(container, key, items, line) {
    const current = this.getList(container, key, this.scopeOf(container));
    const combined = current.concat(items);
    if (combined.length > this.limits.maxListItems) {
      throw new CliffParseError(
        `list '${key}' has ${combined.length} items, which exceeds the limit of ${this.limits.maxListItems}`,
        { line, category: "semantic" }
      );
    }
    this.setValue(container, key, this.scopeOf(container), combined);
  }
  scopeOf(container) {
    if (container === this.doc.header) return "header";
    if (container === this.currentEntry) return "entry";
    return "group";
  }
  correct(line, category, message, before, after) {
    this.corrections.push({ line, category, message, before, after });
  }
  located(line, raw, fn) {
    try {
      return fn();
    } catch (error) {
      if (error instanceof CliffParseError) {
        if (error.line !== 0) throw error;
        throw new CliffParseError(error.message, {
          line,
          category: error.category,
          text: raw
        });
      }
      throw error;
    }
  }
  fail(message, line, raw, category = "syntax") {
    throw new CliffParseError(message, { line, category, text: raw });
  }
};
function parseInternal(input, options = {}, tolerant = false) {
  const limits = resolveLimits(options);
  const normalized = normalizeInput(input, limits);
  const parser = new Parser2(normalized.lines, options, tolerant);
  return parser.run();
}
function parse2(input, options = {}) {
  return parseInternal(input, options, false);
}

// src/generated/east-asian-width.ts
var WIDE_RANGES = [
  [4352, 4447],
  [8986, 8987],
  [9001, 9002],
  [9193, 9196],
  [9200, 9200],
  [9203, 9203],
  [9725, 9726],
  [9748, 9749],
  [9800, 9811],
  [9855, 9855],
  [9875, 9875],
  [9889, 9889],
  [9898, 9899],
  [9917, 9918],
  [9924, 9925],
  [9934, 9934],
  [9940, 9940],
  [9962, 9962],
  [9970, 9971],
  [9973, 9973],
  [9978, 9978],
  [9981, 9981],
  [9989, 9989],
  [9994, 9995],
  [10024, 10024],
  [10060, 10060],
  [10062, 10062],
  [10067, 10069],
  [10071, 10071],
  [10133, 10135],
  [10160, 10160],
  [10175, 10175],
  [11035, 11036],
  [11088, 11088],
  [11093, 11093],
  [11904, 11929],
  [11931, 12019],
  [12032, 12245],
  [12272, 12350],
  [12353, 12438],
  [12441, 12543],
  [12549, 12591],
  [12593, 12686],
  [12688, 12771],
  [12783, 12830],
  [12832, 12871],
  [12880, 19903],
  [19968, 42124],
  [42128, 42182],
  [43360, 43388],
  [44032, 55203],
  [63744, 64255],
  [65040, 65049],
  [65072, 65106],
  [65108, 65126],
  [65128, 65131],
  [65281, 65376],
  [65504, 65510],
  [94176, 94180],
  [94192, 94193],
  [94208, 100343],
  [100352, 101589],
  [101632, 101640],
  [110576, 110579],
  [110581, 110587],
  [110589, 110590],
  [110592, 110882],
  [110898, 110898],
  [110928, 110930],
  [110933, 110933],
  [110948, 110951],
  [110960, 111355],
  [126980, 126980],
  [127183, 127183],
  [127374, 127374],
  [127377, 127386],
  [127488, 127490],
  [127504, 127547],
  [127552, 127560],
  [127568, 127569],
  [127584, 127589],
  [127744, 127776],
  [127789, 127797],
  [127799, 127868],
  [127870, 127891],
  [127904, 127946],
  [127951, 127955],
  [127968, 127984],
  [127988, 127988],
  [127992, 128062],
  [128064, 128064],
  [128066, 128252],
  [128255, 128317],
  [128331, 128334],
  [128336, 128359],
  [128378, 128378],
  [128405, 128406],
  [128420, 128420],
  [128507, 128591],
  [128640, 128709],
  [128716, 128716],
  [128720, 128722],
  [128725, 128727],
  [128732, 128735],
  [128747, 128748],
  [128756, 128764],
  [128992, 129003],
  [129008, 129008],
  [129292, 129338],
  [129340, 129349],
  [129351, 129535],
  [129648, 129660],
  [129664, 129672],
  [129680, 129725],
  [129727, 129733],
  [129742, 129755],
  [129760, 129768],
  [129776, 129784],
  [131072, 196605],
  [196608, 262141]
];
var ZERO_WIDTH_RANGES = [
  [173, 173],
  [768, 879],
  [1155, 1161],
  [1425, 1469],
  [1471, 1471],
  [1473, 1474],
  [1476, 1477],
  [1479, 1479],
  [1536, 1541],
  [1552, 1562],
  [1564, 1564],
  [1611, 1631],
  [1648, 1648],
  [1750, 1757],
  [1759, 1764],
  [1767, 1768],
  [1770, 1773],
  [1807, 1807],
  [1809, 1809],
  [1840, 1866],
  [1958, 1968],
  [2027, 2035],
  [2045, 2045],
  [2070, 2073],
  [2075, 2083],
  [2085, 2087],
  [2089, 2093],
  [2137, 2139],
  [2192, 2193],
  [2200, 2207],
  [2250, 2307],
  [2362, 2364],
  [2366, 2383],
  [2385, 2391],
  [2402, 2403],
  [2433, 2435],
  [2492, 2492],
  [2494, 2500],
  [2503, 2504],
  [2507, 2509],
  [2519, 2519],
  [2530, 2531],
  [2558, 2558],
  [2561, 2563],
  [2620, 2620],
  [2622, 2626],
  [2631, 2632],
  [2635, 2637],
  [2641, 2641],
  [2672, 2673],
  [2677, 2677],
  [2689, 2691],
  [2748, 2748],
  [2750, 2757],
  [2759, 2761],
  [2763, 2765],
  [2786, 2787],
  [2810, 2815],
  [2817, 2819],
  [2876, 2876],
  [2878, 2884],
  [2887, 2888],
  [2891, 2893],
  [2901, 2903],
  [2914, 2915],
  [2946, 2946],
  [3006, 3010],
  [3014, 3016],
  [3018, 3021],
  [3031, 3031],
  [3072, 3076],
  [3132, 3132],
  [3134, 3140],
  [3142, 3144],
  [3146, 3149],
  [3157, 3158],
  [3170, 3171],
  [3201, 3203],
  [3260, 3260],
  [3262, 3268],
  [3270, 3272],
  [3274, 3277],
  [3285, 3286],
  [3298, 3299],
  [3315, 3315],
  [3328, 3331],
  [3387, 3388],
  [3390, 3396],
  [3398, 3400],
  [3402, 3405],
  [3415, 3415],
  [3426, 3427],
  [3457, 3459],
  [3530, 3530],
  [3535, 3540],
  [3542, 3542],
  [3544, 3551],
  [3570, 3571],
  [3633, 3633],
  [3636, 3642],
  [3655, 3662],
  [3761, 3761],
  [3764, 3772],
  [3784, 3790],
  [3864, 3865],
  [3893, 3893],
  [3895, 3895],
  [3897, 3897],
  [3902, 3903],
  [3953, 3972],
  [3974, 3975],
  [3981, 3991],
  [3993, 4028],
  [4038, 4038],
  [4139, 4158],
  [4182, 4185],
  [4190, 4192],
  [4194, 4196],
  [4199, 4205],
  [4209, 4212],
  [4226, 4237],
  [4239, 4239],
  [4250, 4253],
  [4957, 4959],
  [5906, 5909],
  [5938, 5940],
  [5970, 5971],
  [6002, 6003],
  [6068, 6099],
  [6109, 6109],
  [6155, 6159],
  [6277, 6278],
  [6313, 6313],
  [6432, 6443],
  [6448, 6459],
  [6679, 6683],
  [6741, 6750],
  [6752, 6780],
  [6783, 6783],
  [6832, 6862],
  [6912, 6916],
  [6964, 6980],
  [7019, 7027],
  [7040, 7042],
  [7073, 7085],
  [7142, 7155],
  [7204, 7223],
  [7376, 7378],
  [7380, 7400],
  [7405, 7405],
  [7412, 7412],
  [7415, 7417],
  [7616, 7679],
  [8203, 8207],
  [8232, 8238],
  [8288, 8292],
  [8294, 8303],
  [8400, 8432],
  [11503, 11505],
  [11647, 11647],
  [11744, 11775],
  [12330, 12335],
  [12441, 12442],
  [42607, 42610],
  [42612, 42621],
  [42654, 42655],
  [42736, 42737],
  [43010, 43010],
  [43014, 43014],
  [43019, 43019],
  [43043, 43047],
  [43052, 43052],
  [43136, 43137],
  [43188, 43205],
  [43232, 43249],
  [43263, 43263],
  [43302, 43309],
  [43335, 43347],
  [43392, 43395],
  [43443, 43456],
  [43493, 43493],
  [43561, 43574],
  [43587, 43587],
  [43596, 43597],
  [43643, 43645],
  [43696, 43696],
  [43698, 43700],
  [43703, 43704],
  [43710, 43711],
  [43713, 43713],
  [43755, 43759],
  [43765, 43766],
  [44003, 44010],
  [44012, 44013],
  [64286, 64286],
  [65024, 65039],
  [65056, 65071],
  [65279, 65279],
  [65529, 65531],
  [66045, 66045],
  [66272, 66272],
  [66422, 66426],
  [68097, 68099],
  [68101, 68102],
  [68108, 68111],
  [68152, 68154],
  [68159, 68159],
  [68325, 68326],
  [68900, 68903],
  [69291, 69292],
  [69373, 69375],
  [69446, 69456],
  [69506, 69509],
  [69632, 69634],
  [69688, 69702],
  [69744, 69744],
  [69747, 69748],
  [69759, 69762],
  [69808, 69818],
  [69821, 69821],
  [69826, 69826],
  [69837, 69837],
  [69888, 69890],
  [69927, 69940],
  [69957, 69958],
  [70003, 70003],
  [70016, 70018],
  [70067, 70080],
  [70089, 70092],
  [70094, 70095],
  [70188, 70199],
  [70206, 70206],
  [70209, 70209],
  [70367, 70378],
  [70400, 70403],
  [70459, 70460],
  [70462, 70468],
  [70471, 70472],
  [70475, 70477],
  [70487, 70487],
  [70498, 70499],
  [70502, 70508],
  [70512, 70516],
  [70709, 70726],
  [70750, 70750],
  [70832, 70851],
  [71087, 71093],
  [71096, 71104],
  [71132, 71133],
  [71216, 71232],
  [71339, 71351],
  [71453, 71467],
  [71724, 71738],
  [71984, 71989],
  [71991, 71992],
  [71995, 71998],
  [72e3, 72e3],
  [72002, 72003],
  [72145, 72151],
  [72154, 72160],
  [72164, 72164],
  [72193, 72202],
  [72243, 72249],
  [72251, 72254],
  [72263, 72263],
  [72273, 72283],
  [72330, 72345],
  [72751, 72758],
  [72760, 72767],
  [72850, 72871],
  [72873, 72886],
  [73009, 73014],
  [73018, 73018],
  [73020, 73021],
  [73023, 73029],
  [73031, 73031],
  [73098, 73102],
  [73104, 73105],
  [73107, 73111],
  [73459, 73462],
  [73472, 73473],
  [73475, 73475],
  [73524, 73530],
  [73534, 73538],
  [78896, 78912],
  [78919, 78933],
  [92912, 92916],
  [92976, 92982],
  [94031, 94031],
  [94033, 94087],
  [94095, 94098],
  [94180, 94180],
  [94192, 94193],
  [113821, 113822],
  [113824, 113827],
  [118528, 118573],
  [118576, 118598],
  [119141, 119145],
  [119149, 119170],
  [119173, 119179],
  [119210, 119213],
  [119362, 119364],
  [121344, 121398],
  [121403, 121452],
  [121461, 121461],
  [121476, 121476],
  [121499, 121503],
  [121505, 121519],
  [122880, 122886],
  [122888, 122904],
  [122907, 122913],
  [122915, 122916],
  [122918, 122922],
  [123023, 123023],
  [123184, 123190],
  [123566, 123566],
  [123628, 123631],
  [124140, 124143],
  [125136, 125142],
  [125252, 125258],
  [917505, 917505],
  [917536, 917631],
  [917760, 917999]
];

// src/width.ts
function inRanges(codePoint, ranges) {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = low + high >> 1;
    const range = ranges[middle];
    if (codePoint < range[0]) high = middle - 1;
    else if (codePoint > range[1]) low = middle + 1;
    else return true;
  }
  return false;
}
var emojiPresentation = /\p{Emoji_Presentation}/u;
var segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(void 0, { granularity: "grapheme" }) : null;
function clusterWidth(cluster) {
  if (cluster.includes("\u200D") || cluster.includes("\uFE0F")) return 2;
  let emoji = false;
  let width = 0;
  for (const char of cluster) {
    const codePoint = char.codePointAt(0);
    if (inRanges(codePoint, ZERO_WIDTH_RANGES)) continue;
    if (emojiPresentation.test(char)) emoji = true;
    if (inRanges(codePoint, WIDE_RANGES)) width += 2;
    else width += 1;
  }
  return emoji ? 2 : width;
}
function displayWidth(text) {
  if (segmenter !== null) {
    let total2 = 0;
    for (const { segment } of segmenter.segment(text)) total2 += clusterWidth(segment);
    return total2;
  }
  let total = 0;
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (inRanges(codePoint, ZERO_WIDTH_RANGES)) continue;
    total += emojiPresentation.test(char) || inRanges(codePoint, WIDE_RANGES) ? 2 : 1;
  }
  return total;
}
function checkRenderedWidth(limit, outputs, { covered = false, tabSize } = {}) {
  if (limit === void 0 || outputs === void 0)
    return { status: "not-applicable", cells: void 0 };
  if (tabSize !== void 0 && (!Number.isSafeInteger(tabSize) || tabSize <= 0))
    throw new RangeError("tabSize must be positive");
  let widest;
  for (const output of outputs) {
    if (output === void 0 || output.includes("	") && tabSize === void 0) {
      covered = false;
      continue;
    }
    for (const line of output.split(/\r\n?|\n/)) {
      let cells = 0;
      for (const [i, part] of line.split("	").entries()) {
        if (i && tabSize) cells += tabSize - cells % tabSize;
        cells += displayWidth(part);
      }
      widest = Math.max(widest ?? 0, cells);
    }
  }
  return {
    status: widest === void 0 ? "incomplete" : widest > limit ? "fail" : covered ? "pass" : "incomplete",
    cells: widest
  };
}

// src/validator.ts
function issue(line, category, message, text = "") {
  return { line, category, message, text };
}
var FORMATTER_TYPES = /* @__PURE__ */ new Set([
  "number",
  "date",
  "time",
  "duration",
  "spellout",
  "ordinal",
  "compact",
  "skeleton",
  "currency",
  "percent"
]);
var PLURAL_SELECTORS = /* @__PURE__ */ new Set(["zero", "one", "two", "few", "many", "other"]);
function looksLikeMf2(text) {
  return ["{{", ".match", ".input", ".local"].some((marker) => text.includes(marker));
}
function findMatchingBrace(text, open, end) {
  let depth = 0;
  let index = open;
  while (index < end) {
    if (text[index] === "\\") {
      index += 2;
      continue;
    }
    if (text[index] === "{") depth++;
    else if (text[index] === "}") {
      depth--;
      if (depth === 0) return index;
    }
    index++;
  }
  return -1;
}
function findDoubleBraceClose(text, start) {
  let index = start;
  while (index + 1 < text.length) {
    if (text[index] === "\\") {
      index += 2;
      continue;
    }
    if (text[index] === "}" && text[index + 1] === "}") return index;
    index++;
  }
  return -1;
}
function splitTopLevelIcu(text, separator) {
  const parts = [];
  let depth = 0;
  let start = 0;
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    if (character === "\\") {
      index += 2;
      continue;
    }
    if (character === "{") depth++;
    else if (character === "}") depth--;
    else if (character === separator && depth === 0) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
    index++;
  }
  parts.push(text.slice(start));
  return parts;
}
function validIcuSelector(selector, kind) {
  if (selector === "other") return true;
  if (kind === "plural" || kind === "selectordinal") {
    if (selector.length > 1 && selector[0] === "=") return /^[0-9]+$/.test(selector.slice(1));
    return PLURAL_SELECTORS.has(selector);
  }
  return selector.length > 0;
}
function validateIcuBranches(text, kind) {
  let index = 0;
  let hasBranch = false;
  let hasOther = false;
  while (index < text.length) {
    while (index < text.length && /\s/.test(text[index])) index++;
    if (index >= text.length) break;
    if (text[index] === "{") return "ICU branch has no selector";
    const selectorStart = index;
    while (index < text.length && !/\s/.test(text[index]) && text[index] !== "{") index++;
    const selector = text.slice(selectorStart, index);
    while (index < text.length && /\s/.test(text[index])) index++;
    if (index >= text.length || text[index] !== "{") {
      if (selector.toLowerCase().startsWith("offset:")) continue;
      return "ICU branch has no body";
    }
    const close = findMatchingBrace(text, index, text.length);
    if (close < 0) return "unclosed ICU branch";
    if (!validIcuSelector(selector, kind)) return `unknown ${kind} selector '${selector}'`;
    hasBranch = true;
    if (selector === "other") hasOther = true;
    const error = validateIcuSequence(text, index + 1, close);
    if (error !== void 0) return error;
    index = close + 1;
  }
  if (!hasBranch) return `${kind} has no branches`;
  if (!hasOther) return `${kind} has no 'other' branch`;
  return void 0;
}
function validateIcuExpression(content) {
  if (content.trim().length === 0) return "empty ICU placeholder";
  const parts = splitTopLevelIcu(content, ",");
  if (parts[0].trim().length === 0) return "ICU placeholder has no argument";
  if (parts.length === 1) return void 0;
  const kind = parts[1].trim();
  if (kind.length === 0) return "ICU placeholder has no type";
  if (kind === "choice") return void 0;
  if (kind === "plural" || kind === "selectordinal" || kind === "select") {
    if (parts.length < 3) return `${kind} has no branches`;
    return validateIcuBranches(parts.slice(2).join(","), kind);
  }
  if (!FORMATTER_TYPES.has(kind)) return `unknown ICU argument type '${kind}'`;
  return void 0;
}
function validateIcuSequence(text, start, end) {
  let index = start;
  while (index < end) {
    if (text[index] === "\\") {
      index += 2;
      continue;
    }
    if (text[index] !== "{") {
      index++;
      continue;
    }
    const close = findMatchingBrace(text, index, end);
    if (close < 0) return "unclosed ICU placeholder";
    const error = validateIcuExpression(text.slice(index + 1, close));
    if (error !== void 0) return error;
    index = close + 1;
  }
  return void 0;
}
function validateMf2(text) {
  const match = text.indexOf(".match");
  if (match < 0) return validateDoubleBracePatterns(text);
  let index = match + ".match".length;
  let hasPattern = false;
  let hasFallback = false;
  while (index < text.length) {
    const open = text.indexOf("{{", index);
    if (open < 0) break;
    hasPattern = true;
    if (text.slice(index, open).includes("*")) hasFallback = true;
    const close = findDoubleBraceClose(text, open + 2);
    if (close < 0) return "unclosed MF2 pattern";
    const error = validateIcuSequence(text, open + 2, close);
    if (error !== void 0) return error;
    index = close + 2;
  }
  if (!hasPattern) return ".match has no pattern";
  if (!hasFallback && text.slice(index).includes("*")) hasFallback = true;
  if (!hasFallback) return ".match has no '*' fallback";
  return void 0;
}
function validateDoubleBracePatterns(text) {
  let index = 0;
  while (index < text.length) {
    const open = text.indexOf("{{", index);
    if (open < 0) break;
    const close = findDoubleBraceClose(text, open + 2);
    if (close < 0) return "unclosed MF2 pattern";
    const error = validateIcuSequence(text, open + 2, close);
    if (error !== void 0) return error;
    index = close + 2;
  }
  return validateIcuSequence(text, 0, text.length);
}
function findIcuError(text) {
  return looksLikeMf2(text) ? validateMf2(text) : validateIcuSequence(text, 0, text.length);
}
function mf1Cells(text, start, end, pluralNumber) {
  let total = 0;
  let literal = "";
  let index = start;
  while (index < end) {
    const character = text[index];
    if (character === "\\") {
      if (index + 1 < end) {
        literal += text[index + 1];
        index += 2;
      } else {
        literal += character;
        index += 1;
      }
      continue;
    }
    if (character === "#" && pluralNumber !== void 0) {
      literal += pluralNumber;
      index += 1;
      continue;
    }
    if (character !== "{") {
      literal += character;
      index += 1;
      continue;
    }
    const close = findMatchingBrace(text, index, end);
    if (close < 0) {
      literal += character;
      index += 1;
      continue;
    }
    total += displayWidth(literal);
    literal = "";
    total += mf1Expression(text.slice(index + 1, close), pluralNumber);
    index = close + 1;
  }
  total += displayWidth(literal);
  return total;
}
function mf1Expression(content, pluralNumber) {
  const parts = splitTopLevelIcu(content, ",");
  if (parts.length < 2) return 1;
  const kind = parts[1].trim().toLowerCase();
  if (kind !== "plural" && kind !== "selectordinal" && kind !== "select" && kind !== "choice") {
    return 1;
  }
  if (parts.length < 3) return 1;
  const widths = branchWidths(parts.slice(2).join(","), pluralNumber);
  return widths.length === 0 ? 1 : Math.max(...widths);
}
function branchWidths(text, pluralNumber) {
  const widths = [];
  let index = 0;
  while (index < text.length) {
    while (index < text.length && /\s/.test(text[index])) index++;
    if (index >= text.length) break;
    if (text[index] === "{") {
      const close = findMatchingBrace(text, index, text.length);
      if (close < 0) break;
      widths.push(mf1Cells(text, index + 1, close, pluralNumber));
      index = close + 1;
      continue;
    }
    const selectorStart = index;
    while (index < text.length && !/\s/.test(text[index]) && text[index] !== "{") {
      index++;
    }
    const selector = text.slice(selectorStart, index);
    while (index < text.length && /\s/.test(text[index])) index++;
    if (index < text.length && text[index] === "{") {
      const close = findMatchingBrace(text, index, text.length);
      if (close < 0) break;
      widths.push(mf1Cells(text, index + 1, close, pluralNumber));
      index = close + 1;
    } else if (selector.toLowerCase().startsWith("offset:")) {
    } else {
      break;
    }
  }
  return widths;
}
function mf2Cells(text) {
  const match = text.indexOf(".match");
  if (match < 0) return mf1Cells(text, 0, text.length, void 0);
  let index = match + ".match".length;
  let maximum = 0;
  while (index < text.length) {
    const open = text.indexOf("{{", index);
    if (open < 0) break;
    const close = findDoubleBraceClose(text, open + 2);
    if (close < 0) break;
    maximum = Math.max(maximum, mf1Cells(text, open + 2, close, void 0));
    index = close + 2;
  }
  return maximum > 0 ? maximum : mf1Cells(text, 0, text.length, void 0);
}
function icuMaxCells(text) {
  if (!text.includes("{")) return displayWidth(text);
  if (looksLikeMf2(text)) return mf2Cells(text);
  return mf1Cells(text, 0, text.length, void 0);
}
function braceBalance(value, line) {
  if (!value.includes("{") && !value.includes("}")) return [];
  let depth = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === "\\" && i + 1 < value.length) {
      i++;
      continue;
    }
    if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth < 0) {
        return [issue(line, "icu", "unmatched closing brace '}' inside string", value)];
      }
    }
  }
  if (depth !== 0) {
    return [issue(line, "icu", `unbalanced ICU braces: ${depth} unclosed '{'`, value)];
  }
  const error = findIcuError(value);
  if (error !== void 0) return [issue(line, "icu", error, value)];
  return [];
}
function badTag(key, value, allowed) {
  return `${key}: invalid tag '${value}'; allowed: ${[...allowed].sort().join(", ")}`;
}
function extensionIssues(extensions, line, scope) {
  const issues = [];
  for (const key of Object.keys(extensions).sort()) {
    if (!isName(key) || !key.startsWith("x-")) {
      issues.push(issue(line, "id", `invalid ${scope} extension key '${key}'`));
      continue;
    }
    issues.push(
      issue(
        line,
        "extension",
        `unknown ${scope} extension field '${key}' is ignored`,
        `${key}: ${extensions[key]}`
      )
    );
  }
  return issues;
}
function styleIdentifier(issues, line, kind, value, text = "") {
  if (!value || isStyleIdentifier(value) || !hasStyleObligation(value)) return;
  issues.push(
    issue(
      line,
      "style",
      `${kind} '${value}' is valid CLIFF but does not follow style/README.md (recommended: kebab-case or PascalCase, not mixed)`,
      text || value
    )
  );
}
function effectiveMaxWidth(entry, group) {
  return entry.maxWidth ?? group.maxWidth;
}
function effectiveType(entry, group) {
  return entry.type ?? group.type;
}
function effectiveEmotion(entry, group) {
  if (entry.emotion.length > 0) return [...entry.emotion];
  if (group.emotion.length > 0) return [...group.emotion];
  return SPEECH_TYPES.has(effectiveType(entry, group) ?? "") ? ["neutral"] : ["objective"];
}
function effectiveContext(entry, group) {
  const parts = [group.context, entry.context].filter(
    (part) => part !== void 0 && part.length > 0
  );
  return parts.length > 0 ? parts.join(" ") : void 0;
}
function validateDocument(document, options = {}) {
  const issues = [];
  const header = document.header;
  const required = [
    ["namespace", header.namespace],
    ["clan", header.clan],
    ["source-language", header.sourceLanguage],
    ["target-language", header.targetLanguage]
  ];
  for (const [key, value] of required) {
    if (value.length === 0) {
      issues.push(issue(0, "semantic", `missing required header field '${key}'`));
    }
  }
  if (header.namespace.length > 0 && !isName(header.namespace)) {
    issues.push(issue(0, "id", `invalid namespace '${header.namespace}'`));
  }
  if (header.clan.length > 0 && !isName(header.clan)) {
    issues.push(issue(0, "id", `invalid clan '${header.clan}'`));
  }
  if (header.sourceLanguage.length > 0 && !(document.specVersion === "1.2" ? languageTag(header.sourceLanguage) : LANG_RE.test(header.sourceLanguage))) {
    issues.push(issue(0, "semantic", `invalid source-language '${header.sourceLanguage}'`));
  }
  if (header.targetLanguage.length > 0 && !(document.specVersion === "1.2" ? languageTag(header.targetLanguage) : LANG_RE.test(header.targetLanguage))) {
    issues.push(issue(0, "semantic", `invalid target-language '${header.targetLanguage}'`));
  }
  if (!VARIANT_TAGS.has(header.variant)) {
    issues.push(issue(0, "vocabulary", badTag("variant", header.variant, VARIANT_TAGS)));
  }
  if ((document.specVersion === "1.2" || header.variant === "standard") && document.groups.every((group) => group.entries.length === 0)) {
    issues.push(issue(0, "semantic", "standard variant file has no entries"));
  }
  for (const finding of layoutFindings(document.path, header.clan, header.targetLanguage)) {
    issues.push(
      issue(
        0,
        options.checkLayout === true ? "semantic" : "warning",
        finding.message + (options.checkLayout === true ? "" : " (layout is a recommendation in CLIFF 1.1)"),
        finding.text
      )
    );
  }
  issues.push(...extensionIssues(header.extensions, 0, "header"));
  for (const correction of document.corrections) {
    issues.push(
      issue(
        correction.line,
        "correction",
        correction.before || correction.after ? `${correction.message} (was ${JSON.stringify(correction.before)}, now ${JSON.stringify(correction.after)})` : correction.message,
        correction.before || correction.after
      )
    );
  }
  const modern = document.specVersion === "1.2";
  const groups = new Map(document.groups.map((g) => [g.path, g]));
  if (modern) issues.push(...declarationIssues(document));
  const seenPaths = /* @__PURE__ */ new Set();
  const firstEntry = /* @__PURE__ */ new Map();
  const seenCanonical = /* @__PURE__ */ new Set();
  for (const group of document.groups) {
    if (group.path.length === 0 || !group.path.split(".").every((segment) => isName(segment))) {
      issues.push(issue(group.line, "id", `invalid section path '[${group.path}]'`));
    }
    if (!modern && seenPaths.has(group.path)) {
      issues.push(
        issue(group.line, "id", `duplicate section path '[${group.path}]'`, `[${group.path}]`)
      );
    }
    seenPaths.add(group.path);
    if (group.type !== void 0 && !TYPE_TAGS.has(group.type)) {
      issues.push(
        issue(group.line, "vocabulary", badTag("type", group.type, TYPE_TAGS), group.type)
      );
    }
    for (const emotion of group.emotion) {
      if (!EMOTION_TAGS.has(emotion)) {
        issues.push(
          issue(group.line, "vocabulary", badTag("emotion", emotion, EMOTION_TAGS), emotion)
        );
      }
    }
    if (group.maxWidth !== void 0 && (!Number.isInteger(group.maxWidth) || group.maxWidth <= 0)) {
      issues.push(issue(group.line, "semantic", "max-width must be a positive integer"));
    }
    if (!modern && group.context !== void 0)
      issues.push(...braceBalance(group.context, group.line));
    issues.push(...extensionIssues(group.extensions, group.line, "group"));
    for (const entry of group.entries) {
      if (!isName(entry.id)) {
        issues.push(issue(entry.line, "id", `invalid entry id '${entry.id}'`));
      }
      const canonical = canonicalId(header.namespace, header.clan, group.path, entry.id);
      const first = firstEntry.get(entry.id);
      if (!modern && first !== void 0) {
        issues.push(
          issue(
            entry.line,
            "id",
            `duplicate entry id '${entry.id}': also declared on line ${first.line} (source '${first.source}'); conflicting canonical IDs '${first.canonical}' and '${canonical}'; this line (source '${entry.source ?? ""}')`,
            `<${entry.id}>`
          )
        );
      } else {
        firstEntry.set(entry.id, { line: entry.line, canonical, source: entry.source ?? "" });
      }
      if (!modern && seenCanonical.has(canonical)) {
        issues.push(
          issue(entry.line, "id", `duplicate canonical id '${canonical}'`, `<${entry.id}>`)
        );
      }
      seenCanonical.add(canonical);
      if (entry.source === void 0) {
        issues.push(
          issue(entry.line, "semantic", `entry '${entry.id}' is missing required field 'source'`)
        );
      }
      if (entry.status === void 0) {
        issues.push(
          issue(entry.line, "semantic", `entry '${entry.id}' is missing required field 'status'`)
        );
      }
      const resolved = resolveEntry(document, group, entry, groups);
      const resolvedType = resolved.type;
      if (resolvedType === void 0) {
        issues.push(
          issue(
            entry.line,
            "semantic",
            `entry '${entry.id}' is missing required field 'type' and the group has no type`
          )
        );
      } else if (!TYPE_TAGS.has(resolvedType)) {
        issues.push(
          issue(entry.line, "vocabulary", badTag("type", resolvedType, TYPE_TAGS), resolvedType)
        );
      }
      if (entry.maxWidth !== void 0 && (!Number.isInteger(entry.maxWidth) || entry.maxWidth <= 0)) {
        issues.push(issue(entry.line, "semantic", "max-width must be a positive integer"));
      }
      for (const emotion of entry.emotion) {
        if (!EMOTION_TAGS.has(emotion)) {
          issues.push(
            issue(entry.line, "vocabulary", badTag("emotion", emotion, EMOTION_TAGS), emotion)
          );
        }
      }
      if (entry.status !== void 0) {
        if (!STATUS_TAGS.has(entry.status)) {
          issues.push(
            issue(
              entry.line,
              "vocabulary",
              badTag("status", entry.status, STATUS_TAGS),
              entry.status
            )
          );
        }
        if (["translated", "reviewed", "final"].includes(entry.status) && entry.target === void 0) {
          issues.push(
            issue(entry.line, "semantic", `status '${entry.status}' requires a target field`)
          );
        }
        if (entry.status === "initial" && entry.target !== void 0) {
          issues.push(issue(entry.line, "warning", "target is present but status is 'initial'"));
        }
      }
      for (const [side, value] of [
        ["source", entry.source],
        ["target", entry.target],
        ["context", entry.context],
        ["reviewer", entry.reviewer]
      ]) {
        if (value === void 0) continue;
        if (!modern) issues.push(...braceBalance(value, entry.line));
        else if (side === "source" || side === "target") {
          const category = messageError(resolved.format ?? "plain", value);
          if (category)
            issues.push(
              issue(
                entry.line,
                category,
                "invalid " + side + " " + resolved.format + " message",
                value
              )
            );
        }
      }
      issues.push(...extensionIssues(entry.extensions, entry.line, "entry"));
      if (options.checkWidth === true) {
        const maxWidth = resolved.maxWidth;
        if (maxWidth !== void 0 && entry.target !== void 0) {
          if (modern && (resolved.format !== "plain" || entry.target.includes("	"))) {
            issues.push(
              issue(entry.line, "warning", "width incomplete without renderer or tab policy")
            );
            continue;
          }
          const cells = modern ? entry.target.split(/\r\n?|\n/).reduce((n, t) => Math.max(n, displayWidth(t)), 0) : icuMaxCells(entry.target);
          if (cells > maxWidth) {
            issues.push(
              issue(
                entry.line,
                "warning",
                `target display width ${cells} cells exceeds max-width ${maxWidth}: '${entry.target}'`,
                entry.target
              )
            );
          }
        }
      }
      if (header.variant === "glossary") {
        if (resolvedType !== void 0 && !GLOSSARY_TYPES.has(resolvedType)) {
          issues.push(
            issue(
              entry.line,
              "warning",
              `glossary type '${resolvedType}' is not term-level; term-level types are: ${[...GLOSSARY_TYPES].sort().join(", ")}`,
              resolvedType
            )
          );
        }
        if (entry.target === void 0) {
          issues.push(issue(entry.line, "warning", "glossary entry is missing target"));
        }
      }
    }
  }
  for (const value of [header.title, header.info, header.standard]) {
    if (!modern && value !== void 0) issues.push(...braceBalance(value, 0));
  }
  if (options.style === true) {
    styleIdentifier(issues, 0, "namespace", header.namespace);
    styleIdentifier(issues, 0, "clan", header.clan);
    for (const group of document.groups) {
      for (const segment of group.path.split(".")) {
        styleIdentifier(issues, group.line, "group segment", segment, `[${group.path}]`);
      }
      for (const entry of group.entries) {
        styleIdentifier(issues, entry.line, "entry id", entry.id, `<${entry.id}>`);
      }
    }
  }
  return issues;
}
function usesEqualsSeparator(line) {
  let quote2 = null;
  let escaped = false;
  for (const character of line) {
    if (quote2 !== null) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote2) quote2 = null;
      continue;
    }
    if (character === "'" || character === '"') quote2 = character;
    else if (character === ":" || character === "=") return character === "=";
  }
  return false;
}
function terminatorStyleIssues(text) {
  const issues = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const split = stripLineTerminator(raw);
    if (split.terminators.length > 0) {
      issues.push(
        issue(
          i + 1,
          "style",
          `line ends with a '${split.terminators.at(-1)}' terminator; CLIFF 1.1 accepts it but style/README.md recommends not writing it`,
          raw.trim()
        )
      );
    }
    const stripped = raw.trim();
    if (stripped.length > 0 && !`[<"'#`.includes(stripped[0]) && usesEqualsSeparator(raw)) {
      issues.push(
        issue(
          i + 1,
          "style",
          "line uses '=' as its field separator; style/README.md recommends ':'",
          stripped
        )
      );
    }
  }
  return issues;
}
function validate2(input, options = {}) {
  let document;
  try {
    document = parseInternal(input, options, options.tolerant === true);
  } catch (error) {
    if (error instanceof CliffParseError) {
      return [issue(error.line, error.category, error.message, error.text)];
    }
    throw error;
  }
  const issues = validateDocument(document, options);
  if (options.style === true) {
    try {
      const normalized = normalizeInput(input, resolveLimits(options));
      issues.push(...terminatorStyleIssues(normalized.text));
    } catch {
    }
  }
  return issues;
}

// src/serializer.ts
function assertRepresentable(value) {
  if (!isWellFormedString(value)) {
    throw new CliffModelError("string contains an unpaired surrogate");
  }
  for (const char of value) {
    const code = char.codePointAt(0);
    if (code === 10 || code === 13 || code === 9) continue;
    if (code < 32 || code === 127 || code >= 128 && code <= 159) {
      throw new CliffModelError(
        `string contains an unrepresentable control character U+${code.toString(16).toUpperCase().padStart(4, "0")}`
      );
    }
  }
}
function quote(value) {
  assertRepresentable(value);
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t");
  return `"${escaped}"`;
}
function quotedList(items) {
  return "[" + items.map(quote).join(", ") + "]";
}
function bareList(items) {
  return "[" + items.join(", ") + "]";
}
function extensionLines(extensions) {
  return Object.keys(extensions).sort().map((key) => {
    if (!isName(key) || !key.startsWith("x-")) {
      throw new CliffModelError(`invalid extension key '${key}'`);
    }
    const value = extensions[key];
    assertRepresentable(value);
    if (value.includes("\n") || value.includes("\r")) {
      throw new CliffModelError(`extension '${key}' value must be single-line`);
    }
    return `${key}: ${value}`;
  });
}
function declarations(scope, fields) {
  const output = [];
  for (const [key, value] of Object.entries(fields)) {
    const op = scope.operations?.[key];
    if (op === "clear") {
      if (value !== void 0) throw new CliffModelError("clear conflicts with value");
      output.push(key + "::");
    } else if (value !== void 0) output.push(key + (op === "replace" ? ":: " : ": ") + value);
    else if (op && key !== "target") throw new CliffModelError("missing declared value: " + key);
  }
  return output;
}
function headerLines(header, version) {
  const lines = [`CLIFF ${version}`];
  lines.push(`namespace: ${header.namespace}`);
  lines.push(`clan: ${header.clan}`);
  lines.push(`source-language: ${header.sourceLanguage}`);
  lines.push(`target-language: ${header.targetLanguage}`);
  if (header.version !== void 0) lines.push(`version: ${quote(header.version)}`);
  if (header.variant !== "standard") lines.push(`variant: ${header.variant}`);
  lines.push(...declarations(header, { format: header.format }));
  if (header.title !== void 0) lines.push(`title: ${quote(header.title)}`);
  if (header.info !== void 0) lines.push(`info: ${quote(header.info)}`);
  if (header.standard !== void 0) lines.push(`standard: ${quote(header.standard)}`);
  if (header.dependency.length > 0 || header.operations?.dependency)
    lines.push(`dependency: ${quotedList(header.dependency)}`);
  lines.push(...extensionLines(header.extensions));
  return lines;
}
function entryLines(entry) {
  const lines = [`<${entry.id}>`];
  lines.push(
    ...declarations(entry, {
      format: entry.format,
      source: entry.source === void 0 ? void 0 : quote(entry.source),
      target: entry.target === void 0 ? void 0 : quote(entry.target),
      type: entry.type,
      emotion: entry.emotion.length ? bareList(entry.emotion) : void 0,
      status: entry.status,
      context: entry.context === void 0 ? void 0 : quote(entry.context),
      "max-width": entry.maxWidth?.toString()
    })
  );
  if (entry.reference.length > 0 || entry.operations?.reference)
    lines.push(`reference: ${quotedList(entry.reference)}`);
  if (entry.reviewer !== void 0) lines.push(`reviewer: ${quote(entry.reviewer)}`);
  lines.push(...extensionLines(entry.extensions));
  return lines;
}
function groupLines(group) {
  const lines = [`[${group.path}]`];
  lines.push(
    ...declarations(group, {
      format: group.format,
      context: group.context === void 0 ? void 0 : quote(group.context),
      type: group.type,
      emotion: group.emotion.length ? bareList(group.emotion) : void 0,
      "max-width": group.maxWidth?.toString()
    })
  );
  lines.push(...extensionLines(group.extensions));
  for (const entry of group.entries) {
    lines.push("");
    lines.push(...entryLines(entry));
  }
  return lines;
}
function serialize(document, options = {}) {
  const version = options.version ?? document.specVersion ?? "1.1";
  if (version !== document.specVersion && (version === "1.2" || document.specVersion === "1.2"))
    throw new CliffModelError("explicit message migration required");
  if (version !== "1.2" && [document.header, ...document.groups.flatMap((g) => [g, ...g.entries])].some(
    (x) => x.operations || x.format !== void 0
  ))
    throw new CliffModelError("legacy document has 1.2 declarations");
  const issues = validateDocument(document);
  if (hasErrors(issues)) throw new CliffValidationError(issues);
  const lines = headerLines(document.header, version);
  for (const group of document.groups) {
    lines.push("");
    lines.push(...groupLines(group));
  }
  const result = lines.map((line) => {
    if (version !== "1.2" || !line.startsWith("x-")) return line;
    const colon = line.indexOf(": ");
    return line.slice(0, colon + 2) + canonicalExtension(line.slice(colon + 2));
  }).join("\n") + "\n";
  parse2(result);
  return result;
}

// src/tolerant.ts
function parseTolerant(input, options = {}) {
  const document = parseInternal(input, options, true);
  const issues = validateDocument(document);
  const errors = issues.filter((item) => !isAdvisory(item));
  if (errors.length > 0) {
    throw new CliffValidationError(issues, document.corrections);
  }
  return { document, corrections: document.corrections };
}
export {
  ADVISORY_CATEGORIES,
  CANONICAL_VERSION,
  CliffError,
  CliffLimitError,
  CliffModelError,
  CliffParseError,
  CliffValidationError,
  DEFAULT_LIMITS,
  EMOTION_TAGS,
  ENTRY_KEYS,
  FALLBACK_NAMES,
  GLOSSARY_TYPES,
  GROUP_KEYS,
  HEADER_KEYS,
  INT_KEYS,
  LANG_KEYS,
  LANG_RE,
  LIST_KEYS,
  NAME_CHAR_CLASS,
  NAME_KEYS,
  NAME_RE,
  Parser2 as Parser,
  SPEECH_TYPES,
  STATUS_TAGS,
  STRING_KEYS,
  SUPPORTED_VERSIONS,
  TAG_KEYS,
  TAG_NAME_RE,
  TAG_VOCABULARIES,
  TYPE_TAGS,
  UnsupportedSpecVersion,
  VARIANT_TAGS,
  canonicalExtension,
  canonicalId,
  checkRenderedWidth,
  createDocument,
  createExtensions,
  createHeader,
  displayWidth,
  effectiveContext,
  effectiveEmotion,
  effectiveMaxWidth,
  effectiveType,
  hasErrors,
  hasStyleObligation,
  inspectIdentity,
  isAdvisory,
  isName,
  isStyleIdentifier,
  isTag,
  isWellFormedString,
  layoutFindings,
  limitError,
  normalizeIdentifier,
  parse2 as parse,
  parseInternal,
  parseTolerant,
  prepareMf2,
  resolveEntry,
  resolveLimits,
  serialize,
  stripLineTerminator,
  uniqueIdentifier,
  validate2 as validate,
  validateDocument
};
//# sourceMappingURL=index.js.map