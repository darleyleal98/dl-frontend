#!/usr/bin/env python3
"""Gera os documentos técnicos em PDF e DOCX, no padrão visual do manual da DL.

Uso: python docs/build_docs.py [nome ...]
Sem argumento, gera todos os documentos de DOCUMENTS.
"""

import html
import re
import subprocess
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Mm, Pt, RGBColor, Twips

ROOT = Path(__file__).resolve().parent
DEST = Path.home() / "Downloads" / "dl"
DOCUMENTS = ["arquitetura", "modelo-de-dados", "api", "execucao"]
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

IVORY = "F3EBDD"
SAND = "D9C6AB"
ESPRESSO = "3C3028"
WALNUT = "795B43"
CAMEL = "B58C65"
LINE = "D9CFC4"

MONOGRAM = """<svg viewBox="0 0 2624.04 1572" aria-hidden="true"><path fill="#3C3028" d="M 0 1544 L 0 0 L 324 0 C 479.33 0 602 15.33 692 46 C 788.67 76 876.33 127 955 199 C 1114.33 344.33 1194 535.33 1194 772 C 1194 1009.33 1111 1201.33 945 1348 C 861.67 1421.33 774.33 1472.33 683 1501 C 597.67 1529.67 476.67 1544 320 1544 L 0 1544 Z M 233 1325 L 338 1325 C 442.67 1325 529.67 1314 599 1292 C 668.33 1268.67 731 1231.67 787 1181 C 901.67 1076.33 959 940 959 772 C 959 602.67 902.33 465.33 789 360 C 687 266 536.67 219 338 219 L 233 219 L 233 1325 Z M 1699.52 0 L 1699.52 1325 L 2153.52 1325 L 2153.52 1544 L 1466.52 1544 L 1466.52 0 L 1699.52 0 Z"/><path fill="#B58C65" d="M 2346.04 1432 C 2346.04 1394.67 2359.71 1362.33 2387.04 1335 C 2414.37 1307.67 2447.04 1294 2485.04 1294 C 2523.04 1294 2555.71 1307.67 2583.04 1335 C 2610.37 1362.33 2624.04 1395 2624.04 1433 C 2624.04 1471.67 2610.37 1504.67 2583.04 1532 C 2556.37 1558.67 2523.71 1572 2485.04 1572 C 2445.71 1572 2412.71 1558.67 2386.04 1532 C 2359.37 1505.33 2346.04 1472 2346.04 1432 Z"/></svg>"""


def parse(text):
    lines = text.splitlines()
    blocks = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("```"):
            buf = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            blocks.append(("code", "\n".join(buf)))
            continue
        if line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(lines[i])
                i += 1
            blocks.append(("table", table_rows(rows)))
            continue
        if line.startswith("### "):
            blocks.append(("h3", line[4:].strip()))
            i += 1
            continue
        if line.startswith("## "):
            blocks.append(("h2", line[3:].strip()))
            i += 1
            continue
        if line.startswith("# "):
            blocks.append(("h1", line[2:].strip()))
            i += 1
            continue
        if re.match(r"\d+\. ", line):
            items, i = read_list(lines, i, ordered=True)
            blocks.append(("ol", items))
            continue
        if line.startswith("- "):
            items, i = read_list(lines, i, ordered=False)
            blocks.append(("ul", items))
            continue
        buf = [line.strip()]
        i += 1
        while i < len(lines) and lines[i].strip() and not is_block_start(lines[i]):
            buf.append(lines[i].strip())
            i += 1
        blocks.append(("p", " ".join(buf)))
    return blocks


def is_block_start(line):
    return (
        line.startswith("#")
        or line.startswith("|")
        or line.startswith("```")
        or line.startswith("- ")
        or bool(re.match(r"\d+\. ", line))
    )


