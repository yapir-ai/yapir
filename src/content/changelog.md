---
description: The changes of each Yapir release, for its users.
---

# Changelog

## v1.7.0 - 2026-12-17

### Features

- **agents:** review change requests like a human ([#40](https://github.com/yapir-ai/yapir/issues/40)) ([a20c180](https://github.com/yapir-ai/yapir/commit/a20c180c6e92e24795fdc3319cf4d0f947409cb8))
- **automations:** fix the arguments of an MCP tool ([#49](https://github.com/yapir-ai/yapir/issues/49)) ([5880aa1](https://github.com/yapir-ai/yapir/commit/5880aa1c501cf6c8a84fcf66a25d6a0c1e52f3c4))
- **automations:** warn when a project without a Jira site uses Jira ([#59](https://github.com/yapir-ai/yapir/issues/59)) ([c7871b2](https://github.com/yapir-ai/yapir/commit/c7871b2a419d3411bdfbcffb478dcfd099db1777))
- **jira:** connect several Jira sites and link each project to one ([#47](https://github.com/yapir-ai/yapir/issues/47)) ([ae3a2fb](https://github.com/yapir-ai/yapir/commit/ae3a2fb2bd06760ec6c8157cdda8db18f2707231))
- **jira:** create an issue ([#51](https://github.com/yapir-ai/yapir/issues/51)) ([c0c2614](https://github.com/yapir-ai/yapir/commit/c0c2614cee0733bafbb2fb2951be18b27f53218f))
- **jira:** edit an issue and change its status ([#50](https://github.com/yapir-ai/yapir/issues/50)) ([eaeef3b](https://github.com/yapir-ai/yapir/commit/eaeef3b4fd2f15cb653a59b6b4cd943191f01ead))
- **projects:** make the project overview easier to scan ([#46](https://github.com/yapir-ai/yapir/issues/46)) ([b1fb786](https://github.com/yapir-ai/yapir/commit/b1fb7862d8cf14899f5d5e5ed54f8e5fa769235f))

### Bug Fixes

- **agents:** approve from the Reviewer preset when nothing blocks ([#55](https://github.com/yapir-ai/yapir/issues/55)) ([e39a016](https://github.com/yapir-ai/yapir/commit/e39a016625844cea2daeca44f9210b40c8989ed2))
- **automations:** check and repair the fixed arguments of an MCP tool ([#54](https://github.com/yapir-ai/yapir/issues/54)) ([7111681](https://github.com/yapir-ai/yapir/commit/7111681148a067e1701aa62707e16f544cc14019))
- **events:** ignore an agent's own action when its webhook arrives first ([#53](https://github.com/yapir-ai/yapir/issues/53)) ([0a23a7d](https://github.com/yapir-ai/yapir/commit/0a23a7d9b8a901c851d75f359f2f78e9dc8d597e))
- **events:** keep the events of a deleted connection readable ([#58](https://github.com/yapir-ai/yapir/issues/58)) ([6d31e60](https://github.com/yapir-ai/yapir/commit/6d31e60bf6795fe7258af7fcbaa7e1a6f6aba232))
- **git-proxy:** accept the probe request of a large push ([#44](https://github.com/yapir-ai/yapir/issues/44)) ([9b6ca78](https://github.com/yapir-ai/yapir/commit/9b6ca78fb216f727f29c744e557e65f6d2e87629))
- **gitlab:** show each agent that approves a merge request ([#57](https://github.com/yapir-ai/yapir/issues/57)) ([7a5222c](https://github.com/yapir-ai/yapir/commit/7a5222c2a21a64d9d56f4714b6949c1c6a12156f))
- **jira:** recognize a default assignment and follow a rename by the agent ([#60](https://github.com/yapir-ai/yapir/issues/60)) ([bba3fb8](https://github.com/yapir-ai/yapir/commit/bba3fb8d533316fb538ba2a6759d18f9559dd2fc))
- **model-proxy:** drop the encoding headers of the decoded upstream body ([#43](https://github.com/yapir-ai/yapir/issues/43)) ([f4ac2e3](https://github.com/yapir-ai/yapir/commit/f4ac2e3524f1f5c36f65143002288c43f84bc7b3))
- **model-proxy:** forward compressed model responses unchanged ([#61](https://github.com/yapir-ai/yapir/issues/61)) ([1619dc4](https://github.com/yapir-ai/yapir/commit/1619dc418c91d3b00df286edf573a3b021b18801))
- **runner:** continue a Claude Code task stopped after a turn ([#62](https://github.com/yapir-ai/yapir/issues/62)) ([8cfca2a](https://github.com/yapir-ai/yapir/commit/8cfca2acc28ed8b04275f4250cdad1ada8bc88ac))
- **runner:** exit when the execution ends while the harness starts ([#56](https://github.com/yapir-ai/yapir/issues/56)) ([4d683d3](https://github.com/yapir-ai/yapir/commit/4d683d38e5e1037edbe65060f1a537972ff953f6))
- **runner:** send the first OpenCode prompt once the Yapir tools are registered ([#48](https://github.com/yapir-ai/yapir/issues/48)) ([0fcc6bc](https://github.com/yapir-ai/yapir/commit/0fcc6bc1debedb88740fe12445fb4095ec4c1b76))
- **web:** truncate long work item titles and correct two UI texts ([#52](https://github.com/yapir-ai/yapir/issues/52)) ([5325420](https://github.com/yapir-ai/yapir/commit/5325420dbbb92c0e03382888ec7600f3ecc95c9c))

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
