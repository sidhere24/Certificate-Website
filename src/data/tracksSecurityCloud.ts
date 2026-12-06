import type { ExamTrack } from '../types';

export const SECURITY_PLUS_TRACK: ExamTrack = {
  id: 'sy0-701',
  code: 'SY0-701',
  title: 'CompTIA Security+ (SY0-701)',
  shortTitle: 'CompTIA Security+',
  vendor: 'CompTIA',
  level: 'Associate',
  retakeFeeUsd: 404,
  officialQuestionCount: 90,
  officialDurationMinutes: 90,
  blueprintDate: '2026 Current',
  passMark: {
    kind: 'scaled_900',
    publishedValue: 750,
    referencePct: 70,
    label: '750 / 900 (scaled · 70% ref)',
    explanation:
      'CompTIA publishes 750/900 on a non-linear scaled curve (100–900). 750/900 is NOT 83% raw; CertForge reports your 900-scale equivalent honestly and evaluates readiness against a 70% reference benchmark.',
  },
  summary:
    'Five security domains covering Zero Trust architecture, threats and vulnerabilities, security operations, incident response, cryptography, and governance/risk/compliance.',
  domains: [
    {
      id: 'sec-d1',
      code: 'D1',
      name: 'General Security Concepts',
      weightPct: 12,
      summary: 'CIA triad, Zero Trust control/data planes, PKI, hashing, and change management.',
    },
    {
      id: 'sec-d2',
      code: 'D2',
      name: 'Threats, Vulnerabilities & Mitigations',
      weightPct: 22,
      summary: 'Social engineering, supply chain attacks, SQLi/XSS, privilege escalation, and hardening.',
    },
    {
      id: 'sec-d3',
      code: 'D3',
      name: 'Security Architecture',
      weightPct: 18,
      summary: 'Segmentation, SD-WAN, SASE, microsegmentation, air-gapped networks, and HA resilience.',
    },
    {
      id: 'sec-d4',
      code: 'D4',
      name: 'Security Operations',
      weightPct: 28,
      summary: 'SIEM/SOAR, EDR, vulnerability scanning, digital forensics, and incident response lifecycle.',
    },
    {
      id: 'sec-d5',
      code: 'D5',
      name: 'Security Program Management',
      weightPct: 20,
      summary: 'Risk registers, ALE = SLE × ARO, third-party vendor assessments, and compliance audits.',
    },
  ],
  lessons: [
    {
      id: 'sec-l1',
      examId: 'sy0-701',
      domainId: 'sec-d1',
      code: '1.2',
      title: 'Zero Trust Control Plane vs Data Plane & PKI Verification',
      estMinutes: 11,
      overview:
        'Separate Policy Engine / Policy Administrator (Control Plane) from Policy Enforcement Point (Data Plane), and distinguish OCSP stapling from CRLs.',
      diagramType: 'zero-trust',
      sections: [
        {
          heading: 'Zero Trust Planes (NIST SP 800-207)',
          body: 'Zero Trust eliminates implicit network trust. Every request is intercepted by the Policy Enforcement Point (PEP) on the Data Plane, which consults the Policy Engine and Policy Administrator on the Control Plane using adaptive identity, device posture, and threat telemetry.',
          keyPoints: [
            'Control Plane = Adaptive Identity + Threat Scope + Policy Engine + Policy Administrator.',
            'Data Plane = Implicit Trust Zone + Subject/System + Policy Enforcement Point (PEP).',
            'OCSP Stapling lets the web server attach a CA-signed timestamped revocation status during the TLS handshake, preventing privacy leaks to the CA.',
          ],
        },
      ],
      examTrap:
        'A VPN gateway alone is perimeter security, NOT Zero Trust—Zero Trust evaluates every session per-resource regardless of network location.',
      docLabel: 'NIST SP 800-207: Zero Trust Architecture',
      docUrl: 'https://csrc.nist.gov/pubs/sp/800/207/final',
    },
  ],
  questions: [
    {
      id: 'sec-q1',
      examId: 'sy0-701',
      domainId: 'sec-d4',
      prompt:
        'A SOC analyst detects an active ransomware beacon communicating from a finance workstation to an external C2 domain. According to the NIST Incident Response lifecycle, what is the IMMEDIATE next step after confirming the infection?',
      options: [
        'Containment — isolate the workstation from the network via EDR while preserving volatile RAM',
        'Eradication — immediately wipe and reimage the workstation before collecting logs',
        'Lessons Learned — schedule a post-incident review with leadership',
        'Recovery — restore the user files from yesterday’s backup onto the infected host',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Containment stops lateral spread immediately while preserving volatile forensic evidence (memory, active sockets) prior to eradication and recovery.',
      optionReasons: [
        'Correct: Network isolation halts lateral movement without destroying volatile memory evidence needed for root-cause analysis.',
        'Wrong: Wiping prematurely destroys forensic artifacts and risks missing other compromised hosts.',
        'Wrong: Lessons Learned occurs after Recovery, not during an active outbreak.',
        'Wrong: Restoring backups onto an uncontained, still-infected machine immediately re-encrypts the restored files.',
      ],
      examTrap: 'Order of Volatility: capture RAM/network state BEFORE powering off or reimaging.',
      docLabel: 'NIST SP 800-61: Incident Handling Guide',
      docUrl: 'https://csrc.nist.gov/pubs/sp/800/61/r2/final',
    },
    {
      id: 'sec-q2',
      examId: 'sy0-701',
      domainId: 'sec-d2',
      prompt:
        'A web developer discovers that attackers extracted customer password hashes by submitting `\' OR 1=1--` into a login field. Which TWO controls remediate and defend against this attack in depth? (Select TWO)',
      options: [
        'Replace string-concatenated SQL with parameterized queries (prepared statements)',
        'Enforce strict server-side input validation and least-privilege database accounts',
        'Encode HTML output with Content-Security-Policy headers only',
        'Switch the web server from TLS 1.2 to TLS 1.3',
      ],
      correctIndices: [0, 1],
      multiSelect: true,
      difficulty: 1,
      explanation:
        'Parameterized queries separate SQL code from untrusted user data, while server-side validation and least-privilege DB roles limit blast radius.',
      optionReasons: [
        'Correct: Prepared statements treat user input strictly as literal data, neutralizing SQL injection.',
        'Correct: Server-side allow-list validation and least-privilege DB credentials provide defense in depth.',
        'Wrong: CSP and HTML encoding mitigate Cross-Site Scripting (XSS), not SQL injection.',
        'Wrong: TLS encrypts traffic in transit; attackers happily send SQL injection payloads inside TLS 1.3.',
      ],
      examTrap: 'SQLi -> Parameterized queries. XSS -> Output encoding + CSP. Never mix the two on SY0-701.',
      docLabel: 'OWASP SQL Injection Prevention',
      docUrl: 'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html',
    },
    {
      id: 'sec-q3',
      examId: 'sy0-701',
      domainId: 'sec-d5',
      prompt:
        'An application server valued at $80,000 has a 25% Exposure Factor (EF) for a localized flood expected to occur once every 4 years (ARO = 0.25). What is the Annualized Loss Expectancy (ALE)?',
      options: ['$5,000', '$20,000', '$10,000', '$80,000'],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'SLE = Asset Value × EF = $80,000 × 0.25 = $20,000. ALE = SLE × ARO = $20,000 × 0.25 = $5,000 per year.',
      optionReasons: [
        'Correct: SLE ($20,000) multiplied by ARO (0.25) equals $5,000 ALE.',
        'Wrong: $20,000 is the Single Loss Expectancy (SLE), before multiplying by ARO.',
        'Wrong: Miscalculated ARO as 0.5 instead of 0.25.',
        'Wrong: $80,000 is the full Asset Value.',
      ],
      examTrap: 'Always write both formulas: SLE = AV × EF, then ALE = SLE × ARO.',
      docLabel: 'Quantitative Risk Analysis',
      docUrl: 'https://www.comptia.org/certifications/security',
    },
    {
      id: 'sec-q4',
      examId: 'sy0-701',
      domainId: 'sec-d3',
      prompt:
        'In a Zero Trust Architecture, which component sits on the Data Plane and actively allows, monitors, or terminates connections between a subject and an enterprise resource?',
      options: [
        'Policy Enforcement Point (PEP)',
        'Policy Engine (PE)',
        'Certificate Authority (CA)',
        'Security Information and Event Management (SIEM)',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'The Policy Enforcement Point (PEP) sits directly in the Data Plane path, enforcing allow/deny decisions received from the Control Plane Policy Administrator.',
      optionReasons: [
        'Correct: PEP lives on the Data Plane and gates every connection.',
        'Wrong: Policy Engine resides on the Control Plane to calculate trust scores and grant decisions.',
        'Wrong: A CA issues certificates as an external identity input, not the Data Plane enforcement gate.',
        'Wrong: SIEM ingests telemetry logs; it is not the inline Zero Trust Data Plane gate.',
      ],
      examTrap: 'Control Plane decides (PE + PA). Data Plane enforces (PEP).',
      docLabel: 'NIST Zero Trust Logical Components',
      docUrl: 'https://csrc.nist.gov/pubs/sp/800/207/final',
    },
    {
      id: 'sec-q5',
      examId: 'sy0-701',
      domainId: 'sec-d1',
      prompt:
        'Which asymmetric key exchange mechanism ensures that even if a server’s long-term TLS private key is stolen next year, past recorded HTTPS sessions cannot be decrypted?',
      options: [
        'Ephemeral Diffie-Hellman (ECDHE) providing Perfect Forward Secrecy',
        'Static RSA key exchange with 4096-bit keys',
        'AES-256-ECB symmetric encryption',
        'SHA-256 hashing with a static pepper',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'ECDHE generates unique, temporary session keys for every TLS handshake and discards them afterward, guaranteeing Perfect Forward Secrecy (PFS).',
      optionReasons: [
        'Correct: Ephemeral Diffie-Hellman provides Perfect Forward Secrecy so past captures stay undecryptable.',
        'Wrong: Static RSA derives session keys from the long-term private key—compromising it decrypts all recorded traffic.',
        'Wrong: ECB is an insecure symmetric mode and does not perform key exchange.',
        'Wrong: SHA-256 is a one-way hash function, not session encryption.',
      ],
      examTrap: 'Look for the "E" (Ephemeral) in DHE / ECDHE whenever Perfect Forward Secrecy is tested.',
      docLabel: 'TLS 1.3 & Forward Secrecy',
      docUrl: 'https://datatracker.ietf.org/doc/html/rfc8446',
    },
  ],
  flashcards: [
    {
      id: 'sec-fc1',
      examId: 'sy0-701',
      domainId: 'sec-d5',
      front: 'Write the quantitative risk formulas for SLE and ALE.',
      back: 'SLE = Asset Value (AV) × Exposure Factor (EF). ALE = SLE × Annualized Rate of Occurrence (ARO).',
      nuance: 'A safeguard is only cost-effective if its annual cost is lower than the ALE reduction it provides.',
    },
    {
      id: 'sec-fc2',
      examId: 'sy0-701',
      domainId: 'sec-d1',
      front: 'Which Zero Trust component sits on the Data Plane vs Control Plane?',
      back: 'Data Plane: Policy Enforcement Point (PEP). Control Plane: Policy Engine (PE) and Policy Administrator (PA).',
      nuance: 'PEP never makes independent trust calculations; it enforces PA instructions.',
    },
    {
      id: 'sec-fc3',
      examId: 'sy0-701',
      domainId: 'sec-d4',
      front: 'What is the difference between SIEM and SOAR?',
      back: 'SIEM aggregates, correlates, and alerts on logs; SOAR executes automated playbooks to contain/remediate threats.',
      nuance: 'On SY0-701, "automated playbook / isolate host automatically" signals SOAR.',
    },
  ],
  labs: [
    {
      id: 'sec-lab1',
      examId: 'sy0-701',
      domainId: 'sec-d4',
      title: 'Contain Active C2 Beacon & Preserve Evidence',
      estMinutes: 5,
      environment: 'SOC Response Console · Host: FIN-WKSTN-042',
      incidentBrief:
        'EDR flagged outbound beacon traffic from PID 4128 on FIN-WKSTN-042 to 198.51.100.77:443. Contain the threat without losing volatile memory artifacts.',
      expectedOutcome:
        'Capture volatile network sockets/memory and network-isolate the endpoint via EDR.',
      steps: [
        {
          id: 'sec-l1-s1',
          title: 'Step 1: Isolate host while preserving RAM',
          objective: 'Stop C2 communication immediately without rebooting or wiping volatile memory.',
          hint: 'Use EDR network containment so forensic RAM acquisition can proceed over the management channel.',
          options: [
            {
              id: 'o1',
              command: 'edr-cli host isolate --hostname FIN-WKSTN-042 --preserve-mgmt-channel',
              output:
                'Host FIN-WKSTN-042 isolated from LAN/Internet.\nC2 socket 198.51.100.77:443 severed.\nVolatile memory intact for live acquisition.',
              isCorrect: true,
              feedback:
                'Correct containment: lateral spread is stopped immediately while forensic memory remains intact.',
            },
            {
              id: 'o2',
              command: 'edr-cli host shutdown --force --hostname FIN-WKSTN-042',
              output:
                'Host powered off. WARNING: Volatile RAM keys and in-memory payload lost permanently.',
              isCorrect: false,
              feedback:
                'Powering off destroys volatile memory (encryption keys, injected shellcode, active sockets). Isolate first!',
            },
          ],
        },
      ],
    },
  ],
};

export const GCP_PCA_TRACK: ExamTrack = {
  id: 'gcp-pca',
  code: 'GCP-PCA',
  title: 'Google Cloud Professional Cloud Architect',
  shortTitle: 'GCP Cloud Architect',
  vendor: 'Google Cloud',
  level: 'Professional',
  retakeFeeUsd: 200,
  officialQuestionCount: 50,
  officialDurationMinutes: 120,
  blueprintDate: '2026 Current',
  passMark: {
    kind: 'unpublished',
    publishedValue: null,
    referencePct: 70,
    label: 'Unpublished (70% reference)',
    explanation:
      'Google Cloud does not publish an official numerical pass mark. CertForge states this plainly and evaluates readiness against a 70% weighted reference benchmark.',
  },
  summary:
    'Design enterprise-grade Google Cloud solutions across Shared VPC, Cloud Interconnect, GKE, BigQuery, Cloud Spanner, IAM Organization Policies, and SRE reliability.',
  domains: [
    {
      id: 'gcp-d1',
      code: 'D1',
      name: 'Design & Plan Cloud Architecture',
      weightPct: 24,
      summary: 'Resource hierarchy, Shared VPC vs VPC Peering, hybrid connectivity, and database selection.',
    },
    {
      id: 'gcp-d2',
      code: 'D2',
      name: 'Manage & Provision Infrastructure',
      weightPct: 20,
      summary: 'Terraform/IaC, Cloud Build, GKE Autopilot vs Standard, and global load balancing.',
    },
    {
      id: 'gcp-d3',
      code: 'D3',
      name: 'Design for Security & Compliance',
      weightPct: 26,
      summary: 'VPC Service Controls, Workload Identity Federation, KMS/CMEK, and Org Policies.',
    },
    {
      id: 'gcp-d4',
      code: 'D4',
      name: 'Ensure Solution Reliability',
      weightPct: 30,
      summary: 'SLOs/error budgets, Cloud Monitoring/Trace, regional MIGs, and DR patterns.',
    },
  ],
  lessons: [
    {
      id: 'gcp-l1',
      examId: 'gcp-pca',
      domainId: 'gcp-d3',
      code: '3.1',
      title: 'VPC Service Controls & Workload Identity Federation',
      estMinutes: 12,
      overview:
        'Prevent data exfiltration from BigQuery and Cloud Storage even if IAM credentials are stolen, and eliminate JSON service account keys completely.',
      diagramType: 'gcp-iam-mesh',
      sections: [
        {
          heading: 'Why IAM alone cannot stop data exfiltration',
          body: 'If a malicious insider or leaked token has bigquery.dataViewer, IAM permits them to copy data to an external personal GCP project. VPC Service Controls draws a service perimeter around sensitive projects so Google APIs reject requests originating outside authorized VPCs or Access Context Manager levels.',
          keyPoints: [
            'VPC Service Controls protects managed Google APIs (GCS, BigQuery, Spanner) against exfiltration.',
            'Workload Identity Federation exchanges external OIDC/SAML tokens (GitHub Actions, AWS, Azure) for short-lived GCP tokens—zero JSON keys to rotate.',
          ],
        },
      ],
      examTrap:
        'Firewalls block VM-to-VM network packets; VPC Service Controls blocks data exfiltration across Google managed APIs like BigQuery and Cloud Storage.',
      docLabel: 'Google Cloud: VPC Service Controls',
      docUrl: 'https://cloud.google.com/vpc-service-controls/docs/overview',
    },
  ],
  questions: [
    {
      id: 'gcp-q1',
      examId: 'gcp-pca',
      domainId: 'gcp-d1',
      prompt:
        'A global fintech requires a relational SQL database with strong external consistency across North America and Europe, horizontal write scaling beyond 100 TB, and 99.999% availability. Which Google Cloud database should you choose?',
      options: ['Cloud Spanner', 'Cloud SQL for PostgreSQL', 'Firestore in Native mode', 'BigQuery'],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Cloud Spanner is Google Cloud’s globally distributed relational database offering ANSI SQL, horizontal write scaling, external consistency (TrueTime), and 99.999% multi-region SLA.',
      optionReasons: [
        'Correct: Only Cloud Spanner combines relational ACID SQL, global horizontal write scaling, and 99.999% availability.',
        'Wrong: Cloud SQL scales vertically for writes and is regional, not globally distributed active-active.',
        'Wrong: Firestore is a NoSQL document database, not relational SQL.',
        'Wrong: BigQuery is an analytical OLAP data warehouse, not a transactional OLTP database.',
      ],
      examTrap: 'Global + Relational SQL + Horizontal Writes + 99.999% SLA = Cloud Spanner every single time.',
      docLabel: 'Google Cloud: Cloud Spanner overview',
      docUrl: 'https://cloud.google.com/spanner/docs/overview',
    },
    {
      id: 'gcp-q2',
      examId: 'gcp-pca',
      domainId: 'gcp-d3',
      prompt:
        'A regulated bank wants to guarantee that BigQuery datasets in its production project cannot be copied into an employee’s personal GCP project even if the employee holds valid IAM BigQuery read roles. Which control solves this?',
      options: [
        'Configure a VPC Service Controls perimeter around the production project and BigQuery API',
        'Create a VPC Firewall egress rule blocking TCP 443 to 0.0.0.0/0',
        'Switch the BigQuery dataset to Customer-Managed Encryption Keys (CMEK)',
        'Use Cloud Armor on the external HTTPS load balancer',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'VPC Service Controls establishes a context-aware API perimeter preventing managed data services like BigQuery and GCS from exporting data outside approved projects.',
      optionReasons: [
        'Correct: VPC Service Controls explicitly blocks API-level data exfiltration to untrusted projects.',
        'Wrong: VPC firewalls only filter VM traffic, not a user invoking BigQuery APIs from their laptop.',
        'Wrong: CMEK controls encryption at rest, but any principal authorized to read can still export decrypted rows.',
        'Wrong: Cloud Armor protects external load balancers against DDoS/WAF attacks, not internal BigQuery exfiltration.',
      ],
      examTrap: 'Any GCP scenario mentioning "prevent data exfiltration from GCS or BigQuery" points straight to VPC Service Controls.',
      docLabel: 'VPC Service Controls Overview',
      docUrl: 'https://cloud.google.com/vpc-service-controls/docs/overview',
    },
    {
      id: 'gcp-q3',
      examId: 'gcp-pca',
      domainId: 'gcp-d4',
      prompt:
        'Your GitHub Actions CI/CD pipeline currently uses a long-lived JSON service account key stored as a secret to deploy to Cloud Run. Security audits flagged the static key as high risk. What is the Google-recommended replacement?',
      options: [
        'Configure Workload Identity Federation so GitHub OIDC tokens impersonate a least-privilege GCP service account with short-lived credentials',
        'Rotate the JSON service account key manually every 90 days',
        'Grant the allAuthenticatedUsers group Cloud Run Admin temporarily during builds',
        'Store the JSON key inside a public Cloud Storage bucket encrypted with Base64',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Workload Identity Federation eliminates exported JSON private keys entirely by exchanging GitHub’s short-lived OIDC JWT for temporary GCP credentials.',
      optionReasons: [
        'Correct: Keyless OIDC token exchange removes static credential leakage risk completely.',
        'Wrong: Rotating static keys reduces exposure window but still leaves long-lived exported secrets.',
        'Wrong: allAuthenticatedUsers includes every Google account on the Internet!',
        'Wrong: Base64 is encoding, not encryption, and exposes credentials publicly.',
      ],
      examTrap: 'Never choose static JSON service account keys when Workload Identity Federation is an option.',
      docLabel: 'Workload Identity Federation',
      docUrl: 'https://cloud.google.com/iam/docs/workload-identity-federation',
    },
    {
      id: 'gcp-q4',
      examId: 'gcp-pca',
      domainId: 'gcp-d2',
      prompt:
        'A central networking team must manage all subnets, firewall rules, and Cloud Interconnect connections in one host project while letting 25 product teams deploy VMs and GKE clusters in isolated service projects. Which topology fits?',
      options: [
        'Shared VPC with one Host Project and 25 attached Service Projects',
        'Full-mesh VPC Network Peering across all 26 projects',
        'One single monolithic GCP project with 25 custom IAM roles',
        'Cloud VPN tunnels linking every project to every other project',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Shared VPC centralizes IP management, subnets, and firewall governance in a single Host Project while keeping IAM, billing, and quotas cleanly isolated per Service Project.',
      optionReasons: [
        'Correct: Shared VPC is purpose-built for centralized network governance with decentralized team projects.',
        'Wrong: VPC peering hits quota limits (25 peers) and decentralizes firewall/IP governance across 26 teams.',
        'Wrong: A single project violates blast-radius isolation and billing boundaries.',
        'Wrong: Cloud VPN adds latency, cost, and unnecessary overhead for internal GCP projects.',
      ],
      examTrap: 'Centralized network team + isolated app projects = Shared VPC. Independent orgs merging = VPC Peering.',
      docLabel: 'Google Cloud Shared VPC',
      docUrl: 'https://cloud.google.com/vpc/docs/shared-vpc',
    },
  ],
  flashcards: [
    {
      id: 'gcp-fc1',
      examId: 'gcp-pca',
      domainId: 'gcp-d1',
      front: 'Shared VPC vs VPC Network Peering — when do you choose each?',
      back: 'Shared VPC: centralized networking team managing subnets for multiple teams in ONE organization. VPC Peering: decentralized network admins or connecting two DIFFERENT organizations.',
      nuance: 'VPC Network Peering is non-transitive.',
    },
    {
      id: 'gcp-fc2',
      examId: 'gcp-pca',
      domainId: 'gcp-d3',
      front: 'How does VPC Service Controls differ from VPC Firewall Rules?',
      back: 'VPC Firewalls filter VM network traffic (IP/port); VPC Service Controls creates a data-exfiltration perimeter around managed Google APIs (GCS, BigQuery, Spanner).',
      nuance: 'Always pair VPC SC with Access Context Manager for context-aware ingress.',
    },
  ],
  labs: [
    {
      id: 'gcp-lab1',
      examId: 'gcp-pca',
      domainId: 'gcp-d3',
      title: 'Enforce Keyless Service Account Policy (gcloud CLI)',
      estMinutes: 4,
      environment: 'Google Cloud Shell · Org: fincorp-org',
      incidentBrief:
        'Security wants to block developers from creating any new downloadable JSON service account keys across the production folder.',
      expectedOutcome: 'Enforce the iam.disableServiceAccountKeyCreation Organization Policy constraint.',
      steps: [
        {
          id: 'gcp-l1-s1',
          title: 'Step 1: Enforce Organization Policy constraint',
          objective: 'Disable JSON service account key creation on folder 88429103.',
          hint: 'Use gcloud resource-manager org-policies enable-enforce with iam.disableServiceAccountKeyCreation.',
          options: [
            {
              id: 'o1',
              command:
                'gcloud resource-manager org-policies enable-enforce constraints/iam.disableServiceAccountKeyCreation --folder=88429103',
              output:
                'Policy updated for folder 88429103.\nconstraint: constraints/iam.disableServiceAccountKeyCreation\nbooleanPolicy: { enforced: true }',
              isCorrect: true,
              feedback:
                'New static JSON keys are now blocked at the Organization Policy layer across all projects in the folder.',
            },
            {
              id: 'o2',
              command: 'gcloud iam service-accounts disable prod-ci@fincorp.iam.gserviceaccount.com',
              output:
                'WARNING: Production CI/CD jobs failed immediately; other service accounts can still create JSON keys.',
              isCorrect: false,
              feedback:
                'Disabling one service account causes an outage without enforcing the organization-wide keyless guardrail.',
            },
          ],
        },
      ],
    },
  ],
};

export const CKA_TRACK: ExamTrack = {
  id: 'cka',
  code: 'CKA',
  title: 'Certified Kubernetes Administrator (CKA)',
  shortTitle: 'Kubernetes Admin (CKA)',
  vendor: 'CNCF',
  level: 'Professional',
  retakeFeeUsd: 395,
  officialQuestionCount: 17,
  officialDurationMinutes: 120,
  blueprintDate: '2026 Current',
  passMark: {
    kind: 'percent',
    publishedValue: 66,
    referencePct: 66,
    label: '66% (published)',
    explanation:
      'The Linux Foundation / CNCF publishes a 66% passing threshold for the hands-on CKA exam. CertForge evaluates domain mastery directly against 66%.',
  },
  summary:
    'Master cluster architecture, etcd backup/restore, RBAC, scheduling, CNI networking & Ingress/Gateway API, persistent storage, and rapid CrashLoopBackOff / node troubleshooting.',
  domains: [
    {
      id: 'cka-d1',
      code: 'D1',
      name: 'Troubleshooting',
      weightPct: 30,
      summary: 'Diagnosing NotReady nodes, CrashLoopBackOff, CoreDNS, kubelet, and control-plane pods.',
    },
    {
      id: 'cka-d2',
      code: 'D2',
      name: 'Cluster Architecture & RBAC',
      weightPct: 25,
      summary: 'kubeadm upgrades, etcd snapshots, Role/ClusterRole bindings, and Kustomize/Helm.',
    },
    {
      id: 'cka-d3',
      code: 'D3',
      name: 'Services & Networking',
      weightPct: 20,
      summary: 'NetworkPolicies, Gateway API, CoreDNS, ClusterIP/NodePort/LoadBalancer.',
    },
    {
      id: 'cka-d4',
      code: 'D4',
      name: 'Workloads & Scheduling',
      weightPct: 15,
      summary: 'Deployments, HPA, taints/tolerations, affinity, and ResourceQuotas.',
    },
    {
      id: 'cka-d5',
      code: 'D5',
      name: 'Storage',
      weightPct: 10,
      summary: 'StorageClasses, dynamic provisioning, PV/PVC reclaim policies, and access modes.',
    },
  ],
  lessons: [
    {
      id: 'cka-l1',
      examId: 'cka',
      domainId: 'cka-d1',
      code: '1.1',
      title: 'Fast Triage for NotReady Nodes & Static Control-Plane Pods',
      estMinutes: 12,
      overview:
        'Follow a deterministic 90-second triage checklist when a node flips to NotReady or kube-apiserver refuses connections during the CKA exam.',
      diagramType: 'k8s-pod-lifecycle',
      sections: [
        {
          heading: 'Control-plane vs Worker node failures',
          body: 'Static pods on the control plane are managed directly by the kubelet reading manifests in /etc/kubernetes/manifests/. If kube-apiserver is down, kubectl will fail—inspect container logs directly via crictl ps -a and journalctl -u kubelet.',
          keyPoints: [
            'Worker NotReady: SSH to node → systemctl status kubelet → journalctl -u kubelet -xe.',
            'Broken static pod YAML in /etc/kubernetes/manifests/ silently fails to schedule—check kubelet logs.',
            'Always snapshot etcd with ETCDCTL_API=3 specifying --endpoints, --cacert, --cert, and --key.',
          ],
          commandSnippet:
            'ETCDCTL_API=3 etcdctl snapshot save /tmp/etcd-backup.db --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key',
        },
      ],
      examTrap:
        'When restoring an etcd snapshot with etcdutl snapshot restore --data-dir /var/lib/etcd-restored, you MUST also update hostPath.path in /etc/kubernetes/manifests/etcd.yaml to point to the new data-dir!',
      docLabel: 'Kubernetes Docs: Operating etcd clusters',
      docUrl: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
    },
  ],
  questions: [
    {
      id: 'cka-q1',
      examId: 'cka',
      domainId: 'cka-d1',
      prompt:
        'A worker node named node02 transitions to NotReady. SSHing into node02 reveals `systemctl is-active kubelet` returns `inactive (dead)` and `containerd` is running. What are the TWO fastest commands to diagnose and restore node02? (Select TWO)',
      options: [
        'Inspect `journalctl -u kubelet -n 50 --no-pager` for config or cert errors',
        'Run `systemctl enable --now kubelet` after fixing any configuration error',
        'Delete the node object with `kubectl delete node node02`',
        'Restart CoreDNS pods in the kube-system namespace',
      ],
      correctIndices: [0, 1],
      multiSelect: true,
      difficulty: 1,
      explanation:
        'When kubelet is inactive on a worker node, journalctl exposes why it stopped (often a bad flag or cert path), and enabling/starting kubelet restores node heartbeats.',
      optionReasons: [
        'Correct: journalctl reveals exact startup errors in /var/lib/kubelet/config.yaml or certificates.',
        'Correct: Starting and enabling kubelet immediately resumes node heartbeats to kube-apiserver.',
        'Wrong: Deleting the node object does not fix the dead kubelet daemon on the host.',
        'Wrong: CoreDNS handles cluster DNS, not node heartbeat registration.',
      ],
      examTrap: 'Never forget `enable` alongside `start` (`systemctl enable --now kubelet`) so the fix survives reboot.',
      docLabel: 'Troubleshoot Clusters — Kubernetes Docs',
      docUrl: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/',
    },
    {
      id: 'cka-q2',
      examId: 'cka',
      domainId: 'cka-d2',
      prompt:
        'You restored an etcd snapshot to `/var/lib/etcd-from-backup` using `etcdutl snapshot restore`. Ten seconds later, `kubectl get pods` still shows stale pre-restore objects. What step was missed?',
      options: [
        'Updating the hostPath volume path in `/etc/kubernetes/manifests/etcd.yaml` to `/var/lib/etcd-from-backup`',
        'Deleting and recreating the kube-scheduler deployment',
        'Flushing iptables rules on all worker nodes',
        'Running `kubeadm init` again on the control plane',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'Restoring to a new directory leaves the static etcd pod pointing at the old `/var/lib/etcd` hostPath until `/etc/kubernetes/manifests/etcd.yaml` is updated.',
      optionReasons: [
        'Correct: Updating etcd.yaml triggers kubelet to restart the static etcd pod against the restored data directory.',
        'Wrong: kube-scheduler reads from kube-apiserver, which reflects whatever etcd serves.',
        'Wrong: iptables rules do not hold cluster state.',
        'Wrong: kubeadm init overwrites the cluster instead of restoring the snapshot.',
      ],
      examTrap: 'Check BOTH the volume hostPath AND volumeMount in etcd.yaml—only change hostPath.path!',
      docLabel: 'Restoring an etcd cluster',
      docUrl: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
    },
    {
      id: 'cka-q3',
      examId: 'cka',
      domainId: 'cka-d3',
      prompt:
        'A NetworkPolicy selects pods with label `app: db` in namespace `prod` and specifies `policyTypes: ["Ingress"]` with an empty `ingress: []` rule. What is the effect on traffic?',
      options: [
        'All inbound traffic to `app: db` pods in `prod` is denied while outbound egress remains allowed',
        'All inbound AND outbound traffic for `app: db` pods is denied',
        'All inbound traffic from the same namespace is allowed by default',
        'The policy has no effect until a LoadBalancer service is attached',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'Once any NetworkPolicy selects a pod for Ingress, that pod becomes isolated for Ingress and only explicitly matched rules are permitted. Because Egress is not listed in policyTypes, egress stays unrestricted.',
      optionReasons: [
        'Correct: Empty ingress list with policyTypes: [Ingress] creates a default-deny-ingress rule while leaving egress open.',
        'Wrong: Egress is unaffected unless Egress is included in policyTypes.',
        'Wrong: NetworkPolicies isolate pods completely for listed directions—not even same-namespace traffic is allowed unless matched.',
        'Wrong: NetworkPolicies are enforced by the CNI plugin on pod traffic regardless of LoadBalancer services.',
      ],
      examTrap: 'Remember: a NetworkPolicy is namespace-scoped and only isolates the directions listed in policyTypes.',
      docLabel: 'Kubernetes Network Policies',
      docUrl: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
    },
    {
      id: 'cka-q4',
      examId: 'cka',
      domainId: 'cka-d4',
      prompt:
        'A team needs a monitoring DaemonSet pod to run on EVERY node in the cluster, including the control-plane node tainted with `node-role.kubernetes.io/control-plane:NoSchedule`. What must be added to the DaemonSet pod spec?',
      options: [
        'A toleration matching key `node-role.kubernetes.io/control-plane` with effect `NoSchedule`',
        'A `nodeSelector` set to `role: worker`',
        'A PodDisruptionBudget with `minAvailable: 100%`',
        'Setting `hostNetwork: true` on the container spec',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Taints repel pods unless the pod explicitly declares a matching toleration.',
      optionReasons: [
        'Correct: Matching toleration allows the scheduler to place the DaemonSet pod onto the tainted control-plane node.',
        'Wrong: nodeSelector for worker explicitly excludes the control-plane node.',
        'Wrong: PodDisruptionBudgets govern voluntary evictions, not scheduling past taints.',
        'Wrong: hostNetwork shares the host network namespace and does not bypass taints.',
      ],
      examTrap: 'A toleration ALLOWS scheduling onto a tainted node, it does not REQUIRE it (use nodeAffinity to require).',
      docLabel: 'Taints and Tolerations',
      docUrl: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
    },
  ],
  flashcards: [
    {
      id: 'cka-fc1',
      examId: 'cka',
      domainId: 'cka-d2',
      front: 'Where do Kubernetes static pod manifests live on a kubeadm control-plane node?',
      back: '/etc/kubernetes/manifests/ (monitored directly by kubelet).',
      nuance: 'Editing YAML files here automatically restarts the static pod without calling kubectl.',
    },
    {
      id: 'cka-fc2',
      examId: 'cka',
      domainId: 'cka-d3',
      front: 'Does a toleration force a Pod onto a tainted node?',
      back: 'No! A toleration only PERMITS scheduling onto the tainted node; pair it with nodeAffinity or nodeSelector to force placement.',
      nuance: 'Classic CKA scheduling distinction.',
    },
  ],
  labs: [
    {
      id: 'cka-lab1',
      examId: 'cka',
      domainId: 'cka-d1',
      title: 'Diagnose & Fix CrashLoopBackOff ConfigMap Typo (kubectl)',
      estMinutes: 5,
      environment: 'CKA Terminal · Context: k8s-prod-01 · Namespace: payments',
      incidentBrief:
        'Deployment `checkout-api` in namespace `payments` is stuck in `CreateContainerConfigError`. Identify the missing ConfigMap key and patch the deployment.',
      expectedOutcome: 'Inspect pod events, locate the mismatched ConfigMap name, and restore Running status.',
      steps: [
        {
          id: 'cka-l1-s1',
          title: 'Step 1: Inspect the failing pod events',
          objective: 'Find out why the container refuses to start.',
          hint: 'Use kubectl describe pod in namespace payments to inspect Events.',
          options: [
            {
              id: 'o1',
              command: 'kubectl -n payments describe pod -l app=checkout-api | tail -n 10',
              output:
                'Events:\n  Warning  Failed  12s (x4)  kubelet  Error: configmap "checkout-cfg" not found (available: "checkout-config")',
              isCorrect: true,
              feedback:
                'Exact root cause spotted in 2 seconds: the deployment references "checkout-cfg" instead of "checkout-config".',
            },
            {
              id: 'o2',
              command: 'kubectl -n payments logs -l app=checkout-api',
              output:
                'Error from server (BadRequest): container "api" in pod "checkout-api-6f7d" is waiting to start: CreateContainerConfigError',
              isCorrect: false,
              feedback:
                'Container logs are empty because the container never started; `kubectl describe pod` reveals the kubelet config error.',
            },
          ],
        },
        {
          id: 'cka-l1-s2',
          title: 'Step 2: Patch the Deployment ConfigMap reference',
          objective: 'Point envFrom.configMapRef.name to `checkout-config`.',
          hint: 'Patch the deployment template spec so Kubernetes rolls out healthy pods.',
          options: [
            {
              id: 'o1',
              command:
                'kubectl -n payments set env deploy/checkout-api --from=configmap/checkout-config && kubectl -n payments rollout status deploy/checkout-api',
              output:
                'deployment.apps/checkout-api env updated\ndeployment "checkout-api" successfully rolled out (2/2 Ready).',
              isCorrect: true,
              feedback:
                'Rollout succeeded cleanly with 2/2 Ready pods!',
            },
            {
              id: 'o2',
              command: 'kubectl -n payments delete pod -l app=checkout-api --force',
              output:
                'Pods recreated by ReplicaSet -> still stuck in CreateContainerConfigError.',
              isCorrect: false,
              feedback:
                'Deleting pods without fixing the Deployment template just spawns identical broken pods.',
            },
          ],
        },
      ],
    },
  ],
};

export const CCNA_TRACK: ExamTrack = {
  id: 'ccna-200-301',
  code: 'CCNA 200-301',
  title: 'Cisco Certified Network Associate (200-301)',
  shortTitle: 'Cisco CCNA',
  vendor: 'Cisco',
  level: 'Associate',
  retakeFeeUsd: 300,
  officialQuestionCount: 100,
  officialDurationMinutes: 120,
  blueprintDate: 'v1.1 (2026)',
  passMark: {
    kind: 'scaled_1000',
    publishedValue: 825,
    referencePct: 82,
    label: '825 / 1000 (scaled)',
    explanation:
      'Cisco reports a scaled score from 300 to 1000, typically requiring ~825/1000. CertForge evaluates domain mastery rigorously against an 82% benchmark.',
  },
  summary:
    'Master IPv4/IPv6 subnetting, VLAN trunking, Rapid PVST+, OSPF single-area routing, Administrative Distance, ACLs, NAT/PAT, and wireless/automation fundamentals.',
  domains: [
    {
      id: 'ccna-d1',
      code: 'D1',
      name: 'Network Fundamentals',
      weightPct: 20,
      summary: 'OSI/TCP-IP, IPv4/IPv6 subnetting, switching mechanics, and wireless channels.',
    },
    {
      id: 'ccna-d2',
      code: 'D2',
      name: 'Network Access',
      weightPct: 20,
      summary: '802.1Q VLAN trunks, native VLANs, EtherChannel (LACP), and Rapid Spanning Tree.',
    },
    {
      id: 'ccna-d3',
      code: 'D3',
      name: 'IP Connectivity',
      weightPct: 25,
      summary: 'Longest prefix match, Administrative Distance, OSPF neighbor states, and FHRP (HSRP).',
    },
    {
      id: 'ccna-d4',
      code: 'D4',
      name: 'IP Services & Security',
      weightPct: 25,
      summary: 'DHCP snooping, DAI, Port Security, Standard/Extended ACLs, and NAT/PAT.',
    },
    {
      id: 'ccna-d5',
      code: 'D5',
      name: 'Automation & Programmability',
      weightPct: 10,
      summary: 'REST APIs, JSON, Ansible vs Terraform, and Cisco Catalyst Center.',
    },
  ],
  lessons: [
    {
      id: 'ccna-l1',
      examId: 'ccna-200-301',
      domainId: 'ccna-d3',
      code: '3.1',
      title: 'Longest Prefix Match vs Administrative Distance vs Metric',
      estMinutes: 11,
      overview:
        'Never lose a CCNA routing table question again: learn the exact 3-stage tie-breaker order a Cisco router applies on every packet lookup.',
      diagramType: 'vlan-ospf',
      sections: [
        {
          heading: 'The strict Cisco forwarding hierarchy',
          body: 'Step 1 (Packet Forwarding): Longest Prefix Match ALWAYS wins—a /26 learned via RIP (AD 120) beats a /24 learned via OSPF (AD 110) or a /16 Static Route (AD 1). Step 2 (Route Installation): Only when two protocols advertise the EXACT SAME prefix length does the router compare Administrative Distance (Connected 0, Static 1, eBGP 20, EIGRP 90, OSPF 110, RIP 120).',
          keyPoints: [
            'Longest Prefix Match is ALWAYS checked first—never compare AD across different mask lengths!',
            'OSPF uses Cost (Reference Bandwidth / Interface Bandwidth) as its internal metric.',
          ],
          commandSnippet: 'R1# show ip route 10.10.20.45',
        },
      ],
      examTrap:
        'Students constantly pick Static (AD 1) for 10.10.0.0/16 over OSPF (AD 110) for 10.10.20.0/24—WRONG! /24 is a longer match than /16.',
      docLabel: 'Cisco: Route Selection in Cisco Routers',
      docUrl: 'https://www.cisco.com/c/en/us/support/docs/ip/enhanced-interior-gateway-routing-protocol-eigrp/8651-21.html',
    },
  ],
  questions: [
    {
      id: 'ccna-q1',
      examId: 'ccna-200-301',
      domainId: 'ccna-d3',
      prompt:
        'A Cisco router has three routes in its RIB: `S 10.20.0.0/16 [1/0]`, `O 10.20.4.0/24 [110/20]`, and `R 10.20.4.64/26 [120/2]`. Which route will the router use to forward a packet destined for `10.20.4.70`?',
      options: [
        'R 10.20.4.64/26 [120/2] because /26 is the longest prefix match',
        'S 10.20.0.0/16 [1/0] because Static has the lowest Administrative Distance (1)',
        'O 10.20.4.0/24 [110/20] because OSPF is preferred over RIP',
        'The router load-balances equally across OSPF and RIP',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        '10.20.4.70 falls inside 10.20.4.64/26 (.64–.127). Longest Prefix Match (/26 > /24 > /16) always takes precedence over Administrative Distance during packet forwarding.',
      optionReasons: [
        'Correct: /26 is the most specific prefix matching 10.20.4.70, so RIP wins despite AD 120.',
        'Wrong: AD is only compared when multiple routing protocols advertise the exact same prefix and mask.',
        'Wrong: /24 is less specific than /26.',
        'Wrong: Equal-cost load balancing requires identical prefix length, protocol, and metric.',
      ],
      examTrap: 'Longest prefix match ALWAYS overrides Administrative Distance.',
      docLabel: 'Cisco Route Selection',
      docUrl: 'https://www.cisco.com/c/en/us/support/docs/ip/enhanced-interior-gateway-routing-protocol-eigrp/8651-21.html',
    },
    {
      id: 'ccna-q2',
      examId: 'ccna-200-301',
      domainId: 'ccna-d2',
      prompt:
        'Two switches connected via an 802.1Q trunk report `%CDP-4-NATIVE_VLAN_MISMATCH` errors. Switch A has Native VLAN 10 and Switch B has Native VLAN 99. How does 802.1Q handle frames on the Native VLAN?',
      options: [
        '802.1Q transmits Native VLAN frames untagged, causing traffic from VLAN 10 on Switch A to leak into VLAN 99 on Switch B',
        '802.1Q encrypts Native VLAN frames with SHA-256 and drops mismatched tags',
        '802.1Q converts the link into an access port automatically',
        'Native VLAN frames receive double VLAN tags (Q-in-Q)',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'By default, IEEE 802.1Q sends Native VLAN frames untagged across the trunk. If both ends disagree on the Native VLAN ID, untagged frames cross-connect into the wrong VLAN.',
      optionReasons: [
        'Correct: Untagged frames from VLAN 10 arrive untagged at Switch B and are assigned to Switch B’s Native VLAN (99).',
        'Wrong: 802.1Q provides VLAN tagging, not encryption.',
        'Wrong: The link stays a trunk and causes a VLAN hopping / spanning-tree risk.',
        'Wrong: Double tagging is Q-in-Q (802.1ad), not standard Native VLAN behavior.',
      ],
      examTrap: 'Native VLAN mismatch = untagged VLAN cross-talk + security vulnerability.',
      docLabel: 'Cisco 802.1Q Trunking',
      docUrl: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9200/software/release/17-9/configuration_guide/vlan/b_179_vlan_9200_cg.html',
    },
    {
      id: 'ccna-q3',
      examId: 'ccna-200-301',
      domainId: 'ccna-d4',
      prompt:
        'Where should an Extended IPv4 ACL blocking HTTP (TCP 80) from Finance subnet 10.1.10.0/24 to Server 10.2.50.10 be applied according to Cisco best practice?',
      options: [
        'Inbound on the router interface closest to the Finance source subnet (10.1.10.0/24)',
        'Outbound on the router interface closest to destination Server 10.2.50.10',
        'Inbound on the Server’s switch access port using a Standard ACL',
        'On the core loopback0 interface',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Extended ACLs inspect source IP, destination IP, and port, so placing them closest to the source drops unwanted packets immediately without wasting backbone bandwidth.',
      optionReasons: [
        'Correct: Extended ACLs belong closest to the source; Standard ACLs belong closest to the destination.',
        'Wrong: That is the placement rule for Standard ACLs (which only match source IP).',
        'Wrong: Standard ACLs cannot filter by destination IP or TCP port 80.',
        'Wrong: Loopback interfaces do not carry transit traffic between subnets.',
      ],
      examTrap: 'Standard ACL = close to Destination. Extended ACL = close to Source.',
      docLabel: 'Cisco Access Control Lists',
      docUrl: 'https://www.cisco.com/c/en/us/support/docs/security/ios-firewall/23602-confaccesslists.html',
    },
  ],
  flashcards: [
    {
      id: 'ccna-fc1',
      examId: 'ccna-200-301',
      domainId: 'ccna-d3',
      front: 'List the default Cisco Administrative Distances for Connected, Static, eBGP, EIGRP, OSPF, and RIP.',
      back: 'Connected: 0 · Static: 1 · eBGP: 20 · Internal EIGRP: 90 · OSPF: 110 · RIP: 120.',
      nuance: 'Remember: Longest Prefix Match is always checked BEFORE Administrative Distance.',
    },
    {
      id: 'ccna-fc2',
      examId: 'ccna-200-301',
      domainId: 'ccna-d4',
      front: 'Where do you place Standard ACLs vs Extended ACLs?',
      back: 'Standard ACL (source IP only): closest to destination. Extended ACL (source + dest + port): closest to source.',
      nuance: 'Every Cisco ACL ends with an implicit `deny any`.',
    },
  ],
  labs: [
    {
      id: 'ccna-lab1',
      examId: 'ccna-200-301',
      domainId: 'ccna-d2',
      title: 'Fix Native VLAN Mismatch on Catalyst Trunk (IOS CLI)',
      estMinutes: 4,
      environment: 'Cisco IOS-XE · Switch: SW-DIST-02',
      incidentBrief:
        'SW-DIST-01 uses Native VLAN 99 on Gi0/1, while SW-DIST-02 still defaults to Native VLAN 1, causing CDP mismatch warnings and voice/data frame leakage.',
      expectedOutcome: 'Align the trunk Native VLAN to 99 on Gi0/1 and verify trunk status.',
      steps: [
        {
          id: 'ccna-l1-s1',
          title: 'Step 1: Set Native VLAN 99 on trunk Gi0/1',
          objective: 'Match SW-DIST-01 Native VLAN 99 on interface GigabitEthernet0/1.',
          hint: 'Use switchport trunk native vlan 99 under interface Gi0/1.',
          options: [
            {
              id: 'o1',
              command: 'interface Gi0/1 -> switchport trunk native vlan 99',
              output:
                'SW-DIST-02(config-if)# switchport trunk native vlan 99\n%CDP-4-NATIVE_VLAN_MISMATCH cleared.\nGi0/1: mode=on, encapsulation=802.1q, status=trunking, native=99.',
              isCorrect: true,
              feedback:
                'Both trunk peers now agree on Native VLAN 99, eliminating VLAN cross-talk.',
            },
            {
              id: 'o2',
              command: 'interface Gi0/1 -> switchport access vlan 99',
              output:
                'WARNING: Trunk operational mode unchanged; Native VLAN remains 1.',
              isCorrect: false,
              feedback:
                'switchport access vlan only affects access ports, not the 802.1Q trunk Native VLAN.',
            },
          ],
        },
      ],
    },
  ],
};
