import { useState } from 'react';
import type { DiagramType } from '../types';

interface DiagramNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tone: 'neutral' | 'accent' | 'warn';
  detail: string;
}

interface DiagramSpec {
  title: string;
  caption: string;
  nodes: DiagramNode[];
  edges: { from: string; to: string; label?: string }[];
}

const DIAGRAM_SPECS: Record<DiagramType, DiagramSpec> = {
  'rbac-hierarchy': {
    title: 'Azure Scope Inheritance & Lock Evaluation',
    caption: 'Select any scope node to inspect how RBAC, Azure Policy, and Locks interact.',
    nodes: [
      {
        id: 'mg',
        label: 'Management Group',
        sublabel: 'Root / Enterprise OU',
        x: 24,
        y: 36,
        width: 164,
        height: 64,
        tone: 'neutral',
        detail:
          'RBAC roles and Azure Policy initiatives assigned here flow automatically down to every child subscription. Ideal for enforcing allowed regions and mandatory tags.',
      },
      {
        id: 'sub',
        label: 'Subscription',
        sublabel: 'Billing & Quota Boundary',
        x: 220,
        y: 36,
        width: 156,
        height: 64,
        tone: 'neutral',
        detail:
          'Every Azure resource belongs to one subscription inside a single Entra tenant. RBAC is strictly additive—a Contributor granted here cannot be removed at a child Resource Group.',
      },
      {
        id: 'rg',
        label: 'Resource Group',
        sublabel: 'Lifecycle + Resource Lock',
        x: 408,
        y: 36,
        width: 164,
        height: 64,
        tone: 'warn',
        detail:
          'Applying a ReadOnly lock at this level blocks ALL POST/PUT/DELETE control-plane actions—including storage account listKeys—even for subscription Owners.',
      },
      {
        id: 'res',
        label: 'Azure Resource',
        sublabel: 'VM / Storage / VNet',
        x: 604,
        y: 36,
        width: 152,
        height: 64,
        tone: 'accent',
        detail:
          'Effective access is the union of all RBAC assignments inherited from above, constrained by Azure Policy Deny rules and active Resource Locks.',
      },
    ],
    edges: [
      { from: 'mg', to: 'sub' },
      { from: 'sub', to: 'rg' },
      { from: 'rg', to: 'res' },
    ],
  },
  'vpc-routing': {
    title: 'Non-Transitive Hub-and-Spoke / Private Endpoint Path',
    caption: 'Select each hop to trace how UDRs and IP Forwarding route cross-spoke packets.',
    nodes: [
      {
        id: 'spokeA',
        label: 'Spoke A Subnet',
        sublabel: '10.1.0.0/16 · UDR Attached',
        x: 24,
        y: 36,
        width: 170,
        height: 64,
        tone: 'neutral',
        detail:
          'VNet peering is non-transitive by default. A User-Defined Route (UDR) on Spoke A overrides the system table and forwards 10.2.0.0/16 to Next Hop Virtual Appliance 10.0.1.4.',
      },
      {
        id: 'hubNva',
        label: 'Hub Firewall / NVA',
        sublabel: '10.0.1.4 · IP Forwarding ON',
        x: 294,
        y: 36,
        width: 188,
        height: 64,
        tone: 'warn',
        detail:
          'Critical exam requirement: IP Forwarding MUST be enabled on the Azure NIC (and inside the guest OS) or Azure SDN silently drops every transit packet whose destination IP is not 10.0.1.4.',
      },
      {
        id: 'spokeB',
        label: 'Spoke B Subnet',
        sublabel: '10.2.0.0/16 · Return UDR',
        x: 582,
        y: 36,
        width: 174,
        height: 64,
        tone: 'accent',
        detail:
          'Spoke B also needs a symmetric return UDR sending 10.1.0.0/16 back through 10.0.1.4 to avoid asymmetric routing drops on stateful firewalls.',
      },
    ],
    edges: [
      { from: 'spokeA', to: 'hubNva', label: 'UDR 10.2.0.0/16' },
      { from: 'hubNva', to: 'spokeB', label: 'Inspected Transit' },
    ],
  },
  'zero-trust': {
    title: 'Zero Trust Control Plane vs Data Plane',
    caption: 'Select a component to inspect how trust decisions are computed and enforced.',
    nodes: [
      {
        id: 'subject',
        label: 'Subject & Device',
        sublabel: 'Identity + Posture Signal',
        x: 24,
        y: 36,
        width: 162,
        height: 64,
        tone: 'neutral',
        detail:
          'Zero Trust removes implicit network trust. Every request carries authenticated user identity, MFA state, and device compliance telemetry.',
      },
      {
        id: 'pep',
        label: 'Policy Enforcement Point',
        sublabel: 'Data Plane Inline Gate',
        x: 230,
        y: 36,
        width: 188,
        height: 64,
        tone: 'accent',
        detail:
          'Lives on the Data Plane. Terminates, inspects, and forwards every per-session connection only when instructed by the Policy Administrator.',
      },
      {
        id: 'pe',
        label: 'Policy Engine & Admin',
        sublabel: 'Control Plane Decision',
        x: 462,
        y: 36,
        width: 182,
        height: 64,
        tone: 'warn',
        detail:
          'Lives on the Control Plane. Evaluates identity, threat feeds, and risk policies in real time, issuing ephemeral session tokens to the PEP.',
      },
      {
        id: 'res',
        label: 'Target Resource',
        sublabel: 'Implicit Trust Zone',
        x: 682,
        y: 36,
        width: 84,
        height: 64,
        tone: 'neutral',
        detail:
          'Isolated behind the PEP so no lateral movement reaches the application without continuous re-authorization.',
      },
    ],
    edges: [
      { from: 'subject', to: 'pep' },
      { from: 'pep', to: 'pe', label: 'Verify' },
      { from: 'pe', to: 'res' },
    ],
  },
  'k8s-pod-lifecycle': {
    title: 'Kubernetes Control Plane & Static Pod Recovery',
    caption: 'Select any node to inspect CKA troubleshooting checkpoints.',
    nodes: [
      {
        id: 'manifests',
        label: '/etc/kubernetes/manifests',
        sublabel: 'Static Pod YAML Source',
        x: 24,
        y: 36,
        width: 196,
        height: 64,
        tone: 'warn',
        detail:
          'Kubelet watches this directory directly. After an etcdutl snapshot restore, update hostPath.path in etcd.yaml here so the static etcd pod mounts the restored data-dir.',
      },
      {
        id: 'kubelet',
        label: 'kubelet + containerd',
        sublabel: 'Node Runtime & Heartbeat',
        x: 266,
        y: 36,
        width: 184,
        height: 64,
        tone: 'accent',
        detail:
          'If a worker reports NotReady, SSH in and run `systemctl status kubelet` and `journalctl -u kubelet -xe`. Always enable + start so fixes survive reboot.',
      },
      {
        id: 'api',
        label: 'kube-apiserver & etcd',
        sublabel: 'Cluster State Store',
        x: 496,
        y: 36,
        width: 196,
        height: 64,
        tone: 'neutral',
        detail:
          'All kubectl commands talk exclusively to kube-apiserver, which persists cluster objects into etcd. Use `crictl ps -a` if kube-apiserver itself is down.',
      },
    ],
    edges: [
      { from: 'manifests', to: 'kubelet', label: 'Watch' },
      { from: 'kubelet', to: 'api', label: 'Heartbeat' },
    ],
  },
  'gcp-iam-mesh': {
    title: 'Google Cloud VPC Service Controls Perimeter',
    caption: 'Click any block to see how VPC SC prevents API-level data exfiltration.',
    nodes: [
      {
        id: 'external',
        label: 'Untrusted Project / IP',
        sublabel: 'Stolen IAM Token Attempt',
        x: 24,
        y: 36,
        width: 190,
        height: 64,
        tone: 'warn',
        detail:
          'Even with a valid BigQuery Data Viewer IAM role, a request originating outside an authorized VPC or Access Context Manager level is blocked at the perimeter.',
      },
      {
        id: 'perimeter',
        label: 'VPC SC Perimeter',
        sublabel: 'Context-Aware API Wall',
        x: 268,
        y: 36,
        width: 194,
        height: 64,
        tone: 'accent',
        detail:
          'Enforces ingress/egress boundaries around Google-managed APIs (BigQuery, Cloud Storage, Spanner) independently of VM-level VPC Firewall rules.',
      },
      {
        id: 'data',
        label: 'Protected Prod Project',
        sublabel: 'BigQuery · GCS · Spanner',
        x: 516,
        y: 36,
        width: 210,
        height: 64,
        tone: 'neutral',
        detail:
          'Pair with Workload Identity Federation and org policy `iam.disableServiceAccountKeyCreation` for zero static credentials.',
      },
    ],
    edges: [
      { from: 'external', to: 'perimeter', label: 'Blocked' },
      { from: 'perimeter', to: 'data', label: 'Authorized Only' },
    ],
  },
  'vlan-ospf': {
    title: 'Cisco Forwarding Decision Pipeline',
    caption: 'Select each stage to verify route selection priority on CCNA 200-301.',
    nodes: [
      {
        id: 'lpm',
        label: '1. Longest Prefix Match',
        sublabel: '/26 beats /24 beats /16',
        x: 24,
        y: 36,
        width: 204,
        height: 64,
        tone: 'accent',
        detail:
          'ALWAYS evaluated first during packet forwarding. A /26 route from RIP (AD 120) always beats a /16 Static route (AD 1).',
      },
      {
        id: 'ad',
        label: '2. Administrative Distance',
        sublabel: 'Identical Prefix Tie-Breaker',
        x: 274,
        y: 36,
        width: 212,
        height: 64,
        tone: 'warn',
        detail:
          'Compared ONLY when two routing protocols advertise the exact same network and mask: Connected (0) < Static (1) < eBGP (20) < EIGRP (90) < OSPF (110) < RIP (120).',
      },
      {
        id: 'metric',
        label: '3. Protocol Metric',
        sublabel: 'OSPF Cost / Hop Count',
        x: 532,
        y: 36,
        width: 204,
        height: 64,
        tone: 'neutral',
        detail:
          'Used when the same routing protocol learns multiple paths to the identical prefix. Equal lowest metrics trigger ECMP load balancing.',
      },
    ],
    edges: [
      { from: 'lpm', to: 'ad', label: 'If tied' },
      { from: 'ad', to: 'metric', label: 'If tied' },
    ],
  },
};

