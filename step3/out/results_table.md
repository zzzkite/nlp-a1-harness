# A1 Results table (automated gates)

Matched budget: 3 model calls per condition. one-shot = 3 independent samples (temp 0.8), best by gate count; repair = 1 generation (temp 0.8) + 2 diagnostic repairs (temp 0), final version.

`success` here means all automated gates G1–G5 pass. Visual criteria H1–H3 are in the blinded rubric pack (`blind_pack/`) and are **not** reflected in this table.

| prompt | model | condition | calls | gates | launch | render | controls | drawCalls | distinctFrames | cost(CNY) | time(s) | success |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| animal | deepseek/deepseek-chat | oneshot | 3 | 1/5 | false | false | false | 0 | 0 | 1.03394 | 344.1 | false |
| animal | deepseek/deepseek-chat | repair | 3 | 5/5 | true | true | true | 5539 | 4 | 0.243982 | 105.3 | true |
| animal | glm/glm-4.7-flash | oneshot | 3 | 5/5 | true | true | true | 675 | 4 | 0 | 432.1 | true |
| animal | glm/glm-4.7-flash | repair | 3 | 5/5 | true | true | true | 966 | 4 | 0 | 400.6 | true |
| animal | qwen/qwen3-coder-flash | oneshot | 3 | 5/5 | true | true | true | 1036 | 4 | 0.014885 | 96.7 | true |
| animal | qwen/qwen3-coder-flash | repair | 3 | 5/5 | true | true | true | 1050 | 1 | 0.018429 | 105.2 | true |
| main | deepseek/deepseek-chat | oneshot | 3 | 5/5 | true | true | true | 11160 | 4 | 0.330904 | 138.1 | true |
| main | deepseek/deepseek-chat | repair | 3 | 5/5 | true | true | true | 3410 | 4 | 0.190168 | 81.2 | true |
| main | glm/glm-4.7-flash | oneshot | 3 | 5/5 | true | true | true | 1950 | 4 | 0 | 394.8 | true |
| main | glm/glm-4.7-flash | repair | 3 | 5/5 | true | true | true | 2917 | 4 | 0 | 283.1 | true |
| main | qwen/qwen3-coder-flash | oneshot | 3 | 5/5 | true | true | true | 3120 | 4 | 0.018615 | 119.3 | true |
| main | qwen/qwen3-coder-flash | repair | 3 | 5/5 | true | true | true | 1320 | 4 | 0.018011 | 97.8 | true |
| vehicle | deepseek/deepseek-chat | oneshot | 3 | 5/5 | true | true | true | 2782 | 4 | 0.163118 | 86.5 | true |
| vehicle | deepseek/deepseek-chat | repair | 3 | 5/5 | true | true | true | 2277 | 4 | 0.14368 | 63.7 | true |
| vehicle | glm/glm-4.7-flash | oneshot | 3 | 5/5 | true | true | true | 875 | 4 | 0 | 359.1 | true |
| vehicle | glm/glm-4.7-flash | repair | 3 | 5/5 | true | true | true | 734 | 4 | 0 | 348.8 | true |
| vehicle | qwen/qwen3-coder-flash | oneshot | 3 | 5/5 | true | true | true | 1386 | 4 | 0.017052 | 114.7 | true |
| vehicle | qwen/qwen3-coder-flash | repair | 3 | 5/5 | true | true | true | 713 | 4 | 0.015515 | 89.9 | true |

## Failure taxonomy

### runtime error (1)

- animal_deepseek_oneshot — animal/deepseek/deepseek-chat/oneshot: Identifier 'wheelGroup' has already been declared


## Prompt integrity

- main: 5716dd828051b4615a45f4496e8d6223d938a8f4fff79c303bee4bf45d8a8246
- animal: 24a7455c1627f2711c05ad507068fc9fa231cdf7348f4397b48eb483e56efbd5
- vehicle: cd150048c03bb94503b6e0dba1bb04127ae186a0be56aa5fa5405993d4d6c378
