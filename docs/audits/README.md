# Give Wallet audit reports

Start with the reviewed application commit below. These are static review decisions. Production verification and deployment are separate.

| Change | Reviewed commit | Latest decision |
|---|---|---|
| NectarPay signer and key | [d0394f9](give-wallet_d0394f9_77b9daa.md) | Conditional approval. Release first under the four checks in section 1. |
| Ecosystem footer, subscription, sign-out and README | [413229a](give-wallet_413229a.md) | Approved for merge after the signer change. Findings 1–4 closed. |
| POP parity port | [f82b4f6](give-wallet_f82b4f6.md) | Approved for merge after signer and footer. P1–P4 closed. Production checks remain open. |
| Minter coin split | [ce22c30](give-wallet_ce22c30.md) | Static review approved. M1–M4 closed. Owner to verify the current plan and follow the runbook. |

## Review history

| Round | Report | Decision at the time |
|---|---|---|
| Split 5 | [ce22c30](give-wallet_ce22c30.md) | M3 closed. Production execution remains with the owner. |
| Split 4 | [313d71e](give-wallet_313d71e.md) | M2 closed. M3 still classifies generic version metadata as rejection. |
| Split 3 | [1370722](give-wallet_1370722.md) | Missing node value and ambiguous rejection handling remain open. |
| Split 2 | [0233963](give-wallet_0233963.md) | Fee reconciliation corrected. Confirmation, broadcast handling and runbook changes remain. |
| Split 1 | [55c7ec4](give-wallet_55c7ec4.md) | Changes requested before execution. |
| Parity 4 | [f82b4f6](give-wallet_f82b4f6.md) | P4 closed. Same-wallet recovery retained. |
| Parity 3 | [0d73639](give-wallet_0d73639.md) | P2 closed. P4 opened for save completion after switching or locking. |
| Parity 2 | [12fb97e](give-wallet_12fb97e.md) | Two remaining Give lookup and save sequences under P2. |
| Parity 1 | [45d2427](give-wallet_45d2427.md) | Give state and HME site configuration corrections requested. |
| 5 | [413229a](give-wallet_413229a.md) | Approved. Current account controls the sign-out destination. |
| 4 | [5700544](give-wallet_5700544.md) | Changes requested for abandoned sign-out. |
| 3 | [6bfa84d](give-wallet_6bfa84d.md) | Findings 1–3 closed. Finding 4 opened. |
| 2 | [acbc6af](give-wallet_acbc6af.md) | Finding 2 closed. Findings 1 and 3 partially resolved. |
| 1 | [d0394f9 and 77b9daa](give-wallet_d0394f9_77b9daa.md) | Combined original report. Signer conditionally approved. Footer changes requested. |

[Workflow and reusable chat instructions](WORKFLOW.md)

Read these files directly on the auditor/reports branch. Keep this branch separate from application releases.