def read_list(lines, i, ordered):
    items = []
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            if i + 1 < len(lines) and (lines[i + 1].startswith("   ") or lines[i + 1].startswith("\t")):
                i += 1
                continue
            break
        if ordered and re.match(r"\d+\. ", line):
            items.append({"text": re.sub(r"^\d+\. ", "", line).strip(), "children": []})
            i += 1
            continue
        if not ordered and line.startswith("- "):
            items.append({"text": line[2:].strip(), "children": []})
            i += 1
            continue
        if line.startswith("   - ") or line.startswith("\t- "):
            if items:
                items[-1]["children"].append(line.strip()[2:].strip())
            i += 1
            continue
        if line.startswith("   ") and items:
            items[-1]["text"] += " " + line.strip()
            i += 1
            continue
        break
    return items, i


def table_rows(raw):
    parsed = []
    for row in raw:
        cells = [cell.strip() for cell in row.strip().strip("|").split("|")]
        if all(re.fullmatch(r":?-{3,}:?", cell) for cell in cells):
            continue
        parsed.append(cells)
    return parsed


def inline_html(text):
    parts = re.split(r"(`[^`]+`)", text)
    out = []
    for part in parts:
        if part.startswith("`") and part.endswith("`"):
            out.append(f"<code>{html.escape(part[1:-1])}</code>")
        else:
            out.append(html.escape(part))
    return "".join(out)


def kicker_paragraph(text):
    match = re.match(
        r"^(Estado|Objetivo|Passos|Fora da etapa|Critério de aceite|Requisitos|Constraint):\s*(.*)$",
        text,
    )
    if not match:
        return None
    rest = match.group(2)
    return match.group(1), rest[:1].upper() + rest[1:]


def chapters(blocks):
    cover = []
    current = None
    grouped = []
    for block in blocks:
        if block[0] == "h1":
            continue
        if block[0] == "h2":
            if current:
                grouped.append(current)
            current = {"title": re.sub(r"^\d+\.\s*", "", block[1]), "blocks": []}
            continue
        if current is None:
            cover.append(block)
            continue
        current["blocks"].append(block)
    if current:
        grouped.append(current)
    return cover, grouped


def render_blocks_html(blocks):
    chunks = []
    for kind, data in blocks:
        if kind == "h3":
            klass = "etapa" if data.lower().startswith("etapa") else "sub"
            chunks.append(f"<h3 class=\"{klass}\">{inline_html(data)}</h3>")
        elif kind == "p":
            kicked = kicker_paragraph(data)
            if kicked:
                label, rest = kicked
                body = f"<p>{inline_html(rest)}</p>" if rest else ""
                chunks.append(f"<p class=\"label\">{html.escape(label)}</p>{body}")
            elif re.fullmatch(r"`[^`]+`", data):
                chunks.append(f"<p class=\"entity\">{inline_html(data)}</p>")
            else:
                chunks.append(f"<p>{inline_html(data)}</p>")
        elif kind == "ol":
            chunks.append(list_html(data, "ol"))
        elif kind == "ul":
            chunks.append(list_html(data, "ul"))
        elif kind == "table":
            chunks.append(table_html(data))
        elif kind == "code":
            chunks.append(f"<pre>{html.escape(data)}</pre>")
    return "\n".join(chunks)


def list_html(items, tag):
    lis = []
    for item in items:
        children = ""
        if item["children"]:
            inner = "".join(f"<li>{inline_html(child)}</li>" for child in item["children"])
            children = f"<ul>{inner}</ul>"
        lis.append(f"<li><span>{inline_html(item['text'])}</span>{children}</li>")
    return f"<{tag}>{''.join(lis)}</{tag}>"


def table_html(rows):
    head, *body = rows
    th = "".join(f"<th>{inline_html(cell)}</th>" for cell in head)
    trs = []
    for row in body:
        tds = "".join(f"<td>{inline_html(cell)}</td>" for cell in row)
        trs.append(f"<tr>{tds}</tr>")
    return f"<table><thead><tr>{th}</tr></thead><tbody>{''.join(trs)}</tbody></table>"


