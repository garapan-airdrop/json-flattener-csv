// Fastest Nested JSON Flattener to Dotted CSV.
//
// Reads the single JSON file in /input (an array of row objects, nested
// to at most 32 levels) and writes one CSV table to /output/<id>.out:
// nested plain objects flatten into dotted column names, every other
// value (string, number, boolean, null, array) is one cell, columns are
// every name any row has sorted in JavaScript's default string order,
// and a field is quoted exactly when it holds a comma, a double quote,
// a line feed or a carriage return (inner quotes doubled).
//
// Speed choices: one JSON.parse, one recursive walk per row into a
// null-prototype map (so keys like __proto__ and constructor are plain
// data), cells quoted once while flattening, and the output assembled
// in pieces and written in one go.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const NEEDS_QUOTE = /[",\n\r]/;
const isArray = Array.isArray;

function quote(field) {
  return NEEDS_QUOTE.test(field)
    ? '"' + field.replaceAll('"', '""') + '"'
    : field;
}

// Flatten one object into `row`, naming leaves by their dotted path and
// registering every column name in `columns`. Arrays stay whole as
// their JSON.stringify text; null is an empty cell that still names
// its column; an empty object names nothing.
function walk(obj, prefix, row, columns) {
  for (const key in obj) {
    const value = obj[key];
    const name = prefix === "" ? key : prefix + "." + key;
    if (value !== null && typeof value === "object" && !isArray(value)) {
      walk(value, name, row, columns);
    } else {
      columns[name] = 1;
      row[name] =
        value === null
          ? ""
          : typeof value === "string"
            ? quote(value)
            : typeof value === "object"
              ? quote(JSON.stringify(value))
              : String(value);
    }
  }
}

let name = "";
for (const entry of readdirSync("/input")) {
  if (entry.endsWith(".in")) {
    name = entry;
    break;
  }
}

const rows = JSON.parse(readFileSync("/input/" + name, "utf8"));
const columns = Object.create(null);
const flat = new Array(rows.length);
for (let i = 0; i < rows.length; i++) {
  const row = Object.create(null);
  walk(rows[i], "", row, columns);
  flat[i] = row;
}

const names = Object.keys(columns).sort();
const width = names.length;
const lines = new Array(rows.length + 1);
lines[0] = names.map(quote).join(",");
for (let i = 0; i < rows.length; i++) {
  const row = flat[i];
  const cells = new Array(width);
  for (let j = 0; j < width; j++) {
    const cell = row[names[j]];
    cells[j] = cell === undefined ? "" : cell;
  }
  lines[i + 1] = cells.join(",");
}

mkdirSync("/output", { recursive: true });
writeFileSync("/output/" + name.slice(0, -3) + ".out", lines.join("\n") + "\n");
