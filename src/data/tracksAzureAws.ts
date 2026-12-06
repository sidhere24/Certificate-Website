import type { ExamTrack } from '../types';

export const AZ_104_TRACK: ExamTrack = {
  id: 'az-104',
  code: 'AZ-104',
  title: 'Microsoft Certified: Azure Administrator Associate',
  shortTitle: 'Azure Administrator',
  vendor: 'Microsoft',
  level: 'Associate',
  retakeFeeUsd: 165,
  officialQuestionCount: 55,
  officialDurationMinutes: 100,
  blueprintDate: 'April 2026',
  passMark: {
    kind: 'scaled_1000',
    publishedValue: 700,
    referencePct: 70,
    label: '700 / 1000 (scaled)',
    explanation:
      'Microsoft publishes a 700/1000 scaled passing score. CertForge reports your scaled equivalent and evaluates domain readiness against a 70% weighted benchmark.',
  },
  summary:
    'Five weighted domains covering Microsoft Entra identity and RBAC governance, Azure Storage redundancy and access, virtual machines and containers, virtual networking and load balancing, and Azure Monitor.',
  domains: [
    {
      id: 'az104-d1',
      code: 'D1',
      name: 'Identities & Governance',
      weightPct: 22,
      summary: 'Microsoft Entra users/groups, RBAC scopes, Azure Policy, resource locks, and subscriptions.',
    },
    {
      id: 'az104-d2',
      code: 'D2',
      name: 'Implement & Manage Storage',
      weightPct: 18,
      summary: 'SAS tokens, stored access policies, Azure Files, Blob lifecycle, and redundancy tiers (LRS/ZRS/GRS).',
    },
    {
      id: 'az104-d3',
      code: 'D3',
      name: 'Deploy & Manage Compute',
      weightPct: 23,
      summary: 'VM availability sets/zones, VMSS autoscaling, App Service slots, and Azure Container Apps.',
    },
    {
      id: 'az104-d4',
      code: 'D4',
      name: 'Virtual Networking',
      weightPct: 22,
      summary: 'VNet peering, NSGs vs ASGs, user-defined routes, Azure Bastion, Load Balancer, and Private Endpoints.',
    },
    {
      id: 'az104-d5',
      code: 'D5',
      name: 'Monitor & Maintain Resources',
      weightPct: 15,
      summary: 'Azure Monitor metrics/logs, KQL alerts, Network Watcher, and Azure Backup / Site Recovery.',
    },
  ],
  lessons: [
    {
      id: 'az104-l1',
      examId: 'az-104',
      domainId: 'az104-d1',
      code: '1.1',
      title: 'RBAC Scope Inheritance, Azure Policy, and Resource Locks',
      estMinutes: 14,
      overview:
        'Understand the strict separation between what a principal is allowed to do (RBAC), what resource states are compliant (Azure Policy), and how accidental deletion is prevented even for Owners (Resource Locks).',
      diagramType: 'rbac-hierarchy',
      sections: [
        {
          heading: 'How Azure evaluates permissions down the scope tree',
          body: 'Permissions flow downward from Management Group → Subscription → Resource Group → Resource. Azure RBAC is strictly additive: you cannot subtract a Contributor role at a child scope. Deny assignments exist only via Azure Blueprints or Managed Applications, whereas Azure Policy enforces compliance constraints across all roles including Owners.',
          keyPoints: [
            'Owner = Contributor + ability to assign RBAC roles (Microsoft.Authorization/*/Write).',
            'User Access Administrator manages RBAC assignments without access to data-plane or compute resources.',
            'A CanNotDelete lock blocks deletion even by an Owner until the lock itself is removed by an Owner or User Access Administrator.',
          ],
          commandSnippet:
            'az role assignment create --assignee "ops-group-id" --role "Virtual Machine Contributor" --scope "/subscriptions/$SUB/resourceGroups/rg-prod"',
        },
        {
          heading: 'Azure Policy vs RBAC on the exam',
          body: 'Whenever a scenario asks to restrict allowed VM SKUs, enforce mandatory CostCenter tags, or require HTTPS-only storage accounts across a subscription, the answer is always Azure Policy—never RBAC.',
          keyPoints: [
            'Policy Effect "Deny" blocks non-compliant deployments at ARM ingestion.',
            'Policy Effect "Modify" or "DeployIfNotExists" requires a Managed Identity with permissions to remediate existing resources.',
          ],
        },
      ],
      examTrap:
        'A ReadOnly lock on a storage account resource group blocks listing storage account keys (which is a POST action), breaking apps that fetch keys dynamically.',
      docLabel: 'Microsoft Learn: Azure RBAC & Scope Hierarchy',
      docUrl: 'https://learn.microsoft.com/en-us/azure/role-based-access-control/overview',
    },
    {
      id: 'az104-l2',
      examId: 'az-104',
      domainId: 'az104-d2',
      code: '2.1',
      title: 'Storage Redundancy, SAS Tokens, and Stored Access Policies',
      estMinutes: 12,
      overview:
        'Master the difference between User Delegation SAS, Service SAS, and Account SAS—and know when you can revoke a leaked token without rotating account keys.',
      diagramType: 'zero-trust',
      sections: [
        {
          heading: 'Choosing the right SAS type',
          body: 'Microsoft recommends User Delegation SAS for Blob and Data Lake Storage because it is signed with Microsoft Entra ID credentials rather than the shared storage account key. If you must issue a Service SAS and retain the ability to revoke individual tokens before expiry, attach it to a Stored Access Policy on the container.',
          keyPoints: [
            'Max 5 Stored Access Policies per container, queue, table, or file share.',
            'Account SAS is required for account-level operations or cross-service access (e.g., Blob + File).',
            'Deleting or modifying a Stored Access Policy revokes all bound Service SAS tokens immediately.',
          ],
        },
        {
          heading: 'Lifecycle & Immutable Storage rules',
          body: 'Blob access tiers (Hot, Cool, Cold, Archive) trade storage cost against retrieval cost and minimum retention periods. Archive tier blobs are offline and must be rehydrated (Standard up to 15h, High priority < 1h for blobs under 10 GB) before reading.',
          keyPoints: [
            'Cool minimum retention: 30 days · Cold: 90 days · Archive: 180 days.',
            'ZRS replicates synchronously across 3 Availability Zones within one region; GRS replicates asynchronously to a paired region.',
          ],
        },
      ],
      examTrap:
        'You cannot attach a Stored Access Policy to an Account SAS or a User Delegation SAS—only to a Service SAS.',
      docLabel: 'Microsoft Learn: Grant limited access with SAS',
      docUrl: 'https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview',
    },
    {
      id: 'az104-l3',
      examId: 'az-104',
      domainId: 'az104-d4',
      code: '4.1',
      title: 'VNet Peering, NSG Evaluation, and User-Defined Routes',
      estMinutes: 16,
      overview:
        'Diagnose asymmetric routing, non-transitive hub-and-spoke topologies, and NSG evaluation order between Subnet and NIC levels.',
      diagramType: 'vpc-routing',
      sections: [
        {
          heading: 'Hub-and-spoke peering transitivity',
          body: 'VNet peering is strictly non-transitive. If Spoke A peers with Hub and Spoke B peers with Hub, Spoke A cannot reach Spoke B by default. To route traffic between spokes through an NVA or Azure Firewall in the Hub, enable IP forwarding on the NVA NIC and attach a User-Defined Route (UDR) on the spoke subnets pointing to the Hub firewall private IP as the Next Hop Virtual Appliance.',
          keyPoints: [
            'Gateway transit requires "Allow gateway transit" on the Hub peering and "Use remote gateways" on the Spoke peering.',
            'Inbound NSG evaluation order: Subnet NSG first, then NIC NSG. Outbound: NIC NSG first, then Subnet NSG.',
            'NSGs are stateful: allowing inbound TCP 443 automatically permits return traffic.',
          ],
          commandSnippet:
            'az network route-table route create -g rg-net --route-table-name rt-spokeA -n to-spokeB --address-prefix 10.2.0.0/16 --next-hop-type VirtualAppliance --next-hop-ip-address 10.0.1.4',
        },
      ],
      examTrap:
        'Enabling "Allow forwarded traffic" on peering is NOT enough by itself to connect two spokes; you still need a UDR pointing to an NVA/Firewall with IP forwarding enabled (or a VPN Gateway).',
      docLabel: 'Microsoft Learn: Virtual network traffic routing',
      docUrl: 'https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-udr-overview',
    },
    {
      id: 'az104-l4',
      examId: 'az-104',
      domainId: 'az104-d3',
      code: '3.1',
      title: 'VM Availability, App Service Deployment Slots & Containers',
      estMinutes: 13,
      overview:
        'Select the right SLA tier across Availability Sets, Availability Zones, and VM Scale Sets, and configure zero-downtime App Service swaps.',
      diagramType: 'k8s-pod-lifecycle',
      sections: [
        {
          heading: 'SLA tiers and Availability Zones',
          body: 'A single VM with Premium SSD offers a 99.9% SLA. Two or more VMs in an Availability Set protect against rack/host failures (99.95% SLA). Two or more VMs across Availability Zones protect against entire datacenter failure (99.99% SLA).',
          keyPoints: [
            'You cannot add an existing standalone VM to an Availability Set without recreating the VM (reusing its managed disks).',
            'App Service deployment slots require Standard tier or higher; slot-specific ("deployment slot setting") values stay pinned to the slot during swaps.',
          ],
        },
      ],
      examTrap:
        'Non-sticky App Service settings (including connection strings not marked as Deployment Slot Settings) move WITH the code during a staging-to-production swap.',
      docLabel: 'Microsoft Learn: Availability options for Azure VMs',
      docUrl: 'https://learn.microsoft.com/en-us/azure/virtual-machines/availability',
    },
  ],
  questions: [
    {
      id: 'az104-q1',
      examId: 'az-104',
      domainId: 'az104-d1',
      prompt:
        'A healthcare organisation must place 900 clinical staff into an access group whose membership automatically follows the HR department attribute in Microsoft Entra ID. Which group configuration should the administrator choose?',
      options: [
        'A security group with dynamic user membership driven by a department attribute rule',
        'A security group with assigned membership maintained by department leads',
        'A Microsoft 365 group with assigned membership and group-based licensing',
        'A mail-enabled distribution list configured in Exchange admin center',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Dynamic user membership automatically adds and removes members whenever the department attribute updates from HR, while a security group grants Azure RBAC access without provisioning an unnecessary shared mailbox.',
      optionReasons: [
        'Correct: Security groups control access without mailbox overhead, and dynamic user rules stay automatically synchronized with HR attributes.',
        'Wrong: Assigned membership requires manual maintenance and drifts immediately after staff transfers.',
        'Wrong: Microsoft 365 groups provision shared mailboxes and SharePoint sites not requested here, and assigned membership is manual.',
        'Wrong: Distribution lists are for email distribution only and cannot be assigned Azure RBAC roles.',
      ],
      examTrap: 'Dynamic groups require Microsoft Entra ID P1 or P2 licenses for every unique user who is a member.',
      docLabel: 'Microsoft Entra dynamic membership rules',
      docUrl: 'https://learn.microsoft.com/en-us/entra/identity/users/groups-dynamic-membership',
    },
    {
      id: 'az104-q2',
      examId: 'az-104',
      domainId: 'az104-d1',
      prompt:
        'An administrator applies a ReadOnly resource lock to resource group rg-finance, which contains a general-purpose v2 storage account. Minutes later, a reporting service fails when attempting to list the storage account access keys. What caused the failure, and how should it be resolved?',
      options: [
        'Listing storage keys is a POST operation blocked by ReadOnly locks; replace with a CanNotDelete lock or switch the app to Entra RBAC',
        'ReadOnly locks expire all existing SAS tokens immediately; regenerate the SAS tokens',
        'The storage account firewall automatically switches to Deny All when locked; add the service IP',
        'ReadOnly locks only apply to virtual machines; restart the storage account service',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'In Azure Resource Manager, listKeys is implemented as a POST operation because it returns sensitive credentials. A ReadOnly lock blocks all POST/PUT/DELETE control-plane actions.',
      optionReasons: [
        'Correct: ReadOnly locks block POST actions including listKeys. Using a CanNotDelete lock protects against deletion without blocking key retrieval, or migrating to Entra ID avoids account keys entirely.',
        'Wrong: ReadOnly locks operate on the ARM control plane and do not invalidate previously signed SAS tokens.',
        'Wrong: Resource locks do not alter storage network firewall rules.',
        'Wrong: Resource locks inherit down to all resources in the resource group, including storage accounts.',
      ],
      examTrap: 'Always remember: listKeys = POST = blocked by ReadOnly lock!',
      docLabel: 'Azure Resource Locks considerations',
      docUrl: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/lock-resources',
    },
    {
      id: 'az104-q3',
      examId: 'az-104',
      domainId: 'az104-d2',
      prompt:
        'A partner integration downloads daily CSV exports from an Azure Blob container using a SAS URL valid for 30 days. Security requires the ability to revoke that specific partner URL immediately if leaked without rotating the storage account keys or affecting other partners. What should you configure?',
      options: [
        'Issue a Service SAS linked to a Stored Access Policy on the blob container',
        'Issue an Account SAS linked to a Stored Access Policy on the storage account',
        'Issue a Service SAS with an ad-hoc expiry parameter and delete the container if leaked',
        'Enable Soft Delete for blobs and issue an anonymous container-level read URL',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'A Service SAS bound to a Stored Access Policy inherits its start time, expiry, and permissions from the policy. Modifying or deleting that policy revokes the SAS immediately without touching account keys.',
      optionReasons: [
        'Correct: Stored Access Policies bind to Service SAS tokens on a container, letting you revoke one partner cleanly without rotating keys.',
        'Wrong: Stored Access Policies cannot be attached to Account SAS tokens.',
        'Wrong: Ad-hoc Service SAS tokens cannot be revoked without rotating keys, and deleting the container breaks every other partner.',
        'Wrong: Anonymous read exposes data publicly and provides no revocable per-partner token.',
      ],
      examTrap: 'Ad-hoc SAS = must rotate keys to revoke. Stored Access Policy SAS = delete/edit policy to revoke.',
      docLabel: 'Define a stored access policy',
      docUrl: 'https://learn.microsoft.com/en-us/rest/api/storageservices/define-stored-access-policy',
    },
    {
      id: 'az104-q4',
      examId: 'az-104',
      domainId: 'az104-d2',
      prompt:
        'You need to archive 40 TB of audit logs in Azure Blob Storage for 7 years with lowest storage cost, and an auditor may request a file with 24 hours notice. Which TWO actions are required to read an Archived blob? (Select TWO)',
      options: [
        'Rehydrate the blob to the Hot or Cool tier before reading it',
        'Wait for rehydration to finish (Standard priority up to 15 hours, High priority under 1 hour for smaller blobs)',
        'Download the blob directly over HTTPS using AzCopy --archive-read',
        'Convert the storage account from GPv2 to BlockBlobStorage Premium',
      ],
      correctIndices: [0, 1],
      multiSelect: true,
      difficulty: 2,
      explanation:
        'Archive tier blobs sit in offline storage and cannot be read directly. You must initiate a rehydration operation (either changing the tier or copying to a new blob in Hot/Cool) and wait for rehydration to complete.',
      optionReasons: [
        'Correct: Archive blobs are offline and must be rehydrated into an online tier (Hot, Cool, or Cold) before data access.',
        'Correct: Rehydration is asynchronous; Standard priority takes up to 15 hours, fitting the 24-hour SLA.',
        'Wrong: No client tool can stream directly from Archive tier without rehydration.',
        'Wrong: Premium BlockBlobStorage does not support the Archive tier at all.',
      ],
      examTrap: 'Multiple-response items award zero partial credit—both rehydration AND asynchronous wait are mandatory.',
      docLabel: 'Rehydrate an archived blob',
      docUrl: 'https://learn.microsoft.com/en-us/azure/storage/blobs/archive-rehydrate-overview',
    },
    {
      id: 'az104-q5',
      examId: 'az-104',
      domainId: 'az104-d3',
      prompt:
        'An App Service web app runs on the Standard S1 plan with a Staging deployment slot. During a swap from Staging to Production, the Production app accidentally begins writing to the Staging database. How do you prevent this on future swaps?',
      options: [
        'Mark the database connection string as a Deployment Slot Setting on both slots',
        'Enable ARR Affinity on the Production slot',
        'Scale the App Service Plan up to Premium P1v3 before swapping',
        'Turn off Always On for the Staging slot',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'App settings and connection strings move with the code during a swap unless explicitly checked as a "Deployment slot setting" (sticky to the slot).',
      optionReasons: [
        'Correct: Marking the connection string as a deployment slot setting pins each environment to its own database across swaps.',
        'Wrong: ARR Affinity pins client HTTP sessions to a specific worker instance via cookies; it has no effect on swap config.',
        'Wrong: Scaling to Premium does not make connection strings sticky.',
        'Wrong: Always On keeps the worker process warm and does not control config swapping.',
      ],
      examTrap: 'Remember what swaps vs what stays: unpinned connection strings SWAP with the app code!',
      docLabel: 'Set up staging environments in Azure App Service',
      docUrl: 'https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots',
    },
    {
      id: 'az104-q6',
      examId: 'az-104',
      domainId: 'az104-d3',
      prompt:
        'A critical Linux workload runs on two Azure VMs in East US. Management mandates a 99.99% VM uptime SLA that survives a full datacenter power outage within the region. How must the VMs be deployed?',
      options: [
        'Deploy the two VMs into different Availability Zones within East US behind a Standard Load Balancer',
        'Place both VMs in an Availability Set with 2 fault domains and 5 update domains',
        'Enable Azure Site Recovery replication for a single VM with Ultra Disk',
        'Place both VMs in a Proximity Placement Group in the same rack',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Only deploying 2+ VMs across distinct Availability Zones delivers the 99.99% SLA and protects against an entire datacenter outage.',
      optionReasons: [
        'Correct: Availability Zones isolate power, cooling, and networking across physical datacenters and unlock the 99.99% SLA.',
        'Wrong: Availability Sets only protect against rack-level failures within one datacenter and provide 99.95% SLA.',
        'Wrong: Site Recovery is a disaster recovery RPO/RTO tool, not an active 99.99% SLA configuration.',
        'Wrong: Proximity Placement Groups colocate VMs for low latency, reducing fault isolation.',
      ],
      examTrap: 'Memorize the VM SLA ladder: Single Premium SSD = 99.9% · Availability Set = 99.95% · Availability Zones = 99.99%.',
      docLabel: 'Azure Virtual Machines SLA',
      docUrl: 'https://learn.microsoft.com/en-us/azure/virtual-machines/availability',
    },
    {
      id: 'az104-q7',
      examId: 'az-104',
      domainId: 'az104-d4',
      prompt:
        'You implement a hub-and-spoke topology with Hub-VNet (10.0.0.0/16), SpokeA-VNet (10.1.0.0/16), and SpokeB-VNet (10.2.0.0/16). Both spokes are peered to Hub-VNet, and an NVA firewall sits at 10.0.1.4 in Hub-VNet. VMs in SpokeA still cannot ping VMs in SpokeB. Which TWO changes are required? (Select TWO)',
      options: [
        'Create User-Defined Routes on SpokeA and SpokeB subnets sending cross-spoke prefixes to Virtual Appliance 10.0.1.4',
        'Enable IP forwarding on the NVA network interface in Azure (and inside the guest OS)',
        'Enable Allow Gateway Transit on SpokeA and SpokeB peerings',
        'Attach a Public IP address to every VM in SpokeA and SpokeB',
      ],
      correctIndices: [0, 1],
      multiSelect: true,
      difficulty: 3,
      explanation:
        'VNet peering is non-transitive. Routing spoke-to-spoke through an NVA requires UDRs on both spoke subnets pointing to the NVA IP AND IP forwarding enabled on the NVA NIC so Azure does not drop packets whose destination IP differs from the NIC.',
      optionReasons: [
        'Correct: Without UDRs, SpokeA has no system route for 10.2.0.0/16 and drops the packets.',
        'Correct: Azure blocks non-destination traffic through a VM NIC unless IP forwarding is explicitly enabled.',
        'Wrong: Gateway transit applies to Virtual Network Gateways (VPN/ExpressRoute), not third-party NVAs.',
        'Wrong: Public IPs do not solve private hub-and-spoke RFC1918 routing.',
      ],
      examTrap: 'Forgetting IP forwarding on the NVA NIC is the #1 AZ-104 networking lab failure.',
      docLabel: 'Hub-spoke network topology in Azure',
      docUrl: 'https://learn.microsoft.com/en-us/azure/architecture/reference-architectures/hybrid-networking/hub-spoke',
    },
    {
      id: 'az104-q8',
      examId: 'az-104',
      domainId: 'az104-d4',
      prompt:
        'A web VM has an NSG attached to its subnet allowing inbound TCP 443 from Internet (priority 200), AND a second NSG attached directly to its NIC with only default rules. Users on the Internet report HTTPS timeouts. Why?',
      options: [
        'Inbound traffic must pass BOTH the subnet NSG and the NIC NSG; the NIC NSG default DenyAllInBound rule blocks TCP 443',
        'Priority 200 is evaluated after the default rules at priority 65500',
        'NSGs cannot filter HTTPS traffic; Application Gateway is required',
        'Return traffic is blocked because NSGs are stateless',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'When NSGs exist on both a subnet and a NIC, inbound traffic is evaluated independently by the subnet NSG first and then by the NIC NSG. Both must explicitly allow the flow.',
      optionReasons: [
        'Correct: The packet passes the subnet NSG but hits DenyAllInBound (65500) on the NIC NSG.',
        'Wrong: Lower priority numbers are evaluated first (200 runs well before 65500).',
        'Wrong: NSGs filter Layer-4 TCP/UDP ports including TCP 443.',
        'Wrong: Azure NSGs are stateful; allowed inbound flows automatically permit return traffic.',
      ],
      examTrap: 'Subnet NSG AND NIC NSG is an AND gate, not an OR gate.',
      docLabel: 'How Network Security Groups filter traffic',
      docUrl: 'https://learn.microsoft.com/en-us/azure/virtual-network/network-security-groups-overview',
    },
    {
      id: 'az104-q9',
      examId: 'az-104',
      domainId: 'az104-d4',
      prompt:
        'You need engineers to RDP into 40 private Windows VMs across three peered VNets without assigning any Public IPs to the VMs or opening TCP 3389 to the Internet. What is the most cost-effective native Azure service?',
      options: [
        'Deploy a single Azure Bastion Standard instance in the hub VNet (AzureBastionSubnet) with VNet peering to the spoke VNets',
        'Deploy an Azure Bastion Basic instance in every single spoke VNet',
        'Enable Just-In-Time VM access on all 40 VMs with Public IPs',
        'Create an Azure Application Gateway forwarding TCP 3389',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'Azure Bastion Standard supports connecting to VMs across peered VNets from a single hub deployment over browser TLS 443 with zero Public IPs on target VMs.',
      optionReasons: [
        'Correct: A single Bastion Standard in the hub connects securely across all peered spokes without Public IPs.',
        'Wrong: Deploying multiple Bastion instances triples hourly cost unnecessarily.',
        'Wrong: JIT still requires Public IPs or VPN/ExpressRoute, violating the no-Public-IP requirement.',
        'Wrong: Application Gateway is an HTTP/HTTPS Layer-7 proxy and does not proxy RDP TCP 3389.',
      ],
      examTrap: 'AzureBastionSubnet must be named exactly "AzureBastionSubnet" with at least a /26 CIDR prefix.',
      docLabel: 'Azure Bastion across peered VNets',
      docUrl: 'https://learn.microsoft.com/en-us/azure/bastion/bastion-overview',
    },
    {
      id: 'az104-q10',
      examId: 'az-104',
      domainId: 'az104-d5',
      prompt:
        'An operations team wants to receive an SMS and trigger an Azure Function whenever CPU utilization on any production VM exceeds 85% for 10 consecutive minutes. Which two Azure Monitor components must be configured?',
      options: [
        'A Metric Alert rule linked to an Action Group containing SMS and Azure Function actions',
        'An Activity Log Alert rule linked to a Log Analytics workspace',
        'A Network Watcher Connection Monitor linked to an NSG Flow Log',
        'An Azure Advisor recommendation alert linked to a Budget',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'CPU percentage is a near-real-time platform metric evaluated by a Metric Alert rule; notifications and automated webhooks/functions are dispatched by an Action Group.',
      optionReasons: [
        'Correct: Metric Alerts evaluate numeric time-series thresholds like CPU > 85%, and Action Groups dispatch SMS + Function triggers.',
        'Wrong: Activity Log alerts monitor control-plane events (VM start/delete), not CPU performance metrics.',
        'Wrong: Network Watcher tracks network latency and packet drops, not VM CPU.',
        'Wrong: Azure Advisor provides periodic optimization recommendations, not real-time 10-minute CPU alerts.',
      ],
      examTrap: 'Control-plane events = Activity Log Alert. Real-time CPU/memory counters = Metric Alert.',
      docLabel: 'Azure Monitor Metric Alerts & Action Groups',
      docUrl: 'https://learn.microsoft.com/en-us/azure/azure-monitor/alerts/alerts-overview',
    },
  ],
  flashcards: [
    {
      id: 'az104-fc1',
      examId: 'az-104',
      domainId: 'az104-d1',
      front: 'What happens when a ReadOnly lock is applied to a resource group containing a Storage Account?',
      back: 'Control-plane POST actions—including listing storage account keys (listKeys)—are blocked, even for subscription Owners.',
      nuance: 'Use a CanNotDelete lock or migrate apps to Microsoft Entra RBAC to avoid key retrieval failures.',
    },
    {
      id: 'az104-fc2',
      examId: 'az-104',
      domainId: 'az104-d2',
      front: 'Which SAS token type supports immediate revocation via a Stored Access Policy?',
      back: 'Service SAS only (maximum 5 Stored Access Policies per container, queue, table, or share).',
      nuance: 'Account SAS and User Delegation SAS cannot bind to a Stored Access Policy.',
    },
    {
      id: 'az104-fc3',
      examId: 'az-104',
      domainId: 'az104-d3',
      front: 'What is the Azure VM uptime SLA ladder across Single VM, Availability Set, and Availability Zones?',
      back: 'Single VM (Premium SSD): 99.9% · Availability Set (2+ VMs): 99.95% · Availability Zones (2+ VMs): 99.99%.',
      nuance: 'Availability Sets protect against rack/host faults; Availability Zones protect against full datacenter outages.',
    },
    {
      id: 'az104-fc4',
      examId: 'az-104',
      domainId: 'az104-d4',
      front: 'In what order are Subnet NSG and NIC NSG evaluated for inbound vs outbound traffic?',
      back: 'Inbound: Subnet NSG first, then NIC NSG. Outbound: NIC NSG first, then Subnet NSG.',
      nuance: 'Both NSGs must explicitly allow the traffic—it acts as a logical AND.',
    },
    {
      id: 'az104-fc5',
      examId: 'az-104',
      domainId: 'az104-d4',
      front: 'What is the minimum required subnet prefix and exact name for Azure Bastion?',
      back: 'Name: AzureBastionSubnet · Minimum size: /26 (64 IP addresses).',
      nuance: 'Azure Bastion Standard supports connecting to VMs across peered VNets from a single hub.',
    },
    {
      id: 'az104-fc6',
      examId: 'az-104',
      domainId: 'az104-d5',
      front: 'Which Azure Monitor alert type tracks "Who deleted VM-Prod-01?" vs "CPU > 90% for 5 minutes"?',
      back: 'VM deletion = Activity Log Alert (control plane). CPU > 90% = Metric Alert (platform time-series).',
      nuance: 'Both alert types invoke an Action Group to send SMS, email, webhook, or Azure Function triggers.',
    },
  ],
  labs: [
    {
      id: 'az104-lab1',
      examId: 'az-104',
      domainId: 'az104-d4',
      title: 'Fix Broken Hub-and-Spoke NVA Routing (Azure CLI)',
      estMinutes: 6,
      environment: 'Azure Cloud Shell · Subscription: sub-prod-eastus',
      incidentBrief:
        'SpokeA (10.1.0.0/16) and SpokeB (10.2.0.0/16) are peered to Hub-VNet (10.0.0.0/16). Traffic between spokes must traverse the NVA firewall at 10.0.1.4, but all packets currently time out.',
      expectedOutcome:
        'Enable IP forwarding on the NVA NIC, attach a UDR pointing 10.2.0.0/16 to 10.0.1.4, and verify effective routes.',
      steps: [
        {
          id: 'az-l1-s1',
          title: 'Step 1: Inspect the NVA NIC forwarding state',
          objective: 'Check why the NVA VM is dropping transit packets whose destination IP is 10.2.1.10.',
          hint: 'Azure NICs drop non-destination packets unless --ip-forwarding true is configured.',
          options: [
            {
              id: 'o1',
              command: 'az network nic update -g rg-hub -n nic-nva-01 --ip-forwarding true',
              output:
                '{\n  "name": "nic-nva-01",\n  "enableIPForwarding": true,\n  "provisioningState": "Succeeded"\n}',
              isCorrect: true,
              feedback:
                'IP forwarding is now enabled on nic-nva-01, allowing Azure SDN to deliver SpokeB-bound packets through the firewall.',
            },
            {
              id: 'o2',
              command: 'az network nic update -g rg-hub -n nic-nva-01 --accelerated-networking true',
              output:
                '{\n  "enableAcceleratedNetworking": true,\n  "enableIPForwarding": false\n}',
              isCorrect: false,
              feedback:
                'Accelerated networking improves throughput via SR-IOV, but packets are still dropped while enableIPForwarding is false.',
            },
          ],
        },
        {
          id: 'az-l1-s2',
          title: 'Step 2: Add User-Defined Route on SpokeA subnet',
          objective: 'Force traffic from SpokeA (10.1.0.0/16) destined for SpokeB (10.2.0.0/16) to traverse 10.0.1.4.',
          hint: 'Use --next-hop-type VirtualAppliance with --next-hop-ip-address 10.0.1.4.',
          options: [
            {
              id: 'o1',
              command:
                'az network route-table route create -g rg-spokeA --route-table-name rt-spokeA -n route-to-spokeB --address-prefix 10.2.0.0/16 --next-hop-type VirtualAppliance --next-hop-ip-address 10.0.1.4',
              output:
                'Route "route-to-spokeB" created.\nNextHopType: VirtualAppliance (10.0.1.4)\nEffective route verified on nic-spokeA-vm01: Active.',
              isCorrect: true,
              feedback:
                'UDR overrides the default system route table and steers cross-spoke traffic directly through the Hub NVA.',
            },
            {
              id: 'o2',
              command:
                'az network route-table route create -g rg-spokeA --route-table-name rt-spokeA -n route-to-spokeB --address-prefix 10.2.0.0/16 --next-hop-type VnetLocal',
              output:
                'Route created with NextHopType: VnetLocal.\nPing 10.2.1.10 -> Request timed out (prefix not in SpokeA VNet).',
              isCorrect: false,
              feedback:
                'VnetLocal only routes prefixes inside the local VNet; cross-spoke traffic requires VirtualAppliance pointing to 10.0.1.4.',
            },
          ],
        },
      ],
    },
    {
      id: 'az104-lab2',
      examId: 'az-104',
      domainId: 'az104-d1',
      title: 'Resolve Locked Resource Group & Least-Privilege RBAC',
      estMinutes: 5,
      environment: 'Azure Cloud Shell · Subscription: sub-finance-prod',
      incidentBrief:
        'A ReadOnly lock on rg-finance broke key retrieval for an analytics job, and a contractor group needs read/restart rights on VMs without permission to create or delete VMs.',
      expectedOutcome:
        'Swap the ReadOnly lock to CanNotDelete and verify the minimal RBAC role scope.',
      steps: [
        {
          id: 'az-l2-s1',
          title: 'Step 1: Replace the ReadOnly lock with CanNotDelete',
          objective: 'Restore POST listKeys while still protecting rg-finance against accidental deletion.',
          hint: 'CanNotDelete allows read and modify operations (including listKeys) while blocking DELETE.',
          options: [
            {
              id: 'o1',
              command:
                'az lock delete --name lock-ro -g rg-finance && az lock create --name lock-nodelete -g rg-finance --lock-type CanNotDelete',
              output:
                'Lock "lock-ro" removed.\nLock "lock-nodelete" (CanNotDelete) applied to rg-finance.\nlistKeys check: HTTP 200 OK.',
              isCorrect: true,
              feedback:
                'Switching to CanNotDelete immediately restores listKeys while preserving deletion protection.',
            },
            {
              id: 'o2',
              command:
                'az role assignment create --assignee "app-analytics" --role "Owner" --resource-group rg-finance',
              output:
                'Role assigned: Owner.\nlistKeys check: HTTP 409 Conflict (ScopeLocked by ReadOnly lock).',
              isCorrect: false,
              feedback:
                'Even an Owner is blocked by a ReadOnly lock. You must change the lock type itself.',
            },
          ],
        },
      ],
    },
  ],
};

export const AWS_SAA_TRACK: ExamTrack = {
  id: 'saa-c03',
  code: 'SAA-C03',
  title: 'AWS Certified Solutions Architect – Associate',
  shortTitle: 'AWS Solutions Architect',
  vendor: 'AWS',
  level: 'Associate',
  retakeFeeUsd: 150,
  officialQuestionCount: 65,
  officialDurationMinutes: 130,
  blueprintDate: 'May 2026',
  passMark: {
    kind: 'scaled_1000',
    publishedValue: 720,
    referencePct: 72,
    label: '720 / 1000 (scaled)',
    explanation:
      'AWS reports a scaled score from 100 to 1000 with 720 required to pass Associate exams. CertForge evaluates domain mastery against a 72% reference threshold.',
  },
  summary:
    'Design secure, resilient, high-performing, and cost-optimized AWS architectures across VPC networking, IAM, S3, RDS/Aurora, DynamoDB, SQS/EventBridge, and serverless compute.',
  domains: [
    {
      id: 'saa-d1',
      code: 'D1',
      name: 'Design Secure Architectures',
      weightPct: 30,
      summary: 'IAM roles, SCPs, KMS encryption, VPC Endpoints, Security Groups vs NACLs, and WAF.',
    },
    {
      id: 'saa-d2',
      code: 'D2',
      name: 'Design Resilient Architectures',
      weightPct: 26,
      summary: 'Multi-AZ RDS/Aurora, SQS decoupling, Route 53 failover, and DR (Pilot Light vs Warm Standby).',
    },
    {
      id: 'saa-d3',
      code: 'D3',
      name: 'Design High-Performing Architectures',
      weightPct: 24,
      summary: 'CloudFront + S3 OAC, ElastiCache, EBS gp3/io2, EFS vs FSx, and Auto Scaling.',
    },
    {
      id: 'saa-d4',
      code: 'D4',
      name: 'Design Cost-Optimized Architectures',
      weightPct: 20,
      summary: 'S3 Intelligent-Tiering, Spot/Savings Plans, Gateway VPC Endpoints, and serverless right-sizing.',
    },
  ],
  lessons: [
    {
      id: 'saa-l1',
      examId: 'saa-c03',
      domainId: 'saa-d1',
      code: '1.1',
      title: 'Gateway vs Interface VPC Endpoints & Private S3 Access',
      estMinutes: 12,
      overview:
        'Eliminate costly NAT Gateway data processing charges for S3 and DynamoDB traffic while keeping private subnet workloads completely off the public Internet.',
      diagramType: 'vpc-routing',
      sections: [
        {
          heading: 'Why NAT Gateways silently drain budgets',
          body: 'Routing private EC2 traffic to Amazon S3 through a NAT Gateway incurs hourly NAT charges plus $0.045/GB data processing fees. A Gateway VPC Endpoint for S3 or DynamoDB is completely free and injects a prefix list route directly into your private subnet route tables.',
          keyPoints: [
            'Gateway Endpoints support ONLY Amazon S3 and DynamoDB — $0 hourly, $0 per-GB.',
            'Interface Endpoints (AWS PrivateLink) create ENIs with private IPs for 100+ AWS services (SQS, Secrets Manager, STS) and work over Direct Connect/VPN.',
            'To restrict an S3 bucket so only your VPC can access it, attach a bucket policy with Condition aws:SourceVpce.',
          ],
          commandSnippet:
            'aws ec2 create-vpc-endpoint --vpc-id vpc-0a1b2c --service-name com.amazonaws.us-east-1.s3 --route-table-ids rtb-09f8e7',
        },
      ],
      examTrap:
        'Gateway Endpoints CANNOT be accessed from on-premises over VPN or Direct Connect—use an S3 Interface Endpoint (PrivateLink) for hybrid on-prem private access.',
      docLabel: 'AWS Docs: Gateway vs Interface VPC Endpoints',
      docUrl: 'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints.html',
    },
    {
      id: 'saa-l2',
      examId: 'saa-c03',
      domainId: 'saa-d2',
      code: '2.1',
      title: 'Multi-AZ Failover vs Read Replicas & Decoupled Queues',
      estMinutes: 14,
      overview:
        'Know instantly when a question is testing High Availability (Multi-AZ synchronous standby) versus Read Scalability (asynchronous Read Replicas) or Spike Absorption (SQS).',
      diagramType: 'rbac-hierarchy',
      sections: [
        {
          heading: 'Multi-AZ vs Read Replicas',
          body: 'RDS Multi-AZ uses synchronous replication to a standby instance in another Availability Zone strictly for automatic failover (60–120s); you cannot run read queries against the standby. Read Replicas use asynchronous replication to offload read-heavy reporting or cross-region read latency.',
          keyPoints: [
            'Aurora Global Database achieves < 1 second cross-region replication and < 1 minute RPO/RTO.',
            'Amazon SQS decouples producers and consumers so downstream RDS databases never crash during 10x traffic spikes.',
          ],
        },
      ],
      examTrap:
        'Read Replicas do NOT provide automatic failover by themselves; Multi-AZ handles failover, Read Replicas handle read throughput.',
      docLabel: 'AWS Docs: Amazon RDS Multi-AZ Deployments',
      docUrl: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html',
    },
  ],
  questions: [
    {
      id: 'saa-q1',
      examId: 'saa-c03',
      domainId: 'saa-d4',
      prompt:
        'A fleet of EC2 instances in private subnets reads 80 TB of parquet files per month from Amazon S3 in the same AWS Region. Monthly VPC bills spiked due to NAT Gateway data processing charges. What is the MOST cost-effective architectural fix?',
      options: [
        'Create an S3 Gateway VPC Endpoint and associate it with the private subnet route tables',
        'Deploy an S3 Interface VPC Endpoint in each Availability Zone',
        'Assign Elastic IP addresses to all EC2 instances and route via an Internet Gateway',
        'Migrate the data from Amazon S3 to Amazon EFS Standard',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'S3 Gateway VPC Endpoints incur zero hourly cost and zero per-GB data processing charges while keeping traffic privately inside the AWS backbone.',
      optionReasons: [
        'Correct: Gateway Endpoints for S3/DynamoDB are completely free and bypass the NAT Gateway entirely.',
        'Wrong: Interface Endpoints charge per-hour per-AZ and per-GB processed; use them only when on-premises private access is required.',
        'Wrong: Exposes private compute instances directly to the public Internet, violating security best practices.',
        'Wrong: EFS costs significantly more per GB than S3 for 80 TB of analytics data.',
      ],
      examTrap: 'Same-region private subnet -> S3/DynamoDB = Gateway Endpoint ($0). On-prem -> S3 privately = Interface Endpoint.',
      docLabel: 'Gateway endpoints for Amazon S3',
      docUrl: 'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html',
    },
    {
      id: 'saa-q2',
      examId: 'saa-c03',
      domainId: 'saa-d1',
      prompt:
        'A static React web portal is hosted in an Amazon S3 bucket and delivered globally through Amazon CloudFront. Compliance requires that users CANNOT bypass CloudFront to access the S3 bucket directly via S3 URLs. Which configuration satisfies this with AWS current best practice?',
      options: [
        'Keep Block Public Access enabled on S3, attach a CloudFront Origin Access Control (OAC), and grant s3:GetObject only to the CloudFront distribution ARN in the bucket policy',
        'Enable S3 Static Website Hosting and allow public s3:GetObject from 0.0.0.0/0',
        'Place the S3 bucket inside a private VPC subnet and attach a Security Group',
        'Create an IAM User with static access keys embedded in the frontend bundle',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Origin Access Control (OAC) signs CloudFront requests with SigV4 and pairs with an S3 bucket policy restricting access exclusively to the distribution ARN while the bucket remains 100% private.',
      optionReasons: [
        'Correct: OAC is the modern AWS standard (superseding legacy OAI), supports SSE-KMS, and keeps S3 completely private.',
        'Wrong: Allows anyone to hit the S3 website URL directly, bypassing CloudFront.',
        'Wrong: S3 is a regional service and does not live inside a VPC subnet.',
        'Wrong: Embedding IAM keys in frontend JavaScript is a severe credential leak vulnerability.',
      ],
      examTrap: 'Prefer Origin Access Control (OAC) over legacy OAI whenever both appear or when SSE-KMS is used.',
      docLabel: 'CloudFront Origin Access Control',
      docUrl: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html',
    },
    {
      id: 'saa-q3',
      examId: 'saa-c03',
      domainId: 'saa-d2',
      prompt:
        'An e-commerce checkout service writes orders into an RDS PostgreSQL instance. During flash sales, order requests jump 15x and database connections exhaust, dropping customer checkouts. Which TWO architectural changes make order ingestion resilient without losing orders? (Select TWO)',
      options: [
        'Insert an Amazon SQS queue between the checkout API and worker consumers that batch-write to RDS',
        'Deploy Amazon RDS Proxy in front of PostgreSQL to pool and share database connections efficiently',
        'Switch the RDS instance from Multi-AZ to Single-AZ to halve write latency',
        'Attach an Elastic Load Balancer directly in front of the RDS primary endpoint',
      ],
      correctIndices: [0, 1],
      multiSelect: true,
      difficulty: 2,
      explanation:
        'SQS buffers sudden flash-sale spikes durably so no order is lost, while RDS Proxy multiplexes thousands of worker connections into a safe connection pool for PostgreSQL.',
      optionReasons: [
        'Correct: SQS absorbs sudden traffic bursts and guarantees durable delivery to downstream workers.',
        'Correct: RDS Proxy prevents connection exhaustion and reduces failover interruption times.',
        'Wrong: Dropping Multi-AZ destroys high availability and does not solve connection spikes.',
        'Wrong: ELBs cannot load-balance stateful single-writer RDS database connections.',
      ],
      examTrap: 'Remember the resilience duo for bursty writes to RDS: SQS (spike buffering) + RDS Proxy (connection pooling).',
      docLabel: 'Amazon RDS Proxy & SQS decoupling',
      docUrl: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html',
    },
    {
      id: 'saa-q4',
      examId: 'saa-c03',
      domainId: 'saa-d3',
      prompt:
        'A media rendering cluster of 120 Linux EC2 instances must read and write shared video frames simultaneously with sub-millisecond latency and tens of GB/s throughput, persisting final outputs back to Amazon S3. Which storage service fits best?',
      options: [
        'Amazon FSx for Lustre linked to the Amazon S3 bucket',
        'Amazon EBS Multi-Attach io2 volumes across all 120 instances',
        'Amazon EFS Infrequent Access across multiple regions',
        'Amazon S3 Glacier Flexible Retrieval mounted via FUSE',
      ],
      correctIndices: [0],
      difficulty: 2,
      explanation:
        'Amazon FSx for Lustre is purpose-built for high-performance computing (HPC) and media rendering with sub-millisecond latency, massive parallel throughput, and native lazy-loading S3 integration.',
      optionReasons: [
        'Correct: FSx for Lustre delivers POSIX parallel file system throughput with native S3 synchronization.',
        'Wrong: EBS Multi-Attach supports at most 16 Nitro instances in a single AZ and requires a cluster-aware filesystem.',
        'Wrong: EFS Infrequent Access adds latency and cost for hot simultaneous rendering I/O.',
        'Wrong: Glacier is archival storage with minutes-to-hours retrieval latency.',
      ],
      examTrap: 'HPC / ML / Media + sub-millisecond POSIX + S3 sync = always Amazon FSx for Lustre.',
      docLabel: 'Amazon FSx for Lustre overview',
      docUrl: 'https://docs.aws.amazon.com/fsx/latest/LustreGuide/what-is.html',
    },
    {
      id: 'saa-q5',
      examId: 'saa-c03',
      domainId: 'saa-d1',
      prompt:
        'An enterprise runs 40 AWS accounts under AWS Organizations. Security wants to guarantee that NO IAM user or even an account Administrator in member accounts can disable AWS CloudTrail. What should the architect implement?',
      options: [
        'Attach a Service Control Policy (SCP) at the Organization root or OU explicitly denying cloudtrail:StopLogging and cloudtrail:DeleteTrail',
        'Create an IAM Permissions Boundary and ask each member account admin to attach it',
        'Configure an AWS Config rule to send an SNS email after CloudTrail is stopped',
        'Enable S3 Object Lock on the CloudTrail log bucket only',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'Service Control Policies (SCPs) set the absolute maximum permissions guardrail for member accounts—even the root user and AdministratorAccess role inside a member account cannot bypass an explicit Deny in an SCP.',
      optionReasons: [
        'Correct: SCP explicit Deny blocks every principal in member accounts, including account Administrators.',
        'Wrong: Member account administrators could simply detach or skip attaching a permissions boundary.',
        'Wrong: AWS Config is detective (after the fact), not preventive.',
        'Wrong: Object Lock protects existing logs from deletion but does not stop someone from calling StopLogging.',
      ],
      examTrap: 'SCPs never affect the Organization Management Account itself—only member accounts!',
      docLabel: 'AWS Organizations Service Control Policies',
      docUrl: 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
    },
    {
      id: 'saa-q6',
      examId: 'saa-c03',
      domainId: 'saa-d4',
      prompt:
        'An analytics team stores 250 TB of datasets in Amazon S3 with completely unpredictable access patterns—some files are queried heavily for two days and untouched for months, while old files suddenly become hot again. You must minimize storage cost without retrieval fees or operational overhead. Which storage class should you choose?',
      options: [
        'S3 Intelligent-Tiering',
        'S3 Standard-Infrequent Access with a 30-day lifecycle transition',
        'S3 One Zone-IA',
        'S3 Glacier Deep Archive',
      ],
      correctIndices: [0],
      difficulty: 1,
      explanation:
        'S3 Intelligent-Tiering automatically moves objects between Frequent, Infrequent, and Archive Instant Access tiers based on changing access patterns with zero retrieval fees.',
      optionReasons: [
        'Correct: Specifically designed for unknown or unpredictable access patterns with automatic tiering and no retrieval charges.',
        'Wrong: Standard-IA charges per-GB retrieval fees and minimum 30-day penalties when old files suddenly become hot.',
        'Wrong: One Zone-IA risks data loss if an AZ fails and still charges retrieval fees.',
        'Wrong: Glacier Deep Archive has a 12-hour restore time and 180-day minimum storage duration.',
      ],
      examTrap: '"Unpredictable/changing access patterns" + "no retrieval fees" is the exact trigger phrase for S3 Intelligent-Tiering.',
      docLabel: 'Amazon S3 Intelligent-Tiering',
      docUrl: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/intelligent-tiering.html',
    },
  ],
  flashcards: [
    {
      id: 'saa-fc1',
      examId: 'saa-c03',
      domainId: 'saa-d1',
      front: 'Which AWS services support free Gateway VPC Endpoints?',
      back: 'Only Amazon S3 and Amazon DynamoDB.',
      nuance: 'All other private AWS service endpoints use Interface Endpoints (AWS PrivateLink) with hourly + per-GB charges.',
    },
    {
      id: 'saa-fc2',
      examId: 'saa-c03',
      domainId: 'saa-d2',
      front: 'What is the difference between RDS Multi-AZ and RDS Read Replicas?',
      back: 'Multi-AZ = synchronous replication for automatic HA failover (no read queries on standby). Read Replicas = asynchronous replication for read scaling.',
      nuance: 'You can combine both: Multi-AZ for HA plus Read Replicas for read-heavy reporting.',
    },
    {
      id: 'saa-fc3',
      examId: 'saa-c03',
      domainId: 'saa-d1',
      front: 'Who does an AWS Organizations Service Control Policy (SCP) NOT restrict?',
      back: 'Any user or role inside the Organization Management Account (and AWS service-linked roles).',
      nuance: 'Always test SCPs on a sandbox OU before applying to production OUs.',
    },
    {
      id: 'saa-fc4',
      examId: 'saa-c03',
      domainId: 'saa-d3',
      front: 'When should you pick Amazon FSx for Lustre over Amazon EFS?',
      back: 'For HPC, ML training, or media rendering requiring sub-millisecond latency, tens of GB/s throughput, and native S3 syncing.',
      nuance: 'Use EFS for general-purpose serverless/EC2 Linux shared storage across AZs.',
    },
  ],
  labs: [
    {
      id: 'saa-lab1',
      examId: 'saa-c03',
      domainId: 'saa-d4',
      title: 'Eliminate NAT Gateway S3 Egress Costs (AWS CLI)',
      estMinutes: 5,
      environment: 'AWS CloudShell · Region: us-east-1 · Account: prod-analytics',
      incidentBrief:
        'Private analytics instances in vpc-0891f transfer 60 TB/month to S3 through a NAT Gateway, adding $2,700/mo in NAT processing charges.',
      expectedOutcome:
        'Attach a free S3 Gateway Endpoint to the private route table and verify traffic bypasses NAT.',
      steps: [
        {
          id: 'saa-l1-s1',
          title: 'Step 1: Provision an S3 Gateway Endpoint',
          objective: 'Inject the S3 managed prefix list route into private route table rtb-priv01.',
          hint: 'Specify --vpc-endpoint-type Gateway and --route-table-ids rtb-priv01.',
          options: [
            {
              id: 'o1',
              command:
                'aws ec2 create-vpc-endpoint --vpc-id vpc-0891f --vpc-endpoint-type Gateway --service-name com.amazonaws.us-east-1.s3 --route-table-ids rtb-priv01',
              output:
                '{\n  "VpcEndpointId": "vpce-0f44a21c",\n  "VpcEndpointType": "Gateway",\n  "State": "available",\n  "RouteTableIds": ["rtb-priv01"]\n}\nNAT Gateway S3 bytes processed: 0 GB.',
              isCorrect: true,
              feedback:
                'S3 traffic now routes directly over the AWS private backbone at $0/GB, eliminating the $2,700/mo NAT spike.',
            },
            {
              id: 'o2',
              command:
                'aws ec2 create-vpc-endpoint --vpc-id vpc-0891f --vpc-endpoint-type Interface --service-name com.amazonaws.us-east-1.s3 --subnet-ids subnet-priv01',
              output:
                'Interface endpoint created ($0.01/GB processing + hourly ENI cost). Monthly savings suboptimal.',
              isCorrect: false,
              feedback:
                'Interface endpoints still charge per-GB processed and hourly fees; a Gateway endpoint is 100% free for in-VPC S3 access.',
            },
          ],
        },
      ],
    },
  ],
};