def build_html(cover, grouped, doc_title="Documento técnico"):
    running = doc_title.upper()
    status = "Documento de engenharia"
    lede = ""
    notes = []
    for kind, data in cover:
        if kind != "p":
            continue
        if data.lower().startswith("status:"):
            status = data.split(":", 1)[1].strip()
        elif "atualize o status" in data.lower():
            notes.append(data)
        elif not lede:
            lede = data
        else:
            notes.append(data)

    toc = []
    sections = []
    for index, chapter in enumerate(grouped, start=1):
        number = f"{index:02d}"
        toc.append(
            f"<li><span class=\"num\">{number}</span><span>{html.escape(chapter['title'])}</span></li>"
        )
        sections.append(
            f"""<section class="chapter">
  <p class="sec-num">{number}</p>
  <h2>{html.escape(chapter['title'])}</h2>
  {render_blocks_html(chapter['blocks'])}
</section>"""
        )

    _ = notes
    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>{html.escape(doc_title)} — Darley Leal</title>
<style>
  :root {{
    --ivory: #F3EBDD;
    --sand: #D9C6AB;
    --espresso: #3C3028;
    --walnut: #795B43;
    --camel: #B58C65;
    --line: rgba(60, 48, 40, 0.18);
  }}
  @page {{
    size: A4 landscape;
    margin: 18mm 16mm 16mm 16mm;
    @top-left {{
      content: "DL.";
      font-family: Futura, "Avenir Next", sans-serif;
      font-size: 11pt;
      letter-spacing: 0.08em;
      color: #3C3028;
    }}
    @top-right {{
      content: "{html.escape(running)}";
      font-family: Futura, "Avenir Next", sans-serif;
      font-size: 8pt;
      letter-spacing: 0.28em;
      color: #795B43;
    }}
    @bottom-left {{
      content: "DARLEY LEAL  ·  {html.escape(running)}";
      font-family: Futura, "Avenir Next", sans-serif;
      font-size: 8pt;
      letter-spacing: 0.22em;
      color: #795B43;
    }}
    @bottom-right {{
      content: counter(page, decimal-leading-zero);
      font-family: Futura, "Avenir Next", sans-serif;
      font-size: 8pt;
      letter-spacing: 0.14em;
      color: #795B43;
    }}
  }}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0;
    background: var(--ivory);
    color: var(--espresso);
    font-family: Futura, "Futura Medium", "Avenir Next", sans-serif;
    font-weight: 500;
    font-size: 11pt;
    line-height: 1.45;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }}
  .mark-lg svg {{ height: 78px; width: auto; display: block; }}
  .cover {{
    min-height: 150mm;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-start;
    break-after: page;
  }}
  .word {{
    margin: 14px 0 0;
    color: var(--walnut);
    font-size: 11pt;
    letter-spacing: 0.42em;
    text-transform: uppercase;
    padding-left: 0.42em;
  }}
  .filete {{
    width: 44px;
    height: 1px;
    background: var(--camel);
    border: 0;
    margin: 22px 0 18px;
  }}
  h1 {{
    margin: 0;
    font-size: 36pt;
    font-weight: 500;
    letter-spacing: 0;
    line-height: 1.05;
  }}
  .lede {{
    max-width: 148mm;
    margin: 14px 0 0;
    font-size: 13pt;
    line-height: 1.4;
  }}
  .status {{
    margin: 22px 0 0;
    color: var(--walnut);
    font-size: 9pt;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }}
  .sumario {{ break-after: page; }}
  .sec-num {{
    margin: 0 0 6px;
    color: var(--camel);
    font-size: 12pt;
    letter-spacing: 0.22em;
  }}
  h2 {{
    margin: 0 0 8mm;
    font-size: 28pt;
    font-weight: 500;
    letter-spacing: 0;
    line-height: 1.08;
  }}
  .sumario h2 {{ margin-bottom: 5mm; }}
  .sumario ol {{
    list-style: none;
    margin: 0;
    padding: 0;
    max-width: 180mm;
  }}
  .sumario ol > li {{
    display: flex;
    gap: 8mm;
    align-items: baseline;
    margin: 0;
    padding: 1.7mm 0;
    border-top: 1px solid var(--line);
    font-size: 13pt;
  }}
  .sumario ol > li::before {{ content: none; }}
  .sumario .num {{
    color: var(--camel);
    letter-spacing: 0.18em;
    min-width: 12mm;
  }}
  .chapter {{ break-before: page; }}
  h3 {{
    margin: 7mm 0 2mm;
    font-size: 16pt;
    font-weight: 500;
    letter-spacing: 0;
    line-height: 1.2;
    break-after: avoid;
  }}
  h3.etapa {{ font-size: 18pt; }}
  p {{ margin: 0 0 3.2mm; max-width: 168mm; }}
  .label {{
    margin: 4mm 0 1mm;
    color: var(--walnut);
    font-size: 8pt;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    break-after: avoid;
  }}
  .entity {{
    margin: 4.5mm 0 1mm;
    font-size: 10pt;
    letter-spacing: 0.12em;
    break-after: avoid;
  }}
  code {{
    font-family: Futura, "Futura Medium", sans-serif;
    font-size: 0.96em;
    color: var(--espresso);
  }}
  ol, ul {{ margin: 0 0 3.5mm; padding: 0; max-width: 175mm; }}
  ol {{ list-style: none; counter-reset: passo; }}
  ol > li {{
    counter-increment: passo;
    position: relative;
    padding-left: 12mm;
    margin: 0 0 2.2mm;
  }}
  ol > li::before {{
    content: counter(passo, decimal-leading-zero);
    position: absolute;
    left: 0;
    top: 0.15em;
    color: var(--camel);
    font-size: 9pt;
    letter-spacing: 0.08em;
  }}
  ul {{ list-style: none; }}
  ul > li {{
    position: relative;
    padding-left: 6mm;
    margin: 0 0 1.6mm;
  }}
  ul > li::before {{
    content: "";
    position: absolute;
    left: 0;
    top: 0.62em;
    width: 7px;
    height: 1px;
    background: var(--camel);
  }}
  ol ul {{ margin-top: 1.5mm; }}
  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 2mm 0 5mm;
    font-size: 9.5pt;
    line-height: 1.35;
  }}
  th {{
    text-align: left;
    color: var(--walnut);
    font-size: 7.5pt;
    font-weight: 500;
    letter-spacing: 0.1em;
    line-height: 1.25;
    text-transform: uppercase;
    padding: 0 4mm 2mm 0;
    border-bottom: 1px solid var(--camel);
    vertical-align: bottom;
  }}
  td {{
    padding: 2.4mm 4mm 2.4mm 0;
    border-bottom: 1px solid var(--line);
    vertical-align: top;
  }}
  pre {{
    margin: 2mm 0 5mm;
    padding: 5mm 6mm;
    background: var(--sand);
    color: var(--espresso);
    font-family: Futura, "Futura Medium", sans-serif;
    font-size: 9pt;
    line-height: 1.45;
    white-space: pre-wrap;
    max-width: 100%;
  }}
  .note {{
    margin-top: 10mm;
    max-width: 150mm;
    color: var(--walnut);
    font-size: 9.5pt;
  }}
