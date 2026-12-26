'use client';

import { useEffect } from 'react';

/* Development-only check for the SVG diagrams (StateDiagram, CycleDiagram, …).
   The diagrams are sized from an ESTIMATE of text width, because server components
   cannot measure text. This measures the real thing in the browser and shouts when
   the estimate was wrong: any offending element gets a red outline, the problems are
   logged to the console, and the list is left on <html data-diagram-issues> so a
   sweep script can read it.
   why not a build-time test: only a browser knows the real glyph widths, and the repo
   has no browser test runner. Add one (Playwright) if diagrams ever break in production. */

type Box = { el: Element; r: DOMRect; label: string };

const TOL = 1.5; // px of slack: anti-aliasing and rounding are not bugs

function overlap(a: DOMRect, b: DOMRect) {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > TOL && h > TOL;
}

export function findDiagramIssues(root: ParentNode): { message: string; els: Element[] }[] {
  const issues: { message: string; els: Element[] }[] = [];
  root.querySelectorAll('.learn-diagram svg').forEach((svg, n) => {
    const frame = svg.getBoundingClientRect();
    if (frame.width === 0) return; // hidden (e.g. collapsed teacher note): nothing to measure
    const name = `diagram ${n + 1}`;
    const texts: Box[] = [...svg.querySelectorAll('text')].map((el) => ({
      el, r: el.getBoundingClientRect(), label: el.textContent ?? '',
    }));
    const rects: Box[] = [...svg.querySelectorAll('rect')].map((el) => ({
      el, r: el.getBoundingClientRect(), label: 'box',
    }));

    // 1. Two pieces of text drawn on top of each other.
    texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => {
      if (overlap(a.r, b.r)) issues.push({ message: `${name}: "${a.label}" overlaps "${b.label}"`, els: [a.el, b.el] });
    }));

    // 2. Text cut off by the edge of the drawing.
    texts.forEach((t) => {
      if (t.r.left < frame.left - TOL || t.r.right > frame.right + TOL || t.r.top < frame.top - TOL || t.r.bottom > frame.bottom + TOL) {
        issues.push({ message: `${name}: "${t.label}" runs outside the diagram`, els: [t.el] });
      }
    });

    // 3. Text wider than the box it sits in, and text crossing a box it does not belong to.
    texts.forEach((t) => {
      const cx = (t.r.left + t.r.right) / 2;
      const cy = (t.r.top + t.r.bottom) / 2;
      rects.forEach((b) => {
        const inside = cx > b.r.left && cx < b.r.right && cy > b.r.top && cy < b.r.bottom;
        if (inside && (t.r.left < b.r.left - TOL || t.r.right > b.r.right + TOL)) {
          issues.push({ message: `${name}: "${t.label}" is wider than its box`, els: [t.el, b.el] });
        } else if (!inside && overlap(t.r, b.r)) {
          issues.push({ message: `${name}: "${t.label}" is drawn over a box`, els: [t.el, b.el] });
        }
      });
    });

    // 5. An arrow or connector drawn through text. Walk each line and test real points
    //    on it against each text's box, shrunk a little so "close" is not "through".
    const ctm = (svg as SVGSVGElement).getScreenCTM();
    if (ctm) {
      svg.querySelectorAll<SVGGeometryElement>('path, line').forEach((line) => {
        const len = line.getTotalLength();
        const hit = new Set<Box>();
        for (let d = 0; d <= len; d += 3) {
          const p = line.getPointAtLength(d).matrixTransform(ctm);
          texts.forEach((t) => {
            if (p.x > t.r.left + 2 && p.x < t.r.right - 2 && p.y > t.r.top + 4 && p.y < t.r.bottom - 4) hit.add(t);
          });
        }
        hit.forEach((t) => issues.push({ message: `${name}: a line is drawn through "${t.label}"`, els: [t.el, line] }));
      });
    }

    // 4. Two boxes drawn on top of each other.
    rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => {
      if (overlap(a.r, b.r)) issues.push({ message: `${name}: two boxes overlap`, els: [a.el, b.el] });
    }));
  });
  return issues;
}

export function DiagramLint() {
  useEffect(() => {
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      const issues = findDiagramIssues(document);
      document.documentElement.dataset.diagramIssues = JSON.stringify(issues.map((i) => i.message));
      if (issues.length === 0) return;
      issues.forEach((i) => i.els.forEach((el) => {
        (el as SVGElement).style.outline = '2px solid red';
      }));
      console.error(`[DiagramLint] ${issues.length} diagram layout problem(s) on this page:\n` + issues.map((i) => `  • ${i.message}`).join('\n'));
    });
    return () => { cancelled = true; };
  }, []);
  return null;
}
