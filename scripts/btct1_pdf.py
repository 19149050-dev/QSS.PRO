"""Render self-generated BTCT1 documents to PDF with Windows-local applications."""
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'public' / 'btct1'))
import main

def progress(percent, stage):
    print(f'QSS_PROGRESS {percent} {stage}', flush=True)

def plot_cad(folder, data):
    exe = Path(os.environ.get('QSS_BTCT1_ACCORE', r'E:\Cad 21\DAta\AutoCAD 2021\accoreconsole.exe'))
    if not exe.is_file():
        raise RuntimeError('Set QSS_BTCT1_ACCORE to the AutoCAD Core Console executable.')
    source = folder / 'drawing.dxf'
    source.write_bytes(main.dxf(data).encode('utf-8'))
    progress(60, 'layout')
    script = folder / 'plot.scr'
    output = (folder / 'result.pdf').as_posix()
    script.write_text('\n'.join([
        '(setvar "FILEDIA" 0)', '(setvar "BACKGROUNDPLOT" 0)', '(setvar "CTAB" "BTCT1-A1")',
        '_.REGENALL', f'(command "_.-PLOT" "_N" "BTCT1-A1" "" "DWG To PDF.pc3" "{output}" "_N" "_Y")',
        '_.QUIT', '_Y', '', '',
    ]), encoding='ascii')
    progress(76, 'plot')
    with (folder / 'plot.log').open('wb') as log:
        subprocess.run([str(exe), '/i', str(source), '/s', str(script), '/l', 'en-US'],
                       cwd=folder, stdout=log, stderr=subprocess.STDOUT, timeout=70, check=True)

def print_word(folder, figures):
    import pymupdf
    png = {}
    for i, (k, figure) in enumerate(figures.items(), 1):
        with pymupdf.open(stream=figure['svg'].encode('utf-8'), filetype='svg') as image:
            png[k] = image[0].get_pixmap(matrix=pymupdf.Matrix(3,3), alpha=False).tobytes('png')
        if i % 6 == 0 or i == len(figures):
            progress(36 + 24 * i // len(figures), 'illustrations')
    # Do not make Word repeat its field refresh on document open and on PDF export.
    from docx.oxml.ns import qn
    import importlib
    writer = importlib.import_module('docw')
    settings = writer.doc.settings.element
    field_refresh = settings.find(qn('w:updateFields'))
    if field_refresh is not None:
        settings.remove(field_refresh)
    (folder / 'report.docx').write_bytes(main.word(png))
    progress(70, 'word')
    subprocess.run([sys.executable, str(Path(__file__).resolve()), 'convert', str(folder)],
                   cwd=folder, timeout=245, check=True)
    pages = int((folder / 'pages.txt').read_text())
    with pymupdf.open() as report:
        for first in range(1, pages+1, 5):
            with pymupdf.open(folder / f'part-{first}.pdf') as part:
                if len(part) != min(5, pages-first+1):
                    raise ValueError('Incomplete Word export')
                report.insert_pdf(part)
        report.save(folder / 'result.pdf', garbage=4, deflate=True)

def convert(folder):
    try:
        from win32com.client import DispatchEx
    except ImportError:
        import shutil
        script = Path(__file__).with_name('btct1_word_pdf.ps1')
        subprocess.run([shutil.which('pwsh.exe') or 'powershell.exe', '-NoProfile', '-NonInteractive',
                        '-File', str(script), str(folder)], check=True)
        return
    word = DispatchEx('Word.Application')
    try:
        word.DisplayAlerts = 0
        word.AutomationSecurity = 3
        progress(74, 'opening')
        doc = word.Documents.Open(str(folder / 'report.docx'), False, True, False)
        doc.ShowSpellingErrors = False
        doc.ShowGrammaticalErrors = False
        progress(80, 'contents')
        for collection in (doc.TablesOfContents, doc.TablesOfFigures):
            for toc in collection:
                toc.Update()
        doc.Repaginate()
        ready = str(folder / 'paginated.docx')
        doc.SaveAs2(ready, 16, False, '', False)
        doc.Close(0)
        doc = word.Documents.Open(ready, False, True, False)
        doc.Repaginate()
        pages = doc.ComputeStatistics(2)
        (folder / 'pages.txt').write_text(str(pages))
        for first in range(1, pages+1, 5):
            progress(82 + 12*(first-1)//pages, 'save')
            doc.ExportAsFixedFormat(str(folder / f'part-{first}.pdf'), 17, False, 0, 3,
                                    first, min(first+4,pages), 0, False, False, 0, False, True, False)
        progress(94, 'merge')
    finally:
        word.Quit(0)


if __name__ == '__main__':
    kind, folder = sys.argv[1], Path(sys.argv[2]).resolve()
    if kind == 'convert':
        convert(folder)
        sys.exit(0)
    data = (folder / 'input.json').read_text(encoding='utf-8')
    progress(15, 'compute')
    if kind == 'guide':
        from btct1_guide import render
        render(folder, json.loads(data), progress)
        progress(95, 'verify')
        with (folder / 'result.pdf').open('rb') as result:
            if result.read(5) != b'%PDF-':
                raise ValueError('No PDF was produced')
        sys.exit(0)
    figures = json.loads(main.hinh(data))
    progress(35, 'figures')
    if kind == 'cad':
        plot_cad(folder, data)
    elif kind == 'word':
        print_word(folder, figures)
    else:
        raise ValueError('Unrecognized renderer')
    progress(95, 'verify')
    with (folder / 'result.pdf').open('rb') as result:
        if result.read(5) != b'%PDF-':
            raise ValueError('No PDF was produced')
