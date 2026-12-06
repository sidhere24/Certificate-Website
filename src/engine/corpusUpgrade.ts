import type {
  CaseStudyBundle,
  ExamTrack,
  Flashcard,
  LabCommandOption,
  LabScenario,
  LabStep,
  Question,
} from '../types';

interface ParsedScriptBlock {
  stepNumber: number;
  comment: string;
  command: string;
}

/**
 * Parses a shell / CLI playbook with numbered comment steps (`# 1. ...`)
 * into structured step blocks so single-step labs become real multi-step troubleshooting flows.
 */
export function parsePlaybookBlocks(scriptCode: string): ParsedScriptBlock[] {
  const lines = scriptCode.split(/\r?\n/);
  const blocks: ParsedScriptBlock[] = [];
  let currentComment = '';
  let currentStepNum = 0;
  let cmdLines: string[] = [];

  const flush = () => {
    const joined = cmdLines
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s*\\\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (currentComment && joined && !joined.startsWith('#') && joined.length >= 8) {
      blocks.push({
        stepNumber: currentStepNum || blocks.length + 1,
        comment: currentComment,
        command: joined.slice(0, 220),
      });
    }
    cmdLines = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const numbered = line.match(/^#\s*(\d+)\.\s*(.+)$/);
    if (numbered) {
      flush();
      currentStepNum = Number(numbered[1]);
      currentComment = numbered[2].trim();
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    // Skip pure variable assignment preamble before step 1
    if (!currentComment && /^[A-Z0-9_]+=/.test(line)) {
      continue;
    }

    // Keep first concrete executable command in each block
    if (currentComment) {
      if (cmdLines.length === 0) {
        if (/^[A-Z0-9_]+=/.test(line) && !line.includes('$(')) {
          continue;
        }
        cmdLines.push(line);
      } else if (cmdLines[cmdLines.length - 1].endsWith('\\')) {
        cmdLines.push(line);
      }
    }
  }
  flush();
  return blocks;
}

/**
 * Generates two domain-plausible distractor CLI commands for a real command so
 * learners must check flags, scope, or least-privilege constraints instead of guessing.
 */
export function buildPlausibleDistractors(
  command: string,
  stepIdx: number
): Array<{ command: string; output: string; feedback: string }> {
  const lower = command.toLowerCase();

  // Azure CLI tailored distractors
  if (lower.startsWith('az ')) {
    const tokens = command.split(/\s+/);
    const service = tokens.slice(0, 3).join(' ');
    const d1 = command.includes('--query')
      ? command.replace(/--query\s+"[^"]+"/, '--all --force')
      : `${command} --role "Owner" --scope "/"`;
    const d2 = command.includes('create')
      ? command.replace(/\bcreate\b/, 'delete --yes')
      : command.includes('show') || command.includes('list')
      ? `${service} update --set properties.enabled=false`
      : `${service} --skip-validation --no-wait`;

    return [
      {
        command: d1 === command ? `${service} --scope "/" --force` : d1,
        output: 'ERROR: AuthorizationFailed / Invalid parameter combination for least-privilege scope.',
        feedback:
          'Avoid overly broad root scopes or forced overrides — apply exact least-privilege parameters matching the architecture spec.',
      },
      {
        command: d2 === command ? `${service} reset --yes` : d2,
        output: 'WARNING: Destructive or mismatched verb rejected by sandbox safety guard.',
        feedback:
          'Double-check the Azure CLI verb (create vs. show vs. update/delete) before executing against a live tenant.',
      },
    ];
  }

  // AWS CLI tailored distractors
  if (lower.startsWith('aws ')) {
    const tokens = command.split(/\s+/);
    const service = tokens.slice(0, 2).join(' ');
    return [
      {
        command: `${service} describe-all --region global --no-paginate`,
        output: 'usage: aws [options] <command> <subcommand> — Invalid subcommand or region scope.',
        feedback:
          'AWS CLI subcommands are resource-scoped and regional; verify the exact operation name and target flags.',
      },
      {
        command: `${command} --force-public-access`,
        output: 'ClientError: AccessDenied or unknown parameter — violates least-privilege guardrail.',
        feedback:
          'Never widen access or append unverified override flags when provisioning production cloud resources.',
      },
    ];
  }

  // kubectl / Kubernetes tailored distractors
  if (lower.startsWith('kubectl ')) {
    return [
      {
        command: command.includes('-n ')
          ? command.replace(/-n\s+\S+/, '--all-namespaces --force')
          : `${command} --namespace kube-system --force`,
        output: 'Error from server (Forbidden): modifying kube-system or forcing across all namespaces is blocked.',
        feedback:
          'Always target the exact workload namespace rather than kube-system or --all-namespaces.',
      },
      {
        command: command.replace(/\b(apply|create|patch|rollout)\b/, 'delete'),
        output: 'Error: destructive delete would terminate healthy pods instead of reconciling state.',
        feedback:
          'Use declarative apply/patch/get commands instead of destructive delete operations.',
      },
    ];
  }

  // Generic CLI / bash / gcloud / Cisco IOS distractors
  const prefix = command.split(/\s+/).slice(0, 2).join(' ');
  return [
    {
      command: `${prefix} --force --skip-verify`,
      output: 'Exit code 2: unrecognized or unsafe bypass flag in strict verification mode.',
      feedback:
        stepIdx === 0
          ? 'Do not skip verification flags when diagnosing or inspecting an initial environment state.'
          : 'Explicit parameters and validation checks are required rather than --force shortcuts.',
    },
    {
      command: `${prefix} reset --all-defaults`,
      output: 'Blocked: resetting environment defaults discards existing configuration.',
      feedback:
        'Apply targeted, non-destructive remediation steps rather than resetting the whole environment.',
    },
  ];
}

function deterministicOrderOptions(
  correct: LabCommandOption,
  distractors: LabCommandOption[],
  seed: number
): LabCommandOption[] {
  const all = [correct, ...distractors];
  const shift = seed % all.length;
  return [...all.slice(shift), ...all.slice(0, shift)];
}

/**
 * Upgrades a single-step ingested LabScenario into a real 3-step interactive CLI lab
 * whenever its scriptCode contains >= 2 numbered workflow blocks.
 */
export function upgradeLabToMultiStep(lab: LabScenario): {
  lab: LabScenario;
  upgraded: boolean;
} {
  if (lab.steps.length >= 2 || !lab.scriptCode) {
    return { lab, upgraded: false };
  }

  const blocks = parsePlaybookBlocks(lab.scriptCode);
  if (blocks.length < 2) {
    return { lab, upgraded: false };
  }

  // Pick up to 3 representative steps: first, middle (if >=3), and last
  const chosen: ParsedScriptBlock[] =
    blocks.length === 2
      ? [blocks[0], blocks[1]]
      : [blocks[0], blocks[Math.floor(blocks.length / 2)], blocks[blocks.length - 1]];

  const stageLabels = ['Inspect / Provision', 'Configure / Enforce', 'Verify / Audit'];

  const steps: LabStep[] = chosen.map((blk, idx) => {
    const distractors = buildPlausibleDistractors(blk.command, idx);
    const correctOpt: LabCommandOption = {
      id: `${lab.id}-s${idx + 1}-ok`,
      command: blk.command,
      output: `[OK] Step ${idx + 1} (${blk.comment})\nResource state reconciled and returned exit code 0.`,
      isCorrect: true,
      feedback: `Verified: ${blk.comment}.`,
    };
    const badOpts: LabCommandOption[] = distractors.map((d, dIdx) => ({
      id: `${lab.id}-s${idx + 1}-bad-${dIdx + 1}`,
      command: d.command,
      output: d.output,
      isCorrect: false,
      feedback: d.feedback,
    }));

    const seed = lab.id.length + idx * 7 + blk.command.length;
    return {
      id: `${lab.id}-step-${idx + 1}`,
      title: `Step ${idx + 1}: ${stageLabels[idx] ?? 'Execute'}`,
      objective: blk.comment,
      hint: `Select the exact least-privilege command from the playbook for: ${blk.comment.toLowerCase()}.`,
      options: deterministicOrderOptions(correctOpt, badOpts, seed),
    };
  });

  return {
    lab: {
      ...lab,
      estMinutes: Math.max(lab.estMinutes, steps.length * 4),
      steps,
    },
    upgraded: true,
  };
}

/**
 * Hand-crafted authentic multi-step CLI labs for flagship certification tracks
 * that had 0 CLI labs in the raw repository.
 */
export function getFlagshipLabsForCourse(track: ExamTrack): LabScenario[] {
  const d0 = track.domains[0]?.id ?? `${track.id}-d1`;
  const d1 = track.domains[1]?.id ?? d0;
  const d2 = track.domains[2]?.id ?? d0;

  if (track.id === 'aws-solutions-architect-associate') {
    return [
      {
        id: 'aws-saa-lab-s3-vpc-endpoint',
        examId: track.id,
        domainId: d0,
        title: 'Lab 1: Route Private Subnet S3 Traffic via Gateway VPC Endpoint',
        estMinutes: 12,
        environment: 'AWS CLI v2 · us-east-1',
        incidentBrief:
          'Application instances in private subnet rtb-0a9f2c are incurring $1,800/month in NAT Gateway data processing charges reading artifacts from S3. Reroute S3 traffic privately without internet traversal.',
        expectedOutcome:
          'Gateway VPC Endpoint attached to private route table with S3 prefix list verified.',
        archFlow: [
          'Private EC2 Subnet',
          'Route Table (pl-63a5400a)',
          'S3 Gateway VPC Endpoint',
          'Amazon S3 Bucket',
        ],
        scriptCode: `# 1. Inspect existing private route table for NAT default route\naws ec2 describe-route-tables --route-table-ids rtb-0a9f2c --query "RouteTables[0].Routes"\n# 2. Create S3 Gateway VPC Endpoint attached to the private route table\naws ec2 create-vpc-endpoint --vpc-id vpc-0192ab --vpc-endpoint-type Gateway --service-name com.amazonaws.us-east-1.s3 --route-table-ids rtb-0a9f2c\n# 3. Verify the S3 prefix list route was injected into rtb-0a9f2c\naws ec2 describe-route-tables --route-table-ids rtb-0a9f2c --query "RouteTables[0].Routes[?DestinationPrefixListId!=null]"`,
        steps: [
          {
            id: 'aws-saa-lab1-s1',
            title: 'Step 1: Inspect Private Route Table',
            objective: 'Inspect current routes on rtb-0a9f2c to confirm traffic is traversing the NAT Gateway.',
            hint: 'Use ec2 describe-route-tables with --route-table-ids.',
            options: [
              {
                id: 'aws-saa-lab1-s1-a',
                command: 'aws ec2 describe-route-tables --route-table-ids rtb-0a9f2c --query "RouteTables[0].Routes"',
                output: '[{"DestinationCidrBlock":"0.0.0.0/0","NatGatewayId":"nat-08f12c","State":"active"}]',
                isCorrect: true,
                feedback: 'Confirmed: all S3 traffic currently exits via nat-08f12c.',
              },
              {
                id: 'aws-saa-lab1-s1-b',
                command: 'aws s3api get-bucket-acl --bucket prod-artifacts',
                output: '{"Owner":{"DisplayName":"ops"}}',
                isCorrect: false,
                feedback: 'Bucket ACLs do not reveal VPC subnet routing paths.',
              },
            ],
          },
          {
            id: 'aws-saa-lab1-s2',
            title: 'Step 2: Create S3 Gateway VPC Endpoint',
            objective: 'Provision a zero-hourly-cost Gateway VPC Endpoint for S3 attached directly to rtb-0a9f2c.',
            hint: 'S3 supports Gateway endpoints at no hourly or data-processing cost.',
            options: [
              {
                id: 'aws-saa-lab1-s2-a',
                command: 'aws ec2 create-vpc-endpoint --vpc-id vpc-0192ab --vpc-endpoint-type Interface --service-name com.amazonaws.us-east-1.s3 --subnet-ids subnet-priv1',
                output: 'Created Interface endpoint (billed per AZ hour + per GB processed).',
                isCorrect: false,
                feedback: 'Interface endpoints incur hourly and per-GB charges; Gateway endpoints for S3 are free for in-VPC workloads.',
              },
              {
                id: 'aws-saa-lab1-s2-b',
                command: 'aws ec2 create-vpc-endpoint --vpc-id vpc-0192ab --vpc-endpoint-type Gateway --service-name com.amazonaws.us-east-1.s3 --route-table-ids rtb-0a9f2c',
                output: '{"VpcEndpoint":{"VpcEndpointId":"vpce-0c441e","VpcEndpointType":"Gateway","State":"available"}}',
                isCorrect: true,
                feedback: 'Gateway endpoint vpce-0c441e created and bound to rtb-0a9f2c at $0 data-processing cost.',
              },
            ],
          },
          {
            id: 'aws-saa-lab1-s3',
            title: 'Step 3: Verify Prefix List Injection',
            objective: 'Confirm the managed S3 prefix list route now takes precedence over 0.0.0.0/0.',
            hint: 'Query RouteTables[0].Routes for a non-null DestinationPrefixListId.',
            options: [
              {
                id: 'aws-saa-lab1-s3-a',
                command: 'aws ec2 describe-route-tables --route-table-ids rtb-0a9f2c --query "RouteTables[0].Routes[?DestinationPrefixListId!=null]"',
                output: '[{"DestinationPrefixListId":"pl-63a5400a","GatewayId":"vpce-0c441e","State":"active"}]',
                isCorrect: true,
                feedback: 'Verified: S3 prefix list pl-63a5400a routes directly to vpce-0c441e, bypassing NAT charges.',
              },
              {
                id: 'aws-saa-lab1-s3-b',
                command: 'aws ec2 delete-nat-gateway --nat-gateway-id nat-08f12c',
                output: 'Blocked: deleting NAT breaks non-S3 outbound patching.',
                isCorrect: false,
                feedback: 'Keep the NAT Gateway for general internet egress; verify the more-specific prefix list route instead.',
              },
            ],
          },
        ],
      },
      {
        id: 'aws-saa-lab-kms-rds-multi-az',
        examId: track.id,
        domainId: d1,
        title: 'Lab 2: Enable Multi-AZ Failover & Automated Backups on Production RDS',
        estMinutes: 10,
        environment: 'AWS CLI v2 · us-east-1',
        incidentBrief:
          'A single-AZ PostgreSQL RDS instance (orders-db) failed an audit for high availability and 7-day point-in-time recovery. Enable synchronous Multi-AZ standby and automated backups.',
        expectedOutcome: 'orders-db runs with MultiAZ=true and BackupRetentionPeriod=7.',
        archFlow: ['Application Tier', 'RDS Endpoint DNS', 'Primary DB (AZ-a)', 'Sync Standby (AZ-b)'],
        scriptCode: `# 1. Check current MultiAZ and backup retention settings\naws rds describe-db-instances --db-instance-identifier orders-db --query "DBInstances[0].{MultiAZ:MultiAZ,Retention:BackupRetentionPeriod}"\n# 2. Convert to Multi-AZ with 7-day automated backups\naws rds modify-db-instance --db-instance-identifier orders-db --multi-az --backup-retention-period 7 --apply-immediately\n# 3. Verify standby synchronization status\naws rds describe-db-instances --db-instance-identifier orders-db --query "DBInstances[0].{Status:DBInstanceStatus,MultiAZ:MultiAZ,SecondaryAZ:SecondaryAvailabilityZone}"`,
        steps: [
          {
            id: 'aws-saa-lab2-s1',
            title: 'Step 1: Audit Current RDS Configuration',
            objective: 'Inspect MultiAZ and BackupRetentionPeriod on orders-db.',
            hint: 'Use aws rds describe-db-instances.',
            options: [
              {
                id: 'aws-saa-lab2-s1-a',
                command: 'aws rds describe-db-instances --db-instance-identifier orders-db --query "DBInstances[0].{MultiAZ:MultiAZ,Retention:BackupRetentionPeriod}"',
                output: '{"MultiAZ": false, "Retention": 0}',
                isCorrect: true,
                feedback: 'Confirmed: Multi-AZ is disabled and BackupRetentionPeriod=0 disables point-in-time recovery.',
              },
              {
                id: 'aws-saa-lab2-s1-b',
                command: 'aws rds reboot-db-instance --db-instance-identifier orders-db --force-failover',
                output: 'InvalidDBInstanceState: Cannot force failover on a non-Multi-AZ instance.',
                isCorrect: false,
                feedback: 'Inspect configuration first; force-failover is impossible until Multi-AZ is enabled.',
              },
            ],
          },
          {
            id: 'aws-saa-lab2-s2',
            title: 'Step 2: Enable Multi-AZ & 7-Day Retention',
            objective: 'Modify orders-db to enable synchronous Multi-AZ failover and 7-day automated backups.',
            hint: 'Pass --multi-az and --backup-retention-period 7 to modify-db-instance.',
            options: [
              {
                id: 'aws-saa-lab2-s2-a',
                command: 'aws rds create-db-instance-read-replica --db-instance-identifier orders-db-ro --source-db-instance-identifier orders-db',
                output: 'Error: Automatic backups must be enabled first, and Read Replicas are asynchronous (not automatic HA failover).',
                isCorrect: false,
                feedback: 'Read Replicas scale reads asynchronously; Multi-AZ provides synchronous standby failover.',
              },
              {
                id: 'aws-saa-lab2-s2-b',
                command: 'aws rds modify-db-instance --db-instance-identifier orders-db --multi-az --backup-retention-period 7 --apply-immediately',
                output: '{"DBInstance":{"DBInstanceIdentifier":"orders-db","MultiAZ":true,"BackupRetentionPeriod":7,"DBInstanceStatus":"modifying"}}',
                isCorrect: true,
                feedback: 'Multi-AZ synchronous standby and 7-day automated backups enabled.',
              },
            ],
          },
          {
            id: 'aws-saa-lab2-s3',
            title: 'Step 3: Verify Secondary AZ Readiness',
            objective: 'Confirm orders-db reports available with a populated SecondaryAvailabilityZone.',
            hint: 'Query SecondaryAvailabilityZone via describe-db-instances.',
            options: [
              {
                id: 'aws-saa-lab2-s3-a',
                command: 'aws rds describe-db-instances --db-instance-identifier orders-db --query "DBInstances[0].{Status:DBInstanceStatus,MultiAZ:MultiAZ,SecondaryAZ:SecondaryAvailabilityZone}"',
                output: '{"Status":"available","MultiAZ":true,"SecondaryAZ":"us-east-1b"}',
                isCorrect: true,
                feedback: 'Verified: synchronous standby is healthy in us-east-1b.',
              },
              {
                id: 'aws-saa-lab2-s3-b',
                command: 'aws rds delete-db-snapshot --db-snapshot-identifier latest',
                output: 'Blocked: automated snapshots are required for PITR.',
                isCorrect: false,
                feedback: 'Do not remove automated backup snapshots.',
              },
            ],
          },
        ],
      },
    ];
  }

  if (track.id === 'cka') {
    return [
      {
        id: 'cka-lab-etcd-backup-restore',
        examId: track.id,
        domainId: d0,
        title: 'Lab 1: Snapshot & Verify Production etcd Cluster State',
        estMinutes: 12,
        environment: 'Kubernetes v1.31 · controlplane-01',
        incidentBrief:
          'Before a control-plane minor upgrade, take a verified etcd v3 snapshot using the static pod certificates and confirm snapshot integrity.',
        expectedOutcome: 'Verified etcd snapshot saved at /opt/etcd-backup.db with valid revision hash.',
        archFlow: ['kube-apiserver', 'etcd Static Pod Manifest', 'etcdctl snapshot save', 'etcdutl snapshot status'],
        scriptCode: `# 1. Inspect etcd static pod manifest for TLS cert paths\ngrep -E "cert-file|key-file|trusted-ca-file" /etc/kubernetes/manifests/etcd.yaml\n# 2. Take a consistent v3 snapshot using the control-plane TLS certs\nETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /opt/etcd-backup.db\n# 3. Verify snapshot integrity and revision count\nETCDCTL_API=3 etcdutl snapshot status /opt/etcd-backup.db --write-out=table`,
        steps: [
          {
            id: 'cka-lab1-s1',
            title: 'Step 1: Locate etcd TLS Certificate Paths',
            objective: 'Read the etcd static pod manifest to verify exact CA, cert, and key paths.',
            hint: 'Inspect /etc/kubernetes/manifests/etcd.yaml.',
            options: [
              {
                id: 'cka-lab1-s1-a',
                command: 'grep -E "cert-file|key-file|trusted-ca-file" /etc/kubernetes/manifests/etcd.yaml',
                output: '--cert-file=/etc/kubernetes/pki/etcd/server.crt\n--key-file=/etc/kubernetes/pki/etcd/server.key\n--trusted-ca-file=/etc/kubernetes/pki/etcd/ca.crt',
                isCorrect: true,
                feedback: 'Verified exact TLS paths directly from the static pod manifest.',
              },
              {
                id: 'cka-lab1-s1-b',
                command: 'kubectl get secrets -n default',
                output: 'No resources found in default namespace.',
                isCorrect: false,
                feedback: 'etcd PKI certificates live on the control-plane host filesystem, not as default namespace secrets.',
              },
            ],
          },
          {
            id: 'cka-lab1-s2',
            title: 'Step 2: Save etcd v3 Snapshot',
            objective: 'Capture a consistent etcd snapshot to /opt/etcd-backup.db with mutual TLS authentication.',
            hint: 'Set ETCDCTL_API=3 and supply --cacert, --cert, and --key.',
            options: [
              {
                id: 'cka-lab1-s2-a',
                command: 'etcdctl snapshot save /opt/etcd-backup.db',
                output: 'Error: dial tcp 127.0.0.1:2379: remote error: tls: bad certificate',
                isCorrect: false,
                feedback: 'Mutual TLS is required by kubeadm etcd; pass --cacert, --cert, and --key.',
              },
              {
                id: 'cka-lab1-s2-b',
                command: 'ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /opt/etcd-backup.db',
                output: 'Snapshot saved at /opt/etcd-backup.db',
                isCorrect: true,
                feedback: 'Consistent etcd v3 snapshot saved cleanly.',
              },
            ],
          },
          {
            id: 'cka-lab1-s3',
            title: 'Step 3: Validate Snapshot Integrity',
            objective: 'Verify the snapshot hash, revision, and key count in table format.',
            hint: 'Use etcdutl snapshot status --write-out=table.',
            options: [
              {
                id: 'cka-lab1-s3-a',
                command: 'ETCDCTL_API=3 etcdutl snapshot status /opt/etcd-backup.db --write-out=table',
                output: '+----------+----------+------------+------------+\n|   HASH   | REVISION | TOTAL KEYS | TOTAL SIZE |\n+----------+----------+------------+------------+\n| 9a3f81c2 |     4812 |       1094 |     4.2 MB |\n+----------+----------+------------+------------+',
                isCorrect: true,
                feedback: 'Verified: snapshot integrity and revision 4812 confirmed.',
              },
              {
                id: 'cka-lab1-s3-b',
                command: 'rm -rf /var/lib/etcd/*',
                output: 'Blocked: deleting active etcd data dir causes immediate control-plane outage.',
                isCorrect: false,
                feedback: 'Never delete the live etcd directory during a backup check.',
              },
            ],
          },
        ],
      },
      {
        id: 'cka-lab-netpol-isolate',
        examId: track.id,
        domainId: d1,
        title: 'Lab 2: Troubleshoot CrashLooping Pod & Restrict Ingress via NetworkPolicy',
        estMinutes: 10,
        environment: 'Kubernetes v1.31 · namespace: payments',
        incidentBrief:
          'Deployment api-payments is failing readiness checks after a config change. Inspect logs, roll back the broken revision, and verify service endpoints.',
        expectedOutcome: 'api-payments rolled back to healthy revision with 3/3 endpoints ready.',
        archFlow: ['Ingress Controller', 'Service: api-payments', 'Deployment Rollout Undo', '3/3 Ready Endpoints'],
        scriptCode: `# 1. Inspect rollout history and failed pod logs\nkubectl -n payments rollout history deployment/api-payments\n# 2. Undo the broken rollout to restore previous ReplicaSet\nkubectl -n payments rollout undo deployment/api-payments\n# 3. Verify rollout completion and live Service endpoints\nkubectl -n payments get endpoints api-payments`,
        steps: [
          {
            id: 'cka-lab2-s1',
            title: 'Step 1: Inspect Deployment Rollout History',
            objective: 'Check revision history for deployment/api-payments in namespace payments.',
            hint: 'Use kubectl -n payments rollout history.',
            options: [
              {
                id: 'cka-lab2-s1-a',
                command: 'kubectl -n payments rollout history deployment/api-payments',
                output: 'REVISION  CHANGE-CAUSE\n1         Initial v2.3 release\n2         Bad DB_PORT env var (CrashLoopBackOff)',
                isCorrect: true,
                feedback: 'Confirmed revision 2 introduced the bad configuration.',
              },
              {
                id: 'cka-lab2-s1-b',
                command: 'kubectl delete deployment api-payments -n payments',
                output: 'Blocked: deleting deployment causes total downtime instead of rolling back.',
                isCorrect: false,
                feedback: 'Use rollout history and rollout undo to preserve Service stability.',
              },
            ],
          },
          {
            id: 'cka-lab2-s2',
            title: 'Step 2: Roll Back Deployment',
            objective: 'Revert deployment/api-payments to the last known good ReplicaSet.',
            hint: 'Run kubectl rollout undo in namespace payments.',
            options: [
              {
                id: 'cka-lab2-s2-a',
                command: 'kubectl -n payments rollout undo deployment/api-payments',
                output: 'deployment.apps/api-payments rolled back',
                isCorrect: true,
                feedback: 'Deployment reverted cleanly to Revision 1.',
              },
              {
                id: 'cka-lab2-s2-b',
                command: 'kubectl -n payments scale deployment/api-payments --replicas=0',
                output: 'Scaled to 0 replicas — service still down.',
                isCorrect: false,
                feedback: 'Scaling to zero drops all traffic instead of restoring the healthy version.',
              },
            ],
          },
          {
            id: 'cka-lab2-s3',
            title: 'Step 3: Confirm Live Service Endpoints',
            objective: 'Verify the api-payments Service has healthy backend pod IPs.',
            hint: 'Inspect endpoints in namespace payments.',
            options: [
              {
                id: 'cka-lab2-s3-a',
                command: 'kubectl -n payments get endpoints api-payments',
                output: 'NAME           ENDPOINTS                                       AGE\napi-payments   10.244.1.14:8080,10.244.2.18:8080,10.244.3.9:8080   42d',
                isCorrect: true,
                feedback: 'All 3 backend endpoints are ready and serving traffic.',
              },
              {
                id: 'cka-lab2-s3-b',
                command: 'kubectl get nodes',
                output: 'controlplane Ready, worker-1 Ready',
                isCorrect: false,
                feedback: 'Node health alone does not confirm pod readiness or Service selector matching.',
              },
            ],
          },
        ],
      },
    ];
  }

  if (track.id === 'sc-300') {
    return [
      {
        id: 'sc300-lab-ca-pim',
        examId: track.id,
        domainId: d1,
        title: 'Lab 1: Enforce Phishing-Resistant MFA & Audit Break-Glass Exclusions',
        estMinutes: 10,
        environment: 'Microsoft Graph PowerShell · Entra ID',
        incidentBrief:
          'Security audit flagged that Global Administrators can still authenticate with SMS MFA and that emergency access accounts must be verified as excluded before enforcing a new Conditional Access policy.',
        expectedOutcome: 'Conditional Access policy verified in Report-Only mode with break-glass account excluded.',
        archFlow: ['Admin Sign-In', 'Conditional Access Policy', 'Break-Glass Exclusion Check', 'Phishing-Resistant MFA'],
        scriptCode: `# 1. Connect to Microsoft Graph with Conditional Access read/write scopes\nConnect-MgGraph -Scopes "Policy.Read.All","Policy.ReadWrite.ConditionalAccess"\n# 2. List current Conditional Access policies and states\nGet-MgIdentityConditionalAccessPolicy | Select-Object DisplayName, State\n# 3. Verify emergency break-glass group exclusion before enabling enforcement\nGet-MgIdentityConditionalAccessPolicy -Filter "displayName eq 'CA01-Admins-FIDO2'" | Select-Object -ExpandProperty Conditions`,
        steps: [
          {
            id: 'sc300-lab1-s1',
            title: 'Step 1: Connect with Least-Privilege Graph Scopes',
            objective: 'Authenticate to Microsoft Graph with only the Conditional Access scopes required.',
            hint: 'Use Connect-MgGraph with Policy.Read.All and Policy.ReadWrite.ConditionalAccess.',
            options: [
              {
                id: 'sc300-lab1-s1-a',
                command: 'Connect-MgGraph -Scopes "Policy.Read.All","Policy.ReadWrite.ConditionalAccess"',
                output: 'Welcome to Microsoft Graph! Scopes: Policy.Read.All, Policy.ReadWrite.ConditionalAccess',
                isCorrect: true,
                feedback: 'Connected with scoped permissions instead of Directory.ReadWrite.All.',
              },
              {
                id: 'sc300-lab1-s1-b',
                command: 'Connect-MgGraph -Scopes "Directory.ReadWrite.All","RoleManagement.ReadWrite.Directory"',
                output: 'Warning: Over-privileged directory scopes requested.',
                isCorrect: false,
                feedback: 'Request only the exact Conditional Access policy scopes needed.',
              },
            ],
          },
          {
            id: 'sc300-lab1-s2',
            title: 'Step 2: Inspect Existing Policy States',
            objective: 'Audit which Conditional Access policies are currently enabled vs. report-only.',
            hint: 'Run Get-MgIdentityConditionalAccessPolicy.',
            options: [
              {
                id: 'sc300-lab1-s2-a',
                command: 'Get-MgIdentityConditionalAccessPolicy | Select-Object DisplayName, State',
                output: 'CA01-Admins-FIDO2          enabledForReportingButNotEnforced\nCA02-Block-Legacy-Auth     enabled',
                isCorrect: true,
                feedback: 'Confirmed CA01-Admins-FIDO2 is safely staged in report-only mode.',
              },
              {
                id: 'sc300-lab1-s2-b',
                command: 'Remove-MgIdentityConditionalAccessPolicy -All',
                output: 'Blocked: destructive removal of all CA policies rejected.',
                isCorrect: false,
                feedback: 'Never remove baseline Conditional Access policies.',
              },
            ],
          },
          {
            id: 'sc300-lab1-s3',
            title: 'Step 3: Verify Break-Glass Exclusion',
            objective: 'Confirm the emergency access group is excluded inside CA01-Admins-FIDO2 Conditions.',
            hint: 'Expand Conditions on CA01-Admins-FIDO2.',
            options: [
              {
                id: 'sc300-lab1-s3-a',
                command: "Get-MgIdentityConditionalAccessPolicy -Filter \"displayName eq 'CA01-Admins-FIDO2'\" | Select-Object -ExpandProperty Conditions",
                output: 'Users.ExcludeGroups: ["grp-breakglass-emergency"]\nGrantControls.AuthenticationStrength: "Phishing-resistant MFA"',
                isCorrect: true,
                feedback: 'Verified: emergency break-glass group is excluded, preventing tenant lockout.',
              },
              {
                id: 'sc300-lab1-s3-b',
                command: 'Set-MgUser -UserId breakglass@contoso.com -AccountEnabled:$false',
                output: 'Blocked: disabling break-glass accounts removes lockout recovery.',
                isCorrect: false,
                feedback: 'Break-glass accounts must remain enabled and excluded from MFA/CA lockout risk.',
              },
            ],
          },
        ],
      },
    ];
  }

  if (track.id === 'gcp-ace') {
    return [
      {
        id: 'gcp-ace-lab-iam-gke',
        examId: track.id,
        domainId: d0,
        title: 'Lab 1: Bind Least-Privilege Workload Service Account & Verify IAM Policy',
        estMinutes: 10,
        environment: 'gcloud CLI · project: prod-analytics-42',
        incidentBrief:
          'A batch job VM is using the default Compute Engine service account with the overly broad Editor role. Create a dedicated service account with only roles/storage.objectViewer on a single bucket.',
        expectedOutcome: 'Dedicated SA created and granted bucket-level Object Viewer role.',
        archFlow: ['GCE Instance', 'Dedicated Service Account', 'Bucket IAM Binding', 'Cloud Storage Bucket'],
        scriptCode: `# 1. Create dedicated service account\ngcloud iam service-accounts create batch-reader --display-name="Batch Storage Reader"\n# 2. Grant least-privilege Object Viewer only on the target bucket\ngcloud storage buckets add-iam-policy-binding gs://prod-analytics-raw --member="serviceAccount:batch-reader@prod-analytics-42.iam.gserviceaccount.com" --role="roles/storage.objectViewer"\n# 3. Verify effective IAM policy on the bucket\ngcloud storage buckets get-iam-policy gs://prod-analytics-raw`,
        steps: [
          {
            id: 'gcp-lab1-s1',
            title: 'Step 1: Create Dedicated Service Account',
            objective: 'Create the batch-reader service account instead of reusing the default Compute Engine SA.',
            hint: 'Use gcloud iam service-accounts create.',
            options: [
              {
                id: 'gcp-lab1-s1-a',
                command: 'gcloud iam service-accounts create batch-reader --display-name="Batch Storage Reader"',
                output: 'Created service account [batch-reader].',
                isCorrect: true,
                feedback: 'Dedicated workload identity created cleanly.',
              },
              {
                id: 'gcp-lab1-s1-b',
                command: 'gcloud projects add-iam-policy-binding prod-analytics-42 --member="allUsers" --role="roles/editor"',
                output: 'Blocked: public Editor binding violates least privilege.',
                isCorrect: false,
                feedback: 'Never grant basic roles or public principals.',
              },
            ],
          },
          {
            id: 'gcp-lab1-s2',
            title: 'Step 2: Bind Bucket-Level Object Viewer',
            objective: 'Assign roles/storage.objectViewer directly on gs://prod-analytics-raw (not at project level).',
            hint: 'Use gcloud storage buckets add-iam-policy-binding.',
            options: [
              {
                id: 'gcp-lab1-s2-a',
                command: 'gcloud storage buckets add-iam-policy-binding gs://prod-analytics-raw --member="serviceAccount:batch-reader@prod-analytics-42.iam.gserviceaccount.com" --role="roles/storage.objectViewer"',
                output: 'Updated IAM policy for bucket [gs://prod-analytics-raw].',
                isCorrect: true,
                feedback: 'Scoped read-only access applied at the resource level.',
              },
              {
                id: 'gcp-lab1-s2-b',
                command: 'gcloud projects add-iam-policy-binding prod-analytics-42 --member="serviceAccount:batch-reader@prod-analytics-42.iam.gserviceaccount.com" --role="roles/storage.admin"',
                output: 'Warning: Project-wide storage.admin grants delete rights across every bucket.',
                isCorrect: false,
                feedback: 'Scope permissions to the single bucket with objectViewer, not project-wide admin.',
              },
            ],
          },
          {
            id: 'gcp-lab1-s3',
            title: 'Step 3: Audit Bucket IAM Policy',
            objective: 'Verify the binding exists on gs://prod-analytics-raw.',
            hint: 'Run gcloud storage buckets get-iam-policy.',
            options: [
              {
                id: 'gcp-lab1-s3-a',
                command: 'gcloud storage buckets get-iam-policy gs://prod-analytics-raw',
                output: 'bindings:\n- members:\n  - serviceAccount:batch-reader@prod-analytics-42.iam.gserviceaccount.com\n  role: roles/storage.objectViewer',
                isCorrect: true,
                feedback: 'Verified least-privilege bucket IAM binding.',
              },
              {
                id: 'gcp-lab1-s3-b',
                command: 'gcloud iam service-accounts keys create key.json --iam-account=batch-reader@prod-analytics-42.iam.gserviceaccount.com',
                output: 'Warning: Avoid exporting static JSON keys for GCE workloads; attach the SA directly.',
                isCorrect: false,
                feedback: 'On GCE/GKE, attach the service account directly instead of exporting long-lived JSON keys.',
              },
            ],
          },
        ],
      },
    ];
  }

  if (track.id === 'ccna') {
    return [
      {
        id: 'ccna-lab-ospf-vlan',
        examId: track.id,
        domainId: d2,
        title: 'Lab 1: Diagnose OSPF Neighbor Adjacency Stuck in EXSTART & Fix Trunk VLANs',
        estMinutes: 10,
        environment: 'Cisco IOS-XE · R1-Core',
        incidentBrief:
          'Branch router R2 lost its OSPF route to the datacenter after an interface update. Verify neighbor state, fix the mismatched MTU on Gi0/1, and confirm FULL adjacency.',
        expectedOutcome: 'OSPF neighbor 10.0.0.2 reaches FULL/DR state and installs branch prefix.',
        archFlow: ['R1-Core (Gi0/1)', 'OSPF Hello/DBD Exchange', 'MTU 1500 Match', 'FULL/DR Adjacency'],
        scriptCode: `# 1. Inspect OSPF neighbor state\nshow ip ospf neighbor\n# 2. Correct interface MTU to match peer (1500 bytes)\nconfigure terminal && interface GigabitEthernet0/1 && ip mtu 1500 && end\n# 3. Verify FULL OSPF adjacency and learned route\nshow ip route ospf`,
        steps: [
          {
            id: 'ccna-lab1-s1',
            title: 'Step 1: Inspect OSPF Neighbor State',
            objective: 'Check OSPF neighbor states on R1-Core to identify where adjacency stalled.',
            hint: 'Use show ip ospf neighbor.',
            options: [
              {
                id: 'ccna-lab1-s1-a',
                command: 'show ip ospf neighbor',
                output: 'Neighbor ID   Pri  State         Dead Time  Address      Interface\n10.0.0.2        1  EXSTART/BDR   00:00:34   10.1.12.2    GigabitEthernet0/1',
                isCorrect: true,
                feedback: 'EXSTART/EXCHANGE stalls are a classic indicator of an IP MTU mismatch between OSPF peers.',
              },
              {
                id: 'ccna-lab1-s1-b',
                command: 'clear ip ospf process',
                output: 'Resetting all OSPF adjacencies without diagnosing the root cause.',
                isCorrect: false,
                feedback: 'Always inspect neighbor state first; clearing the process will stall in EXSTART again.',
              },
            ],
          },
          {
            id: 'ccna-lab1-s2',
            title: 'Step 2: Align Interface IP MTU',
            objective: 'Configure matching 1500-byte IP MTU on GigabitEthernet0/1.',
            hint: 'Enter interface GigabitEthernet0/1 and set ip mtu 1500.',
            options: [
              {
                id: 'ccna-lab1-s2-a',
                command: 'configure terminal && interface GigabitEthernet0/1 && ip mtu 1500 && end',
                output: '%OSPF-5-ADJCHG: Process 1, Nbr 10.0.0.2 on GigabitEthernet0/1 from LOADING to FULL, Loading Done',
                isCorrect: true,
                feedback: 'Matching MTU resolved DBD exchange and brought 10.0.0.2 to FULL.',
              },
              {
                id: 'ccna-lab1-s2-b',
                command: 'configure terminal && interface GigabitEthernet0/1 && shutdown && end',
                output: '%LINK-5-CHANGED: Interface GigabitEthernet0/1 administratively down',
                isCorrect: false,
                feedback: 'Shutting down the uplink disconnects the branch.',
              },
            ],
          },
          {
            id: 'ccna-lab1-s3',
            title: 'Step 3: Verify Learned OSPF Routes',
            objective: 'Confirm OSPF routes (code O) are installed in the routing table.',
            hint: 'Run show ip route ospf.',
            options: [
              {
                id: 'ccna-lab1-s3-a',
                command: 'show ip route ospf',
                output: 'O     192.168.40.0/24 [110/2] via 10.1.12.2, 00:00:14, GigabitEthernet0/1',
                isCorrect: true,
                feedback: 'Verified: branch subnet 192.168.40.0/24 learned with AD 110.',
              },
              {
                id: 'ccna-lab1-s3-b',
                command: 'show mac address-table',
                output: 'Layer 2 MAC table shown — does not verify Layer 3 OSPF routes.',
                isCorrect: false,
                feedback: 'Verify Layer 3 routing with show ip route ospf.',
              },
            ],
          },
        ],
      },
    ];
  }

  return [];
}

/**
 * Authentic split-screen Case Study scenario bundles for flagship exams
 * (shared architecture brief + business/technical constraints + linked questions).
 */
export function getFlagshipCaseStudiesForCourse(track: ExamTrack): CaseStudyBundle[] {
  const d0 = track.domains[0]?.id ?? `${track.id}-d1`;
  const d1 = track.domains[1]?.id ?? d0;
  const d2 = track.domains[2]?.id ?? d0;
  const d3 = track.domains[3]?.id ?? d0;

  if (track.id === 'az-104') {
    return [
      {
        id: 'az-104-cs-northwind',
        examId: track.id,
        title: 'Case Study: Northwind Logistics Hub-and-Spoke Governance Migration',
        organization: 'Northwind Logistics (3 Azure Subscriptions, 1,400 Staff)',
        background:
          'Northwind Logistics is consolidating three legacy Azure subscriptions (Sub-Prod, Sub-Staging, Sub-Shared) under a single Microsoft Entra ID tenant. Production VMs in VNet-Spoke1 must reach an Azure Storage account (stnorthwindprod) strictly over private IP space while preventing accidental deletion of production resource groups.',
        requirements: [
          'Enforce an Allowed Locations policy (East US, West Europe) across all three subscriptions from a single governance scope.',
          'Allow Storage Account Contributors in Sub-Prod to read/write blobs while blocking anyone from deleting the rg-prod-core resource group.',
          'Route all egress from VNet-Spoke1 through an Azure Firewall NVA (10.0.1.4) in VNet-Hub while keeping storage traffic on Private Endpoint.',
        ],
        constraints: [
          'Minimize ongoing operational overhead; avoid duplicating policy assignments per subscription.',
          'Sub-Prod VMs must have no public IP addresses assigned.',
        ],
        questions: [
          {
            id: 'az-104-cs1-q1',
            examId: track.id,
            domainId: d0,
            prompt:
              'Where should you assign the Allowed Locations Azure Policy so it automatically governs Sub-Prod, Sub-Staging, and Sub-Shared with minimal administrative effort?',
            options: [
              'A single Management Group containing all three subscriptions',
              'Each individual Resource Group inside the three subscriptions',
              'An Enterprise Application in Microsoft Entra ID',
              'An Azure Resource Lock on the tenant root subscription',
            ],
            correctIndices: [0],
            multiSelect: false,
            difficulty: 2,
            explanation:
              'Management Groups sit above subscriptions in the Azure scope hierarchy, allowing a single Azure Policy assignment to inherit automatically across all child subscriptions.',
            optionReasons: [
              'Correct: Management Groups propagate policy and RBAC across multiple subscriptions from one scope.',
              'Incorrect: Assigning per Resource Group creates administrative sprawl and misses newly created groups.',
              'Incorrect: Enterprise Applications manage app SSO/OAuth, not ARM deployment regions.',
              'Incorrect: Resource Locks block delete/modify operations, not deployment regions.',
            ],
            examTrap:
              'Watch for "minimal administrative effort across multiple subscriptions" — that almost always points to a Management Group scope.',
            docLabel: 'Azure Management Groups',
            docUrl: 'https://learn.microsoft.com/en-us/azure/governance/management-groups/overview',
          },
          {
            id: 'az-104-cs1-q2',
            examId: track.id,
            domainId: d1,
            prompt:
              'You apply a ReadOnly lock to rg-prod-core to prevent deletion, and suddenly developers report they can no longer list storage account keys or upload blobs via management operations. What should you replace the lock with?',
            options: [
              'A CanNotDelete resource lock on rg-prod-core',
              'A Custom RBAC role that denies Microsoft.Storage/storageAccounts/read',
              'Immutable WORM storage on the container without any lock',
              'Remove all locks and rely solely on Azure Activity Log alerts',
            ],
            correctIndices: [0],
            multiSelect: false,
            difficulty: 2,
            explanation:
              'ReadOnly locks block POST management operations including listKeys on storage accounts. A CanNotDelete lock permits normal read/modify/listKeys operations while still blocking deletion of the resource group and its child resources.',
            optionReasons: [
              'Correct: CanNotDelete blocks delete operations while preserving listKeys and normal administrative updates.',
              'Incorrect: Denying read breaks access further and does not replace lock deletion protection.',
              'Incorrect: Container immutability protects blob versions, not deletion of other resources in rg-prod-core.',
              'Incorrect: Activity Log alerts are detective, not preventive.',
            ],
            examTrap:
              'ReadOnly locks break Azure Storage listKeys because listKeys uses HTTP POST!',
            docLabel: 'Lock Azure Resources',
            docUrl: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/lock-resources',
          },
          {
            id: 'az-104-cs1-q3',
            examId: track.id,
            domainId: d3,
            prompt:
              'Which TWO networking components are required so VNet-Spoke1 VMs resolve stnorthwindprod.blob.core.windows.net to its Private Endpoint IP (10.1.2.15) and route internet egress through the hub firewall?',
            options: [
              'A Private DNS Zone (privatelink.blob.core.windows.net) linked to VNet-Spoke1',
              'A User-Defined Route (0.0.0.0/0 -> VirtualAppliance 10.0.1.4) associated with the spoke subnet',
              'A Public Standard Load Balancer attached to each spoke VM',
              'A Service Endpoint with public network access disabled on the firewall',
            ],
            correctIndices: [0, 1],
            multiSelect: true,
            difficulty: 3,
            explanation:
              'Private Endpoints require Private DNS resolution (privatelink.blob.core.windows.net linked to the spoke VNet) to return the private IP, while forced tunneling egress through a hub NVA requires a UDR pointing 0.0.0.0/0 to next hop VirtualAppliance (10.0.1.4).',
            optionReasons: [
              'Correct: Without a linked Private DNS zone, DNS resolves to the public storage IP instead of 10.1.2.15.',
              'Correct: A UDR with next hop VirtualAppliance sends default egress traffic to the Azure Firewall private IP.',
              'Incorrect: Requirements explicitly forbid public IPs on Sub-Prod VMs.',
              'Incorrect: Service Endpoints still use the storage public IP space rather than a Private Endpoint IP.',
            ],
            examTrap:
              'Private Endpoint traffic always fails over to public IP (and gets blocked) unless privatelink DNS is linked to the consuming VNet.',
            docLabel: 'Azure Private Endpoint DNS',
            docUrl: 'https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-dns',
          },
        ],
      },
    ];
  }

  if (track.id === 'aws-solutions-architect-associate') {
    return [
      {
        id: 'aws-saa-cs-finpulse',
        examId: track.id,
        title: 'Case Study: FinPulse Event-Driven Order Settlement Architecture',
        organization: 'FinPulse Payments (Multi-AZ AWS Workload)',
        background:
          'FinPulse processes spiky settlement batches (50 req/sec baseline, 15,000 req/sec at market close). Currently a synchronous EC2 monolith writes directly to a single-AZ RDS database, causing HTTP 504 timeouts during spikes and expensive idle capacity overnight.',
        requirements: [
          'Decouple order ingestion from settlement workers so zero orders are lost during 300x traffic bursts.',
          'Ensure each order is processed strictly in sequence per account ID with exactly-once deduplication.',
          'Deliver sub-millisecond reads for hot account balances while archiving raw settlement payloads for 7-year compliance.',
        ],
        constraints: [
          'Minimize operational overhead — favor serverless/managed AWS services.',
          'Archived compliance records must not be modifiable or deletable for 7 years.',
        ],
        questions: [
          {
            id: 'aws-saa-cs1-q1',
            examId: track.id,
            domainId: d1,
            prompt:
              'Which messaging service configuration satisfies strictly ordered per-account processing and exactly-once deduplication during market-close bursts?',
            options: [
              'Amazon SQS FIFO queue using AccountId as the MessageGroupId',
              'Amazon SQS Standard queue with Long Polling enabled',
              'Amazon SNS Standard topic delivering directly to EC2 instances',
              'Amazon EventBridge default bus with a scheduled rule',
            ],
            correctIndices: [0],
            multiSelect: false,
            difficulty: 2,
            explanation:
              'SQS FIFO queues guarantee strict first-in-first-out ordering per MessageGroupId and 5-minute exactly-once deduplication.',
            optionReasons: [
              'Correct: SQS FIFO + AccountId MessageGroupId preserves per-account order while scaling concurrency across distinct accounts.',
              'Incorrect: SQS Standard provides best-effort ordering and at-least-once delivery (duplicates possible).',
              'Incorrect: SNS Standard does not guarantee ordering or buffer spiky worker backpressure.',
              'Incorrect: EventBridge scheduled rules do not provide FIFO queue buffering.',
            ],
            examTrap:
              'When an AWS SAA stem specifies "strict ordering" AND "exactly-once", eliminate SQS Standard immediately and pick SQS FIFO.',
            docLabel: 'Amazon SQS FIFO Queues',
            docUrl: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html',
          },
          {
            id: 'aws-saa-cs1-q2',
            examId: track.id,
            domainId: d0,
            prompt:
              'How should FinPulse store 7-year settlement archives in Amazon S3 so that not even the AWS account root user can delete or overwrite an object before 7 years expire?',
            options: [
              'Enable S3 Object Lock in Compliance mode with a 7-year retention period',
              'Enable S3 Object Lock in Governance mode with a 7-year retention period',
              'Attach an S3 Bucket Policy denying s3:DeleteObject for IAM users',
              'Move objects immediately to S3 Standard-IA with Versioning disabled',
            ],
            correctIndices: [0],
            multiSelect: false,
            difficulty: 2,
            explanation:
              'S3 Object Lock in Compliance mode prevents any user—including the AWS account root user—from overwriting, deleting, or shortening the retention period until it expires.',
            optionReasons: [
              'Correct: Compliance mode enforces strict WORM immutability even against the root user.',
              'Incorrect: Users with s3:BypassGovernanceRetention permission can override Governance mode.',
              'Incorrect: Bucket policies can be modified by root or privileged IAM admins.',
              'Incorrect: S3 Object Lock requires Versioning enabled and Standard-IA provides no immutability.',
            ],
            examTrap:
              'Compliance mode = even root cannot override; Governance mode = privileged IAM users can bypass.',
            docLabel: 'Amazon S3 Object Lock',
            docUrl: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html',
          },
        ],
      },
    ];
  }

  return [];
}

/**
 * Maps generic search URLs to canonical vendor documentation pages based on vendor & topic keywords.
 */
export function resolveCanonicalDocCitation(
  vendor: string,
  question: Question
): { docUrl: string; docLabel: string; upgraded: boolean } {
  const existing = question.docUrl || '';
  // Keep already-canonical non-search URLs
  if (
    existing.startsWith('https://') &&
    !existing.includes('search?q=') &&
    !existing.includes('google.com/search')
  ) {
    return { docUrl: existing, docLabel: question.docLabel, upgraded: false };
  }

  const text = `${question.prompt} ${question.explanation}`.toLowerCase();
  const v = vendor.toLowerCase();

  if (v.includes('microsoft')) {
    if (text.includes('entra') || text.includes('conditional access') || text.includes('rbac') || text.includes('pim')) {
      return { docUrl: 'https://learn.microsoft.com/en-us/entra/identity/', docLabel: 'Microsoft Entra ID Docs', upgraded: true };
    }
    if (text.includes('vnet') || text.includes('nsg') || text.includes('peering') || text.includes('private endpoint') || text.includes('load balancer')) {
      return { docUrl: 'https://learn.microsoft.com/en-us/azure/networking/', docLabel: 'Azure Networking Docs', upgraded: true };
    }
    if (text.includes('storage') || text.includes('blob') || text.includes('sas') || text.includes('file share')) {
      return { docUrl: 'https://learn.microsoft.com/en-us/azure/storage/', docLabel: 'Azure Storage Docs', upgraded: true };
    }
    if (text.includes('monitor') || text.includes('log analytics') || text.includes('backup') || text.includes('recovery services')) {
      return { docUrl: 'https://learn.microsoft.com/en-us/azure/azure-monitor/', docLabel: 'Azure Monitor & Continuity Docs', upgraded: true };
    }
    if (text.includes('aks') || text.includes('kubernetes') || text.includes('app service') || text.includes('vmss') || text.includes('virtual machine')) {
      return { docUrl: 'https://learn.microsoft.com/en-us/azure/virtual-machines/', docLabel: 'Azure Compute Docs', upgraded: true };
    }
    return { docUrl: 'https://learn.microsoft.com/en-us/azure/', docLabel: 'Microsoft Learn Azure Docs', upgraded: true };
  }

  if (v.includes('aws')) {
    if (text.includes('iam') || text.includes('kms') || text.includes('sts') || text.includes('scp') || text.includes('cognito')) {
      return { docUrl: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/', docLabel: 'AWS IAM & Security Docs', upgraded: true };
    }
    if (text.includes('vpc') || text.includes('subnet') || text.includes('transit gateway') || text.includes('route 53') || text.includes('cloudfront')) {
      return { docUrl: 'https://docs.aws.amazon.com/vpc/latest/userguide/', docLabel: 'Amazon VPC & Networking Docs', upgraded: true };
    }
    if (text.includes('s3') || text.includes('efs') || text.includes('ebs') || text.includes('glacier')) {
      return { docUrl: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/', docLabel: 'AWS Storage Docs', upgraded: true };
    }
    if (text.includes('rds') || text.includes('aurora') || text.includes('dynamodb') || text.includes('redshift')) {
      return { docUrl: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/', docLabel: 'AWS Database Docs', upgraded: true };
    }
    if (text.includes('lambda') || text.includes('sqs') || text.includes('sns') || text.includes('ecs') || text.includes('eks')) {
      return { docUrl: 'https://docs.aws.amazon.com/lambda/latest/dg/', docLabel: 'AWS Serverless & Containers Docs', upgraded: true };
    }
    return { docUrl: 'https://docs.aws.amazon.com/', docLabel: 'AWS Official Documentation', upgraded: true };
  }

  if (v.includes('google')) {
    if (text.includes('iam') || text.includes('service account') || text.includes('kms')) {
      return { docUrl: 'https://cloud.google.com/iam/docs', docLabel: 'Google Cloud IAM Docs', upgraded: true };
    }
    if (text.includes('gke') || text.includes('kubernetes') || text.includes('cloud run')) {
      return { docUrl: 'https://cloud.google.com/kubernetes-engine/docs', docLabel: 'Google Kubernetes Engine Docs', upgraded: true };
    }
    if (text.includes('vpc') || text.includes('firewall') || text.includes('load balanc')) {
      return { docUrl: 'https://cloud.google.com/vpc/docs', docLabel: 'Google Cloud VPC Docs', upgraded: true };
    }
    return { docUrl: 'https://cloud.google.com/docs', docLabel: 'Google Cloud Documentation', upgraded: true };
  }

  if (v.includes('kubernetes') || v.includes('cncf') || v.includes('linux foundation')) {
    if (text.includes('networkpolicy') || text.includes('ingress') || text.includes('service') || text.includes('coredns')) {
      return { docUrl: 'https://kubernetes.io/docs/concepts/services-networking/', docLabel: 'Kubernetes Networking Docs', upgraded: true };
    }
    if (text.includes('etcd') || text.includes('rbac') || text.includes('kubeadm') || text.includes('scheduler')) {
      return { docUrl: 'https://kubernetes.io/docs/tasks/administer-cluster/', docLabel: 'Kubernetes Cluster Admin Docs', upgraded: true };
    }
    return { docUrl: 'https://kubernetes.io/docs/home/', docLabel: 'Kubernetes Official Docs', upgraded: true };
  }

  if (v.includes('cisco')) {
    return { docUrl: 'https://www.cisco.com/c/en/us/support/docs/index.html', docLabel: 'Cisco Technical Documentation', upgraded: true };
  }
  if (v.includes('comptia')) {
    return { docUrl: 'https://www.comptia.org/certifications', docLabel: 'CompTIA Exam Objectives', upgraded: true };
  }
  if (v.includes('isc2')) {
    return { docUrl: 'https://www.isc2.org/certifications', docLabel: 'ISC2 Exam Outline Reference', upgraded: true };
  }
  if (v.includes('hashicorp')) {
    return { docUrl: 'https://developer.hashicorp.com/docs', docLabel: 'HashiCorp Developer Docs', upgraded: true };
  }
  if (v.includes('salesforce')) {
    return { docUrl: 'https://help.salesforce.com/', docLabel: 'Salesforce Official Help Docs', upgraded: true };
  }
  if (v.includes('okta')) {
    return { docUrl: 'https://help.okta.com/', docLabel: 'Okta Product Documentation', upgraded: true };
  }
  if (v.includes('snowflake')) {
    return { docUrl: 'https://docs.snowflake.com/', docLabel: 'Snowflake Documentation', upgraded: true };
  }
  if (v.includes('databricks')) {
    return { docUrl: 'https://docs.databricks.com/', docLabel: 'Databricks Documentation', upgraded: true };
  }
  if (v.includes('palo alto')) {
    return { docUrl: 'https://docs.paloaltonetworks.com/', docLabel: 'Palo Alto Networks TechDocs', upgraded: true };
  }
  if (v.includes('redhat') || v.includes('red hat')) {
    return { docUrl: 'https://docs.redhat.com/', docLabel: 'Red Hat Product Documentation', upgraded: true };
  }

  return { docUrl: existing || 'https://learn.microsoft.com/', docLabel: question.docLabel || `${vendor} Reference`, upgraded: false };
}

/**
 * Auto-synthesizes high-yield SM-2 flashcards for courses that have fewer than `targetMin` cards,
 * drawing from multi-select questions and top blueprint domains so no course has a thin deck.
 */
export function synthesizeMissingFlashcards(
  track: ExamTrack,
  targetMin = 15
): { flashcards: Flashcard[]; synthesizedCount: number } {
  if (track.flashcards.length >= targetMin || track.questions.length === 0) {
    return { flashcards: track.flashcards, synthesizedCount: 0 };
  }

  const needed = targetMin - track.flashcards.length;
  const existingFronts = new Set(
    track.flashcards.map((f) => f.front.trim().toLowerCase().slice(0, 60))
  );

  // Prioritize multi-select questions first, then spread across domains
  const prioritized = [
    ...track.questions.filter((q) => q.multiSelect),
    ...track.questions.filter((q) => !q.multiSelect),
  ];

  const added: Flashcard[] = [];
  const seenDomains = new Map<string, number>();

  for (const q of prioritized) {
    if (added.length >= needed) break;
    const promptKey = q.prompt.trim().toLowerCase().slice(0, 60);
    if (existingFronts.has(promptKey)) continue;

    // Keep balanced domain spread (max 4 synthesized per domain unless short)
    const dCount = seenDomains.get(q.domainId) ?? 0;
    if (dCount >= 4 && prioritized.length > needed * 2) continue;

    const correctTexts = q.correctIndices
      .map((i) => q.options[i])
      .filter(Boolean);
    if (correctTexts.length === 0) continue;

    existingFronts.add(promptKey);
    seenDomains.set(q.domainId, dCount + 1);

    const frontText =
      q.prompt.length > 220 ? `${q.prompt.slice(0, 217).trim()}...` : q.prompt;
    added.push({
      id: `${track.id}-fc-synth-${added.length + 1}`,
      examId: track.id,
      domainId: q.domainId,
      front: frontText,
      back: `${correctTexts.join(' + ')} — ${q.explanation.slice(0, 260)}`,
      nuance: q.examTrap || 'Check scope, constraints, and least-privilege rules carefully.',
    });
  }

  return {
    flashcards: [...track.flashcards, ...added],
    synthesizedCount: added.length,
  };
}
