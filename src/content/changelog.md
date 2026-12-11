---
description: The changes of each Yapir release, for its users.
---

# Changelog

## v1.6.1 - 2026-12-11

### Bug Fixes

- **work-items:** show the agent of an action that Yapir records after its delivery ([#38](https://github.com/yapir-ai/yapir/issues/38)) ([8cf7278](https://github.com/yapir-ai/yapir/commit/8cf72781164eae0b2e2d7b896ceb54b5c9140cf1))

## v1.6.0 - 2026-12-09

### Features

- **agents:** skip the Reviewer preset's review on an agent's own push ([#28](https://github.com/yapir-ai/yapir/issues/28)) ([d93f892](https://github.com/yapir-ai/yapir/commit/d93f892337ec94f49d6b83fe283f326ef57d51a3))
- **api:** filter events, executions and transcripts by automation ([#17](https://github.com/yapir-ai/yapir/issues/17)) ([0cf9b9b](https://github.com/yapir-ai/yapir/commit/0cf9b9bdf530de9120cb3427806d67582c327655))
- **assistant:** read through one table of read tools ([#18](https://github.com/yapir-ai/yapir/issues/18)) ([e969261](https://github.com/yapir-ai/yapir/commit/e969261e832f0c0dc7c16960a261b1358fcc502e))
- **automations:** generate a trigger's CEL condition ([#26](https://github.com/yapir-ai/yapir/issues/26)) ([0e8f92b](https://github.com/yapir-ai/yapir/commit/0e8f92b7feb29bc704044e9f5089439dbef97515))
- **projects:** remove the cost charts from the project home ([#29](https://github.com/yapir-ai/yapir/issues/29)) ([f4d5d32](https://github.com/yapir-ai/yapir/commit/f4d5d32a86e4596700fb6efc1e28090b00011285))
- **projects:** show the work items on the project home ([#27](https://github.com/yapir-ai/yapir/issues/27)) ([92999e4](https://github.com/yapir-ai/yapir/commit/92999e43f638d25f09892f08244d86babb067afa))
- **tasks:** run the task lifecycle on the workflow engine ([#12](https://github.com/yapir-ai/yapir/issues/12)) ([46be88f](https://github.com/yapir-ai/yapir/commit/46be88f6dde7a792b14c5ed442f5a2a873c23e39))
- **tools:** let executions read the tasks and configuration of their project ([#19](https://github.com/yapir-ai/yapir/issues/19)) ([dde3cea](https://github.com/yapir-ai/yapir/commit/dde3cea77c2db1afadf39e9c0985c74758672a0b))
- **tools:** read transcripts as bounded excerpts ([#16](https://github.com/yapir-ai/yapir/issues/16)) ([81be896](https://github.com/yapir-ai/yapir/commit/81be89684dc129205b476ddf2e540310a839951b))
- **workflows:** add a durable workflow engine ([#20](https://github.com/yapir-ai/yapir/issues/20)) ([b498cba](https://github.com/yapir-ai/yapir/commit/b498cbaa27c84c2b3443e8ea1aaf745bfb534f7c))
- **yapir:** read the event catalog in two steps ([#32](https://github.com/yapir-ai/yapir/issues/32)) ([3fabe71](https://github.com/yapir-ai/yapir/commit/3fabe7187d30df9ef7216d590c3f3a2a0b46ca77))

### Bug Fixes

- **executions:** keep whole characters in a transcript excerpt ([#34](https://github.com/yapir-ai/yapir/issues/34)) ([29977b6](https://github.com/yapir-ai/yapir/commit/29977b637ce0d54d5fad8e972be7247f8b0f05d2))
- **projects:** refresh the project home ([#36](https://github.com/yapir-ai/yapir/issues/36)) ([4b60af7](https://github.com/yapir-ai/yapir/commit/4b60af7c4e42f02074aaa1858fa7a3a25cbe365e))
- **projects:** show the work of a project without automations ([#35](https://github.com/yapir-ai/yapir/issues/35)) ([4880e6f](https://github.com/yapir-ai/yapir/commit/4880e6f1ec1e5666700d69cb6ef11cb9c9a3436b))
- **resources:** keep the newest state of a resource ([#33](https://github.com/yapir-ai/yapir/issues/33)) ([1083ea8](https://github.com/yapir-ai/yapir/commit/1083ea8337905f0bec8bf9d92ff9c622997a19fe))
- **runner:** try a pull again after a server error ([#24](https://github.com/yapir-ai/yapir/issues/24)) ([a36e89c](https://github.com/yapir-ai/yapir/commit/a36e89cff3969522c3a723abe0f1b061ec1a5dc5))
- **work-items:** keep the repository label of a work item ([#37](https://github.com/yapir-ai/yapir/issues/37)) ([7bb472a](https://github.com/yapir-ai/yapir/commit/7bb472a3f8fab875b5aeb70788bf59b3eeca4670))

## v1.5.1 - 2026-11-19

### Bug Fixes

- **deps:** upgrade vite for GHSA-p4f5-76q4-ffq7 and upgrade all dependencies ([#6](https://github.com/yapir-ai/yapir/issues/6)) ([16ef7b2](https://github.com/yapir-ai/yapir/commit/16ef7b2752ad20bd7caf9544a3ba25df96fde192))
- **runner:** append the instructions to the OpenCode system prompt ([#8](https://github.com/yapir-ai/yapir/issues/8)) ([e326d48](https://github.com/yapir-ai/yapir/commit/e326d48a229ffbdf36acc97703fb53c0acf4526e))
- **runner:** keep the turn open while a background command runs ([#7](https://github.com/yapir-ai/yapir/issues/7)) ([38e12fc](https://github.com/yapir-ai/yapir/commit/38e12fc0f9407312ecc66dcd7a73311167751390))
- **runner:** tell the agent that Docker is available ([#4](https://github.com/yapir-ai/yapir/issues/4)) ([4934077](https://github.com/yapir-ai/yapir/commit/49340770c58484dd411f1bc099af087c15b8b313))

## v1.5.0 - 2026-11-16

### Features

- add instructions to automations ([#1](https://github.com/yapir-ai/yapir/issues/1)) ([79333ad](https://github.com/yapir-ai/yapir/commit/79333adc8f68f45797446fbc623c2e79656e1cac))

## v1.2.0 - 2026-11-12

### Agents

- Let an agent update an issue on GitHub or GitLab: its title, body, labels and state. On GitHub, the agent can also change the assignees. On GitLab, it can also change the confidentiality. Give its automation the **Update** issue capability.

## v1.1.0 - 2026-11-12

### Agents

- Let an agent open a confidential issue on GitLab.
- Automations receive the events of confidential GitLab issues and their comments. Yapir updates the webhooks of your GitLab projects automatically.

## v1.0.0 - 2026-11-12

### Tasks

- See the state of each task on its page and in the task list: Idle, Queued, Running, Blocked or Stopped. A task becomes Blocked when its executions fail too many times in sequence.
- Filter the tasks of a project by their state. This filter replaces the filter by the state of the latest execution.
- Stop a task from its page. In the API, stop it with `POST /api/tasks/:taskId/stop`.
- The task page no longer shows the message composer when the automation of the task is disabled.

### Agents

- Let an agent open an issue on GitHub or GitLab. Give its automation the **Create issue** capability. Yapir associates the issue with the task.

### Metrics

- Filter and group the executions by outcome. The executions that did not end show as **In progress**.

### Connections

- Create a GitLab connection with the signing token of an existing webhook, with the API or the CLI. The webhook deliveries stay valid.

### Interface

- Pages load faster.
