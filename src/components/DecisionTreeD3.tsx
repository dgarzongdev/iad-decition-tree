import * as d3 from 'd3';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SplitCriterion, TreeNode } from '../ml/types';

interface DecisionTreeD3Props {
  tree: TreeNode;
  criterion: SplitCriterion;
  classLabels: string[];
  svgRefExternal?: React.RefObject<SVGSVGElement | null>;
}

const CLASS_COLORS = ['#0b1f3a', '#0284c7', '#059669', '#d97706', '#6366f1', '#dc2626'];

export function DecisionTreeD3({
  tree,
  criterion,
  classLabels,
  svgRefExternal,
}: DecisionTreeD3Props) {
  const internalRef = useRef<SVGSVGElement | null>(null);
  const svgRef = svgRefExternal ?? internalRef;
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [selectedNode, setSelectedNode] = useState<TreeNode>(tree);

  useEffect(() => {
    setSelectedNode(tree);
  }, [tree]);

  const classColorMap = useMemo(() => {
    const map = new Map<string, string>();
    classLabels.forEach((lbl, idx) => {
      map.set(lbl, CLASS_COLORS[idx % CLASS_COLORS.length]);
    });
    return map;
  }, [classLabels]);

  const initialTransformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = 1080;
    const height = 560;

    const root = d3.hierarchy<TreeNode>(tree, (d) => {
      const children: TreeNode[] = [];
      if (d.left) children.push(d.left);
      if (d.right) children.push(d.right);
      return children.length > 0 ? children : null;
    });

    const nodeW = 196;
    const nodeH = 96;
    const treeLayout = d3
      .tree<TreeNode>()
      .nodeSize([nodeW + 28, nodeH + 64]);

    const laidOut = treeLayout(root);

    // Compute bounds to center initial view
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    laidOut.each((d) => {
      if (d.x < minX) minX = d.x;
      if (d.x > maxX) maxX = d.x;
      if (d.y < minY) minY = d.y;
      if (d.y > maxY) maxY = d.y;
    });

    const g = svg.append('g').attr('class', 'tree-canvas');

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 2.2])
      .on('zoom', (event) => {
        g.attr('transform', event.transform.toString());
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom);

    const treeSpanX = maxX - minX + nodeW + 80;
    const treeSpanY = maxY - minY + nodeH + 80;
    const initialScale = Math.min(1, Math.min((width - 40) / treeSpanX, (height - 40) / treeSpanY));
    const centerX = width / 2 - ((minX + maxX) / 2) * initialScale;
    const centerY = 48 - minY * initialScale;
    const initTransform = d3.zoomIdentity.translate(centerX, centerY).scale(initialScale);
    initialTransformRef.current = initTransform;

    svg.call(zoom.transform, initTransform);

    // Links
    const links = laidOut.links();
    const linkGen = d3
      .linkVertical<d3.HierarchyPointLink<TreeNode>, d3.HierarchyPointNode<TreeNode>>()
      .x((d) => d.x)
      .y((d) => d.y);

    g.selectAll('path.tree-link')
      .data(links)
      .enter()
      .append('path')
      .attr('class', 'tree-link')
      .attr('fill', 'none')
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1.75)
      .attr('d', (d) => {
        const modified = {
          source: { ...d.source, y: d.source.y + nodeH / 2 },
          target: { ...d.target, y: d.target.y - nodeH / 2 },
        } as d3.HierarchyPointLink<TreeNode>;
        return linkGen(modified);
      });

    // Edge labels
    g.selectAll('g.edge-label')
      .data(links)
      .enter()
      .append('g')
      .attr('class', 'edge-label')
      .attr('transform', (d) => {
        const mx = (d.source.x + d.target.x) / 2;
        const my = (d.source.y + nodeH / 2 + (d.target.y - nodeH / 2)) / 2;
        return `translate(${mx}, ${my})`;
      })
      .each(function (d) {
        const isLeft = d.source.data.left?.id === d.target.data.id;
        const labelText = isLeft
          ? d.source.data.trueBranchLabel ?? 'Sí'
          : d.source.data.falseBranchLabel ?? 'No';
        const truncated = labelText.length > 18 ? `${labelText.slice(0, 16)}…` : labelText;
        const el = d3.select(this);
        const boxW = Math.max(46, truncated.length * 6.2 + 12);

        el.append('rect')
          .attr('x', -boxW / 2)
          .attr('y', -10)
          .attr('width', boxW)
          .attr('height', 19)
          .attr('rx', 4)
          .attr('fill', isLeft ? '#e0f2fe' : '#f1f5f9')
          .attr('stroke', isLeft ? '#7dd3fc' : '#cbd5e1')
          .attr('stroke-width', 1);

        el.append('text')
          .attr('text-anchor', 'middle')
          .attr('dy', '0.28em')
          .attr('font-size', '10px')
          .attr('font-family', 'JetBrains Mono, monospace')
          .attr('font-weight', '600')
          .attr('fill', isLeft ? '#075985' : '#334155')
          .text(truncated);
      });

    // Nodes
    const nodes = g
      .selectAll('g.tree-node')
      .data(laidOut.descendants())
      .enter()
      .append('g')
      .attr('class', 'tree-node')
      .attr('transform', (d) => `translate(${d.x - nodeW / 2}, ${d.y - nodeH / 2})`)
      .style('cursor', 'pointer')
      .on('click', (_event, d) => {
        setSelectedNode(d.data);
      });

    nodes.each(function (d) {
      const node = d.data;
      const el = d3.select(this);
      const accentColor = classColorMap.get(node.predictedClass) ?? '#0b1f3a';
      const isLeaf = node.isLeaf;

      // Outer container
      el.append('rect')
        .attr('width', nodeW)
        .attr('height', nodeH)
        .attr('rx', 8)
        .attr('fill', isLeaf ? '#f8fafc' : '#ffffff')
        .attr('stroke', isLeaf ? '#059669' : '#cbd5e1')
        .attr('stroke-width', isLeaf ? 2 : 1.25);

      // Top colored header strip
      el.append('path')
        .attr(
          'd',
          `M 8 0 H ${nodeW - 8} Q ${nodeW} 0 ${nodeW} 8 V 24 H 0 V 8 Q 0 0 8 0 Z`
        )
        .attr('fill', accentColor);

      // Header text
      el.append('text')
        .attr('x', 10)
        .attr('y', 16)
        .attr('font-size', '10.5px')
        .attr('font-family', 'Plus Jakarta Sans, sans-serif')
        .attr('font-weight', '700')
        .attr('fill', '#ffffff')
        .text(() => {
          const title = isLeaf ? `Hoja · ${node.predictedClass}` : `División · n=${node.samples}`;
          return title.length > 26 ? `${title.slice(0, 24)}…` : title;
        });

      // Split condition or Leaf prediction line
      el.append('text')
        .attr('x', 10)
        .attr('y', 42)
        .attr('font-size', '11px')
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('font-weight', '600')
        .attr('fill', '#0f172a')
        .text(() => {
          const txt = isLeaf
            ? `Clase: ${node.predictedClass}`
            : node.splitLabel ?? '';
          return txt.length > 26 ? `${txt.slice(0, 24)}…` : txt;
        });

      // Impurity & Confidence line
      el.append('text')
        .attr('x', 10)
        .attr('y', 58)
        .attr('font-size', '10px')
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('fill', '#475569')
        .text(
          `${criterion === 'gini' ? 'Gini' : 'Ent'}: ${node.impurity.toFixed(2)} · Conf: ${(node.confidence * 100).toFixed(0)}%`
        );

      // Stacked distribution bar
      const barX = 10;
      const barY = 70;
      const barW = nodeW - 20;
      const barH = 10;

      el.append('rect')
        .attr('x', barX)
        .attr('y', barY)
        .attr('width', barW)
        .attr('height', barH)
        .attr('rx', 3)
        .attr('fill', '#e2e8f0');

      let offset = 0;
      for (const dist of node.classDistribution) {
        const segW = node.samples > 0 ? (dist.count / node.samples) * barW : 0;
        if (segW > 0.5) {
          el.append('rect')
            .attr('x', barX + offset)
            .attr('y', barY)
            .attr('width', segW)
            .attr('height', barH)
            .attr('fill', classColorMap.get(dist.label) ?? '#0284c7');
          offset += segW;
        }
      }

      // Samples count footer
      el.append('text')
        .attr('x', 10)
        .attr('y', 90)
        .attr('font-size', '9.5px')
        .attr('font-family', 'DM Sans, sans-serif')
        .attr('fill', '#64748b')
        .text(`Registros: ${node.samples} · Profundidad ${node.depth}`);
    });
  }, [tree, criterion, classColorMap, svgRef]);

  const handleZoom = (factor: number) => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current).transition().duration(200).call(zoomBehaviorRef.current.scaleBy, factor);
  };

  const handleReset = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(250)
      .call(zoomBehaviorRef.current.transform, initialTransformRef.current);
  };

  return (
    <div className="space-y-4">
      {/* Legend + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">Clases:</span>
          {classLabels.map((lbl) => (
            <span key={lbl} className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-sm inline-block"
                style={{ backgroundColor: classColorMap.get(lbl) ?? '#0b1f3a' }}
              />
              <span>{lbl}</span>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleZoom(1.25)}
            title="Acercar"
            className="p-2 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(0.8)}
            title="Alejar"
            className="p-2 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Centrar árbol"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Centrar
          </button>
        </div>
      </div>

      {/* Interactive D3 Canvas */}
      <div className="border border-slate-200 rounded-xl bg-slate-50/70 overflow-hidden relative">
        <svg
          ref={svgRef}
          viewBox="0 0 1080 560"
          className="w-full h-[520px] select-none touch-none"
        />
        <div className="px-4 py-2 border-t border-slate-200 bg-white text-xs text-slate-500 flex items-center justify-between">
          <span>Arrastra para mover · Rueda del mouse para zoom · Haz clic en cualquier nodo para inspeccionar</span>
          <span className="font-mono">D3.js Hierarchical Tree</span>
        </div>
      </div>

      {/* Selected Node Inspector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Nodo seleccionado ({selectedNode.isLeaf ? 'Hoja terminal' : 'Nodo de decisión'}) · Profundidad {selectedNode.depth}
          </div>
          <div className="text-sm font-bold text-slate-900 mt-0.5 font-mono">
            {selectedNode.isLeaf
              ? `Predicción: ${selectedNode.predictedClass}`
              : `Condición: ${selectedNode.splitLabel}`}
          </div>
          <div className="text-xs text-slate-600 mt-1">
            Registros: <span className="font-mono tabular-nums font-semibold">{selectedNode.samples}</span>
            {' · '}
            Impureza ({criterion}): <span className="font-mono tabular-nums font-semibold">{selectedNode.impurity.toFixed(4)}</span>
            {' · '}
            Confianza: <span className="font-mono tabular-nums font-semibold">{(selectedNode.confidence * 100).toFixed(1)}%</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {selectedNode.classDistribution.map((d) => (
            <div key={d.label} className="text-xs">
              <div className="text-slate-500">{d.label}</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900">
                {d.count} ({d.pct}%)
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