</style>
</head>
<body>
  <div class="cover">
    <span class="mark-lg">{MONOGRAM}</span>
    <p class="word">Darley Leal</p>
    <hr class="filete">
    <h1>{html.escape(doc_title)}</h1>
    <p class="lede">{inline_html(lede)}</p>
    <p class="status">{html.escape(status)} · Versão 1.0 · Dezembro 2026</p>
  </div>

  <section class="sumario">
    <p class="sec-num">00</p>
    <h2>Sumário</h2>
    <ol>
      {''.join(toc)}
    </ol>
  </section>
  {''.join(sections)}
</body>
</html>
"""


def rgb(value):
    return RGBColor.from_string(value)


def set_run_font(run, name="Futura", size=11, color=ESPRESSO, spacing=0, bold=False):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:ascii"), name)
    run._element.rPr.rFonts.set(qn("w:hAnsi"), name)
    run._element.rPr.rFonts.set(qn("w:cs"), name)
    run.font.size = Pt(size)
    run.font.color.rgb = rgb(color)
    run.bold = bold
    run.italic = False
    if spacing:
        spacing_el = run._element.rPr.find(qn("w:spacing"))
        if spacing_el is None:
            spacing_el = OxmlElement("w:spacing")
            run._element.rPr.append(spacing_el)
        spacing_el.set(qn("w:val"), str(spacing))


def add_text(paragraph, text, size=11, color=ESPRESSO, spacing=0):
    parts = re.split(r"(`[^`]+`)", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size=size, color=color, spacing=12)
        else:
            run = paragraph.add_run(part)
            set_run_font(run, size=size, color=color, spacing=spacing)
    return paragraph


def shade_cell(cell, color):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), color)
    shd.set(qn("w:val"), "clear")
    tcPr.append(shd)


def set_cell_borders(cell, color=LINE, bottom=True):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    borders = OxmlElement("w:tcBorders")
    for edge in ("top", "left", "bottom", "right"):
        element = OxmlElement(f"w:{edge}")
        if edge == "bottom" and bottom:
            element.set(qn("w:val"), "single")
            element.set(qn("w:sz"), "4")
            element.set(qn("w:color"), color)
        else:
            element.set(qn("w:val"), "nil")
        borders.append(element)
    tcPr.append(borders)


def set_paragraph_spacing(paragraph, before=0, after=8, line=240, after_exact=None):
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line / 240
    paragraph.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE


def prevent_break(paragraph):
    pPr = paragraph._p.get_or_add_pPr()
    keep = OxmlElement("w:keepNext")
    pPr.append(keep)


def page_background(document):
    background = OxmlElement("w:background")
    background.set(qn("w:color"), IVORY)
    document.element.insert(0, background)
    settings = document.settings.element
    display = OxmlElement("w:displayBackgroundShape")
    settings.append(display)


def configure_section(section, header_text, footer_text="DARLEY LEAL"):
    section.orientation = WD_ORIENT.LANDSCAPE
    section.page_width = Mm(297)
    section.page_height = Mm(210)
    section.left_margin = Mm(16)
    section.right_margin = Mm(16)
    section.top_margin = Mm(18)
    section.bottom_margin = Mm(16)
    section.header_distance = Mm(8)
    section.footer_distance = Mm(8)
    section.header.is_linked_to_previous = False
    section.footer.is_linked_to_previous = False

    header = section.header.paragraphs[0]
    header.clear()
    header.alignment = WD_ALIGN_PARAGRAPH.LEFT
    tab = header.paragraph_format.tab_stops
    tab.add_tab_stop(Mm(265), WD_TAB_ALIGNMENT.RIGHT)
    left = header.add_run("DL.")
    set_run_font(left, size=11, color=ESPRESSO, spacing=40)
    header.add_run("\t")
    right = header.add_run(header_text.upper())
    set_run_font(right, size=8, color=WALNUT, spacing=56)

    footer = section.footer.paragraphs[0]
    footer.clear()
    footer.paragraph_format.tab_stops.add_tab_stop(Mm(265), WD_TAB_ALIGNMENT.RIGHT)
    brand = footer.add_run(footer_text)
    set_run_font(brand, size=8, color=WALNUT, spacing=48)
    footer.add_run("\t")
    page_run = footer.add_run()
    set_run_font(page_run, size=8, color=WALNUT, spacing=40)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    page_run._r.append(begin)
    page_run._r.append(instr)
    page_run._r.append(end)


def add_label(document, text):
    paragraph = document.add_paragraph()
    set_paragraph_spacing(paragraph, before=10, after=2)
    prevent_break(paragraph)
    run = paragraph.add_run(text.upper())
    set_run_font(run, size=8, color=WALNUT, spacing=56)
    return paragraph


def add_body(document, text, size=11, after=8):
    paragraph = document.add_paragraph()
    set_paragraph_spacing(paragraph, before=0, after=after, line=276)
    add_text(paragraph, text, size=size)
    return paragraph


def add_list(document, items, ordered=True, level=0):
    for index, item in enumerate(items, start=1):
        if isinstance(item, dict):
            text = item["text"]
            children = item["children"]
        else:
            text = item
            children = []
        paragraph = document.add_paragraph()
        set_paragraph_spacing(paragraph, before=1, after=3, line=260)
        paragraph.paragraph_format.left_indent = Cm(1.1 + level)
        paragraph.paragraph_format.first_line_indent = Cm(-1.1)
        if ordered and level == 0:
            number = paragraph.add_run(f"{index:02d}   ")
            set_run_font(number, size=9, color=CAMEL, spacing=16)
        else:
            dash = paragraph.add_run("—   ")
            set_run_font(dash, size=11, color=CAMEL)
        add_text(paragraph, text, size=11)
        if children:
            add_list(document, children, ordered=False, level=1)


def add_table(document, rows):
    table = document.add_table(rows=len(rows), cols=len(rows[0]))
    table.autofit = True
    tbl = table._tbl
    tblPr = tbl.tblPr if tbl.tblPr is not None else OxmlElement("w:tblPr")
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = OxmlElement(f"w:{edge}")
        element.set(qn("w:val"), "nil")
        borders.append(element)
    tblPr.append(borders)
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            cell = table.cell(r, c)
            cell.text = ""
            paragraph = cell.paragraphs[0]
            set_paragraph_spacing(paragraph, before=2, after=2, line=240)
            if r == 0:
                run = paragraph.add_run(value.upper())
                set_run_font(run, size=8, color=WALNUT, spacing=28)
                set_cell_borders(cell, CAMEL, bottom=True)
            else:
                add_text(paragraph, value, size=10)
                set_cell_borders(cell, LINE, bottom=True)
            shade_cell(cell, IVORY)
    document.add_paragraph().paragraph_format.space_after = Pt(6)


def add_code(document, text):
    for line in text.splitlines() or [""]:
        paragraph = document.add_paragraph()
        set_paragraph_spacing(paragraph, before=0, after=0, line=230)
        paragraph.paragraph_format.left_indent = Cm(0.4)
        run = paragraph.add_run(line if line else " ")
        set_run_font(run, size=9, color=ESPRESSO)
        pPr = paragraph._p.get_or_add_pPr()
        shd = OxmlElement("w:shd")
        shd.set(qn("w:val"), "clear")
        shd.set(qn("w:fill"), SAND)
        pPr.append(shd)
    document.add_paragraph().paragraph_format.space_after = Pt(8)


def fill_docx(document, blocks):
    kicked = kicker_paragraph(blocks[1]) if False else None
    for kind, data in blocks:
        if kind == "h3":
            paragraph = document.add_paragraph()
            set_paragraph_spacing(paragraph, before=14, after=4)
            prevent_break(paragraph)
            run = paragraph.add_run(data)
            set_run_font(run, size=16 if data.lower().startswith("etapa") else 14)
        elif kind == "p":
            label = kicker_paragraph(data)
            if label:
                add_label(document, label[0])
                if label[1]:
                    add_body(document, label[1])
            elif re.fullmatch(r"`[^`]+`", data):
                paragraph = document.add_paragraph()
                set_paragraph_spacing(paragraph, before=10, after=2)
                prevent_break(paragraph)
                run = paragraph.add_run(data.strip("`"))
                set_run_font(run, size=11, spacing=24)
            else:
                add_body(document, data)
        elif kind == "ol":
            add_list(document, data, ordered=True)
        elif kind == "ul":
            add_list(document, data, ordered=False)
        elif kind == "table":
            add_table(document, data)
        elif kind == "code":
            add_code(document, data)


def build_docx(cover, grouped, doc_title, out_docx):
    footer_text = f"DARLEY LEAL  ·  {doc_title.upper()}"
    document = Document()
    normal = document.styles["Normal"]
    normal.font.name = "Futura"
    normal.font.size = Pt(11)
    normal.font.color.rgb = rgb(ESPRESSO)
    page_background(document)

    section = document.sections[0]
    configure_section(section, doc_title, footer_text)

    lede = ""
    status = "Documento de engenharia"
    notes = []
    for kind, data in cover:
        if kind != "p":
            continue
        if data.lower().startswith("status:"):
            status = data.split(":", 1)[1].strip()
        elif "atualize o status" in data.lower():
            notes.append(data)
        elif not lede:
            lede = data
        else:
            notes.append(data)

    spacer = document.add_paragraph()
    set_paragraph_spacing(spacer, before=36, after=0)
    mark = document.add_paragraph()
    set_paragraph_spacing(mark, before=12, after=2)
    run = mark.add_run("DL.")
    set_run_font(run, size=28, spacing=80)
    word = document.add_paragraph()
    set_paragraph_spacing(word, before=2, after=2)
    run = word.add_run("DARLEY LEAL")
    set_run_font(run, size=11, color=WALNUT, spacing=84)
    filete = document.add_paragraph()
    set_paragraph_spacing(filete, before=8, after=8)
    run = filete.add_run("—")
    set_run_font(run, size=14, color=CAMEL)
    title = document.add_paragraph()
    set_paragraph_spacing(title, before=2, after=8)
    run = title.add_run(doc_title)
    set_run_font(run, size=32)
    add_body(document, lede, size=13, after=10)
    status_p = document.add_paragraph()
    set_paragraph_spacing(status_p, before=8, after=0)
    run = status_p.add_run(f"{status.upper()}   ·   VERSÃO 1.0   ·   DEZEMBRO 2026")
    set_run_font(run, size=8, color=WALNUT, spacing=28)

    toc_section = document.add_section(WD_SECTION.NEW_PAGE)
    configure_section(toc_section, "Sumário", footer_text)
    num = document.add_paragraph()
    set_paragraph_spacing(num, before=0, after=0)
    run = num.add_run("00")
    set_run_font(run, size=12, color=CAMEL, spacing=40)
    heading = document.add_paragraph()
    set_paragraph_spacing(heading, before=0, after=12)
    run = heading.add_run("Sumário")
    set_run_font(run, size=28)
    for index, chapter in enumerate(grouped, start=1):
        paragraph = document.add_paragraph()
        set_paragraph_spacing(paragraph, before=2, after=2, line=276)
        run = paragraph.add_run(f"{index:02d}     ")
        set_run_font(run, size=12, color=CAMEL, spacing=28)
        run = paragraph.add_run(chapter["title"])
        set_run_font(run, size=14)
        pPr = paragraph._p.get_or_add_pPr()
        pBdr = OxmlElement("w:pBdr")
        bottom = OxmlElement("w:bottom")
        bottom.set(qn("w:val"), "single")
        bottom.set(qn("w:sz"), "4")
        bottom.set(qn("w:space"), "6")
        bottom.set(qn("w:color"), LINE)
        pBdr.append(bottom)
        pPr.append(pBdr)
    for index, chapter in enumerate(grouped, start=1):
        sec = document.add_section(WD_SECTION.NEW_PAGE)
        configure_section(sec, chapter["title"], footer_text)
        num = document.add_paragraph()
        set_paragraph_spacing(num, before=0, after=0)
        prevent_break(num)
        run = num.add_run(f"{index:02d}")
        set_run_font(run, size=12, color=CAMEL, spacing=40)
        heading = document.add_paragraph()
        set_paragraph_spacing(heading, before=0, after=10)
        prevent_break(heading)
        run = heading.add_run(chapter["title"])
        set_run_font(run, size=28)
        fill_docx(document, chapter["blocks"])

    document.save(out_docx)


def doc_title_of(blocks, fallback):
    for kind, data in blocks:
        if kind == "h1":
            return data
    return fallback


def build_document(name):
    src = ROOT / f"{name}.md"
    blocks = parse(src.read_text(encoding="utf-8"))
    cover, grouped = chapters(blocks)
    title = doc_title_of(blocks, name)
    out_html = Path(f"/tmp/dl-{name}.html")
    DEST.mkdir(parents=True, exist_ok=True)
    out_pdf = DEST / f"{name}.pdf"
    out_docx = DEST / f"{name}.docx"
    out_html.write_text(build_html(cover, grouped, title), encoding="utf-8")
    build_docx(cover, grouped, title, out_docx)
    subprocess.run(
        [
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={out_pdf}",
            out_html.as_uri(),
        ],
        check=True,
    )
    out_html.unlink(missing_ok=True)
    print(out_pdf)
    print(out_docx)


def main():
    if not Path(CHROME).exists():
        sys.exit("Google Chrome não encontrado para gerar o PDF.")
    names = sys.argv[1:] or DOCUMENTS
    for name in names:
        build_document(name)


if __name__ == "__main__":
    main()
