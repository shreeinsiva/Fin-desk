import test from "node:test";
import assert from "node:assert/strict";
import { csvCell, toCsv } from "./src/shared/csv.mjs";

test("plain text and numbers stay as they are", () => {
  assert.equal(csvCell("Arjun"), "Arjun");
  assert.equal(csvCell(500000), "500000");
  assert.equal(csvCell(-250), "-250");
});

test("empty values become an empty cell", () => {
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(undefined), "");
});

test("commas, quotes and new lines are wrapped in quotes", () => {
  assert.equal(csvCell("Kumar, Ravi"), '"Kumar, Ravi"');
  assert.equal(csvCell('He said "hi"'), '"He said ""hi"""');
  assert.equal(csvCell("line1\nline2"), '"line1\nline2"');
});

test("formula injection is neutralised", () => {
  assert.equal(csvCell("=SUM(A1:A9)"), "'=SUM(A1:A9)");
  assert.equal(csvCell("+91 98765"), "'+91 98765");
  assert.equal(csvCell("-1+1"), "'-1+1");
  assert.equal(csvCell("@cmd"), "'@cmd");
  assert.equal(csvCell("\tTAB"), "'\tTAB");
  assert.equal(csvCell("\rCR"), '"\'\rCR"');
});

test("a formula that also needs quotes is both neutralised and quoted", () => {
  assert.equal(csvCell('=HYPERLINK("http://x","y")'), '"\'=HYPERLINK(""http://x"",""y"")"');
});

test("toCsv builds header, rows, CRLF line ends and a UTF-8 BOM", () => {
  const out = toCsv(
    [{ key: "id", header: "ID" }, { key: "name", header: "Name" }],
    [{ id: "A1", name: "Priya" }, { id: "A2", name: "=evil()" }]
  );
  assert.ok(out.startsWith("\uFEFF"));
  assert.equal(out.slice(1), "ID,Name\r\nA1,Priya\r\nA2,'=evil()\r\n");
});

test("only the listed columns are exported", () => {
  const out = toCsv([{ key: "id", header: "ID" }], [{ id: 1, secret: "hide-me" }]);
  assert.ok(!out.includes("hide-me"));
});