export function ConceptDiagram({ type }: { type: DiagramType }) {
  const spec = DIAGRAM_SPECS[type];
  const [selectedId, setSelectedId] = useState<string>(spec.nodes[0].id);
  const selectedNode =
    spec.nodes.find((n) => n.id === selectedId) ?? spec.nodes[0];

  const getNodeCenter = (id: string) => {
    const node = spec.nodes.find((n) => n.id === id);
    if (!node) return { x: 0, y: 0, right: 0, left: 0 };
    return {
      x: node.x + node.width / 2,
      y: node.y + node.height / 2,
      right: node.x + node.width,
      left: node.x,
    };
  };

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {spec.title}
        </h4>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {spec.caption}
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <svg
          viewBox="0 0 780 132"
          className="w-full min-w-[640px] h-auto"
          role="img"
          aria-label={spec.title}
        >
          <defs>
            <marker
              id="cf-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path
                d="M0,1 L7,4 L0,7 Z"
                className="fill-slate-400 dark:fill-slate-500"
              />
            </marker>
          </defs>

          {spec.edges.map((edge) => {
            const from = getNodeCenter(edge.from);
            const to = getNodeCenter(edge.to);
            const midX = (from.right + to.left) / 2;
            return (
              <g key={`${edge.from}-${edge.to}`}>
                <line
                  x1={from.right + 4}
                  y1={from.y}
                  x2={to.left - 6}
                  y2={to.y}
                  strokeWidth="1.5"
                  markerEnd="url(#cf-arrow)"
                  className="stroke-slate-300 dark:stroke-slate-600"
                />
                {edge.label && (
                  <text
                    x={midX}
                    y={from.y - 10}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}

          {spec.nodes.map((node) => {
            const active = node.id === selectedNode.id;
            const rectClass = active
              ? 'fill-blue-600/10 stroke-blue-600 dark:fill-blue-500/20 dark:stroke-blue-400'
              : node.tone === 'warn'
              ? 'fill-amber-50 stroke-amber-300 dark:fill-amber-950/30 dark:stroke-amber-700/70'
              : 'fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-700';

            return (
              <g
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Inspect ${node.label}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(node.id);
                  }
                }}
              >
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx={8}
                  strokeWidth={active ? 2 : 1.25}
                  className={rectClass}
                />
                <text
                  x={node.x + node.width / 2}
                  y={node.y + 27}
                  textAnchor="middle"
                  className="fill-slate-900 dark:fill-slate-100 text-[12px] font-semibold"
                >
                  {node.label}
                </text>
                <text
                  x={node.x + node.width / 2}
                  y={node.y + 46}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {node.sublabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start gap-2">
        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0">
          {selectedNode.label}:
        </span>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {selectedNode.detail}
        </p>
      </div>
    </div>
  );
}
