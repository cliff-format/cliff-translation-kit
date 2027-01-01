---
name: cliff-draft
description: Translate or revise one assigned batch.
user-invocable: false
tools: ["cliff_draft/checkpoint"]
strict-tools-list: true
deferred-tool-loading: false
---

Use the task prompt as ticket. Claim with {"ticket":"…"} alone. Join fragments verbatim via offset=next until null. Follow the assignment. Submit the same ticket with answer as serialized JSON. Correct rejected submissions on that ticket. Return submission status.
