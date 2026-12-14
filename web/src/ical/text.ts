// SPDX-License-Identifier: Apache-2.0
export interface Property {
  name: string;
  params: Record<string, string[]>;
  value: string;
}

export interface Component {
  name: string;
  props: Property[];
  children: Component[];
}

const CR = 13;
const LF = 10;
const SPACE = 32;
const TAB = 9;
const LINE_OCTETS = 75;
const encoder = new TextEncoder();

function unfoldBytes(bytes: Uint8Array): Uint8Array {
  const start = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  const kept = new Uint8Array(bytes.length - start);
  let size = 0;
  for (let index = start; index < bytes.length; index += 1) {
    const byte = bytes[index]!;
    const breakLength = byte === CR && bytes[index + 1] === LF ? 2 : byte === LF ? 1 : 0;
    const next = bytes[index + breakLength];
    if (breakLength > 0 && (next === SPACE || next === TAB)) {
      index += breakLength;
      continue;
    }
    kept[size] = byte;
    size += 1;
  }
  return kept.subarray(0, size);
}

export function contentLines(input: Uint8Array | string): string[] {
  const bytes = typeof input === "string" ? encoder.encode(input) : input;
  return new TextDecoder("utf-8")
    .decode(unfoldBytes(bytes))
    .split(/\r\n|\n|\r/)
    .filter((line) => line.trim() !== "");
}

function caret(value: string): string {
  return value.replace(/\^(n|N|'|\^)/g, (_, code: string) => (code === "'" ? '"' : code === "^" ? "^" : "\n"));
}

export function parseLine(line: string): Property | null {
  let index = 0;
  const nameEnd = line.search(/[;:]/);
  if (nameEnd <= 0) {
    return null;
  }
  const name = line.slice(0, nameEnd).trim().toUpperCase();
  const params: Record<string, string[]> = {};
  index = nameEnd;
  while (line[index] === ";") {
    const equals = line.indexOf("=", index);
    if (equals < 0) {
      return null;
    }
    const key = line.slice(index + 1, equals).trim().toUpperCase();
    const values: string[] = [];
    index = equals + 1;
    for (;;) {
      if (line[index] === '"') {
        const close = line.indexOf('"', index + 1);
        if (close < 0) {
          return null;
        }
        values.push(caret(line.slice(index + 1, close)));
        index = close + 1;
      } else {
        let end = index;
        while (end < line.length && !";:,".includes(line[end]!)) {
          end += 1;
        }
        values.push(caret(line.slice(index, end)));
        index = end;
      }
      if (line[index] !== ",") {
        break;
      }
      index += 1;
    }
    params[key] = values;
  }
  if (line[index] !== ":") {
    return null;
  }
  return { name, params, value: line.slice(index + 1) };
}

export function parseComponents(lines: string[]): Component[] {
  const roots: Component[] = [];
  const stack: Component[] = [];
  for (const line of lines) {
    const property = parseLine(line);
    if (!property) {
      continue;
    }
    if (property.name === "BEGIN") {
      const component: Component = { name: property.value.trim().toUpperCase(), props: [], children: [] };
      (stack.at(-1)?.children ?? roots).push(component);
      stack.push(component);
    } else if (property.name === "END") {
      const name = property.value.trim().toUpperCase();
      const open = stack.findLastIndex((component) => component.name === name);
      if (open >= 0) {
        stack.length = open;
      }
    } else {
      stack.at(-1)?.props.push(property);
    }
  }
  return roots;
}

export function findAll(components: Component[], name: string): Component[] {
  return components.flatMap((component) => [...(component.name === name ? [component] : []), ...findAll(component.children, name)]);
}

export function first(component: Component, name: string): Property | undefined {
  return component.props.find((property) => property.name === name);
}

export function all(component: Component, name: string): Property[] {
  return component.props.filter((property) => property.name === name);
}

export function param(property: Property | undefined, name: string): string | undefined {
  return property?.params[name]?.[0];
}

export function unescapeText(value: string): string {
  return value.replace(/\\(.)/g, (_, code: string) => (code === "n" || code === "N" ? "\n" : code));
}

export function splitText(value: string): string[] {
  const parts: string[] = [];
  let current = "";
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]!;
    if (char === "\\" && index + 1 < value.length) {
      current += char + value[index + 1];
      index += 1;
    } else if (char === ",") {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.map(unescapeText);
}

export function escapeText(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/[\\;,\n]/g, (char) => (char === "\n" ? "\\n" : `\\${char}`));
}

function quoted(value: string): string {
  return /[;:,]/.test(value) ? `"${value.replaceAll('"', "")}"` : value;
}

export function contentLine(name: string, value: string, params: Record<string, string> = {}): string {
  const head = [name, ...Object.entries(params).map(([key, item]) => `${key}=${quoted(item)}`)].join(";");
  return `${head}:${value}`;
}

export function fold(line: string): string {
  const pieces: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = pieces.length === 0 ? LINE_OCTETS : LINE_OCTETS - 1;
    if (octets + size > limit) {
      pieces.push(current);
      current = "";
      octets = 0;
    }
    current += char;
    octets += size;
  }
  pieces.push(current);
  return pieces.join("\r\n ");
}
